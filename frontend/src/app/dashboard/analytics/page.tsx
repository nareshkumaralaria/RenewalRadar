'use client';

import React from 'react';
import { CostAnalyticsDashboard } from '@/components/analytics/CostAnalyticsDashboard';
import { useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export default function AnalyticsPage() {
    const { user } = useAuth();

    return (
        <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
            <div className="container mx-auto py-6">
                <CostAnalyticsDashboard userRole={user?.role as 'super_admin' | 'admin' | 'developer'} />
            </div>
        </ProtectedRoute>
    );
}