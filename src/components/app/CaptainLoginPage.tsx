'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import type { User, Screen } from '@/lib/types';
import { ArrowLeft, Shield } from 'lucide-react';
import { useFirebase } from '@/firebase';
import { User as FirebaseUser, signInAnonymously } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { setDoc, doc, getDoc } from 'firebase/firestore';
import { Label } from '../ui/label';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';


type CaptainLoginPageProps = {
  onLoginSuccess: (user: User, firebaseUser: FirebaseUser) => void;
  navigateTo: (screen: Screen) => void;
  onDetailsComplete: () => void;
};

export default function CaptainLoginPage({ onLoginSuccess, navigateTo, onDetailsComplete }: CaptainLoginPageProps) {
  const [step, setStep] = useState('phone'); // 'phone', 'otp', 'details'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const { auth, firestore, user: firebaseUser } = useFirebase();

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Dummy logic: just proceed to OTP step
    setTimeout(() => {
      setStep('otp');
      toast({ title: "OTP Sent", description: "Enter '123456' to proceed." });
      setIsSubmitting(false);
    }, 500);
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    if (otp === '123456') {
      try {
        if (!auth) throw new Error("Auth not initialized");

        let userToUse = firebaseUser;
        if (!userToUse) {
          const credential = await signInAnonymously(auth);
          userToUse = credential.user;
        }

        if (firestore && userToUse) {
          const captainDocRef = doc(firestore, 'captainProfiles', userToUse.uid);
          const captainDoc = await getDoc(captainDocRef);

          if (captainDoc.exists()) {
            const captainData = captainDoc.data() as any;

            // Check STATUS
            if (captainData.status === 'blocked') {
              toast({ variant: 'destructive', title: "Account Blocked", description: "Please contact support." });
              return;
            }

            // If pending, just show toast for now (in real app, redirect to pending screen)
            if (captainData.status === 'pending') {
              toast({ title: "Approval Pending", description: "Your account is under verification." });
              // Proceed to login, but dashboard will show "Pending" state
            }

            toast({ title: "Welcome Captain!", description: `Logged in as ${captainData.name}` });
            onLoginSuccess({
              name: captainData.name,
              email: captainData.email,
              phone: captainData.phoneNumber,
              gender: captainData.gender
            }, userToUse);
            // If details were not complete (unlikely if profile exists), we might need logic here. 
            // But assuming profile existence = complete details + vehicle details
            // We need to confirm if vehicle details exist, if not, maybe redirect to vehicle details?
            // For now, assume login success.
            return;
          }
        }

        setStep('details');
        toast({ title: "Phone number verified!", description: "Let's create your captain profile." });
      } catch (error: any) {
        toast({ variant: 'destructive', title: "Authentication failed", description: error.message });
      }
    } else {
      toast({ variant: 'destructive', title: "Invalid OTP", description: "Please enter '123456'." });
    }
    setIsSubmitting(false);
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name && phone && firebaseUser && firestore && gender) {
      setIsSubmitting(true);
      const newUser: User = { name, email, phone: `+91${phone}`, gender };
      try {
        const captainProfileRef = doc(firestore, "captainProfiles", firebaseUser.uid);

        const captainProfileData = {
          id: firebaseUser.uid,
          phoneNumber: `+91${phone}`,
          name: name,
          email: email,
          gender: gender,
          status: 'approved', // Default status is now approved
        };

        await setDoc(captainProfileRef, captainProfileData, { merge: true });

        // This is a temporary login success to store user data. The final one happens after vehicle selection.
        onLoginSuccess(newUser, firebaseUser);
        onDetailsComplete();

      } catch (error: any) {
        toast({ variant: 'destructive', title: "Profile creation failed", description: error.message });
      } finally {
        setIsSubmitting(false);
      }
    } else {
      toast({ variant: 'destructive', title: "Missing Details", description: "Please fill out all required fields." });
    }
  };


  const renderPhoneStep = () => (
    <form onSubmit={handlePhoneSubmit}>
      <CardHeader className="relative items-center text-center pt-10">
        <Button variant="ghost" size="icon" onClick={() => navigateTo('role-selection')} className="absolute top-4 left-4">
          <ArrowLeft />
        </Button>
        <div className="p-2 border-2 border-primary rounded-full w-fit">
          <Shield className="h-8 w-8 text-primary" />
        </div>
        <CardTitle className="pt-2">Captain Login</CardTitle>
        <CardDescription>Manage your rides and earnings</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-6 pb-2">
        <p className="text-sm text-muted-foreground">Enter your registered mobile number</p>
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center p-3 h-12 w-16 border rounded-md bg-secondary">
            <span className="text-base">+91</span>
          </div>
          <Input
            id="phone"
            type="tel"
            placeholder="10-digit mobile number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-12 text-base"
            required
            pattern="\d{10}"
            title="Please enter a 10-digit phone number"
          />
        </div>
      </CardContent>
      <CardFooter className="flex flex-col gap-4 p-6">
        <Button type="submit" className="w-full h-12 text-base" disabled={phone.length !== 10 || isSubmitting}>
          {isSubmitting ? "Sending OTP..." : "Send OTP"}
        </Button>
        <p className="text-xs text-muted-foreground text-center px-4 pt-2">
          By continuing, you agree to our <a href="#" className="underline">Terms of Service</a> & <a href="#" className="underline">Privacy Policy</a>.
        </p>
      </CardFooter>
    </form>
  );

  const renderOtpStep = () => (
    <form onSubmit={handleOtpSubmit}>
      <CardHeader className="relative items-center text-center pt-10">
        <Button variant="ghost" size="icon" onClick={() => setStep('phone')} className="absolute top-4 left-4">
          <ArrowLeft />
        </Button>
        <CardTitle>Enter OTP</CardTitle>
        <CardDescription>A 6-digit code was sent to +91 {phone}</CardDescription>
      </CardHeader>
      <CardContent className="px-6">
        <Input
          id="otp"
          type="text"
          placeholder="_ _ _ _ _ _"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          className="h-14 text-center text-2xl tracking-[1em]"
          maxLength={6}
          required
        />
      </CardContent>
      <CardFooter className="p-6">
        <Button type="submit" className="w-full h-12 text-base" disabled={otp.length !== 6 || isSubmitting}>
          {isSubmitting ? "Verifying..." : "Verify & Continue"}
        </Button>
      </CardFooter>
    </form>
  );

  const renderDetailsStep = () => (
    <form onSubmit={handleDetailsSubmit}>
      <CardHeader className="relative items-center text-center pt-10">
        <Button variant="ghost" size="icon" onClick={() => setStep('otp')} className="absolute top-4 left-4">
          <ArrowLeft />
        </Button>
        <CardTitle>Your Details</CardTitle>
        <CardDescription>Tell us a bit about yourself.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-6">
        <div className="space-y-2">
          <Label htmlFor="name">Full Name</Label>
          <Input id="name" type="text" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email Address</Label>
          <Input id="email" type="email" placeholder="your.email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label>Gender</Label>
          <RadioGroup onValueChange={setGender} value={gender} className="flex gap-4 pt-2">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="male" id="male" />
              <Label htmlFor="male">Male</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="female" id="female" />
              <Label htmlFor="female">Female</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="other" id="other" />
              <Label htmlFor="other">Other</Label>
            </div>
          </RadioGroup>
        </div>
      </CardContent>
      <CardFooter className="p-6">
        <Button type="submit" className="w-full h-12 text-base" disabled={!name || !email || !gender || isSubmitting}>
          {isSubmitting ? "Saving..." : "Next"}
        </Button>
      </CardFooter>
    </form>
  );


  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary/30 p-4">
      <Card className="w-full max-w-sm shadow-2xl">
        {step === 'phone' && renderPhoneStep()}
        {step === 'otp' && renderOtpStep()}
        {step === 'details' && renderDetailsStep()}
      </Card>
    </div>
  );
}
