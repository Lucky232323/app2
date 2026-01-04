
'use client';
import type { User, Screen } from '@/lib/types';
import AdminLayout from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type AdminOffersPageProps = {
  user: User | null;
  onLogout: () => void;
  navigateTo: (screen: Screen) => void;
  currentScreen: Screen;
};

export default function AdminOffersPage({ user, onLogout, navigateTo, currentScreen }: AdminOffersPageProps) {
  return (
    <AdminLayout user={user} onLogout={onLogout} navigateTo={navigateTo} currentScreen={currentScreen}>
      <div className="p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle>Offers & Promos</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Offers and promos management interface will be here.</p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
