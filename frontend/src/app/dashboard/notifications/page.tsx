'use client';

import React from 'react';
import { NotificationDashboard } from '@/components/notifications/NotificationDashboard';
import { useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export default function NotificationsPage() {
    const { user } = useAuth();

    return (
        <ProtectedRoute allowedRoles={['super_admin', 'admin', 'developer']}>
            <div className="container mx-auto py-6">
                <NotificationDashboard userRole={user?.role as 'super_admin' | 'admin' | 'developer'} />
            </div>
        </ProtectedRoute>
    );
}