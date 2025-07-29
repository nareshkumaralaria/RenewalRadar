'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Activity,
    Bell,
    Plus,
    Edit,
    Trash2,
    AlertTriangle,
    CheckCircle,
    Info,
    User,
    CreditCard,
    Eye,
    Clock
} from 'lucide-react';
import Link from 'next/link';

interface ActivityItem {
    id: string;
    type: 'subscription' | 'user' | 'system' | 'notification';
    action: 'create' | 'update' | 'delete' | 'login' | 'expire' | 'renew' | 'alert';
    title: string;
    description: string;
    timestamp: string;
    user?: {
        email: string;
        role: string;
    };
    metadata?: Record<string, unknown>;
}

interface Notification {
    id: string;
    type: 'info' | 'warning' | 'error' | 'success';
    title: string;
    message: string;
    timestamp: string;
    read: boolean;
    actionUrl?: string;
}

interface RecentActivityWidgetProps {
    className?: string;
    showNotifications?: boolean;
}

export function RecentActivityWidget({ className, showNotifications = true }: RecentActivityWidgetProps) {
    const [activities, setActivities] = useState<ActivityItem[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'activity' | 'notifications'>('activity');

    // Mock data - in real app, this would come from API
    useEffect(() => {
        const mockActivities: ActivityItem[] = [
            {
                id: '1',
                type: 'subscription',
                action: 'create',
                title: 'New subscription added',
                description: 'OpenAI API subscription created',
                timestamp: '2 hours ago',
                user: {
                    email: 'john@company.com',
                    role: 'developer'
                },
                metadata: {
                    subscriptionName: 'OpenAI API',
                    cost: 500
                }
            },
            {
                id: '2',
                type: 'subscription',
                action: 'update',
                title: 'Subscription updated',
                description: 'Stripe API plan changed to Pro',
                timestamp: '5 hours ago',
                user: {
                    email: 'admin@company.com',
                    role: 'admin'
                }
            },
            {
                id: '3',
                type: 'system',
                action: 'alert',
                title: 'Subscription expiring',
                description: 'Weather API expires in 3 days',
                timestamp: '1 day ago'
            },
            {
                id: '4',
                type: 'user',
                action: 'login',
                title: 'User login',
                description: 'New user logged in',
                timestamp: '1 day ago',
                user: {
                    email: 'jane@company.com',
                    role: 'developer'
                }
            },
            {
                id: '5',
                type: 'subscription',
                action: 'renew',
                title: 'Subscription renewed',
                description: 'SendGrid API automatically renewed',
                timestamp: '2 days ago'
            }
        ];

        const mockNotifications: Notification[] = [
            {
                id: '1',
                type: 'warning',
                title: 'Subscription Expiring Soon',
                message: 'Your OpenAI API subscription expires in 3 days',
                timestamp: '2 hours ago',
                read: false,
                actionUrl: '/dashboard/subscriptions'
            },
            {
                id: '2',
                type: 'info',
                title: 'New Feature Available',
                message: 'Cost analytics dashboard is now available',
                timestamp: '1 day ago',
                read: false,
                actionUrl: '/dashboard/analytics'
            },
            {
                id: '3',
                type: 'success',
                title: 'Payment Processed',
                message: 'Monthly subscription payment completed successfully',
                timestamp: '2 days ago',
                read: true
            },
            {
                id: '4',
                type: 'error',
                title: 'Payment Failed',
                message: 'Unable to process payment for Weather API',
                timestamp: '3 days ago',
                read: true,
                actionUrl: '/dashboard/subscriptions'
            }
        ];

        setTimeout(() => {
            setActivities(mockActivities);
            setNotifications(mockNotifications);
            setLoading(false);
        }, 1000);
    }, []);

    const getActivityIcon = (type: string, action: string) => {
        if (type === 'subscription') {
            switch (action) {
                case 'create': return <Plus className="h-4 w-4 text-green-500" />;
                case 'update': return <Edit className="h-4 w-4 text-blue-500" />;
                case 'delete': return <Trash2 className="h-4 w-4 text-red-500" />;
                case 'renew': return <CheckCircle className="h-4 w-4 text-green-500" />;
                default: return <CreditCard className="h-4 w-4 text-gray-500" />;
            }
        } else if (type === 'user') {
            return <User className="h-4 w-4 text-blue-500" />;
        } else if (type === 'system') {
            return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
        }
        return <Activity className="h-4 w-4 text-gray-500" />;
    };

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
            case 'error': return <AlertTriangle className="h-4 w-4 text-red-500" />;
            case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
            default: return <Info className="h-4 w-4 text-blue-500" />;
        }
    };

    const getNotificationBadgeColor = (type: string) => {
        switch (type) {
            case 'warning': return 'bg-yellow-100 text-yellow-800';
            case 'error': return 'bg-red-100 text-red-800';
            case 'success': return 'bg-green-100 text-green-800';
            default: return 'bg-blue-100 text-blue-800';
        }
    };

    const unreadCount = notifications.filter(n => !n.read).length;

    const renderActivityList = () => (
        <div className="space-y-4">
            {activities.slice(0, 6).map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-50 touch-manipulation">
                    <div className="flex-shrink-0 mt-0.5">
                        {getActivityIcon(activity.type, activity.action)}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-1 sm:space-y-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                                {activity.title}
                            </p>
                            <span className="text-xs text-gray-500 flex items-center flex-shrink-0">
                                <Clock className="h-3 w-3 mr-1" />
                                {activity.timestamp}
                            </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                            {activity.description}
                        </p>
                        {activity.user && (
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                <Badge variant="outline" className="text-xs truncate max-w-[120px]">
                                    {activity.user.email}
                                </Badge>
                                <Badge variant="secondary" className="text-xs">
                                    {activity.user.role}
                                </Badge>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );

    const renderNotificationsList = () => (
        <div className="space-y-3">
            {notifications.slice(0, 6).map((notification) => (
                <div
                    key={notification.id}
                    className={`p-3 rounded-lg border ${notification.read ? 'bg-gray-50' : 'bg-blue-50 border-blue-200'
                        }`}
                >
                    <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 mt-0.5">
                            {getNotificationIcon(notification.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-gray-900">
                                    {notification.title}
                                </p>
                                <div className="flex items-center space-x-2">
                                    {!notification.read && (
                                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                    )}
                                    <span className="text-xs text-gray-500">
                                        {notification.timestamp}
                                    </span>
                                </div>
                            </div>
                            <p className="text-sm text-gray-600 mt-1">
                                {notification.message}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                                <Badge className={`text-xs ${getNotificationBadgeColor(notification.type)}`}>
                                    {notification.type.toUpperCase()}
                                </Badge>
                                {notification.actionUrl && (
                                    <Link href={notification.actionUrl}>
                                        <Button variant="ghost" size="sm" className="text-xs">
                                            View Details
                                        </Button>
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    return (
        <Card className={className}>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center">
                            <Activity className="h-5 w-5 mr-2" />
                            Recent Activity
                        </CardTitle>
                        <CardDescription>
                            Latest system activities and notifications
                        </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                        {showNotifications && (
                            <div className="flex rounded-md border">
                                <Button
                                    variant={activeTab === 'activity' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveTab('activity')}
                                    className="rounded-r-none"
                                >
                                    Activity
                                </Button>
                                <Button
                                    variant={activeTab === 'notifications' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveTab('notifications')}
                                    className="rounded-l-none relative"
                                >
                                    <Bell className="h-4 w-4 mr-1" />
                                    Notifications
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                                            {unreadCount}
                                        </span>
                                    )}
                                </Button>
                            </div>
                        )}
                        <Link href={activeTab === 'activity' ? '/dashboard/audit' : '/dashboard/notifications'}>
                            <Button variant="outline" size="sm">
                                <Eye className="h-4 w-4 mr-2" />
                                View All
                            </Button>
                        </Link>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                    </div>
                ) : (
                    <>
                        {activeTab === 'activity' ? renderActivityList() : renderNotificationsList()}

                        {/* Summary */}
                        <div className="mt-4 pt-4 border-t border-gray-200">
                            <div className="flex items-center justify-between text-sm text-gray-600">
                                <span>
                                    {activeTab === 'activity'
                                        ? `${activities.length} activities in the last 7 days`
                                        : `${unreadCount} unread notifications`
                                    }
                                </span>
                                <span>Last updated: 5 minutes ago</span>
                            </div>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}