'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Screen, User } from '@/lib/types';
import type { User as FirebaseUser } from 'firebase/auth';

type AdminLoginPageProps = {
  navigateTo: (screen: Screen) => void;
  onLoginSuccess: (user: User, firebaseUser: FirebaseUser) => void;
};

export default function AdminLoginPage({ navigateTo, onLoginSuccess }: AdminLoginPageProps) {
  const [email, setEmail] = useState('rider12@GMAIL.COM');
  const [password, setPassword] = useState('1212');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Dummy login without Firebase
    if (email === 'rider12@GMAIL.COM' && password === '1212') {
      toast({
        title: "Login Successful",
        description: "Redirecting to the admin dashboard...",
      });
      
      const dummyAppUser: User = { name: 'Admin User', email: email, phone: '' };
      // Create a mock FirebaseUser object since the rest of the app might expect it
      const dummyFirebaseUser = {
        uid: 'dummy-admin-uid',
        email: email,
        emailVerified: true,
        isAnonymous: false,
        providerData: [],
        // Add other properties with dummy values as needed by your app's types
      } as unknown as FirebaseUser;

      onLoginSuccess(dummyAppUser, dummyFirebaseUser);

    } else {
       toast({
          variant: 'destructive',
          title: 'Login Failed',
          description: "Invalid email or password.",
      });
    }

    setIsSubmitting(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
      <Card className="w-full max-w-sm shadow-2xl">
        <form onSubmit={handleAdminLogin}>
          <CardHeader className="relative items-center text-center pt-10">
            <Button variant="ghost" size="icon" onClick={() => navigateTo('role-selection')} className="absolute top-4 left-4">
                <ArrowLeft />
            </Button>
            <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full w-fit">
              <LayoutDashboard className="h-8 w-8 text-blue-600 dark:text-blue-400" />
            </div>
            <CardTitle className="pt-2 text-2xl">Admin Login</CardTitle>
            <CardDescription>Access the management dashboard</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-6 pb-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-4 p-6">
            <Button type="submit" className="w-full h-12 text-base bg-blue-600 hover:bg-blue-700 text-white" disabled={isSubmitting}>
              {isSubmitting ? 'Logging in...' : 'Login'}
            </Button>
            <Button variant="link" className="text-sm text-blue-600 dark:text-blue-400">
              Forgot Password?
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
