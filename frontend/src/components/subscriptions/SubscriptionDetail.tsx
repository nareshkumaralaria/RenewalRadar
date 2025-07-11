'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    ArrowLeft,
    Calendar,
    DollarSign,
    Eye,
    EyeOff,
    Edit,
    RefreshCw,
    History,
    AlertTriangle,
    CheckCircle,
    Clock,
    Key,
    Building,
    Users
} from 'lucide-react';
import { api } from '@/lib/api';

interface Subscription {
    _id: string;
    apiName: string;
    provider: string;
    subscriptionPlan: string;
    currentStatus: 'active' | 'expired' | 'expiring_soon';
    expiryDate: string;
    monthlyPrice?: number;
    yearlyPrice?: number;
    autoRenew: boolean;
    linkedProjects: string[];
    createdAt: string;
    updatedAt: string;
    createdBy: {
        email: string;
        role: string;
    };
}

interface RenewalRecord {
    renewalDate: string;
    cost: number;
    renewedBy: {
        email: string;
    };
    notes?: string;
}

interface SubscriptionDetailProps {
    subscriptionId: string;
    onBack: () => void;
    onEdit: (subscription: Subscription) => void;
}

export function SubscriptionDetail({ subscriptionId, onBack, onEdit }: SubscriptionDetailProps) {
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [renewalHistory, setRenewalHistory] = useState<RenewalRecord[]>([]);
    const [renewalStats, setRenewalStats] = useState<{
        totalRenewals: number;
        totalCost: number;
        averageCost: number;
        nextRenewalDue: string;
    } | null>(null);
    const [apiKey, setApiKey] = useState<string | null>(null);
    const [showApiKey, setShowApiKey] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingKey, setLoadingKey] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Load subscription details
    const loadSubscription = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await api.get(`/subscriptions/${subscriptionId}`);
            if (response.data.success) {
                setSubscription(response.data.data.subscription);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load subscription details'
                : 'Failed to load subscription details';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Load renewal history
    const loadRenewalHistory = async () => {
        try {
            const response = await api.get(`/subscriptions/${subscriptionId}/history`);
            if (response.data.success) {
                setRenewalHistory(response.data.data.renewalHistory);
                setRenewalStats(response.data.data.stats);
            }
        } catch (error) {
            console.error('Failed to load renewal history:', error);
        }
    };

    // Load API key
    const loadApiKey = async () => {
        try {
            setLoadingKey(true);
            const response = await api.get(`/subscriptions/${subscriptionId}/key`);
            if (response.data.success) {
                setApiKey(response.data.data.apiKey);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load API key'
                : 'Failed to load API key';
            setError(errorMessage);
        } finally {
            setLoadingKey(false);
        }
    };

    useEffect(() => {
        loadSubscription();
        loadRenewalHistory();
    }, [subscriptionId]);

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'active':
                return <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />Active</Badge>;
            case 'expiring_soon':
                return <Badge variant="secondary" className="bg-yellow-500"><Clock className="w-3 h-3 mr-1" />Expiring Soon</Badge>;
            case 'expired':
                return <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Expired</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    const formatPrice = (monthly?: number, yearly?: number) => {
        if (monthly && yearly) {
            return `$${monthly}/month or $${yearly}/year`;
        }
        if (monthly) return `$${monthly}/month`;
        if (yearly) return `$${yearly}/year`;
        return 'N/A';
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const getDaysUntilExpiry = (expiryDate: string) => {
        const days = Math.ceil((new Date(expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
        return days;
    };

    const handleShowApiKey = () => {
        if (!apiKey) {
            loadApiKey();
        }
        setShowApiKey(!showApiKey);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading subscription details...</p>
                </div>
            </div>
        );
    }

    if (error || !subscription) {
        return (
            <div className="space-y-4">
                <Button variant="outline" onClick={onBack}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to List
                </Button>
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error || 'Subscription not found'}</AlertDescription>
                </Alert>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <Button variant="outline" onClick={onBack}>
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold">{subscription.apiName}</h1>
                        <p className="text-gray-600">{subscription.provider} - {subscription.subscriptionPlan}</p>
                    </div>
                </div>
                <div className="flex items-center space-x-2">
                    {getStatusBadge(subscription.currentStatus)}
                    <Button onClick={() => onEdit(subscription)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="overview" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="api-key">API Key</TabsTrigger>
                    <TabsTrigger value="renewals">Renewal History</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-6">
                    {/* Status Card */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Calendar className="w-5 h-5 mr-2" />
                                Subscription Status
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <p className="text-sm font-medium text-gray-500">Current Status</p>
                                    <div className="mt-1">{getStatusBadge(subscription.currentStatus)}</div>
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-500">Expiry Date</p>
                                    <p className="mt-1 text-sm">{formatDate(subscription.expiryDate)}</p>
                                    {subscription.currentStatus === 'expiring_soon' && (
                                        <p className="text-yellow-600 text-xs font-medium">
                                            ({getDaysUntilExpiry(subscription.expiryDate)} days remaining)
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-500">Auto Renewal</p>
                                    <p className="mt-1 text-sm">
                                        {subscription.autoRenew ? (
                                            <Badge variant="outline" className="text-green-600">Enabled</Badge>
                                        ) : (
                                            <Badge variant="outline" className="text-gray-600">Disabled</Badge>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Details Card */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Building className="w-5 h-5 mr-2" />
                                Subscription Details
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">API Name</p>
                                        <p className="mt-1">{subscription.apiName}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Provider</p>
                                        <p className="mt-1">{subscription.provider}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Subscription Plan</p>
                                        <p className="mt-1">{subscription.subscriptionPlan}</p>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Pricing</p>
                                        <p className="mt-1 flex items-center">
                                            <DollarSign className="w-4 h-4 mr-1" />
                                            {formatPrice(subscription.monthlyPrice, subscription.yearlyPrice)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Created</p>
                                        <p className="mt-1">{formatDate(subscription.createdAt)}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Created By</p>
                                        <p className="mt-1">{subscription.createdBy.email}</p>
                                    </div>
                                </div>
                            </div>

                            {subscription.linkedProjects.length > 0 && (
                                <div>
                                    <p className="text-sm font-medium text-gray-500 mb-2">Linked Projects</p>
                                    <div className="flex flex-wrap gap-2">
                                        {subscription.linkedProjects.map((project, index) => (
                                            <Badge key={index} variant="outline">
                                                <Users className="w-3 h-3 mr-1" />
                                                {project}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="api-key" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Key className="w-5 h-5 mr-2" />
                                API Key Management
                            </CardTitle>
                            <CardDescription>
                                View and manage your API key securely. Access is logged for security purposes.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center space-x-4">
                                <Button
                                    variant="outline"
                                    onClick={handleShowApiKey}
                                    disabled={loadingKey}
                                >
                                    {loadingKey ? (
                                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                    ) : showApiKey ? (
                                        <EyeOff className="w-4 h-4 mr-2" />
                                    ) : (
                                        <Eye className="w-4 h-4 mr-2" />
                                    )}
                                    {showApiKey ? 'Hide API Key' : 'Show API Key'}
                                </Button>
                            </div>

                            {showApiKey && apiKey && (
                                <div className="p-4 bg-gray-50 rounded-lg">
                                    <p className="text-sm font-medium text-gray-500 mb-2">API Key</p>
                                    <code className="block p-2 bg-white border rounded text-sm font-mono break-all">
                                        {apiKey}
                                    </code>
                                    <p className="text-xs text-gray-500 mt-2">
                                        ⚠️ Keep this key secure and never share it publicly. This access has been logged.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="renewals" className="space-y-6">
                    {/* Renewal Stats */}
                    {renewalStats && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <DollarSign className="w-5 h-5 mr-2" />
                                    Renewal Statistics
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Total Renewals</p>
                                        <p className="text-2xl font-bold">{renewalStats.totalRenewals}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Total Spent</p>
                                        <p className="text-2xl font-bold">${renewalStats.totalCost.toFixed(2)}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Average Cost</p>
                                        <p className="text-2xl font-bold">${renewalStats.averageCost.toFixed(2)}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-500">Next Renewal</p>
                                        <p className="text-sm">{formatDate(renewalStats.nextRenewalDue)}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Renewal History */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <History className="w-5 h-5 mr-2" />
                                Renewal History
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {renewalHistory.length === 0 ? (
                                <div className="text-center py-8">
                                    <History className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No renewals yet</h3>
                                    <p className="text-gray-600">Renewal history will appear here once you renew this subscription.</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {renewalHistory.map((renewal, index) => (
                                        <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                                            <div>
                                                <p className="font-medium">${renewal.cost.toFixed(2)}</p>
                                                <p className="text-sm text-gray-600">
                                                    Renewed on {formatDate(renewal.renewalDate)}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    By {renewal.renewedBy.email}
                                                </p>
                                            </div>
                                            {renewal.notes && (
                                                <div className="text-sm text-gray-600 max-w-xs">
                                                    <p className="font-medium">Notes:</p>
                                                    <p>{renewal.notes}</p>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}