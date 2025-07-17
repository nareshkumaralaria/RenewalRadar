'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, BarChart3, PieChart } from 'lucide-react';

interface CostTrend {
    period: string;
    totalCost: number;
    subscriptionCount: number;
    newSubscriptions: number;
    expiredSubscriptions: number;
}

interface CostBreakdown {
    provider: string;
    totalCost: number;
    subscriptionCount: number;
    averageCost: number;
}

interface CostChartProps {
    type: 'line' | 'bar' | 'pie';
    title: string;
    description?: string;
    data: CostTrend[] | CostBreakdown[];
    height?: number;
}

export function CostChart({ type, title, description, data, height = 300 }: CostChartProps) {
    const getChartIcon = () => {
        switch (type) {
            case 'line':
                return <LineChart className="w-5 h-5 mr-2" />;
            case 'bar':
                return <BarChart3 className="w-5 h-5 mr-2" />;
            case 'pie':
                return <PieChart className="w-5 h-5 mr-2" />;
            default:
                return <BarChart3 className="w-5 h-5 mr-2" />;
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const renderSimpleChart = () => {
        if (type === 'line' && 'period' in data[0]) {
            const trends = data as CostTrend[];
            const maxCost = Math.max(...trends.map(t => t.totalCost));

            return (
                <div className="space-y-4">
                    <div className="flex items-end space-x-2 h-48">
                        {trends.map((trend, index) => (
                            <div key={trend.period} className="flex-1 flex flex-col items-center">
                                <div
                                    className="w-full bg-blue-500 rounded-t"
                                    style={{
                                        height: `${(trend.totalCost / maxCost) * 160}px`,
                                        minHeight: '4px'
                                    }}
                                />
                                <div className="text-xs text-center mt-2 transform -rotate-45 origin-left">
                                    {trend.period}
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="text-center text-sm text-gray-600">
                        Cost trends over {trends.length} periods
                    </div>
                </div>
            );
        }

        if (type === 'bar' && 'provider' in data[0]) {
            const breakdown = data as CostBreakdown[];
            const maxCost = Math.max(...breakdown.map(b => b.totalCost));

            return (
                <div className="space-y-4">
                    {breakdown.slice(0, 5).map((item, index) => (
                        <div key={item.provider} className="flex items-center space-x-4">
                            <div className="w-24 text-sm truncate">{item.provider}</div>
                            <div className="flex-1 bg-gray-200 rounded-full h-6 relative">
                                <div
                                    className="bg-blue-500 h-6 rounded-full flex items-center justify-end pr-2"
                                    style={{ width: `${(item.totalCost / maxCost) * 100}%` }}
                                >
                                    <span className="text-xs text-white font-medium">
                                        {formatCurrency(item.totalCost)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            );
        }

        if (type === 'pie' && 'provider' in data[0]) {
            const breakdown = data as CostBreakdown[];
            const total = breakdown.reduce((sum, item) => sum + item.totalCost, 0);

            return (
                <div className="space-y-4">
                    <div className="flex items-center justify-center">
                        <div className="w-32 h-32 rounded-full border-8 border-gray-200 flex items-center justify-center">
                            <div className="text-center">
                                <div className="text-lg font-bold">{formatCurrency(total)}</div>
                                <div className="text-xs text-gray-600">Total</div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2">
                        {breakdown.slice(0, 5).map((item, index) => (
                            <div key={item.provider} className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <div
                                        className="w-3 h-3 rounded-full"
                                        style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}
                                    />
                                    <span className="text-sm">{item.provider}</span>
                                </div>
                                <div className="text-sm font-medium">
                                    {((item.totalCost / total) * 100).toFixed(1)}%
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        return (
            <div className="flex items-center justify-center h-48 text-gray-500">
                <div className="text-center">
                    {getChartIcon()}
                    <p>Chart visualization placeholder</p>
                    <p className="text-xs mt-1">Data points: {data.length}</p>
                </div>
            </div>
        );
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center">
                    {getChartIcon()}
                    {title}
                </CardTitle>
                {description && <CardDescription>{description}</CardDescription>}
            </CardHeader>
            <CardContent>
                <div style={{ height: `${height}px` }}>
                    {renderSimpleChart()}
                </div>
            </CardContent>
        </Card>
    );
}