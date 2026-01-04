'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Check, FileUp, Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/firebase';
import { setDoc, doc } from 'firebase/firestore';
import type { Screen } from '@/lib/types';

type CaptainDocumentsPageProps = {
  onDocumentsComplete: () => void;
  navigateTo: (screen: Screen) => void;
};

export default function CaptainDocumentsPage({ onDocumentsComplete, navigateTo }: CaptainDocumentsPageProps) {
  const [address, setAddress] = useState('');
  const [pan, setPan] = useState('');
  const [rcFile, setRcFile] = useState<File | null>(null);
  const [vehicleFile, setVehicleFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { toast } = useToast();
  const { firestore, user } = useFirebase();
  
  const allFieldsFilled = address && pan && rcFile && vehicleFile;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, setter: React.Dispatch<React.SetStateAction<File | null>>) => {
    if (e.target.files && e.target.files.length > 0) {
      setter(e.target.files[0]);
      toast({ title: `${e.target.files[0].name} selected` });
    }
  };

  const handleNext = async () => {
    if (!allFieldsFilled) {
      toast({ variant: 'destructive', title: "Missing Information", description: "Please fill all fields and upload documents." });
      return;
    }
    
    if (!firestore || !user) {
       toast({ variant: 'destructive', title: "Error", description: "Could not save data. Please try again." });
       return
    }

    setIsSubmitting(true);
    try {
        const captainProfileRef = doc(firestore, "captainProfiles", user.uid);
        
        // In a real app, you would upload files to Cloud Storage and get URLs.
        // Here, we'll just save dummy URLs.
        const documentData = {
           address: address,
           panNumber: pan,
           drivingLicenseImage: 'dummy_license_url',
           vehicleRcImage: 'dummy_rc_url',
           captainPhoto: 'dummy_photo_url',
           vehiclePhoto: 'dummy_vehicle_photo_url',
        };

        await setDoc(captainProfileRef, documentData, { merge: true });
        
        toast({ title: "Documents Saved!" });
        onDocumentsComplete();

    } catch (error: any) {
        toast({ variant: 'destructive', title: "Failed to save documents", description: error.message });
    } finally {
        setIsSubmitting(false);
    }
  };

  const FileUploadButton = ({ file, onChange, id, label }: { file: File | null, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void, id: string, label: string }) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input 
          id={id} 
          type="file" 
          className="hidden"
          onChange={onChange}
        />
        <Label htmlFor={id} className="flex-1 h-12 flex items-center justify-center border rounded-md cursor-pointer text-sm font-medium text-muted-foreground hover:bg-secondary">
          {file ? <Check className="h-5 w-5 text-green-500 mr-2" /> : <FileUp className="h-5 w-5 mr-2" />}
          <span className="truncate">{file ? file.name : `Upload ${label}`}</span>
        </Label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary/30 p-4">
       <Card className="w-full max-w-md shadow-2xl">
          <CardHeader className="relative items-center text-center pt-10">
            <Button variant="ghost" size="icon" onClick={() => navigateTo('captain-login')} className="absolute top-4 left-4">
                <ArrowLeft />
            </Button>
            <div className="p-2 border-2 border-primary rounded-full w-fit">
              <Shield className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="pt-2">Captain Documents</CardTitle>
            <CardDescription>Please provide your documents for verification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-6">
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" type="text" placeholder="Your current address" value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pan">PAN Card Number</Label>
              <Input id="pan" type="text" placeholder="ABCDE1234F" value={pan} onChange={(e) => setPan(e.target.value)} required />
            </div>
            <FileUploadButton file={rcFile} onChange={(e) => handleFileChange(e, setRcFile)} id="rc-upload" label="Vehicle RC" />
            <FileUploadButton file={vehicleFile} onChange={(e) => handleFileChange(e, setVehicleFile)} id="vehicle-upload" label="Vehicle Photo" />
          </CardContent>
          <CardFooter className="p-6">
            <Button className="w-full h-12 text-base" onClick={handleNext} disabled={!allFieldsFilled || isSubmitting}>
              {isSubmitting ? "Saving..." : "Next"}
            </Button>
          </CardFooter>
      </Card>
    </div>
  );
}
