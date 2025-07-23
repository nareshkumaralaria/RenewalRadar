'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Calendar,
    Clock,
    AlertTriangle,
    Eye,
    ChevronLeft,
    ChevronRight
} from 'lucide-react';
import Link from 'next/link';

interface Renewal {
    id: string;
    name: string;
    provider: string;
    renewalDate: string;
    cost: number;
    daysUntil: number;
    status: 'upcoming' | 'due_soon' | 'overdue';
}

interface UpcomingRenewalsWidgetProps {
    className?: string;
}

export function UpcomingRenewalsWidget({ className }: UpcomingRenewalsWidgetProps) {
    const [renewals, setRenewals] = useState<Renewal[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

    // Mock data - in real app, this would come from API
    useEffect(() => {
        const mockRenewals: Renewal[] = [
            {
                id: '1',
                name: 'OpenAI API',
                provider: 'OpenAI',
                renewalDate: '2024-02-15',
                cost: 500.00,
                daysUntil: 3,
                status: 'due_soon'
            },
            {
                id: '2',
                name: 'Stripe API',
                provider: 'Stripe',
                renewalDate: '2024-02-20',
                cost: 299.00,
                daysUntil: 8,
                status: 'upcoming'
            },
            {
                id: '3',
                name: 'SendGrid API',
                provider: 'SendGrid',
                renewalDate: '2024-02-25',
                cost: 150.00,
                daysUntil: 13,
                status: 'upcoming'
            },
            {
                id: '4',
                name: 'Weather API',
                provider: 'WeatherAPI',
                renewalDate: '2024-02-10',
                cost: 75.00,
                daysUntil: -2,
                status: 'overdue'
            }
        ];

        setTimeout(() => {
            setRenewals(mockRenewals);
            setLoading(false);
        }, 1000);
    }, []);

    const getStatusBadge = (status: string, daysUntil: number) => {
        if (status === 'overdue') {
            return <Badge variant="destructive">Overdue</Badge>;
        } else if (daysUntil <= 7) {
            return <Badge className="bg-yellow-100 text-yellow-800">Due Soon</Badge>;
        } else {
            return <Badge variant="outline">Upcoming</Badge>;
        }
    };

    const getStatusIcon = (status: string) => {
        if (status === 'overdue') {
            return <AlertTriangle className="h-4 w-4 text-red-500" />;
        } else {
            return <Clock className="h-4 w-4 text-blue-500" />;
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const getDaysText = (daysUntil: number) => {
        if (daysUntil < 0) {
            return `${Math.abs(daysUntil)} days overdue`;
        } else if (daysUntil === 0) {
            return 'Due today';
        } else if (daysUntil === 1) {
            return 'Due tomorrow';
        } else {
            return `${daysUntil} days`;
        }
    };

    // Calendar view helpers
    const getDaysInMonth = (date: Date) => {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (date: Date) => {
        return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    };

    const navigateMonth = (direction: 'prev' | 'next') => {
        setCurrentDate(prev => {
            const newDate = new Date(prev);
            if (direction === 'prev') {
                newDate.setMonth(prev.getMonth() - 1);
            } else {
                newDate.setMonth(prev.getMonth() + 1);
            }
            return newDate;
        });
    };

    const renderCalendarView = () => {
        const daysInMonth = getDaysInMonth(currentDate);
        const firstDay = getFirstDayOfMonth(currentDate);
        const days = [];

        // Empty cells for days before the first day of the month
        for (let i = 0; i < firstDay; i++) {
            days.push(<div key={`empty-${i}`} className="h-8"></div>);
        }

        // Days of the month
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayRenewals = renewals.filter(r => r.renewalDate === dateStr);
            const hasRenewals = dayRenewals.length > 0;

            days.push(
                <div
                    key={day}
                    className={`h-8 flex items-center justify-center text-sm relative ${hasRenewals ? 'bg-blue-100 text-blue-800 font-medium rounded' : 'text-gray-700'
                        }`}
                >
                    {day}
                    {hasRenewals && (
                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></div>
                    )}
                </div>
            );
        }

        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="font-medium text-gray-900">
                        {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h3>
                    <div className="flex space-x-1">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigateMonth('prev')}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigateMonth('next')}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-7 gap-1">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="h-8 flex items-center justify-center text-xs font-medium text-gray-500">
                            {day}
                        </div>
                    ))}
                    {days}
                </div>
            </div>
        );
    };

    const renderListView = () => (
        <div className="space-y-3">
            {renewals.slice(0, 5).map((renewal) => (
                <div key={renewal.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border rounded-lg hover:bg-gray-50 space-y-2 sm:space-y-0">
                    <div className="flex items-center space-x-3 flex-1">
                        {getStatusIcon(renewal.status)}
                        <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-gray-900 truncate">{renewal.name}</h4>
                            <p className="text-sm text-gray-600 truncate">{renewal.provider}</p>
                            <div className="flex items-center space-x-2 mt-1 flex-wrap">
                                {getStatusBadge(renewal.status, renewal.daysUntil)}
                                <span className="text-xs text-gray-500">
                                    {getDaysText(renewal.daysUntil)}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="sm:text-right text-left flex justify-between sm:block">
                        <div>
                            <p className="font-medium text-gray-900">
                                ${renewal.cost.toFixed(2)}
                            </p>
                            <p className="text-xs text-gray-500">
                                {formatDate(renewal.renewalDate)}
                            </p>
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
                            <Calendar className="h-5 w-5 mr-2" />
                            Upcoming Renewals
                        </CardTitle>
                        <CardDescription>
                            Subscriptions renewing in the next 30 days
                        </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                        <div className="flex rounded-md border">
                            <Button
                                variant={viewMode === 'list' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => setViewMode('list')}
                                className="rounded-r-none"
                            >
                                List
                            </Button>
                            <Button
                                variant={viewMode === 'calendar' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => setViewMode('calendar')}
                                className="rounded-l-none"
                            >
                                Calendar
                            </Button>
                        </div>
                        <Link href="/dashboard/subscriptions">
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
                ) : renewals.length === 0 ? (
                    <div className="text-center py-8">
                        <Calendar className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">No upcoming renewals</h3>
                        <p className="text-gray-600">All your subscriptions are up to date!</p>
                    </div>
                ) : (
                    <>
                        {viewMode === 'list' ? renderListView() : renderCalendarView()}

                        {/* Summary */}
                        <div className="mt-4 pt-4 border-t border-gray-200">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">
                                    {renewals.filter(r => r.daysUntil <= 7).length} due within 7 days
                                </span>
                                <span className="font-medium text-gray-900">
                                    Total: ${renewals.reduce((sum, r) => sum + r.cost, 0).toFixed(2)}
                                </span>
                            </div>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}