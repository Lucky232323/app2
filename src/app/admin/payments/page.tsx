
'use client';
import type { User, Screen, Ride } from '@/lib/types';
import AdminLayout from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

type AdminPaymentsPageProps = {
  user: User | null;
  onLogout: () => void;
  navigateTo: (screen: Screen) => void;
  currentScreen: Screen;
};

// Dummy data for payments
const dummyPayments: any[] = [
  {
    id: 'ride001',
    riderName: 'Alice Johnson',
    captainName: 'Bob Williams',
    paymentMethod: 'Wallet',
    status: 'PAID',
    estimatedFare: 150.00,
    createdAt: new Date(),
  },
  {
    id: 'ride002',
    riderName: 'Charlie Brown',
    captainName: 'David Miller',
    paymentMethod: 'Cash',
    status: 'ENDED', // Represents due payment
    estimatedFare: 220.50,
    createdAt: new Date(new Date().getTime() - 2 * 60 * 60 * 1000), // 2 hours ago
  },
  {
    id: 'ride003',
    riderName: 'Eve Davis',
    captainName: 'Frank White',
    paymentMethod: 'GPay',
    status: 'PAID',
    estimatedFare: 85.75,
    createdAt: new Date(new Date().getTime() - 24 * 60 * 60 * 1000), // 1 day ago
  },
   {
    id: 'ride004',
    riderName: 'Grace Taylor',
    captainName: 'Heidi Clark',
    paymentMethod: 'Cash',
    status: 'PAID',
    estimatedFare: 310.00,
    createdAt: new Date(new Date().getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
  },
];


export default function AdminPaymentsPage({ user, onLogout, navigateTo, currentScreen }: AdminPaymentsPageProps) {
  const getStatusVariant = (status?: string) => {
    switch (status) {
      case 'PAID':
        return 'default';
      case 'ENDED': // Payment due
        return 'secondary';
      default:
        return 'outline';
    }
  };
  
   const getStatusClass = (status?: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-green-100 text-green-800';
      case 'ENDED': // Payment due
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };


  return (
    <AdminLayout user={user} onLogout={onLogout} navigateTo={navigateTo} currentScreen={currentScreen}>
      <div className="p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle>Payment Monitoring</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rider</TableHead>
                  <TableHead>Captain</TableHead>
                  <TableHead>Payment Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Fare</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dummyPayments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="font-medium">{payment.riderName}</TableCell>
                    <TableCell>{payment.captainName}</TableCell>
                    <TableCell>{payment.paymentMethod}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(payment.status)} className={getStatusClass(payment.status)}>
                        {payment.status === 'ENDED' ? 'Payment Due' : payment.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                        {format(payment.createdAt, 'PPpp')}
                    </TableCell>
                    <TableCell className="text-right">₹{payment.estimatedFare.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                {dummyPayments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                      No payment data found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
