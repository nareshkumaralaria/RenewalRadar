'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    CreditCard,
    DollarSign,
    TrendingUp,
    AlertTriangle,
    Users,
    BarChart3,
    Plus,
    Activity
} from 'lucide-react';
import Link from 'next/link';
import { UpcomingRenewalsWidget } from '@/components/dashboard/UpcomingRenewalsWidget';
import { CostOverviewWidget } from '@/components/dashboard/CostOverviewWidget';
import { RecentActivityWidget } from '@/components/dashboard/RecentActivityWidget';
import { SystemHealthWidget } from '@/components/dashboard/SystemHealthWidget';

function DashboardContent() {
    const { user } = useAuth();

    // Mock data - in real app, this would come from APIs
    const stats = {
        totalSubscriptions: 12,
        activeSubscriptions: 10,
        monthlyCost: 2450.00,
        expiringThisMonth: 3
    };



    const canViewAnalytics = ['super_admin', 'admin'].includes(user?.role || '');
    const canManageUsers = user?.role === 'super_admin';

    return (
        <ProtectedRoute>
            <div className="p-6 space-y-6">
                {/* Welcome Section */}
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        Welcome back, {user?.email?.split('@')[0]}!
                    </h1>
                    <p className="text-gray-600">
                        Here&apos;s what&apos;s happening with your API subscriptions today.
                    </p>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <CreditCard className="h-8 w-8 text-blue-600" />
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">Total Subscriptions</p>
                                    <p className="text-2xl font-bold text-gray-900">{stats.totalSubscriptions}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <TrendingUp className="h-8 w-8 text-green-600" />
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">Active</p>
                                    <p className="text-2xl font-bold text-gray-900">{stats.activeSubscriptions}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <DollarSign className="h-8 w-8 text-purple-600" />
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">Monthly Cost</p>
                                    <p className="text-2xl font-bold text-gray-900">
                                        ${stats.monthlyCost.toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <AlertTriangle className="h-8 w-8 text-yellow-600" />
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-gray-600">Expiring Soon</p>
                                    <p className="text-2xl font-bold text-gray-900">{stats.expiringThisMonth}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Main Dashboard Widgets */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    {/* Upcoming Renewals Widget */}
                    <UpcomingRenewalsWidget />

                    {/* Recent Activity Widget */}
                    <RecentActivityWidget />
                </div>

                {/* Cost Overview Widget */}
                {canViewAnalytics && (
                    <CostOverviewWidget />
                )}

                {/* System Health Widget */}
                {canViewAnalytics && (
                    <SystemHealthWidget />
                )}

                {/* Quick Actions */}
                <Card>
                    <CardHeader>
                        <CardTitle>Quick Actions</CardTitle>
                        <CardDescription>
                            Common tasks and shortcuts
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <Link href="/dashboard/subscriptions?action=add">
                                <Button className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                                    <Plus className="h-6 w-6" />
                                    <span>Add Subscription</span>
                                </Button>
                            </Link>

                            {canViewAnalytics && (
                                <Link href="/dashboard/analytics">
                                    <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                                        <BarChart3 className="h-6 w-6" />
                                        <span>View Analytics</span>
                                    </Button>
                                </Link>
                            )}

                            {canViewAnalytics && (
                                <Link href="/dashboard/reports">
                                    <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                                        <Activity className="h-6 w-6" />
                                        <span>Generate Report</span>
                                    </Button>
                                </Link>
                            )}

                            {canManageUsers && (
                                <Link href="/dashboard/admin">
                                    <Button variant="outline" className="w-full h-20 flex flex-col items-center justify-center space-y-2">
                                        <Users className="h-6 w-6" />
                                        <span>Manage Users</span>
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </ProtectedRoute>
    );
}

export default function DashboardPage() {
    return <DashboardContent />;
}