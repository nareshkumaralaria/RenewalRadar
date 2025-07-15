'use client';

import React from 'react';
import { NotificationDashboard } from '@/components/notifications/NotificationDashboard';
import { useAuth } from '@/hooks/useAuth';
import { Loader } from '@/components/ui/loader';

export default function NotificationsPage() {
    const { user, loading } = useAuth();

    if (loading) {
        return <Loader />;
    }

    if (!user) {
        return <div>Please log in to access this page.</div>;
    }

    return (
        <div className="container mx-auto py-6">
            <NotificationDashboard userRole={user.role as 'super_admin' | 'admin' | 'developer'} />
        </div>
    );
}