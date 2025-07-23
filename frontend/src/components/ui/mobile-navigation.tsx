'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Home,
    CreditCard,
    BarChart3,
    FileText,
    Bell,
    Users,
    Shield,
    Plus,
    Search,
    Menu,
    X
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface MobileNavItem {
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    roles: string[];
}

interface MobileNavigationProps {
    userRole: string;
    unreadNotifications?: number;
    onSearchOpen?: () => void;
    onQuickActionOpen?: () => void;
}

const navItems: MobileNavItem[] = [
    {
        name: 'Dashboard',
        href: '/dashboard',
        icon: Home,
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
    }
];

const adminNavItems: MobileNavItem[] = [
    {
        name: 'Users',
        href: '/dashboard/admin',
        icon: Users,
        roles: ['super_admin']
    },
    {
        name: 'Audit',
        href: '/dashboard/audit',
        icon: Shield,
        roles: ['super_admin', 'admin']
    }
];

export function MobileNavigation({
    userRole,
    unreadNotifications = 0,
    onSearchOpen,
    onQuickActionOpen
}: MobileNavigationProps) {
    const pathname = usePathname();
    const [showMore, setShowMore] = useState(false);

    const filteredNavItems = navItems.filter(item =>
        item.roles.includes(userRole)
    );

    const filteredAdminItems = adminNavItems.filter(item =>
        item.roles.includes(userRole)
    );

    const allItems = [...filteredNavItems, ...filteredAdminItems];
    const primaryItems = allItems.slice(0, 4);
    const moreItems = allItems.slice(4);

    const isActive = (href: string) => pathname === href;

    return (
        <>
            {/* Bottom Navigation Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 md:hidden z-40">
                <div className="grid grid-cols-5 h-16">
                    {/* Primary navigation items */}
                    {primaryItems.map((item) => (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`flex flex-col items-center justify-center space-y-1 touch-manipulation ${isActive(item.href)
                                ? 'text-blue-600 bg-blue-50'
                                : 'text-gray-600 hover:text-gray-900 active:bg-gray-100'
                                }`}
                        >
                            <div className="relative">
                                <item.icon className="h-5 w-5" />
                                {item.name === 'Notifications' && unreadNotifications > 0 && (
                                    <span className="absolute -top-2 -right-2 h-4 w-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                                        {unreadNotifications > 9 ? '9+' : unreadNotifications}
                                    </span>
                                )}
                                {item.badge && item.name !== 'Notifications' && (
                                    <Badge className="absolute -top-2 -right-2 h-4 w-4 p-0 text-xs">
                                        {item.badge}
                                    </Badge>
                                )}
                            </div>
                            <span className="text-xs font-medium truncate w-full text-center">
                                {item.name}
                            </span>
                        </Link>
                    ))}

                    {/* More menu */}
                    <button
                        onClick={() => setShowMore(true)}
                        className="flex flex-col items-center justify-center space-y-1 text-gray-600 hover:text-gray-900 active:bg-gray-100 touch-manipulation"
                    >
                        <Menu className="h-5 w-5" />
                        <span className="text-xs font-medium">More</span>
                    </button>
                </div>
            </div>

            {/* Floating Action Button */}
            <div className="fixed bottom-20 right-4 md:hidden z-30">
                <Button
                    onClick={onQuickActionOpen}
                    className="h-14 w-14 rounded-full shadow-lg touch-manipulation"
                    size="sm"
                >
                    <Plus className="h-6 w-6" />
                </Button>
            </div>

            {/* More Menu Overlay */}
            {showMore && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 md:hidden">
                    <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-xl">
                        <div className="p-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-gray-900">More Options</h3>
                                <button
                                    onClick={() => setShowMore(false)}
                                    className="p-2 rounded-full hover:bg-gray-100 touch-manipulation"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            <div className="space-y-2">
                                {/* Additional navigation items */}
                                {moreItems.map((item) => (
                                    <Link
                                        key={item.name}
                                        href={item.href}
                                        onClick={() => setShowMore(false)}
                                        className={`flex items-center space-x-3 p-3 rounded-lg touch-manipulation ${isActive(item.href)
                                            ? 'bg-blue-50 text-blue-600'
                                            : 'hover:bg-gray-50 text-gray-700'
                                            }`}
                                    >
                                        <item.icon className="h-5 w-5" />
                                        <span className="font-medium">{item.name}</span>
                                        {item.badge && (
                                            <Badge variant="secondary" className="ml-auto">
                                                {item.badge}
                                            </Badge>
                                        )}
                                    </Link>
                                ))}

                                {/* Quick actions */}
                                <div className="pt-4 border-t border-gray-200">
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Quick Actions</h4>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => {
                                                onSearchOpen?.();
                                                setShowMore(false);
                                            }}
                                            className="flex items-center justify-center space-x-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 touch-manipulation"
                                        >
                                            <Search className="h-4 w-4" />
                                            <span className="text-sm font-medium">Search</span>
                                        </button>
                                        <Link
                                            href="/dashboard/subscriptions?action=add"
                                            onClick={() => setShowMore(false)}
                                            className="flex items-center justify-center space-x-2 p-3 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 touch-manipulation"
                                        >
                                            <Plus className="h-4 w-4" />
                                            <span className="text-sm font-medium">Add Sub</span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile Search Overlay */}
            <MobileSearchOverlay />
        </>
    );
}

function MobileSearchOverlay() {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // This would be triggered by the parent component
    React.useEffect(() => {
        const handleSearchOpen = () => setIsOpen(true);
        // In a real app, you'd listen for a custom event or use a context
        return () => { };
    }, []);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-white z-50 md:hidden">
            <div className="p-4">
                <div className="flex items-center space-x-4 mb-6">
                    <button
                        onClick={() => setIsOpen(false)}
                        className="p-2 rounded-full hover:bg-gray-100 touch-manipulation"
                    >
                        <X className="h-5 w-5" />
                    </button>
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search subscriptions, users, reports..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base"
                            autoFocus
                        />
                    </div>
                </div>

                {/* Search suggestions/results would go here */}
                <div className="space-y-4">
                    <div>
                        <h3 className="text-sm font-medium text-gray-500 mb-2">Recent Searches</h3>
                        <div className="space-y-2">
                            {['OpenAI API', 'Stripe subscriptions', 'Expired services'].map((term) => (
                                <button
                                    key={term}
                                    onClick={() => setSearchTerm(term)}
                                    className="flex items-center space-x-3 p-3 w-full text-left hover:bg-gray-50 rounded-lg touch-manipulation"
                                >
                                    <Search className="h-4 w-4 text-gray-400" />
                                    <span className="text-gray-700">{term}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}