
'use client';
import type { User, Screen } from '@/lib/types';
import AdminLayout from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type AdminRatingsPageProps = {
  user: User | null;
  onLogout: () => void;
  navigateTo: (screen: Screen) => void;
  currentScreen: Screen;
};

export default function AdminRatingsPage({ user, onLogout, navigateTo, currentScreen }: AdminRatingsPageProps) {
  return (
    <AdminLayout user={user} onLogout={onLogout} navigateTo={navigateTo} currentScreen={currentScreen}>
      <div className="p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle>Ratings & Complaints</CardTitle>
          </CardHeader>
          <CardContent>
            <p>Ratings and complaints management interface will be here.</p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
