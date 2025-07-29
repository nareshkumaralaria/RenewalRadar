'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    Calendar,
    Filter,
    RefreshCw,
    AlertTriangle,
    BarChart3,
    PieChart,
    LineChart,
    Download
} from 'lucide-react';
import { api } from '@/lib/api';
import { CostComparison } from './CostComparison';

interface CostAnalytics {
    totalMonthlyCost: number;
    totalAnnualCost: number;
    activeSubscriptions: number;
    averageCostPerSubscription: number;
    costByProvider: CostBreakdown[];
    costByPlan: CostBreakdown[];
    monthlyTrends: CostTrend[];
    forecast: CostForecast[];
    topExpensiveSubscriptions: ExpensiveSubscription[];
}

interface CostBreakdown {
    provider: string;
    totalCost: number;
    subscriptionCount: number;
    averageCost: number;
    subscriptions: Array<{
        id: string;
        apiName: string;
        subscriptionPlan: string;
        monthlyCost: number;
        status: string;
    }>;
}

interface CostTrend {
    period: string;
    totalCost: number;
    subscriptionCount: number;
    newSubscriptions: number;
    expiredSubscriptions: number;
}

interface CostForecast {
    period: string;
    projectedCost: number;
    confidence: number;
    factors: string[];
}

interface ExpensiveSubscription {
    id: string;
    apiName: string;
    provider: string;
    monthlyCost: number;
    annualCost: number;
}

interface CostAnalyticsFilters {
    startDate?: string;
    endDate?: string;
    providers?: string[];
    status?: string[];
    minCost?: number;
    maxCost?: number;
}

interface CostAnalyticsDashboardProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function CostAnalyticsDashboard({ userRole }: CostAnalyticsDashboardProps) {
    const [analytics, setAnalytics] = useState<CostAnalytics | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filters, setFilters] = useState<CostAnalyticsFilters>({});
    const [activeTab, setActiveTab] = useState('overview');

    // Filter state
    const [dateRange, setDateRange] = useState('last-12-months');
    const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
    const [selectedStatus, setSelectedStatus] = useState<string[]>(['active']);
    const [minCost, setMinCost] = useState<string>('');
    const [maxCost, setMaxCost] = useState<string>('');

    const canViewAnalytics = ['super_admin', 'admin'].includes(userRole);

    const loadCostAnalytics = React.useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const params = new URLSearchParams();

            // Apply date range filter
            const now = new Date();
            let startDate: Date | undefined;
            let endDate: Date | undefined;

            switch (dateRange) {
                case 'last-30-days':
                    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-90-days':
                    startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-12-months':
                    startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1);
                    endDate = now;
                    break;
                case 'current-year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    endDate = now;
                    break;
                case 'last-year':
                    startDate = new Date(now.getFullYear() - 1, 0, 1);
                    endDate = new Date(now.getFullYear() - 1, 11, 31);
                    break;
            }

            if (startDate) params.append('startDate', startDate.toISOString());
            if (endDate) params.append('endDate', endDate.toISOString());
            if (selectedProviders.length > 0) params.append('providers', selectedProviders.join(','));
            if (selectedStatus.length > 0) params.append('status', selectedStatus.join(','));
            if (minCost) params.append('minCost', minCost);
            if (maxCost) params.append('maxCost', maxCost);

            const response = await api.get(`/api/cost-analytics/analytics?${params}`);
            if (response.data.success) {
                setAnalytics(response.data.data.analytics);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load cost analytics'
                : 'Failed to load cost analytics';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    }, [dateRange, selectedProviders, selectedStatus, minCost, maxCost]);

    useEffect(() => {
        if (canViewAnalytics) {
            loadCostAnalytics();
        }
    }, [canViewAnalytics, loadCostAnalytics]);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const formatPercentage = (value: number) => {
        return `${(value * 100).toFixed(1)}%`;
    };

    const getTrendIcon = (current: number, previous: number) => {
        if (current > previous) {
            return <TrendingUp className="w-4 h-4 text-red-500" />;
        } else if (current < previous) {
            return <TrendingDown className="w-4 h-4 text-green-500" />;
        }
        return null;
    };

    const handleExport = async (format: 'csv' | 'pdf') => {
        try {
            setError(null);

            // Prepare filters for export
            const exportFilters: Record<string, string | Date | string[] | number> = {};

            // Apply current date range filter
            const now = new Date();
            let startDate: Date | undefined;
            let endDate: Date | undefined;

            switch (dateRange) {
                case 'last-30-days':
                    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-90-days':
                    startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-12-months':
                    startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1);
                    endDate = now;
                    break;
                case 'current-year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    endDate = now;
                    break;
                case 'last-year':
                    startDate = new Date(now.getFullYear() - 1, 0, 1);
                    endDate = new Date(now.getFullYear() - 1, 11, 31);
                    break;
            }

            if (startDate) exportFilters.startDate = startDate.toISOString();
            if (endDate) exportFilters.endDate = endDate.toISOString();
            if (selectedProviders.length > 0) exportFilters.providers = selectedProviders;
            if (selectedStatus.length > 0) exportFilters.status = selectedStatus;
            if (minCost) exportFilters.minCost = parseFloat(minCost);
            if (maxCost) exportFilters.maxCost = parseFloat(maxCost);

            const payload = {
                format,
                filters: exportFilters,
                customTitle: `Cost Analytics Report - ${dateRange}`,
                includeCharts: format === 'pdf'
            };

            // Generate the report
            const response = await api.post('/reports/generate', payload);

            if (response.data.success) {
                const report = response.data.data.report;

                // Auto-download the report
                setTimeout(async () => {
                    try {
                        const downloadResponse = await api.get(`/reports/download/${report.id}`, {
                            responseType: 'blob'
                        });

                        // Create download link
                        const url = window.URL.createObjectURL(new Blob([downloadResponse.data]));
                        const link = document.createElement('a');
                        link.href = url;

                        // Get filename from response headers or use default
                        const contentDisposition = downloadResponse.headers['content-disposition'];
                        let filename = `cost-analytics.${format}`;
                        if (contentDisposition) {
                            const filenameMatch = contentDisposition.match(/filename="(.+)"/);
                            if (filenameMatch) {
                                filename = filenameMatch[1];
                            }
                        }

                        link.setAttribute('download', filename);
                        document.body.appendChild(link);
                        link.click();
                        link.remove();
                        window.URL.revokeObjectURL(url);
                    } catch (downloadError) {
                        console.error('Download failed:', downloadError);
                        setError('Report generated but download failed. Please try again.');
                    }
                }, 1000);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Export failed'
                : 'Export failed';
            setError(errorMessage);
        }
    };

    if (!canViewAnalytics) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <BarChart3 className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need admin privileges to access cost analytics.
                            </p>
                            <Badge variant="outline" className="mt-2">
                                Role: {userRole}
                            </Badge>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading cost analytics...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center">
                        <BarChart3 className="w-6 h-6 mr-2" />
                        Cost Analytics Dashboard
                    </h1>
                    <p className="text-gray-600">Monitor and analyze API subscription costs</p>
                </div>
                <div className="flex items-center space-x-2">
                    <Button variant="outline" onClick={() => handleExport('csv')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export CSV
                    </Button>
                    <Button variant="outline" onClick={() => handleExport('pdf')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export PDF
                    </Button>
                    <Button variant="outline" onClick={loadCostAnalytics}>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </Button>
                </div>
            </div>

            {/* Error Alert */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Filters */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center">
                        <Filter className="w-5 h-5 mr-2" />
                        Filters
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <Label htmlFor="dateRange">Date Range</Label>
                            <Select value={dateRange} onValueChange={setDateRange}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="last-30-days">Last 30 Days</SelectItem>
                                    <SelectItem value="last-90-days">Last 90 Days</SelectItem>
                                    <SelectItem value="last-12-months">Last 12 Months</SelectItem>
                                    <SelectItem value="current-year">Current Year</SelectItem>
                                    <SelectItem value="last-year">Last Year</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div>
                            <Label htmlFor="status">Status</Label>
                            <Select value={selectedStatus.join(',')} onValueChange={(value) => setSelectedStatus(value.split(','))}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Active Only</SelectItem>
                                    <SelectItem value="active,expired">Active & Expired</SelectItem>
                                    <SelectItem value="active,expiring_soon">Active & Expiring</SelectItem>
                                    <SelectItem value="active,expired,expiring_soon">All Status</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div>
                            <Label htmlFor="minCost">Min Cost ($)</Label>
                            <Input
                                id="minCost"
                                type="number"
                                value={minCost}
                                onChange={(e) => setMinCost(e.target.value)}
                                placeholder="0"
                            />
                        </div>

                        <div>
                            <Label htmlFor="maxCost">Max Cost ($)</Label>
                            <Input
                                id="maxCost"
                                type="number"
                                value={maxCost}
                                onChange={(e) => setMaxCost(e.target.value)}
                                placeholder="1000"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {analytics && (
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                    <TabsList>
                        <TabsTrigger value="overview">Overview</TabsTrigger>
                        <TabsTrigger value="trends">Trends</TabsTrigger>
                        <TabsTrigger value="breakdown">Breakdown</TabsTrigger>
                        <TabsTrigger value="forecast">Forecast</TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="space-y-6">
                        {/* Key Metrics */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <DollarSign className="h-8 w-8 text-green-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Monthly Cost</p>
                                            <p className="text-2xl font-bold">{formatCurrency(analytics.totalMonthlyCost)}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <Calendar className="h-8 w-8 text-blue-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Annual Cost</p>
                                            <p className="text-2xl font-bold">{formatCurrency(analytics.totalAnnualCost)}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <BarChart3 className="h-8 w-8 text-purple-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Active Subscriptions</p>
                                            <p className="text-2xl font-bold">{analytics.activeSubscriptions}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <TrendingUp className="h-8 w-8 text-orange-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Avg Cost/Sub</p>
                                            <p className="text-2xl font-bold">{formatCurrency(analytics.averageCostPerSubscription)}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Top Expensive Subscriptions */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Top Expensive Subscriptions</CardTitle>
                                <CardDescription>
                                    Highest cost API subscriptions
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4">
                                    {analytics.topExpensiveSubscriptions.slice(0, 5).map((subscription, index) => (
                                        <div key={subscription.id} className="flex items-center justify-between p-4 border rounded-lg">
                                            <div className="flex items-center space-x-4">
                                                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                                    <span className="text-sm font-medium text-blue-600">#{index + 1}</span>
                                                </div>
                                                <div>
                                                    <h4 className="font-medium">{subscription.apiName}</h4>
                                                    <p className="text-sm text-gray-600">{subscription.provider}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-medium">{formatCurrency(subscription.monthlyCost)}/month</p>
                                                <p className="text-sm text-gray-600">{formatCurrency(subscription.annualCost)}/year</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="trends" className="space-y-6">
                        {/* Monthly Trends Chart Placeholder */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <LineChart className="w-5 h-5 mr-2" />
                                    Monthly Cost Trends
                                </CardTitle>
                                <CardDescription>
                                    Cost trends over the selected time period
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="h-64 flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg">
                                    <div className="text-center">
                                        <LineChart className="w-12 h-12 mx-auto text-gray-400 mb-2" />
                                        <p className="text-gray-500">Chart visualization will be implemented with a charting library</p>
                                        <p className="text-sm text-gray-400 mt-1">
                                            Data points: {analytics.monthlyTrends.length} periods
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Trends Summary */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {analytics.monthlyTrends.slice(-3).map((trend, index) => (
                                <Card key={trend.period}>
                                    <CardContent className="pt-6">
                                        <div className="text-center">
                                            <p className="text-sm font-medium text-gray-600">{trend.period}</p>
                                            <p className="text-xl font-bold">{formatCurrency(trend.totalCost)}</p>
                                            <div className="flex items-center justify-center mt-2 space-x-2">
                                                <Badge variant="outline">
                                                    {trend.subscriptionCount} subscriptions
                                                </Badge>
                                                {trend.newSubscriptions > 0 && (
                                                    <Badge variant="default" className="bg-green-500">
                                                        +{trend.newSubscriptions} new
                                                    </Badge>
                                                )}
                                                {trend.expiredSubscriptions > 0 && (
                                                    <Badge variant="destructive">
                                                        -{trend.expiredSubscriptions} expired
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </TabsContent>

                    <TabsContent value="breakdown" className="space-y-6">
                        {/* Cost Comparison Component */}
                        <CostComparison
                            costByProvider={analytics.costByProvider}
                            monthlyTrends={analytics.monthlyTrends}
                        />

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Cost by Provider */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center">
                                        <PieChart className="w-5 h-5 mr-2" />
                                        Cost by Provider
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {analytics.costByProvider.slice(0, 5).map((provider, index) => (
                                            <div key={provider.provider} className="flex items-center justify-between">
                                                <div className="flex items-center space-x-3">
                                                    <div
                                                        className="w-4 h-4 rounded-full"
                                                        style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}
                                                    />
                                                    <div>
                                                        <p className="font-medium">{provider.provider}</p>
                                                        <p className="text-sm text-gray-600">
                                                            {provider.subscriptionCount} subscriptions
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-medium">{formatCurrency(provider.totalCost)}</p>
                                                    <p className="text-sm text-gray-600">
                                                        {formatCurrency(provider.averageCost)} avg
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Cost by Plan */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center">
                                        <BarChart3 className="w-5 h-5 mr-2" />
                                        Cost by Plan
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {analytics.costByPlan.slice(0, 5).map((plan, index) => (
                                            <div key={plan.provider} className="flex items-center justify-between">
                                                <div className="flex items-center space-x-3">
                                                    <div
                                                        className="w-4 h-4 rounded-full"
                                                        style={{ backgroundColor: `hsl(${index * 72}, 60%, 60%)` }}
                                                    />
                                                    <div>
                                                        <p className="font-medium text-sm">{plan.provider}</p>
                                                        <p className="text-xs text-gray-600">
                                                            {plan.subscriptionCount} subscriptions
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-medium">{formatCurrency(plan.totalCost)}</p>
                                                    <p className="text-sm text-gray-600">
                                                        {formatCurrency(plan.averageCost)} avg
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="forecast" className="space-y-6">
                        {/* Forecast Chart Placeholder */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <TrendingUp className="w-5 h-5 mr-2" />
                                    12-Month Cost Forecast
                                </CardTitle>
                                <CardDescription>
                                    Projected costs based on current trends and upcoming renewals
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="h-64 flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg">
                                    <div className="text-center">
                                        <TrendingUp className="w-12 h-12 mx-auto text-gray-400 mb-2" />
                                        <p className="text-gray-500">Forecast chart visualization will be implemented</p>
                                        <p className="text-sm text-gray-400 mt-1">
                                            Forecast periods: {analytics.forecast.length}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Forecast Summary */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {analytics.forecast.slice(0, 3).map((forecast) => (
                                <Card key={forecast.period}>
                                    <CardContent className="pt-6">
                                        <div className="text-center">
                                            <p className="text-sm font-medium text-gray-600">{forecast.period}</p>
                                            <p className="text-xl font-bold">{formatCurrency(forecast.projectedCost)}</p>
                                            <div className="mt-2">
                                                <Badge
                                                    variant={forecast.confidence > 0.7 ? 'default' : 'secondary'}
                                                    className="mb-2"
                                                >
                                                    {formatPercentage(forecast.confidence)} confidence
                                                </Badge>
                                                {forecast.factors.length > 0 && (
                                                    <div className="text-xs text-gray-600">
                                                        Factors: {forecast.factors.slice(0, 2).join(', ')}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </TabsContent>
                </Tabs>
            )}
        </div>
    );
}