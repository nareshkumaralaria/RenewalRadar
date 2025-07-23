'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    BarChart3,
    Eye,
    Calendar,
    ArrowUpRight,
    ArrowDownRight
} from 'lucide-react';
import Link from 'next/link';

interface CostData {
    currentMonth: number;
    previousMonth: number;
    yearToDate: number;
    projected: number;
    breakdown: {
        provider: string;
        amount: number;
        percentage: number;
        trend: 'up' | 'down' | 'stable';
    }[];
    monthlyTrend: {
        month: string;
        amount: number;
    }[];
}

interface CostOverviewWidgetProps {
    className?: string;
}

export function CostOverviewWidget({ className }: CostOverviewWidgetProps) {
    const [costData, setCostData] = useState<CostData | null>(null);
    const [loading, setLoading] = useState(true);
    const [timeframe, setTimeframe] = useState<'month' | 'quarter' | 'year'>('month');

    // Mock data - in real app, this would come from API
    useEffect(() => {
        const mockCostData: CostData = {
            currentMonth: 2450.00,
            previousMonth: 2180.00,
            yearToDate: 18750.00,
            projected: 29400.00,
            breakdown: [
                {
                    provider: 'OpenAI',
                    amount: 850.00,
                    percentage: 34.7,
                    trend: 'up'
                },
                {
                    provider: 'Stripe',
                    amount: 650.00,
                    percentage: 26.5,
                    trend: 'stable'
                },
                {
                    provider: 'AWS',
                    amount: 420.00,
                    percentage: 17.1,
                    trend: 'down'
                },
                {
                    provider: 'SendGrid',
                    amount: 280.00,
                    percentage: 11.4,
                    trend: 'up'
                },
                {
                    provider: 'Others',
                    amount: 250.00,
                    percentage: 10.2,
                    trend: 'stable'
                }
            ],
            monthlyTrend: [
                { month: 'Aug', amount: 1950 },
                { month: 'Sep', amount: 2100 },
                { month: 'Oct', amount: 2180 },
                { month: 'Nov', amount: 2350 },
                { month: 'Dec', amount: 2450 },
                { month: 'Jan', amount: 2600 }
            ]
        };

        setTimeout(() => {
            setCostData(mockCostData);
            setLoading(false);
        }, 1000);
    }, [timeframe]);

    const calculatePercentageChange = (current: number, previous: number) => {
        return ((current - previous) / previous) * 100;
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
        switch (trend) {
            case 'up':
                return <ArrowUpRight className="h-3 w-3 text-red-500" />;
            case 'down':
                return <ArrowDownRight className="h-3 w-3 text-green-500" />;
            default:
                return <div className="h-3 w-3 bg-gray-400 rounded-full" />;
        }
    };



    if (loading) {
        return (
            <Card className={className}>
                <CardContent className="pt-6">
                    <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (!costData) {
        return (
            <Card className={className}>
                <CardContent className="pt-6">
                    <div className="text-center py-8">
                        <DollarSign className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                        <p className="text-gray-600">No cost data available</p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    const monthlyChange = calculatePercentageChange(costData.currentMonth, costData.previousMonth);
    const isIncreasing = monthlyChange > 0;

    return (
        <Card className={className}>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center">
                            <DollarSign className="h-5 w-5 mr-2" />
                            Cost Overview
                        </CardTitle>
                        <CardDescription>
                            Monthly spending and trends
                        </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                        <div className="flex rounded-md border">
                            <Button
                                variant={timeframe === 'month' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => setTimeframe('month')}
                                className="rounded-r-none"
                            >
                                Month
                            </Button>
                            <Button
                                variant={timeframe === 'quarter' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => setTimeframe('quarter')}
                                className="rounded-none"
                            >
                                Quarter
                            </Button>
                            <Button
                                variant={timeframe === 'year' ? 'default' : 'ghost'}
                                size="sm"
                                onClick={() => setTimeframe('year')}
                                className="rounded-l-none"
                            >
                                Year
                            </Button>
                        </div>
                        <Link href="/dashboard/analytics">
                            <Button variant="outline" size="sm">
                                <Eye className="h-4 w-4 mr-2" />
                                Details
                            </Button>
                        </Link>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Key Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="space-y-2 p-3 bg-gray-50 rounded-lg sm:bg-transparent sm:p-0">
                        <p className="text-sm text-gray-600">This Month</p>
                        <div className="flex items-center justify-between sm:justify-start sm:space-x-2">
                            <p className="text-xl sm:text-2xl font-bold text-gray-900">
                                {formatCurrency(costData.currentMonth)}
                            </p>
                            <div className={`flex items-center space-x-1 ${isIncreasing ? 'text-red-600' : 'text-green-600'}`}>
                                {isIncreasing ? (
                                    <TrendingUp className="h-4 w-4" />
                                ) : (
                                    <TrendingDown className="h-4 w-4" />
                                )}
                                <span className="text-sm font-medium">
                                    {Math.abs(monthlyChange).toFixed(1)}%
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2 p-3 bg-gray-50 rounded-lg sm:bg-transparent sm:p-0">
                        <p className="text-sm text-gray-600">Previous Month</p>
                        <p className="text-xl font-semibold text-gray-700">
                            {formatCurrency(costData.previousMonth)}
                        </p>
                    </div>

                    <div className="space-y-2 p-3 bg-gray-50 rounded-lg sm:bg-transparent sm:p-0">
                        <p className="text-sm text-gray-600">Year to Date</p>
                        <p className="text-xl font-semibold text-gray-700">
                            {formatCurrency(costData.yearToDate)}
                        </p>
                    </div>

                    <div className="space-y-2 p-3 bg-gray-50 rounded-lg sm:bg-transparent sm:p-0">
                        <p className="text-sm text-gray-600">Projected Annual</p>
                        <p className="text-xl font-semibold text-gray-700">
                            {formatCurrency(costData.projected)}
                        </p>
                    </div>
                </div>

                {/* Cost Breakdown */}
                <div>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">Cost by Provider</h3>
                    <div className="space-y-3">
                        {costData.breakdown.map((item, index) => (
                            <div key={item.provider} className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div
                                        className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}
                                    />
                                    <span className="text-sm font-medium text-gray-900">
                                        {item.provider}
                                    </span>
                                    {getTrendIcon(item.trend)}
                                </div>
                                <div className="flex items-center space-x-3">
                                    <span className="text-sm text-gray-600">
                                        {item.percentage}%
                                    </span>
                                    <span className="text-sm font-medium text-gray-900 min-w-[80px] text-right">
                                        {formatCurrency(item.amount)}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Mini Trend Chart */}
                <div>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">6-Month Trend</h3>
                    <div className="flex items-end space-x-2 h-20">
                        {costData.monthlyTrend.map((data, index) => {
                            const maxAmount = Math.max(...costData.monthlyTrend.map(d => d.amount));
                            const height = (data.amount / maxAmount) * 100;
                            const isCurrentMonth = index === costData.monthlyTrend.length - 1;

                            return (
                                <div key={data.month} className="flex-1 flex flex-col items-center space-y-1">
                                    <div
                                        className={`w-full rounded-t ${isCurrentMonth ? 'bg-blue-500' : 'bg-gray-300'
                                            }`}
                                        style={{ height: `${height}%` }}
                                    />
                                    <span className="text-xs text-gray-600">{data.month}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                        <span>Last updated: 2 hours ago</span>
                        <Badge variant="outline" className="text-xs">
                            <Calendar className="h-3 w-3 mr-1" />
                            Auto-refresh
                        </Badge>
                    </div>
                    <Link href="/dashboard/analytics">
                        <Button variant="ghost" size="sm">
                            <BarChart3 className="h-4 w-4 mr-2" />
                            View Analytics
                        </Button>
                    </Link>
                </div>
            </CardContent>
        </Card>
    );
}