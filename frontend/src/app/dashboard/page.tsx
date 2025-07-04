'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { LogOut, User, Shield, Settings } from 'lucide-react';

function DashboardContent() {
    const { user, logout } = useAuth();

    const handleLogout = () => {
        logout();
    };

    const getRoleBadgeVariant = (role: string) => {
        switch (role) {
            case 'super_admin':
                return 'destructive';
            case 'admin':
                return 'default';
            case 'developer':
                return 'secondary';
            default:
                return 'outline';
        }
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case 'super_admin':
                return <Shield className="h-4 w-4" />;
            case 'admin':
                return <Settings className="h-4 w-4" />;
            case 'developer':
                return <User className="h-4 w-4" />;
            default:
                return <User className="h-4 w-4" />;
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="bg-white shadow">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center py-6">
                        <div className="flex items-center">
                            <h1 className="text-2xl font-bold text-gray-900">
                                API Subscription Manager
                            </h1>
                        </div>
                        <div className="flex items-center space-x-4">
                            <div className="flex items-center space-x-2">
                                {getRoleIcon(user?.role || '')}
                                <Badge variant={getRoleBadgeVariant(user?.role || '')}>
                                    {user?.role?.replace('_', ' ').toUpperCase()}
                                </Badge>
                            </div>
                            <span className="text-sm text-gray-700">{user?.email}</span>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleLogout}
                                className="flex items-center space-x-2"
                            >
                                <LogOut className="h-4 w-4" />
                                <span>Logout</span>
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
                <div className="px-4 py-6 sm:px-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <Card>
                            <CardHeader>
                                <CardTitle>Welcome Back!</CardTitle>
                                <CardDescription>
                                    You&apos;re successfully logged in to the API Subscription Manager
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <p className="text-sm">
                                        <strong>Email:</strong> {user?.email}
                                    </p>
                                    <p className="text-sm">
                                        <strong>Role:</strong> {user?.role?.replace('_', ' ').toUpperCase()}
                                    </p>
                                    <p className="text-sm">
                                        <strong>Status:</strong> {user?.isActive ? 'Active' : 'Inactive'}
                                    </p>
                                    <p className="text-sm">
                                        <strong>Email Verified:</strong> {user?.emailVerified ? 'Yes' : 'No'}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>API Subscriptions</CardTitle>
                                <CardDescription>
                                    Manage your third-party API subscriptions
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">
                                    Coming soon - API subscription management features will be available here.
                                </p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Cost Analytics</CardTitle>
                                <CardDescription>
                                    Track and analyze API costs
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">
                                    Coming soon - Cost analysis and reporting features will be available here.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function DashboardPage() {
    return (
        <ProtectedRoute>
            <DashboardContent />
        </ProtectedRoute>
    );
}