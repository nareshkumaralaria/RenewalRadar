'use client';

import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

import {
    LayoutDashboard,
    CreditCard,
    BarChart3,
    FileText,
    Users,
    Bell,
    Settings,
    LogOut,
    Menu,
    X,
    Shield,
    User,
    Plus,
    Search,
    AlertTriangle,
    CheckCircle,
    Info
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface DashboardLayoutProps {
    children: React.ReactNode;
}

interface MenuItem {
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: string[];
    badge?: string;
}

interface QuickAction {
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: string[];
    color: string;
}

interface Notification {
    id: string;
    type: 'info' | 'warning' | 'error' | 'success';
    title: string;
    message: string;
    timestamp: string;
    read: boolean;
}

const menuItems: MenuItem[] = [
    {
        name: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['super_admin', 'admin', 'developer']
    },
    {
        name: 'Subscriptions',
        href: '/dashboard/subscriptions',
        icon: CreditCard,
        roles: ['super_admin', 'admin', 'developer']
    },
    {
        name: 'Analytics',
        href: '/dashboard/analytics',
        icon: BarChart3,
        roles: ['super_admin', 'admin']
    },
    {
        name: 'Reports',
        href: '/dashboard/reports',
        icon: FileText,
        roles: ['super_admin', 'admin']
    },
    {
        name: 'Notifications',
        href: '/dashboard/notifications',
        icon: Bell,
        roles: ['super_admin', 'admin', 'developer']
    },
    {
        name: 'User Management',
        href: '/dashboard/admin',
        icon: Users,
        roles: ['super_admin']
    },
    {
        name: 'Audit Logs',
        href: '/dashboard/audit',
        icon: Shield,
        roles: ['super_admin', 'admin']
    }
];

const quickActions: QuickAction[] = [
    {
        name: 'Add Subscription',
        href: '/dashboard/subscriptions?action=add',
        icon: Plus,
        roles: ['super_admin', 'admin', 'developer'],
        color: 'bg-blue-500 hover:bg-blue-600'
    },
    {
        name: 'View Analytics',
        href: '/dashboard/analytics',
        icon: BarChart3,
        roles: ['super_admin', 'admin'],
        color: 'bg-green-500 hover:bg-green-600'
    },
    {
        name: 'Generate Report',
        href: '/dashboard/reports?action=generate',
        icon: FileText,
        roles: ['super_admin', 'admin'],
        color: 'bg-purple-500 hover:bg-purple-600'
    }
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
    const { user, logout } = useAuth();
    const pathname = usePathname();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);

    // Mock notifications - in real app, these would come from an API
    const [notifications] = useState<Notification[]>([
        {
            id: '1',
            type: 'warning',
            title: 'Subscription Expiring Soon',
            message: 'Your OpenAI API subscription expires in 3 days',
            timestamp: '2 hours ago',
            read: false
        },
        {
            id: '2',
            type: 'info',
            title: 'New Feature Available',
            message: 'Cost analytics dashboard is now available',
            timestamp: '1 day ago',
            read: false
        },
        {
            id: '3',
            type: 'success',
            title: 'Payment Processed',
            message: 'Monthly subscription payment completed successfully',
            timestamp: '2 days ago',
            read: true
        }
    ]);

    const unreadCount = notifications.filter(n => !n.read).length;

    const getRoleBadgeColor = (role: string) => {
        switch (role) {
            case 'super_admin': return 'bg-red-100 text-red-800';
            case 'admin': return 'bg-blue-100 text-blue-800';
            case 'developer': return 'bg-green-100 text-green-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case 'super_admin': return <Shield className="h-4 w-4" />;
            case 'admin': return <Settings className="h-4 w-4" />;
            case 'developer': return <User className="h-4 w-4" />;
            default: return <User className="h-4 w-4" />;
        }
    };

    const getNotificationIcon = (type: string) => {
        switch (type) {
            case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
            case 'error': return <X className="h-4 w-4 text-red-500" />;
            case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
            default: return <Info className="h-4 w-4 text-blue-500" />;
        }
    };

    const filteredMenuItems = menuItems.filter(item =>
        item.roles.includes(user?.role || '')
    );

    const filteredQuickActions = quickActions.filter(action =>
        action.roles.includes(user?.role || '')
    );

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Mobile sidebar backdrop */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                }`}>
                <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
                    <h1 className="text-lg font-semibold text-gray-900">
                        API Manager
                    </h1>
                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* User info */}
                <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-3">
                        <div className="flex-shrink-0">
                            {getRoleIcon(user?.role || '')}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                                {user?.email}
                            </p>
                            <Badge className={`text-xs ${getRoleBadgeColor(user?.role || '')}`}>
                                {user?.role?.replace('_', ' ').toUpperCase()}
                            </Badge>
                        </div>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="mt-4 px-2">
                    <div className="space-y-1">
                        {filteredMenuItems.map((item) => {
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    className={`group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors ${isActive
                                        ? 'bg-blue-100 text-blue-700'
                                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                        }`}
                                    onClick={() => setSidebarOpen(false)}
                                >
                                    <item.icon
                                        className={`mr-3 h-5 w-5 ${isActive ? 'text-blue-500' : 'text-gray-400 group-hover:text-gray-500'
                                            }`}
                                    />
                                    {item.name}
                                    {item.badge && (
                                        <Badge variant="secondary" className="ml-auto">
                                            {item.badge}
                                        </Badge>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                </nav>

                {/* Quick Actions */}
                {filteredQuickActions.length > 0 && (
                    <div className="mt-8 px-4">
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                            Quick Actions
                        </h3>
                        <div className="mt-3 space-y-2">
                            {filteredQuickActions.map((action) => (
                                <Link
                                    key={action.name}
                                    href={action.href}
                                    className={`flex items-center px-3 py-2 text-sm font-medium text-white rounded-md transition-colors ${action.color}`}
                                    onClick={() => setSidebarOpen(false)}
                                >
                                    <action.icon className="mr-2 h-4 w-4" />
                                    {action.name}
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Main content */}
            <div className="lg:pl-64">
                {/* Top navigation */}
                <div className="sticky top-0 z-40 bg-white shadow-sm border-b border-gray-200">
                    <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center">
                            <button
                                onClick={() => setSidebarOpen(true)}
                                className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100"
                            >
                                <Menu className="h-5 w-5" />
                            </button>

                            {/* Search bar */}
                            <div className="hidden md:block ml-4">
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <Search className="h-4 w-4 text-gray-400" />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Search subscriptions..."
                                        className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center space-x-4">
                            {/* Notifications */}
                            <div className="relative">
                                <button
                                    onClick={() => setNotificationsOpen(!notificationsOpen)}
                                    className="p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 relative"
                                >
                                    <Bell className="h-5 w-5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                                            {unreadCount}
                                        </span>
                                    )}
                                </button>

                                {/* Notifications dropdown */}
                                {notificationsOpen && (
                                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-50">
                                        <div className="p-4">
                                            <h3 className="text-lg font-medium text-gray-900">Notifications</h3>
                                            <div className="mt-4 space-y-3 max-h-64 overflow-y-auto">
                                                {notifications.map((notification) => (
                                                    <div
                                                        key={notification.id}
                                                        className={`p-3 rounded-lg border ${notification.read ? 'bg-gray-50' : 'bg-blue-50 border-blue-200'
                                                            }`}
                                                    >
                                                        <div className="flex items-start space-x-3">
                                                            {getNotificationIcon(notification.type)}
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-sm font-medium text-gray-900">
                                                                    {notification.title}
                                                                </p>
                                                                <p className="text-sm text-gray-600 mt-1">
                                                                    {notification.message}
                                                                </p>
                                                                <p className="text-xs text-gray-400 mt-1">
                                                                    {notification.timestamp}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-4 pt-3 border-t border-gray-200">
                                                <Link
                                                    href="/dashboard/notifications"
                                                    className="text-sm text-blue-600 hover:text-blue-500"
                                                    onClick={() => setNotificationsOpen(false)}
                                                >
                                                    View all notifications →
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Logout button */}
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={logout}
                                className="flex items-center space-x-2"
                            >
                                <LogOut className="h-4 w-4" />
                                <span className="hidden sm:inline">Logout</span>
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Page content */}
                <main className="flex-1">
                    {children}
                </main>
            </div>

            {/* Click outside to close notifications */}
            {notificationsOpen && (
                <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotificationsOpen(false)}
                />
            )}
        </div>
    );
}