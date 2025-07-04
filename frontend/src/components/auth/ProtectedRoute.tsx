'use client';

import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
    children: React.ReactNode;
    allowedRoles?: Array<'super_admin' | 'admin' | 'developer'>;
    redirectTo?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
    children,
    allowedRoles,
    redirectTo = '/login'
}) => {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading) {
            // If user is not authenticated, redirect to login
            if (!user) {
                router.push(redirectTo);
                return;
            }

            // If specific roles are required, check user role
            if (allowedRoles && allowedRoles.length > 0) {
                if (!allowedRoles.includes(user.role)) {
                    // Redirect to unauthorized page or dashboard based on role
                    router.push('/unauthorized');
                    return;
                }
            }
        }
    }, [user, loading, allowedRoles, router, redirectTo]);

    // Show loading spinner while checking authentication
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                    <p className="text-muted-foreground">Loading...</p>
                </div>
            </div>
        );
    }

    // If user is not authenticated, don't render children (redirect will happen)
    if (!user) {
        return null;
    }

    // If specific roles are required and user doesn't have permission, don't render
    if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
        return null;
    }

    // User is authenticated and has required permissions
    return <>{children}</>;
};

// Higher-order component version for easier use
export const withAuth = <P extends object>(
    Component: React.ComponentType<P>,
    allowedRoles?: Array<'super_admin' | 'admin' | 'developer'>
) => {
    const AuthenticatedComponent = (props: P) => {
        return (
            <ProtectedRoute allowedRoles={allowedRoles}>
                <Component {...props} />
            </ProtectedRoute>
        );
    };

    AuthenticatedComponent.displayName = `withAuth(${Component.displayName || Component.name})`;
    return AuthenticatedComponent;
};

// Specific role-based HOCs for convenience
export const withSuperAdminAuth = <P extends object>(Component: React.ComponentType<P>) =>
    withAuth(Component, ['super_admin']);

export const withAdminAuth = <P extends object>(Component: React.ComponentType<P>) =>
    withAuth(Component, ['super_admin', 'admin']);

export const withDeveloperAuth = <P extends object>(Component: React.ComponentType<P>) =>
    withAuth(Component, ['super_admin', 'admin', 'developer']);