'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ChevronRight, Tag, Wallet } from 'lucide-react';
import type { Service, Screen } from '@/lib/types';
import VehicleIcon from './VehicleIcon';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet"
import { Separator } from '../ui/separator';
import { RadioGroup, RadioGroupItem } from '../ui/radio-group';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import { useState } from 'react';
import Image from 'next/image';

type BookingSheetProps = {
  pickup: string;
  destination: string;
  selectedService: Service['id'];
  onServiceSelect: (serviceId: Service['id']) => void;
  onBack: () => void;
  onBook: (service: Service['id']) => void;
  navigateTo: (screen: Screen) => void;
};

const serviceOptions: Service[] = [
  { id: 'Bike', name: 'Bike', description: 'Quickest way to travel', eta: 5, fare: 75 },
  { id: 'Auto', name: 'Auto', description: 'Economical & spacious', eta: 7, fare: 120 },
  { id: 'Cab', name: 'Cab', description: 'Comfortable & private', eta: 8, fare: 180 },
];

const paymentMethods = [
    { id: 'cash', name: 'Cash' },
    { id: 'wallet', name: 'RIDER APP Wallet', balance: 150 },
    { id: 'gpay', name: 'GPay' },
];

const offers = [
    { code: 'WELCOME50', description: 'Get 50% off up to ₹100 on your first ride.' },
    { code: 'AUTO30', description: 'Flat ₹30 off on Auto rides.' },
    { code: 'TRYNEW', description: '20% off on your first Cab ride.' },
    { code: 'EARLY', description: 'Save ₹15 on rides before 10 AM.' },
];

export default function BookingSheet({ pickup, destination, selectedService, onServiceSelect, onBack, onBook, navigateTo }: BookingSheetProps) {
  const [selectedPayment, setSelectedPayment] = useState('cash');
  const [appliedOffer, setAppliedOffer] = useState<string | null>(null);

  const selectedFare = serviceOptions.find(s => s.id === selectedService)?.fare;
  const paymentMethodName = paymentMethods.find(p => p.id === selectedPayment)?.name || 'Cash';

  return (
    <div className="absolute bottom-0 left-0 right-0 z-30">
        <Card className="rounded-t-2xl rounded-b-none shadow-2xl bg-background">
            <CardContent className="p-4 space-y-4">
                <div className="flex items-center">
                    <Button variant="ghost" size="icon" onClick={onBack} className="mr-2">
                        <ArrowLeft />
                    </Button>
                    <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-green-500 ring-2 ring-green-500/30"></div>
                            <p className="font-medium text-sm">{pickup}</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-500/30"></div>
                            <p className="font-medium text-sm">{destination}</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    {serviceOptions.map(service => (
                        <Card
                            key={service.id}
                            className={`flex items-center p-3 gap-4 cursor-pointer transition-all border-2 ${selectedService === service.id ? 'border-primary bg-primary/5' : 'border-transparent' }`}
                            onClick={() => onServiceSelect(service.id)}
                        >
                            <VehicleIcon service={service.id} className="h-10 w-10 p-1" />
                            <div className="flex-1">
                                <h3 className="font-bold">{service.name}</h3>
                                <p className="text-xs text-muted-foreground">{service.description}, ~{service.eta} min</p>
                            </div>
                            <p className="font-bold text-base">₹{service.fare}</p>
                        </Card>
                    ))}
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-2">
                    {/* Payment Method Sheet */}
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="outline" className="h-11 justify-between text-left font-normal">
                                <div className="flex items-center gap-2">
                                    <Wallet className="h-4 w-4" />
                                    <span className="truncate">{paymentMethodName}</span>
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="bottom" className="rounded-t-2xl">
                            <SheetHeader>
                                <SheetTitle>Select a payment method</SheetTitle>
                            </SheetHeader>
                            <div className="py-4">
                                <RadioGroup value={selectedPayment} onValueChange={setSelectedPayment} className="space-y-3">
                                    {paymentMethods.map(method => (
                                        <Label key={method.id} htmlFor={method.id} className="flex items-center p-4 border rounded-md cursor-pointer has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary">
                                            <RadioGroupItem value={method.id} id={method.id} />
                                            <span className="ml-4 font-medium">{method.name}</span>
                                            {method.balance !== undefined && <span className="ml-auto text-sm text-muted-foreground">₹{method.balance}</span>}
                                        </Label>
                                    ))}
                                </RadioGroup>
                                <SheetClose asChild>
                                    <Button className="w-full mt-6 h-12">Confirm</Button>
                                </SheetClose>
                            </div>
                        </SheetContent>
                    </Sheet>

                    {/* Offers Sheet */}
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="outline" className="h-11 border-dashed border-primary/50 text-primary bg-primary/5 hover:bg-primary/10">
                                <Tag className="mr-2 h-4 w-4" />
                                <span className="font-medium truncate">{appliedOffer ? appliedOffer : 'Offers'}</span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="bottom" className="rounded-t-2xl">
                            <SheetHeader>
                                <SheetTitle>Apply Coupon</SheetTitle>
                            </SheetHeader>
                            <div className="py-4 space-y-4">
                                <div className="flex gap-2">
                                    <Input placeholder="Enter coupon code" className="h-12"/>
                                    <Button className="h-12">Apply</Button>
                                </div>
                                <Separator/>
                                <div className="space-y-3">
                                    {offers.map(offer => (
                                        <Card key={offer.code} className="p-4 border-dashed hover:border-primary transition-colors cursor-pointer" onClick={() => setAppliedOffer(offer.code)}>
                                            <div className="flex justify-between items-center">
                                                <div>
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider">{offer.code}</span>
                                                    </div>
                                                    <p className="text-sm text-foreground/80">{offer.description}</p>
                                                </div>
                                                <SheetClose asChild>
                                                    <Button variant="ghost" size="sm" className="text-primary font-bold hover:text-primary hover:bg-primary/10">
                                                        APPLY
                                                    </Button>
                                                </SheetClose>
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>

                <Button className="w-full h-12 text-base shadow-lg shadow-primary/20" onClick={() => onBook(selectedService)}>
                    Book {selectedService} (₹{selectedFare})
                </Button>
            </CardContent>
        </Card>
    </div>
  );
}
