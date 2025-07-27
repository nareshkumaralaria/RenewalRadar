'use client';

import React, { useState } from 'react';
import { SubscriptionList } from '@/components/subscriptions/SubscriptionList';
import { APISubscriptionForm } from '@/components/subscriptions/APISubscriptionForm';
import { SubscriptionDetail } from '@/components/subscriptions/SubscriptionDetail';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { api } from '@/lib/api';

type ViewMode = 'list' | 'add' | 'edit' | 'detail';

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

export default function SubscriptionsPage() {
    const [viewMode, setViewMode] = useState<ViewMode>('list');
    const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const handleAddNew = () => {
        setSelectedSubscription(null);
        setViewMode('add');
        setError(null);
        setSuccess(null);
    };

    const handleEdit = (subscription: Subscription) => {
        setSelectedSubscription(subscription);
        setViewMode('edit');
        setError(null);
        setSuccess(null);
    };

    const handleView = (subscription: Subscription) => {
        setSelectedSubscription(subscription);
        setViewMode('detail');
        setError(null);
        setSuccess(null);
    };

    const handleDelete = async (subscription: Subscription) => {
        if (!confirm(`Are you sure you want to delete "${subscription.apiName}"? This action cannot be undone.`)) {
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            await api.delete(`/subscriptions/${subscription._id}`);

            setSuccess(`Successfully deleted "${subscription.apiName}"`);
            setViewMode('list');

            // Clear success message after 3 seconds
            setTimeout(() => setSuccess(null), 3000);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to delete subscription'
                : 'Failed to delete subscription';
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFormSubmit = async (data: {
        apiName: string;
        provider: string;
        encryptedApiKey: string;
        subscriptionPlan: string;
        expiryDate: string;
        autoRenew: boolean;
        linkedProjects: string[];
        encryptedSecrets?: string;
        monthlyPrice?: number;
        yearlyPrice?: number;
    }) => {
        try {
            setIsLoading(true);
            setError(null);

            if (viewMode === 'edit' && selectedSubscription) {
                // Update existing subscription
                await api.put(`/subscriptions/${selectedSubscription._id}`, data);
                setSuccess(`Successfully updated "${data.apiName}"`);
            } else {
                // Create new subscription
                await api.post('/subscriptions', data);
                setSuccess(`Successfully added "${data.apiName}"`);
            }

            setViewMode('list');

            // Clear success message after 3 seconds
            setTimeout(() => setSuccess(null), 3000);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to save subscription'
                : 'Failed to save subscription';
            throw new Error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = () => {
        setViewMode('list');
        setSelectedSubscription(null);
        setError(null);
        setSuccess(null);
    };

    const handleBack = () => {
        setViewMode('list');
        setSelectedSubscription(null);
        setError(null);
        setSuccess(null);
    };

    return (
        <ProtectedRoute allowedRoles={['super_admin', 'admin', 'developer']}>
            <div className="container mx-auto px-4 py-8">
                {/* Global Messages */}
                {error && (
                    <Alert variant="destructive" className="mb-6">
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {success && (
                    <Alert className="mb-6 border-green-200 bg-green-50">
                        <AlertDescription className="text-green-800">{success}</AlertDescription>
                    </Alert>
                )}

                {/* Content based on view mode */}
                {viewMode === 'list' && (
                    <SubscriptionList
                        onAddNew={handleAddNew}
                        onEdit={handleEdit}
                        onView={handleView}
                        onDelete={handleDelete}
                    />
                )}

                {(viewMode === 'add' || viewMode === 'edit') && (
                    <APISubscriptionForm
                        subscription={selectedSubscription || undefined}
                        onSubmit={handleFormSubmit}
                        onCancel={handleCancel}
                        isLoading={isLoading}
                    />
                )}

                {viewMode === 'detail' && selectedSubscription && (
                    <SubscriptionDetail
                        subscriptionId={selectedSubscription._id}
                        onBack={handleBack}
                        onEdit={handleEdit}
                    />
                )}
            </div>
        </ProtectedRoute>
    );
}