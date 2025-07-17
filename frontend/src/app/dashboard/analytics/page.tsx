'use client';

import React from 'react';
import { CostAnalyticsDashboard } from '@/components/analytics/CostAnalyticsDashboard';
import { useAuth } from '@/hooks/useAuth';
import { Loader } from '@/components/ui/loader';

export default function AnalyticsPage() {
    const { user, loading } = useAuth();

    if (loading) {
        return <Loader />;
    }

    if (!user) {
        return <div>Please log in to access this page.</div>;
    }

    return (
        <div className="container mx-auto py-6">
            <CostAnalyticsDashboard userRole={user.role as 'super_admin' | 'admin' | 'developer'} />
        </div>
    );
}