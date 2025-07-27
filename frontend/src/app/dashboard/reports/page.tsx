'use client';

import React from 'react';
import { ReportGenerator } from '@/components/reports/ReportGenerator';
import { useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export default function ReportsPage() {
    const { user } = useAuth();

    return (
        <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
            <div className="container mx-auto py-6">
                <ReportGenerator userRole={user?.role as 'super_admin' | 'admin' | 'developer'} />
            </div>
        </ProtectedRoute>
    );
}