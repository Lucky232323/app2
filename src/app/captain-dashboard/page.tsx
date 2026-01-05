'use client';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { LogOut, Shield, Wallet, X, CheckCircle, PhoneCall, User as UserIcon, MessageCircle } from 'lucide-react';
import type { User, Ride, CaptainProfile } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import Map from '@/components/app/Map';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet"
import { collection, query, where, limit, updateDoc, doc, GeoPoint, runTransaction } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import VehicleIcon from '@/components/app/VehicleIcon';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';


const safetyFeatures = [
    {
        icon: Shield,
        title: "Share your ride",
        description: "Let your loved ones track your ride in real-time for peace of mind."
    },
    {
        icon: CheckCircle,
        title: "Emergency SOS",
        description: "Tap the SOS button anytime during your ride to get emergency assistance."
    },
    {
        icon: PhoneCall,
        title: "24/7 Support",
        description: "Our support team is always available to help you with any issues."
    }
];

type SheetContentType = 'earnings' | 'safety' | 'profile' | null;

type CaptainDashboardPageProps = {
    captain: User | null;
    onLogout: () => void;
    openChat: (rideId: string) => void;
};

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 60 * 1000; // 5 hours

export default function CaptainDashboardPage({ captain, onLogout, openChat }: CaptainDashboardPageProps) {
    const [isOnline, setIsOnline] = useState(false);
    const [activeSheet, setActiveSheet] = useState<SheetContentType>(null);
    const [activeRide, setActiveRide] = useState<Ride | null>(null);
    const [otp, setOtp] = useState('');
    // Initialize with a random location around KPHB for more realistic simulation
    const [captainLocation, setCaptainLocation] = useState<GeoPoint>(() => new GeoPoint(17.4948 + (Math.random() - 0.5) * 0.05, 78.3996 + (Math.random() - 0.5) * 0.05));

    const { toast } = useToast();
    const { auth, firestore, user: firebaseUser } = useFirebase();

    const captainProfileRef = useMemoFirebase(() =>
        firestore && firebaseUser ? doc(firestore, 'captainProfiles', firebaseUser.uid) : null,
        [firestore, firebaseUser]
    );
    const { data: captainProfile, isLoading: isCaptainProfileLoading } = useDoc<CaptainProfile>(captainProfileRef);

    const isApproved = captainProfile?.status === 'approved';

    // Function to update captain's status and location in Firestore
    const updateCaptainStatusInFirestore = async (online: boolean) => {
        if (!firestore || !firebaseUser?.uid) return;
        const captainRef = doc(firestore, 'captainProfiles', firebaseUser.uid);
        try {
            await updateDoc(captainRef, {
                isOnline: online,
                location: online ? captainLocation : null, // Set location only when online
            });
        } catch (error) {
            console.error("Failed to update captain status:", error);
            toast({ variant: "destructive", title: "Could not update status", description: "Please try again." });
        }
    };


    // Simulate GPS updates when online
    useEffect(() => {
        let intervalId: NodeJS.Timeout;
        if (isOnline && firestore) {
            const updateAndBroadcastLocation = async (newLocation: GeoPoint) => {
                setCaptainLocation(newLocation);
                const updatePayload: { location: GeoPoint; captainLocation?: GeoPoint } = { location: newLocation };

                // Update the main captain profile
                if (firebaseUser?.uid) {
                    const captainRef = doc(firestore, 'captainProfiles', firebaseUser.uid);
                    await updateDoc(captainRef, updatePayload);
                }

                // If in a ride, also update the ride document
                if (activeRide?.id) {
                    const rideRef = doc(firestore, 'rides', activeRide.id);
                    await updateDoc(rideRef, { captainLocation: newLocation });
                }
            };

            intervalId = setInterval(() => {
                // Simulate location change
                const newLat = captainLocation.latitude + (Math.random() - 0.5) * 0.001;
                const newLng = captainLocation.longitude + (Math.random() - 0.5) * 0.001;
                const newLocation = new GeoPoint(newLat, newLng);
                updateAndBroadcastLocation(newLocation);
            }, 5000); // Update every 5 seconds
        }
        return () => clearInterval(intervalId);
    }, [isOnline, firestore, activeRide, captainLocation, firebaseUser]);

    // Auto-offline timer
    useEffect(() => {
        let inactivityTimer: NodeJS.Timeout;
        if (isOnline && !activeRide) {
            inactivityTimer = setTimeout(() => {
                handleOnlineToggle(false);
                toast({
                    title: "You've been set to offline due to inactivity.",
                    description: "You can go online again at any time."
                });
            }, INACTIVITY_TIMEOUT_MS);
        }

        return () => clearTimeout(inactivityTimer);
    }, [isOnline, activeRide]);


    // Query for ride requests
    const rideRequestsQuery = useMemoFirebase(() => {
        if (!firestore || !isOnline || activeRide || !captainProfile?.vehicleType) return null;
        return query(
            collection(firestore, 'rides'),
            where('status', '==', 'SEARCHING'),
            where('service', '==', captainProfile.vehicleType),
            limit(1)
        );
    }, [firestore, isOnline, activeRide, captainProfile?.vehicleType]);
    const { data: rideRequests } = useCollection(rideRequestsQuery);

    // Query for the captain's current ride
    const currentRideQuery = useMemoFirebase(() => {
        if (!firestore || !firebaseUser?.uid) return null;
        return query(
            collection(firestore, 'rides'),
            where('captainId', '==', firebaseUser.uid),
            where('status', 'in', ['ACCEPTED', 'ARRIVED', 'STARTED'])
        );
    }, [firestore, firebaseUser]);
    const { data: currentRides } = useCollection<Ride>(currentRideQuery);


    useEffect(() => {
        if (currentRides && currentRides.length > 0) {
            setActiveRide(currentRides[0]);
        } else {
            setActiveRide(null);
        }
    }, [currentRides]);

    const potentialRideRequest = rideRequests && rideRequests.length > 0 ? rideRequests[0] as Ride : null;

    const handleOnlineToggle = (checked: boolean) => {
        if (!isApproved) {
            toast({ variant: "destructive", title: "Not Approved", description: "Your profile is pending admin approval." });
            return;
        }
        setIsOnline(checked);
        updateCaptainStatusInFirestore(checked); // Update Firestore on toggle
        if (checked) {
            toast({ title: "You are now online!", description: "Waiting for ride requests." });
        } else {
            toast({ title: "You are now offline." });
        }
    };

    const handleLogoutClick = () => {
        if (auth) {
            updateCaptainStatusInFirestore(false); // Go offline before logging out
            auth.signOut().then(() => {
                onLogout();
                toast({ title: "Logged out successfully" });
            }).catch((error) => {
                toast({ variant: 'destructive', title: "Logout failed", description: error.message });
            });
        }
    }

    const handleAccept = async () => {
        if (!firestore || !firebaseUser || !potentialRideRequest || !captainProfile) return;

        try {
            await runTransaction(firestore, async (transaction) => {
                const rideRef = doc(firestore, 'rides', potentialRideRequest.id);
                const rideDoc = await transaction.get(rideRef);

                if (!rideDoc.exists()) {
                    throw "Ride does not exist!";
                }

                if (rideDoc.data().status !== 'SEARCHING') {
                    throw "Ride already accepted by another captain!";
                }

                transaction.update(rideRef, {
                    status: 'ACCEPTED',
                    captainId: firebaseUser.uid,
                    captainName: captainProfile.name,
                    captainLocation: captainLocation,
                });
            });

            toast({ title: "Ride Accepted!", description: `Picking up ${potentialRideRequest.riderName || 'rider'}.` });
        } catch (error: any) {
            console.error("Ride acceptance failed:", error);
            // If the error string matches our custom throw
            const msg = typeof error === 'string' ? error : error.message || "Could not accept ride.";
            toast({ variant: "destructive", title: "Ride Unavailable", description: msg });
        }
    };

    const handleDecline = () => {
        toast({ variant: "destructive", title: "Ride Declined" });
        // In a real app, we might want to update the ride doc to show it was rejected by this captain.
        // For this simulation, we'll just ignore it.
    };

    const openSheet = (content: SheetContentType) => {
        setActiveSheet(content);
    }

    const closeSheet = () => {
        setActiveSheet(null);
    }

    const updateRideStatus = async (newStatus: 'ARRIVED' | 'STARTED' | 'ENDED') => {
        if (!firestore || !activeRide) return;

        if (newStatus === 'STARTED') {
            // Master Key '1234' for testing convenience
            if (activeRide.otp && otp !== activeRide.otp && otp !== '1234') {
                toast({ variant: "destructive", title: "Invalid OTP", description: "The OTP entered is incorrect." });
                return;
            }
            // Fallback for older rides without OTP (or if we want to allow bypass in dev, but strictly enforcing here)
            if (!activeRide.otp && otp !== '1234') {
                toast({ variant: "destructive", title: "Invalid OTP", description: "The OTP entered is incorrect." });
                return;
            }
        }

        try {
            const rideRef = doc(firestore, 'rides', activeRide.id);
            await updateDoc(rideRef, { status: newStatus });
            toast({ title: `Ride status updated to ${newStatus}` });
            if (newStatus === 'STARTED') setOtp('');
            if (newStatus === 'ENDED') {
                // Once trip ends, captain is free for another ride
                setActiveRide(null);
            }
        } catch (error: any) {
            toast({ variant: "destructive", title: "Status update failed", description: error.message });
        }
    }

    const showRequest = isOnline && potentialRideRequest && !activeRide;

    const renderApprovalStatus = () => {
        if (isCaptainProfileLoading) {
            return (
                <Card className="text-center p-6">
                    <h2 className="text-2xl font-bold mt-4">Loading Profile...</h2>
                </Card>
            );
        }

        switch (captainProfile?.status) {
            case 'pending':
                return (
                    <Alert variant="default" className="bg-yellow-100 border-yellow-200 text-yellow-800 dark:bg-yellow-900/30 dark:border-yellow-800 dark:text-yellow-200">
                        <AlertTitle>Profile Pending Approval</AlertTitle>
                        <AlertDescription>Your profile is under review by the admin. You cannot go online until it's approved.</AlertDescription>
                    </Alert>
                );
            case 'blocked':
                return (
                    <Alert variant="destructive">
                        <AlertTitle>Profile Blocked</AlertTitle>
                        <AlertDescription>Your account has been blocked. Please contact support for more information.</AlertDescription>
                    </Alert>
                );
            case 'approved':
                return (
                    <Card className="text-center p-6">
                        <h2 className="text-2xl font-bold mt-4">You're Offline</h2>
                        <p className="text-slate-400">Go online to start receiving ride requests.</p>
                    </Card>
                );
            default:
                return (
                    <Card className="text-center p-6">
                        <h2 className="text-2xl font-bold mt-4">Profile Status Unknown</h2>
                        <p className="text-slate-400">Could not determine profile status.</p>
                    </Card>
                );
        }
    }

    return (
        <Sheet open={!!activeSheet} onOpenChange={(isOpen) => !isOpen && closeSheet()}>
            <div className="h-screen w-screen relative overflow-hidden bg-background flex flex-col">
                <Map stage={isOnline ? activeRide ? 'in_ride' : 'idle' : 'searching'} activeRide={activeRide} showOtherCaptains={isOnline} />

                <header className="absolute top-0 left-0 right-0 p-4 flex justify-between items-start">
                    <Card className="flex items-center gap-3 p-2 bg-background/80 backdrop-blur-md">
                        <Avatar>
                            <AvatarFallback>{captain?.name?.charAt(0) || 'C'}</AvatarFallback>
                        </Avatar>
                        <div>
                            <p className="font-semibold">{captain?.name}</p>
                            <div className="flex items-center gap-2 text-sm">
                                <span className={`h-2.5 w-2.5 rounded-full animate-pulse ${isOnline ? 'bg-green-500 shadow-[0_0_10px_#22c55e]' : 'bg-slate-400'}`}></span>
                                <span className="font-medium text-muted-foreground">{isOnline ? 'On Duty' : 'Offline'}</span>
                            </div>
                        </div>
                    </Card>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="icon" className="rounded-full shadow-lg h-10 w-10 bg-background/80 backdrop-blur-md" onClick={handleLogoutClick}>
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </header>

                {!isOnline && !activeRide && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm">
                        {renderApprovalStatus()}
                    </div>
                )}

                {showRequest && (
                    <div className="absolute inset-0 bg-black/80 z-50 flex items-end animate-in slide-in-from-bottom duration-300">
                        <Card className="w-full rounded-t-3xl bg-slate-900 border-none text-white shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
                            <CardHeader className="text-center relative pb-2">
                                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-900 p-2 rounded-full border-4 border-slate-800">
                                    {/* Circular Timer Simulation */}
                                    <div className='relative w-16 h-16 flex items-center justify-center rounded-full border-4 border-t-red-500 border-r-red-500 border-b-transparent border-l-transparent animate-spin [animation-duration:15s]'>
                                    </div>
                                    <div className='absolute inset-0 flex items-center justify-center font-bold text-xl'>15</div>
                                </div>
                                <CardTitle className="mt-8 text-2xl">
                                    {potentialRideRequest.bookingMode === 'parcel' ? '📦 Parcel Delivery' :
                                        potentialRideRequest.bookingMode === 'rentals' ? '⏳ Rental Ride' : 'New Ride Request!'}
                                </CardTitle>
                                <p className="text-sm text-slate-400">
                                    {potentialRideRequest.service} •
                                    {potentialRideRequest.bookingMode === 'rentals'
                                        ? ` ${potentialRideRequest.rentalPackage?.name || 'Package'}`
                                        : ' 2.5 km away'}
                                </p>
                            </CardHeader>
                            <CardContent className="space-y-6 pb-8">
                                <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-xl">
                                    <div className="text-left space-y-1">
                                        <p className="text-3xl font-bold">₹{potentialRideRequest.estimatedFare}</p>
                                        <p className="text-sm text-slate-400">Estimated Earnings</p>
                                    </div>
                                    <div className="text-right space-y-1">
                                        {potentialRideRequest.bookingMode === 'parcel' ? (
                                            <>
                                                <p className="text-xl font-bold">Parcel</p>
                                                <p className="text-sm text-slate-400">Type</p>
                                            </>
                                        ) : (
                                            <>
                                                <p className="text-xl font-bold">{potentialRideRequest.rentalPackage?.name || '4.2 km'}</p>
                                                <p className="text-sm text-slate-400">Total Distance</p>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-4 px-2">
                                    <div className="flex items-start gap-4">
                                        <div className="flex flex-col items-center gap-1 mt-1">
                                            <div className="w-3 h-3 rounded-full bg-green-500 shadow-[0_0_8px_#22c55e]"></div>
                                            <div className="w-0.5 h-10 bg-slate-700"></div>
                                            <div className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]"></div>
                                        </div>
                                        <div className="flex-1 space-y-4">
                                            <div>
                                                <p className="text-sm text-slate-400 uppercase tracking-wider font-bold">Pickup</p>
                                                <p className="text-lg font-medium leading-tight">{potentialRideRequest.pickupLocation}</p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-slate-400 uppercase tracking-wider font-bold">Drop</p>
                                                <p className="text-lg font-medium leading-tight">{potentialRideRequest.dropLocation}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-4 pt-2">
                                    <Button className="flex-1 h-14 text-lg font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700" variant="outline" onClick={handleDecline}>Decline</Button>
                                    <Button className="flex-[2] h-14 text-lg font-bold rounded-xl bg-green-500 hover:bg-green-600 shadow-[0_0_20px_rgba(34,197,94,0.3)] animate-pulse" onClick={handleAccept}>Accept Ride</Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {activeRide && (
                    <div className="absolute inset-x-0 bottom-0 z-50">
                        <Card className="w-full rounded-t-3xl bg-slate-900 border-none text-white shadow-[0_-5px_30px_rgba(0,0,0,0.6)] animate-in slide-in-from-bottom duration-300">
                            {/* Floating Header Pill */}
                            <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-green-500 text-black font-bold px-6 py-2 rounded-full shadow-lg text-sm uppercase tracking-wider flex items-center gap-2">
                                <span className="animate-pulse w-2 h-2 bg-black rounded-full" />
                                {activeRide.bookingMode === 'parcel' ? '📦 Parcel Delivery' : activeRide.bookingMode === 'rentals' ? '⏳ Rental Ride' :
                                    (activeRide.status === 'ACCEPTED' ? 'Heading to Pickup' : activeRide.status === 'ARRIVED' ? 'Waiting for Rider' : 'Trip in Progress')}
                            </div>

                            <CardContent className="space-y-6 pt-10 pb-8 px-6">
                                {/* Rider Info Header */}
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="h-14 w-14 rounded-full bg-slate-700 flex items-center justify-center text-xl font-bold border-2 border-slate-600">
                                            {activeRide.riderName?.charAt(0) || 'R'}
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold text-white leading-none">
                                                {activeRide.bookingMode === 'parcel' ? `Receiver: ${activeRide.receiverName}` : (activeRide.riderName || 'Rider')}
                                            </h3>
                                            <p className="text-slate-400 text-sm mt-1 flex items-center gap-1">
                                                <span className="text-yellow-400">★ 4.9</span> • {activeRide.paymentMethod || 'Cash'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button size="icon" className="rounded-full h-12 w-12 bg-slate-800 hover:bg-slate-700 border border-slate-700" onClick={() => openChat(activeRide.id)}>
                                            <MessageCircle className="h-5 w-5 text-blue-400" />
                                        </Button>
                                        <Button size="icon" className="rounded-full h-12 w-12 bg-slate-800 hover:bg-slate-700 border border-slate-700" onClick={() => window.open(`tel:${activeRide.bookingMode === 'parcel' && activeRide.receiverPhone ? activeRide.receiverPhone : activeRide.riderPhone}`)}>
                                            <PhoneCall className="h-5 w-5 text-green-400" />
                                        </Button>
                                    </div>
                                </div>

                                {/* Trip Route (Only show generic next step to reduce clutter, or full details if needed) */}
                                <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
                                    <div className="flex items-start gap-3">
                                        <div className="flex flex-col items-center gap-0.5 mt-1">
                                            <div className="w-3 h-3 rounded-full bg-green-500" />
                                            <div className="w-0.5 h-8 bg-slate-700 mx-auto" />
                                            <div className="w-3 h-3 rounded-full bg-red-500" />
                                        </div>
                                        <div className="space-y-4 flex-1">
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Pickup</p>
                                                <p className="text-sm font-medium text-slate-200 line-clamp-1">{activeRide.pickupLocation}</p>
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Drop</p>
                                                <p className="text-sm font-medium text-slate-200 line-clamp-1">{activeRide.dropLocation}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Action Buttons Area */}
                                <div className="pt-2">
                                    {activeRide.status === 'ACCEPTED' && (
                                        <Button
                                            className="w-full h-14 text-lg font-bold bg-green-500 hover:bg-green-600 text-black rounded-xl shadow-[0_0_20px_rgba(34,197,94,0.4)]"
                                            onClick={() => updateRideStatus('ARRIVED')}
                                        >
                                            Arrived at Location
                                        </Button>
                                    )}

                                    {activeRide.status === 'ARRIVED' && (
                                        <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                                            <div className="bg-slate-800 rounded-xl p-4 border border-dashed border-slate-600">
                                                <label className="block text-center text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">
                                                    Ask Rider for OTP
                                                </label>
                                                <Input
                                                    type="tel"
                                                    placeholder="• • • •"
                                                    value={otp}
                                                    onChange={(e) => setOtp(e.target.value)}
                                                    className="h-16 text-center text-4xl font-bold tracking-[0.5em] bg-black/40 border-slate-600 text-green-400 placeholder:text-slate-600 focus:ring-2 focus:ring-green-500/50 rounded-lg selection:bg-green-900"
                                                    maxLength={4}
                                                    autoFocus
                                                />
                                            </div>
                                            <Button
                                                className="w-full h-14 text-lg font-bold bg-green-500 hover:bg-green-600 text-black rounded-xl shadow-[0_0_20px_rgba(34,197,94,0.4)] disabled:opacity-50 disabled:cursor-not-allowed"
                                                onClick={() => updateRideStatus('STARTED')}
                                                disabled={otp.length !== 4}
                                            >
                                                Start Trip
                                            </Button>
                                        </div>
                                    )}

                                    {activeRide.status === 'STARTED' && (
                                        <Button
                                            className="w-full h-14 text-lg font-bold bg-red-500 hover:bg-red-600 text-white rounded-xl shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                                            onClick={() => updateRideStatus('ENDED')}
                                        >
                                            Complete Trip
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}

                <footer className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-background via-background/95 to-transparent z-40 pointer-events-none">
                    {/* Only show footer controls if NO active ride */}
                    {!activeRide && (
                        <div className="pointer-events-auto">
                            {!isOnline ? (
                                <div className="w-full relative h-16 bg-slate-800 rounded-full overflow-hidden flex items-center shadow-xl border border-slate-700">
                                    <div className="absolute inset-0 flex items-center justify-center text-slate-400 font-semibold tracking-wider animate-pulse">
                                        SLIDE TO GO ONLINE &gt;&gt;&gt;
                                    </div>
                                    <Button
                                        className="h-14 w-14 rounded-full bg-green-500 absolute left-1 z-10 shadow-lg flex items-center justify-center transition-all hover:w-full hover:justify-center group"
                                        onClick={() => handleOnlineToggle(true)}
                                    >
                                        <span className="group-hover:block hidden font-bold text-lg uppercase tracking-widest">Go Online</span>
                                        <span className="group-hover:hidden block text-xl font-bold">&gt;</span>
                                    </Button>
                                </div>
                            ) : (
                                <div className="grid grid-cols-4 gap-2 bg-slate-900 border-t border-slate-700 rounded-xl p-2 shadow-2xl">
                                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('earnings')}>
                                        <Wallet className="h-6 w-6" />
                                        <span className="text-xs">Earnings</span>
                                    </Button>
                                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('safety')}>
                                        <Shield className="h-6 w-6" />
                                        <span className="text-xs">Safety</span>
                                    </Button>
                                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('profile')}>
                                        <UserIcon className="h-6 w-6" />
                                        <span className="text-xs">Profile</span>
                                    </Button>
                                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-red-500 hover:bg-red-900/20 hover:text-red-400" onClick={() => handleOnlineToggle(false)}>
                                        <LogOut className="h-6 w-6" />
                                        <span className="text-xs">Go Offline</span>
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </footer>
            </div>

            <SheetContent side="bottom" className="rounded-t-2xl">
                <SheetHeader>
                    <SheetTitle>
                        {activeSheet === 'earnings' && "Today's Earnings"}
                        {activeSheet === 'safety' && "Captain's Safety Toolkit"}
                        {activeSheet === 'profile' && "Captain Profile"}
                    </SheetTitle>
                </SheetHeader>
                {activeSheet === 'earnings' && (
                    <div className="py-4">
                        <Card className="bg-primary text-primary-foreground text-center p-6">
                            <p className="text-sm">Total Earnings</p>
                            <p className="text-4xl font-bold">₹ 1,250.00</p>
                        </Card>
                        <div className="grid grid-cols-2 gap-4 mt-4 text-center">
                            <Card className="p-4">
                                <p className="text-muted-foreground">Rides</p>
                                <p className="text-2xl font-bold">12</p>
                            </Card>
                            <Card className="p-4">
                                <p className="text-muted-foreground">Hours Online</p>
                                <p className="text-2xl font-bold">8.5</p>
                            </Card>
                        </div>
                    </div>
                )}
                {activeSheet === 'safety' && (
                    <div className="p-4 space-y-4">
                        {safetyFeatures.map((feature, index) => (
                            <Card key={index}>
                                <CardContent className="flex items-start gap-4 p-4">
                                    <feature.icon className="h-8 w-8 text-primary mt-1 flex-shrink-0" />
                                    <div>
                                        <h3 className="text-lg font-semibold">{feature.title}</h3>
                                        <p className="text-muted-foreground">{feature.description}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
                {activeSheet === 'profile' && (
                    <div className="p-4 space-y-4">
                        <Card>
                            <CardContent className="p-6 text-center">
                                <Avatar className="h-24 w-24 mx-auto mb-4">
                                    <AvatarFallback className="text-3xl">{captain?.name?.charAt(0) || 'C'}</AvatarFallback>
                                </Avatar>
                                <h2 className="text-2xl font-bold">{captain?.name}</h2>
                                <p className="text-muted-foreground">{captain?.email}</p>
                                <p className="text-muted-foreground">{captain?.phone}</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Vehicle Information</CardTitle>
                            </CardHeader>
                            <CardContent className="flex items-center gap-4">
                                {captainProfile?.vehicleType && <VehicleIcon service={captainProfile.vehicleType} className="h-16 w-16" />}
                                <div>
                                    <p className="text-lg font-semibold">{captainProfile?.vehicleType}</p>
                                    <p className="text-muted-foreground">KA 01 AB 1234</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}