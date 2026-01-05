
'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import type { User, Screen } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';
import { useFirebase } from '@/firebase';
import { signInAnonymously, User as FirebaseUser } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { setDoc, doc, getDoc } from 'firebase/firestore';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"


type LoginPageProps = {
  onLoginSuccess: (user: User, firebaseUser: FirebaseUser) => void;
  navigateTo: (screen: Screen) => void;
};

export default function LoginPage({ onLoginSuccess, navigateTo }: LoginPageProps) {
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
        // Sign in anonymously if not already (or upgrade anonymously - simplifying for demo)
        if (!userToUse) {
          const credential = await signInAnonymously(auth);
          userToUse = credential.user;
        }

        if (firestore && userToUse) {
          // CHECK IF USER EXISTS
          const userDocRef = doc(firestore, 'userProfiles', userToUse.uid);
          const userDoc = await getDoc(userDocRef);

          if (userDoc.exists()) {
            const userData = userDoc.data() as any;
            // Existing user - LOGIN DIRECTLY
            toast({ title: "Welcome back!", description: `Logged in as ${userData.name}` });
            onLoginSuccess({
              name: userData.name,
              email: userData.email,
              phone: userData.phoneNumber,
              gender: userData.gender
            }, userToUse);
            return; // Stop here, don't set step to details
          }
        }

        // New User - Go to Details
        setStep('details');
        toast({ title: "Phone verified!", description: "Please complete your profile." });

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
        const userProfileRef = doc(firestore, "userProfiles", firebaseUser.uid);

        const userProfileData = {
          id: firebaseUser.uid,
          phoneNumber: newUser.phone,
          name: newUser.name,
          email: newUser.email,
          gender: newUser.gender,
        };

        await setDoc(userProfileRef, userProfileData, { merge: true });

        onLoginSuccess(newUser, firebaseUser);

      } catch (error: any) {
        toast({ variant: 'destructive', title: "Profile creation failed", description: error.message });
      } finally {
        setIsSubmitting(false);
      }
    } else {
      toast({ variant: 'destructive', title: "Missing Details", description: "Please fill out all required fields." });
    }
  };

  const renderStep = () => {
    switch (step) {
      case 'phone':
        return (
          <form onSubmit={handlePhoneSubmit}>
            <CardHeader className="text-center">
              <CardTitle>Get started</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex items-center justify-center p-3 h-14 border rounded-md bg-secondary">
                  <span className="text-base">+91</span>
                </div>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="Enter Mobile Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-14 text-lg"
                  required
                  pattern="\d{10}"
                  title="Please enter a 10-digit phone number"
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col gap-4">
              <Button type="submit" className="w-full h-14 text-lg" disabled={phone.length !== 10 || isSubmitting}>
                {isSubmitting ? "Sending..." : "Next"}
              </Button>
              <p className="text-xs text-muted-foreground text-center px-4 pt-2">
                By continuing, you agree to our <a href="#" className="underline">Terms of Service</a> & <a href="#" className="underline">Privacy Policy</a>.
              </p>
            </CardFooter>
          </form>
        );
      case 'otp':
        return (
          <form onSubmit={handleOtpSubmit}>
            <CardHeader className="text-center">
              <CardTitle>Enter OTP</CardTitle>
              <CardDescription>A 6-digit code was sent to +91 {phone}</CardDescription>
            </CardHeader>
            <CardContent>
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
            <CardFooter>
              <Button type="submit" className="w-full h-14 text-lg" disabled={otp.length !== 6 || isSubmitting}>
                {isSubmitting ? "Verifying..." : "Verify"}
              </Button>
            </CardFooter>
          </form>
        );
      case 'details':
        return (
          <form onSubmit={handleDetailsSubmit}>
            <CardHeader className="text-center">
              <CardTitle>Almost there!</CardTitle>
              <CardDescription>Let's get you set up.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-14"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your.email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-14"
                  required
                />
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
            <CardFooter>
              <Button type="submit" className="w-full h-14 text-lg" disabled={!name || !email || !gender || isSubmitting}>
                {isSubmitting ? "Saving..." : "Complete Profile"}
              </Button>
            </CardFooter>
          </form>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex items-center p-2 bg-primary h-[65px] text-primary-foreground">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (step === 'phone') navigateTo('role-selection');
            else if (step === 'otp') setStep('phone');
            else if (step === 'details') setStep('otp');
          }}
          className="hover:bg-primary/90"
        >
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-xl font-bold ml-4">Rider Login</h1>
      </header>
      <div className="flex-grow flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-none shadow-none">
          {renderStep()}
        </Card>
      </div>
    </div>
  );
}
