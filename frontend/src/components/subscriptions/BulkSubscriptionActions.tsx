'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
    Trash2,
    Download,
    RefreshCw,
    CheckCircle,
    X,
    AlertTriangle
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
}

interface BulkSubscriptionActionsProps {
    selectedIds: string[];
    subscriptions: Subscription[];
    onClearSelection: () => void;
    onRefresh: () => void;
}

export function BulkSubscriptionActions({
    selectedIds,
    subscriptions,
    onClearSelection,
    onRefresh
}: BulkSubscriptionActionsProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const selectedSubscriptions = subscriptions.filter(sub => selectedIds.includes(sub._id));

    const handleBulkDelete = async () => {
        const confirmMessage = `Are you sure you want to delete ${selectedIds.length} subscription(s)? This action cannot be undone.`;

        if (!confirm(confirmMessage)) {
            return;
        }

        try {
            setLoading(true);
            setError(null);

            // Delete subscriptions one by one (since we don't have a bulk delete endpoint)
            const deletePromises = selectedIds.map(id => api.delete(`/subscriptions/${id}`));
            await Promise.all(deletePromises);

            setSuccess(`Successfully deleted ${selectedIds.length} subscription(s)`);
            onClearSelection();
            onRefresh();

            // Clear success message after 3 seconds
            setTimeout(() => setSuccess(null), 3000);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to delete some subscriptions'
                : 'Failed to delete some subscriptions';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleBulkExport = async () => {
        try {
            setLoading(true);
            setError(null);

            // Create CSV content
            const headers = ['API Name', 'Provider', 'Plan', 'Status', 'Expiry Date', 'Monthly Price', 'Yearly Price', 'Auto Renew', 'Linked Projects'];
            const csvContent = [
                headers.join(','),
                ...selectedSubscriptions.map(sub => [
                    `"${sub.apiName}"`,
                    `"${sub.provider}"`,
                    `"${sub.subscriptionPlan}"`,
                    sub.currentStatus,
                    new Date(sub.expiryDate).toLocaleDateString(),
                    sub.monthlyPrice || '',
                    sub.yearlyPrice || '',
                    sub.autoRenew ? 'Yes' : 'No',
                    `"${sub.linkedProjects.join(', ')}"`
                ].join(','))
            ].join('\n');

            // Download CSV file
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `subscriptions-${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setSuccess(`Exported ${selectedIds.length} subscription(s) to CSV`);

            // Clear success message after 3 seconds
            setTimeout(() => setSuccess(null), 3000);
        } catch {
            setError('Failed to export subscriptions');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateStatuses = async () => {
        try {
            setLoading(true);
            setError(null);

            // Trigger manual status update
            await api.post('/subscriptions/status/update');

            setSuccess('Successfully updated subscription statuses');
            onRefresh();

            // Clear success message after 3 seconds
            setTimeout(() => setSuccess(null), 3000);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to update statuses'
                : 'Failed to update statuses';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    if (selectedIds.length === 0) {
        return null;
    }

    return (
        <Card className="mb-6">
            <CardContent className="pt-6">
                {error && (
                    <Alert variant="destructive" className="mb-4">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {success && (
                    <Alert className="mb-4 border-green-200 bg-green-50">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <AlertDescription className="text-green-800">{success}</AlertDescription>
                    </Alert>
                )}

                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <Badge variant="secondary" className="text-sm">
                            {selectedIds.length} selected
                        </Badge>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onClearSelection}
                        >
                            <X className="w-4 h-4 mr-2" />
                            Clear Selection
                        </Button>
                    </div>

                    <div className="flex items-center space-x-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleBulkExport}
                            disabled={loading}
                        >
                            <Download className="w-4 h-4 mr-2" />
                            Export CSV
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleUpdateStatuses}
                            disabled={loading}
                        >
                            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                            Update Statuses
                        </Button>

                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleBulkDelete}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete Selected
                        </Button>
                    </div>
                </div>

                {/* Selected subscriptions preview */}
                <div className="mt-4">
                    <p className="text-sm text-gray-600 mb-2">Selected subscriptions:</p>
                    <div className="flex flex-wrap gap-2">
                        {selectedSubscriptions.slice(0, 5).map((sub) => (
                            <Badge key={sub._id} variant="outline" className="text-xs">
                                {sub.apiName} ({sub.provider})
                            </Badge>
                        ))}
                        {selectedSubscriptions.length > 5 && (
                            <Badge variant="outline" className="text-xs">
                                +{selectedSubscriptions.length - 5} more
                            </Badge>
                        )}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}