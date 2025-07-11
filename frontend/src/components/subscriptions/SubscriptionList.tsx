'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
    Search,
    Plus,
    Edit,
    Trash2,
    Eye,
    Calendar,
    DollarSign,
    AlertTriangle,
    CheckCircle,
    Clock
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { api } from '@/lib/api';
import { BulkSubscriptionActions } from './BulkSubscriptionActions';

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
    createdBy: {
        email: string;
        role: string;
    };
}

interface SubscriptionListProps {
    onAddNew: () => void;
    onEdit: (subscription: Subscription) => void;
    onView: (subscription: Subscription) => void;
    onDelete: (subscription: Subscription) => void;
}

export function SubscriptionList({ onAddNew, onEdit, onView, onDelete }: SubscriptionListProps) {
    const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [providerFilter, setProviderFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [providers, setProviders] = useState<string[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [selectAll, setSelectAll] = useState(false);

    // Load subscriptions
    const loadSubscriptions = async () => {
        try {
            setLoading(true);
            setError(null);

            const params = new URLSearchParams({
                page: currentPage.toString(),
                limit: '10',
                sortBy,
                sortOrder,
            });

            if (searchTerm) params.append('search', searchTerm);
            if (statusFilter !== 'all') params.append('status', statusFilter);
            if (providerFilter !== 'all') params.append('provider', providerFilter);

            const response = await api.get(`/subscriptions?${params}`);

            if (response.data.success) {
                setSubscriptions(response.data.data.subscriptions);
                setTotalPages(response.data.data.pagination.pages);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load subscriptions'
                : 'Failed to load subscriptions';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Load filter options
    const loadFilterOptions = async () => {
        try {
            const response = await api.get('/subscriptions/search/options');
            if (response.data.success) {
                setProviders(response.data.data.providers);
            }
        } catch (error) {
            console.error('Failed to load filter options:', error);
        }
    };

    useEffect(() => {
        loadSubscriptions();
    }, [currentPage, sortBy, sortOrder, statusFilter, providerFilter]);

    useEffect(() => {
        loadFilterOptions();
    }, []);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (currentPage === 1) {
                loadSubscriptions();
            } else {
                setCurrentPage(1);
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Selection handlers
    const handleSelectAll = (checked: boolean) => {
        setSelectAll(checked);
        if (checked) {
            setSelectedIds(subscriptions.map(sub => sub._id));
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectSubscription = (subscriptionId: string, checked: boolean) => {
        if (checked) {
            setSelectedIds(prev => [...prev, subscriptionId]);
        } else {
            setSelectedIds(prev => prev.filter(id => id !== subscriptionId));
            setSelectAll(false);
        }
    };

    const handleClearSelection = () => {
        setSelectedIds([]);
        setSelectAll(false);
    };

    // Update selectAll state when individual selections change
    useEffect(() => {
        if (subscriptions.length > 0) {
            const allSelected = subscriptions.every(sub => selectedIds.includes(sub._id));
            setSelectAll(allSelected);
        }
    }, [selectedIds, subscriptions]);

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
        if (monthly) return `$${monthly}/month`;
        if (yearly) return `$${yearly}/year`;
        return 'N/A';
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString();
    };

    const getDaysUntilExpiry = (expiryDate: string) => {
        const days = Math.ceil((new Date(expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
        return days;
    };

    if (loading && subscriptions.length === 0) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading subscriptions...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold">API Subscriptions</h1>
                    <p className="text-gray-600">Manage your API subscriptions and track renewals</p>
                </div>
                <Button onClick={onAddNew}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Subscription
                </Button>
            </div>

            {/* Filters */}
            <Card>
                <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input
                                placeholder="Search subscriptions..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10"
                            />
                        </div>

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="Filter by status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Statuses</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="expiring_soon">Expiring Soon</SelectItem>
                                <SelectItem value="expired">Expired</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={providerFilter} onValueChange={setProviderFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="Filter by provider" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Providers</SelectItem>
                                {providers.map((provider) => (
                                    <SelectItem key={provider} value={provider}>
                                        {provider}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={`${sortBy}-${sortOrder}`} onValueChange={(value) => {
                            const [field, order] = value.split('-');
                            setSortBy(field);
                            setSortOrder(order as 'asc' | 'desc');
                        }}>
                            <SelectTrigger>
                                <SelectValue placeholder="Sort by" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="createdAt-desc">Newest First</SelectItem>
                                <SelectItem value="createdAt-asc">Oldest First</SelectItem>
                                <SelectItem value="apiName-asc">Name A-Z</SelectItem>
                                <SelectItem value="apiName-desc">Name Z-A</SelectItem>
                                <SelectItem value="expiryDate-asc">Expiry Date (Soon)</SelectItem>
                                <SelectItem value="expiryDate-desc">Expiry Date (Later)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Bulk Actions */}
            <BulkSubscriptionActions
                selectedIds={selectedIds}
                subscriptions={subscriptions}
                onClearSelection={handleClearSelection}
                onRefresh={loadSubscriptions}
            />

            {/* Error Alert */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Subscriptions Grid */}
            {subscriptions.length === 0 ? (
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <div className="text-gray-400 mb-4">
                                <Calendar className="w-12 h-12 mx-auto" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No subscriptions found</h3>
                            <p className="text-gray-600 mb-4">
                                {searchTerm || statusFilter !== 'all' || providerFilter !== 'all'
                                    ? 'Try adjusting your filters to see more results.'
                                    : 'Get started by adding your first API subscription.'
                                }
                            </p>
                            {!searchTerm && statusFilter === 'all' && providerFilter === 'all' && (
                                <Button onClick={onAddNew}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Add Your First Subscription
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <>
                    {/* Select All Header */}
                    {subscriptions.length > 0 && (
                        <Card>
                            <CardContent className="pt-4 pb-4">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="select-all"
                                        checked={selectAll}
                                        onCheckedChange={handleSelectAll}
                                    />
                                    <label htmlFor="select-all" className="text-sm font-medium cursor-pointer">
                                        Select all subscriptions on this page
                                    </label>
                                    {selectedIds.length > 0 && (
                                        <Badge variant="secondary" className="ml-2">
                                            {selectedIds.length} selected
                                        </Badge>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {subscriptions.map((subscription) => (
                            <Card key={subscription._id} className="hover:shadow-lg transition-shadow">
                                <CardHeader className="pb-3">
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-start space-x-3">
                                            <Checkbox
                                                id={`select-${subscription._id}`}
                                                checked={selectedIds.includes(subscription._id)}
                                                onCheckedChange={(checked) =>
                                                    handleSelectSubscription(subscription._id, checked as boolean)
                                                }
                                                className="mt-1"
                                            />
                                            <div>
                                                <CardTitle className="text-lg">{subscription.apiName}</CardTitle>
                                                <CardDescription>{subscription.provider}</CardDescription>
                                            </div>
                                        </div>
                                        {getStatusBadge(subscription.currentStatus)}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="flex items-center text-sm text-gray-600">
                                        <Calendar className="w-4 h-4 mr-2" />
                                        <span>Expires: {formatDate(subscription.expiryDate)}</span>
                                        {subscription.currentStatus === 'expiring_soon' && (
                                            <span className="ml-2 text-yellow-600 font-medium">
                                                ({getDaysUntilExpiry(subscription.expiryDate)} days)
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center text-sm text-gray-600">
                                        <DollarSign className="w-4 h-4 mr-2" />
                                        <span>{formatPrice(subscription.monthlyPrice, subscription.yearlyPrice)}</span>
                                        {subscription.autoRenew && (
                                            <Badge variant="outline" className="ml-2 text-xs">Auto-renew</Badge>
                                        )}
                                    </div>

                                    <div className="text-sm">
                                        <span className="font-medium">Plan:</span> {subscription.subscriptionPlan}
                                    </div>

                                    {subscription.linkedProjects.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {subscription.linkedProjects.slice(0, 2).map((project, index) => (
                                                <Badge key={index} variant="outline" className="text-xs">
                                                    {project}
                                                </Badge>
                                            ))}
                                            {subscription.linkedProjects.length > 2 && (
                                                <Badge variant="outline" className="text-xs">
                                                    +{subscription.linkedProjects.length - 2} more
                                                </Badge>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex justify-between pt-2">
                                        <div className="flex space-x-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => onView(subscription)}
                                            >
                                                <Eye className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => onEdit(subscription)}
                                            >
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => onDelete(subscription)}
                                                className="text-red-600 hover:text-red-700"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex justify-center space-x-2">
                            <Button
                                variant="outline"
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                            >
                                Previous
                            </Button>
                            <span className="flex items-center px-4 py-2 text-sm">
                                Page {currentPage} of {totalPages}
                            </span>
                            <Button
                                variant="outline"
                                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                disabled={currentPage === totalPages}
                            >
                                Next
                            </Button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}