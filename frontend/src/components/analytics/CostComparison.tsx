'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    TrendingUp,
    TrendingDown,
    Minus,
    ArrowRight,
    Calendar,
    Building,
    DollarSign
} from 'lucide-react';

interface CostBreakdown {
    provider: string;
    totalCost: number;
    subscriptionCount: number;
    averageCost: number;
}

interface CostTrend {
    period: string;
    totalCost: number;
    subscriptionCount: number;
    newSubscriptions: number;
    expiredSubscriptions: number;
}

interface CostComparisonProps {
    costByProvider: CostBreakdown[];
    monthlyTrends: CostTrend[];
}

export function CostComparison({ costByProvider, monthlyTrends }: CostComparisonProps) {
    const [comparisonType, setComparisonType] = useState<'provider' | 'period'>('provider');
    const [selectedProvider1, setSelectedProvider1] = useState<string>('');
    const [selectedProvider2, setSelectedProvider2] = useState<string>('');
    const [selectedPeriod1, setSelectedPeriod1] = useState<string>('');
    const [selectedPeriod2, setSelectedPeriod2] = useState<string>('');

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const calculatePercentageChange = (current: number, previous: number) => {
        if (previous === 0) return 0;
        return ((current - previous) / previous) * 100;
    };

    const getTrendIcon = (change: number) => {
        if (change > 0) {
            return <TrendingUp className="w-4 h-4 text-red-500" />;
        } else if (change < 0) {
            return <TrendingDown className="w-4 h-4 text-green-500" />;
        }
        return <Minus className="w-4 h-4 text-gray-500" />;
    };

    const renderProviderComparison = () => {
        const provider1 = costByProvider.find(p => p.provider === selectedProvider1);
        const provider2 = costByProvider.find(p => p.provider === selectedProvider2);

        if (!provider1 || !provider2) {
            return (
                <div className="text-center py-8 text-gray-500">
                    <Building className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p>Select two providers to compare</p>
                </div>
            );
        }

        const costDifference = provider1.totalCost - provider2.totalCost;
        const subscriptionDifference = provider1.subscriptionCount - provider2.subscriptionCount;
        const avgCostDifference = provider1.averageCost - provider2.averageCost;

        return (
            <div className="space-y-6">
                {/* Comparison Header */}
                <div className="flex items-center justify-center space-x-4">
                    <div className="text-center">
                        <h3 className="font-semibold text-lg">{provider1.provider}</h3>
                        <Badge variant="outline">Provider A</Badge>
                    </div>
                    <ArrowRight className="w-6 h-6 text-gray-400" />
                    <div className="text-center">
                        <h3 className="font-semibold text-lg">{provider2.provider}</h3>
                        <Badge variant="outline">Provider B</Badge>
                    </div>
                </div>

                {/* Comparison Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center">
                                <DollarSign className="w-8 h-8 mx-auto text-blue-600 mb-2" />
                                <p className="text-sm text-gray-600 mb-1">Total Cost</p>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold">{formatCurrency(provider1.totalCost)}</p>
                                    <p className="text-sm text-gray-500">vs {formatCurrency(provider2.totalCost)}</p>
                                    <div className="flex items-center justify-center space-x-1">
                                        {getTrendIcon(costDifference)}
                                        <span className={`text-sm font-medium ${costDifference > 0 ? 'text-red-600' :
                                            costDifference < 0 ? 'text-green-600' : 'text-gray-600'
                                            }`}>
                                            {formatCurrency(Math.abs(costDifference))}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center">
                                <Building className="w-8 h-8 mx-auto text-green-600 mb-2" />
                                <p className="text-sm text-gray-600 mb-1">Subscriptions</p>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold">{provider1.subscriptionCount}</p>
                                    <p className="text-sm text-gray-500">vs {provider2.subscriptionCount}</p>
                                    <div className="flex items-center justify-center space-x-1">
                                        {getTrendIcon(subscriptionDifference)}
                                        <span className={`text-sm font-medium ${subscriptionDifference > 0 ? 'text-blue-600' :
                                            subscriptionDifference < 0 ? 'text-orange-600' : 'text-gray-600'
                                            }`}>
                                            {Math.abs(subscriptionDifference)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center">
                                <TrendingUp className="w-8 h-8 mx-auto text-purple-600 mb-2" />
                                <p className="text-sm text-gray-600 mb-1">Avg Cost</p>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold">{formatCurrency(provider1.averageCost)}</p>
                                    <p className="text-sm text-gray-500">vs {formatCurrency(provider2.averageCost)}</p>
                                    <div className="flex items-center justify-center space-x-1">
                                        {getTrendIcon(avgCostDifference)}
                                        <span className={`text-sm font-medium ${avgCostDifference > 0 ? 'text-red-600' :
                                            avgCostDifference < 0 ? 'text-green-600' : 'text-gray-600'
                                            }`}>
                                            {formatCurrency(Math.abs(avgCostDifference))}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    };

    const renderPeriodComparison = () => {
        const period1 = monthlyTrends.find(p => p.period === selectedPeriod1);
        const period2 = monthlyTrends.find(p => p.period === selectedPeriod2);

        if (!period1 || !period2) {
            return (
                <div className="text-center py-8 text-gray-500">
                    <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p>Select two time periods to compare</p>
                </div>
            );
        }

        const costChange = calculatePercentageChange(period1.totalCost, period2.totalCost);
        const subscriptionChange = period1.subscriptionCount - period2.subscriptionCount;

        return (
            <div className="space-y-6">
                {/* Comparison Header */}
                <div className="flex items-center justify-center space-x-4">
                    <div className="text-center">
                        <h3 className="font-semibold text-lg">{period1.period}</h3>
                        <Badge variant="outline">Period A</Badge>
                    </div>
                    <ArrowRight className="w-6 h-6 text-gray-400" />
                    <div className="text-center">
                        <h3 className="font-semibold text-lg">{period2.period}</h3>
                        <Badge variant="outline">Period B</Badge>
                    </div>
                </div>

                {/* Comparison Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center">
                                <DollarSign className="w-8 h-8 mx-auto text-blue-600 mb-2" />
                                <p className="text-sm text-gray-600 mb-1">Cost Change</p>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold">{formatCurrency(period1.totalCost)}</p>
                                    <p className="text-sm text-gray-500">from {formatCurrency(period2.totalCost)}</p>
                                    <div className="flex items-center justify-center space-x-1">
                                        {getTrendIcon(costChange)}
                                        <span className={`text-sm font-medium ${costChange > 0 ? 'text-red-600' :
                                            costChange < 0 ? 'text-green-600' : 'text-gray-600'
                                            }`}>
                                            {Math.abs(costChange).toFixed(1)}%
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center">
                                <Building className="w-8 h-8 mx-auto text-green-600 mb-2" />
                                <p className="text-sm text-gray-600 mb-1">Subscription Change</p>
                                <div className="space-y-1">
                                    <p className="text-lg font-bold">{period1.subscriptionCount}</p>
                                    <p className="text-sm text-gray-500">from {period2.subscriptionCount}</p>
                                    <div className="flex items-center justify-center space-x-1">
                                        {getTrendIcon(subscriptionChange)}
                                        <span className={`text-sm font-medium ${subscriptionChange > 0 ? 'text-blue-600' :
                                            subscriptionChange < 0 ? 'text-orange-600' : 'text-gray-600'
                                            }`}>
                                            {Math.abs(subscriptionChange)}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Activity Summary */}
                <Card>
                    <CardContent className="pt-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="text-center">
                                <h4 className="font-medium mb-2">{period1.period} Activity</h4>
                                <div className="space-y-1">
                                    <Badge variant="default" className="bg-green-500">
                                        +{period1.newSubscriptions} new
                                    </Badge>
                                    <Badge variant="destructive">
                                        -{period1.expiredSubscriptions} expired
                                    </Badge>
                                </div>
                            </div>
                            <div className="text-center">
                                <h4 className="font-medium mb-2">{period2.period} Activity</h4>
                                <div className="space-y-1">
                                    <Badge variant="default" className="bg-green-500">
                                        +{period2.newSubscriptions} new
                                    </Badge>
                                    <Badge variant="destructive">
                                        -{period2.expiredSubscriptions} expired
                                    </Badge>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Cost Comparison</CardTitle>
                <CardDescription>
                    Compare costs between providers or time periods
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Comparison Type Selection */}
                <div className="flex items-center space-x-4">
                    <Button
                        variant={comparisonType === 'provider' ? 'default' : 'outline'}
                        onClick={() => setComparisonType('provider')}
                    >
                        <Building className="w-4 h-4 mr-2" />
                        Compare Providers
                    </Button>
                    <Button
                        variant={comparisonType === 'period' ? 'default' : 'outline'}
                        onClick={() => setComparisonType('period')}
                    >
                        <Calendar className="w-4 h-4 mr-2" />
                        Compare Periods
                    </Button>
                </div>

                {/* Selection Controls */}
                {comparisonType === 'provider' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Provider A</label>
                            <Select value={selectedProvider1} onValueChange={setSelectedProvider1}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select first provider" />
                                </SelectTrigger>
                                <SelectContent>
                                    {costByProvider.map((provider) => (
                                        <SelectItem key={provider.provider} value={provider.provider}>
                                            {provider.provider} ({formatCurrency(provider.totalCost)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Provider B</label>
                            <Select value={selectedProvider2} onValueChange={setSelectedProvider2}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select second provider" />
                                </SelectTrigger>
                                <SelectContent>
                                    {costByProvider.map((provider) => (
                                        <SelectItem key={provider.provider} value={provider.provider}>
                                            {provider.provider} ({formatCurrency(provider.totalCost)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                )}

                {comparisonType === 'period' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Period A</label>
                            <Select value={selectedPeriod1} onValueChange={setSelectedPeriod1}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select first period" />
                                </SelectTrigger>
                                <SelectContent>
                                    {monthlyTrends.map((trend) => (
                                        <SelectItem key={trend.period} value={trend.period}>
                                            {trend.period} ({formatCurrency(trend.totalCost)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Period B</label>
                            <Select value={selectedPeriod2} onValueChange={setSelectedPeriod2}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select second period" />
                                </SelectTrigger>
                                <SelectContent>
                                    {monthlyTrends.map((trend) => (
                                        <SelectItem key={trend.period} value={trend.period}>
                                            {trend.period} ({formatCurrency(trend.totalCost)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                )}

                {/* Comparison Results */}
                <div className="border-t pt-6">
                    {comparisonType === 'provider' ? renderProviderComparison() : renderPeriodComparison()}
                </div>
            </CardContent>
        </Card>
    );
}