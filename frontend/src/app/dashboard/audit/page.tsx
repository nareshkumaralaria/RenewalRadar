'use client';

import React from 'react';
import { AuditLogViewer } from '@/components/admin/AuditLogViewer';
import { useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export default function AuditPage() {
    const { user } = useAuth();

    return (
        <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
            <div className="container mx-auto py-6">
                <AuditLogViewer userRole={user?.role as 'super_admin' | 'admin' | 'developer'} />
            </div>
        </ProtectedRoute>
    );
}