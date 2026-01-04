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
import { collection, query, where, limit, updateDoc, doc, GeoPoint } from 'firebase/firestore';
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
                 if(firebaseUser?.uid) {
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
            const rideRef = doc(firestore, 'rides', potentialRideRequest.id);
            await updateDoc(rideRef, {
                status: 'ACCEPTED',
                captainId: firebaseUser.uid,
                captainName: captainProfile.name, // Denormalize captain name
                captainLocation: captainLocation, // Set initial location
            });
            toast({ title: "Ride Accepted!", description: `Picking up ${potentialRideRequest.riderName || 'rider'}.`});
            // The useCollection hook for currentRides will automatically update the state
        } catch (error: any) {
            toast({ variant: "destructive", title: "Could not accept ride.", description: error.message });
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
            // Simple OTP check for simulation
            if (otp !== '1234') {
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
                    <Card className="flex items-center gap-3 p-2">
                        <Avatar>
                            <AvatarFallback>{captain?.name?.charAt(0) || 'C'}</AvatarFallback>
                        </Avatar>
                        <div>
                            <p className="font-semibold">{captain?.name}</p>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`}></span>
                                <span>{isOnline ? 'Online' : 'Offline'}</span>
                            </div>
                        </div>
                    </Card>
                    <Card className="p-2">
                        <div className="flex items-center gap-2">
                            <Switch checked={isOnline} onCheckedChange={handleOnlineToggle} id="online-switch" disabled={!isApproved}/>
                            <label htmlFor="online-switch" className={`text-sm font-medium ${!isApproved ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                                Go Online
                            </label>
                        </div>
                    </Card>
                </header>

                {!isOnline && !activeRide && (
                     <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm">
                        {renderApprovalStatus()}
                    </div>
                )}
                
                {showRequest && (
                    <div className="absolute inset-0 bg-black/70 z-10 flex items-end">
                        <Card className="w-full rounded-t-2xl bg-slate-800 border-slate-700 text-white">
                            <CardHeader className="text-center">
                                <CardTitle>New Ride Request!</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="text-left space-y-2">
                                    <p><span className="font-semibold">Rider:</span> {potentialRideRequest.riderName}</p>
                                    <p><span className="font-semibold">From:</span> {potentialRideRequest.pickupLocation}</p>
                                    <p><span className="font-semibold">To:</span> {potentialRideRequest.dropLocation}</p>
                                    <p className="text-center text-3xl font-bold py-2">₹{potentialRideRequest.estimatedFare}</p>
                                </div>
                                <div className="flex gap-4">
                                    <Button className="flex-1 h-14" variant="outline" onClick={handleDecline}>Decline</Button>
                                    <Button className="flex-1 h-14 bg-green-600 hover:bg-green-700" onClick={handleAccept}>Accept</Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {activeRide && (
                    <div className="absolute inset-0 bg-black/70 z-10 flex items-end">
                        <Card className="w-full rounded-t-2xl bg-slate-800 border-slate-700 text-white">
                             <CardHeader className="text-center">
                                <CardTitle>Ride In Progress</CardTitle>
                                <CardTitle className="text-base text-slate-300">To: {activeRide.dropLocation}</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                               <div className="text-left space-y-2 bg-slate-900 p-3 rounded-lg">
                                    <p className="text-lg"><span className="font-semibold">Rider:</span> {activeRide.riderName}</p>
                                    <p className="text-lg"><span className="font-semibold">Phone:</span> {activeRide.riderPhone}</p>
                                    <p className="text-xl font-bold pt-2">Status: {activeRide.status}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                     <Button className="h-12" variant="outline" onClick={() => {}}>
                                        <PhoneCall className="mr-2"/>
                                        Call Rider
                                    </Button>
                                     <Button className="h-12" variant="outline" onClick={() => openChat(activeRide.id)}>
                                        <MessageCircle className="mr-2"/>
                                        Chat
                                    </Button>
                                </div>
                                <div className="flex gap-4 flex-wrap">
                                    {activeRide.status === 'ACCEPTED' && <Button className="flex-1" onClick={() => updateRideStatus('ARRIVED')}>Simulate Arrival</Button>}
                                    
                                    {activeRide.status === 'ARRIVED' && (
                                        <div className='w-full flex flex-col gap-2'>
                                            <Input 
                                                type="text"
                                                placeholder="Enter Rider's OTP"
                                                value={otp}
                                                onChange={(e) => setOtp(e.target.value)}
                                                className="h-12 text-center text-xl tracking-[0.5em] bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                                                maxLength={4}
                                            />
                                            <Button className="flex-1" onClick={() => updateRideStatus('STARTED')} disabled={otp.length !== 4}>Start Trip (OTP Match)</Button>
                                        </div>
                                    )}

                                    {activeRide.status === 'STARTED' && <Button className="flex-1" variant="destructive" onClick={() => updateRideStatus('ENDED')}>End Trip</Button>}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
                
                <footer className="absolute bottom-0 left-0 right-0 grid grid-cols-4 gap-2 p-2 bg-slate-900 border-t border-slate-700">
                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('earnings')}>
                        <Wallet className="h-6 w-6"/>
                        <span className="text-xs">Earnings</span>
                    </Button>
                     <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('safety')}>
                        <Shield className="h-6 w-6"/>
                        <span className="text-xs">Safety</span>
                    </Button>
                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={() => openSheet('profile')}>
                        <UserIcon className="h-6 w-6"/>
                        <span className="text-xs">Profile</span>
                    </Button>
                    <Button variant="ghost" className="flex flex-col h-auto p-2 gap-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={handleLogoutClick}>
                        <LogOut className="h-6 w-6"/>
                        <span className="text-xs">Logout</span>
                    </Button>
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