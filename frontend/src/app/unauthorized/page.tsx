'use client';

import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function UnauthorizedPage() {
    const { user, logout } = useAuth();
    const router = useRouter();

    const handleGoBack = () => {
        router.back();
    };

    const handleGoToDashboard = () => {
        router.push('/dashboard');
    };

    const handleLogout = () => {
        logout();
        router.push('/login');
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                        <AlertTriangle className="h-6 w-6 text-red-600" />
                    </div>
                    <CardTitle className="text-2xl font-bold text-gray-900">
                        Access Denied
                    </CardTitle>
                    <CardDescription>
                        You don&apos;t have permission to access this resource.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {user && (
                        <div className="bg-gray-50 rounded-lg p-4">
                            <p className="text-sm text-gray-600">
                                <strong>Current Role:</strong> {user.role.replace('_', ' ').toUpperCase()}
                            </p>
                            <p className="text-sm text-gray-600">
                                <strong>Email:</strong> {user.email}
                            </p>
                        </div>
                    )}

                    <p className="text-sm text-gray-600 text-center">
                        This page requires higher privileges than your current role allows.
                        Please contact your administrator if you believe this is an error.
                    </p>

                    <div className="flex flex-col space-y-2">
                        <Button onClick={handleGoBack} variant="outline" className="w-full">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Go Back
                        </Button>

                        {user && (
                            <Button onClick={handleGoToDashboard} className="w-full">
                                Go to Dashboard
                            </Button>
                        )}

                        <Button onClick={handleLogout} variant="outline" className="w-full">
                            Logout
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}