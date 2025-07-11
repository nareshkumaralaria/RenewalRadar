'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Eye, EyeOff, Plus, X } from 'lucide-react';
import { api } from '@/lib/api';

// Form validation schema
const subscriptionSchema = z.object({
    apiName: z.string().min(1, 'API name is required').max(100, 'API name must be less than 100 characters'),
    provider: z.string().min(1, 'Provider is required').max(100, 'Provider must be less than 100 characters'),
    encryptedApiKey: z.string().min(1, 'API key is required'),
    encryptedSecrets: z.string().optional(),
    subscriptionPlan: z.string().min(1, 'Subscription plan is required').max(100, 'Plan must be less than 100 characters'),
    expiryDate: z.string().min(1, 'Expiry date is required'),
    autoRenew: z.boolean(),
    monthlyPrice: z.number().min(0, 'Price must be positive').optional(),
    yearlyPrice: z.number().min(0, 'Price must be positive').optional(),
    linkedProjects: z.array(z.string())
}).refine((data) => data.monthlyPrice || data.yearlyPrice, {
    message: 'Either monthly or yearly price must be provided',
    path: ['monthlyPrice']
});

type SubscriptionFormData = z.infer<typeof subscriptionSchema>;

interface Subscription {
    _id: string;
    apiName: string;
    provider: string;
    encryptedApiKey?: string;
    encryptedSecrets?: string;
    subscriptionPlan: string;
    expiryDate: string;
    monthlyPrice?: number;
    yearlyPrice?: number;
    autoRenew: boolean;
    linkedProjects: string[];
}

interface APISubscriptionFormProps {
    subscription?: Subscription; // For editing existing subscriptions
    onSubmit: (data: SubscriptionFormData) => Promise<void>;
    onCancel: () => void;
    isLoading?: boolean;
}

export function APISubscriptionForm({
    subscription,
    onSubmit,
    onCancel,
    isLoading = false
}: APISubscriptionFormProps) {
    const [showApiKey, setShowApiKey] = useState(false);
    const [showSecrets, setShowSecrets] = useState(false);
    const [newProject, setNewProject] = useState('');
    const [providerSuggestions, setProviderSuggestions] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors },
        setValue,
        watch
    } = useForm<SubscriptionFormData>({
        resolver: zodResolver(subscriptionSchema),
        defaultValues: {
            apiName: subscription?.apiName || '',
            provider: subscription?.provider || '',
            encryptedApiKey: subscription?.encryptedApiKey || '',
            encryptedSecrets: subscription?.encryptedSecrets || '',
            subscriptionPlan: subscription?.subscriptionPlan || '',
            expiryDate: subscription?.expiryDate ? new Date(subscription.expiryDate).toISOString().split('T')[0] : '',
            autoRenew: subscription?.autoRenew || false,
            monthlyPrice: subscription?.monthlyPrice || undefined,
            yearlyPrice: subscription?.yearlyPrice || undefined,
            linkedProjects: subscription?.linkedProjects || []
        }
    });

    const linkedProjects = watch('linkedProjects');
    const provider = watch('provider');

    // Load provider suggestions
    useEffect(() => {
        const loadProviderSuggestions = async () => {
            if (provider && provider.length >= 2) {
                try {
                    const response = await api.get(`/subscriptions/search/suggestions?q=${provider}&field=provider`);
                    if (response.data.success) {
                        setProviderSuggestions(response.data.data);
                    }
                } catch (error) {
                    console.error('Failed to load provider suggestions:', error);
                }
            }
        };

        const debounceTimer = setTimeout(loadProviderSuggestions, 300);
        return () => clearTimeout(debounceTimer);
    }, [provider]);

    const handleFormSubmit = async (data: SubscriptionFormData) => {
        try {
            setError(null);
            await onSubmit(data);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Failed to save subscription';
            setError(errorMessage);
        }
    };

    const addProject = () => {
        if (newProject.trim() && !linkedProjects.includes(newProject.trim())) {
            setValue('linkedProjects', [...linkedProjects, newProject.trim()]);
            setNewProject('');
        }
    };

    const removeProject = (projectToRemove: string) => {
        setValue('linkedProjects', linkedProjects.filter(project => project !== projectToRemove));
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addProject();
        }
    };

    return (
        <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
                <CardTitle>
                    {subscription ? 'Edit API Subscription' : 'Add New API Subscription'}
                </CardTitle>
                <CardDescription>
                    {subscription
                        ? 'Update the details of your API subscription'
                        : 'Add a new API subscription to track and manage'
                    }
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
                    {error && (
                        <Alert variant="destructive">
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    {/* Basic Information */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="apiName">API Name *</Label>
                            <Input
                                id="apiName"
                                {...register('apiName')}
                                placeholder="e.g., OpenAI API"
                                className={errors.apiName ? 'border-red-500' : ''}
                            />
                            {errors.apiName && (
                                <p className="text-sm text-red-500">{errors.apiName.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="provider">Provider *</Label>
                            <Input
                                id="provider"
                                {...register('provider')}
                                placeholder="e.g., OpenAI"
                                className={errors.provider ? 'border-red-500' : ''}
                                list="provider-suggestions"
                            />
                            <datalist id="provider-suggestions">
                                {providerSuggestions.map((suggestion, index) => (
                                    <option key={index} value={suggestion} />
                                ))}
                            </datalist>
                            {errors.provider && (
                                <p className="text-sm text-red-500">{errors.provider.message}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="subscriptionPlan">Subscription Plan *</Label>
                        <Input
                            id="subscriptionPlan"
                            {...register('subscriptionPlan')}
                            placeholder="e.g., Pro, Enterprise, Basic"
                            className={errors.subscriptionPlan ? 'border-red-500' : ''}
                        />
                        {errors.subscriptionPlan && (
                            <p className="text-sm text-red-500">{errors.subscriptionPlan.message}</p>
                        )}
                    </div>

                    {/* API Key Section */}
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="encryptedApiKey">API Key *</Label>
                            <div className="relative">
                                <Input
                                    id="encryptedApiKey"
                                    type={showApiKey ? 'text' : 'password'}
                                    {...register('encryptedApiKey')}
                                    placeholder="Enter your API key"
                                    className={errors.encryptedApiKey ? 'border-red-500' : ''}
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="absolute right-2 top-1/2 transform -translate-y-1/2"
                                    onClick={() => setShowApiKey(!showApiKey)}
                                >
                                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </Button>
                            </div>
                            {errors.encryptedApiKey && (
                                <p className="text-sm text-red-500">{errors.encryptedApiKey.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="encryptedSecrets">Additional Secrets (Optional)</Label>
                            <div className="relative">
                                <Input
                                    id="encryptedSecrets"
                                    type={showSecrets ? 'text' : 'password'}
                                    {...register('encryptedSecrets')}
                                    placeholder="Additional API secrets or tokens"
                                />
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="absolute right-2 top-1/2 transform -translate-y-1/2"
                                    onClick={() => setShowSecrets(!showSecrets)}
                                >
                                    {showSecrets ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Pricing and Expiry */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="monthlyPrice">Monthly Price ($)</Label>
                            <Input
                                id="monthlyPrice"
                                type="number"
                                step="0.01"
                                min="0"
                                {...register('monthlyPrice', { valueAsNumber: true })}
                                placeholder="0.00"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="yearlyPrice">Yearly Price ($)</Label>
                            <Input
                                id="yearlyPrice"
                                type="number"
                                step="0.01"
                                min="0"
                                {...register('yearlyPrice', { valueAsNumber: true })}
                                placeholder="0.00"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="expiryDate">Expiry Date *</Label>
                            <Input
                                id="expiryDate"
                                type="date"
                                {...register('expiryDate')}
                                className={errors.expiryDate ? 'border-red-500' : ''}
                            />
                            {errors.expiryDate && (
                                <p className="text-sm text-red-500">{errors.expiryDate.message}</p>
                            )}
                        </div>
                    </div>

                    {(errors.monthlyPrice || errors.yearlyPrice) && (
                        <p className="text-sm text-red-500">Either monthly or yearly price must be provided</p>
                    )}

                    {/* Auto Renew */}
                    <div className="flex items-center space-x-2">
                        <input
                            id="autoRenew"
                            type="checkbox"
                            {...register('autoRenew')}
                            className="rounded border-gray-300"
                        />
                        <Label htmlFor="autoRenew">Auto-renew subscription</Label>
                    </div>

                    {/* Linked Projects */}
                    <div className="space-y-2">
                        <Label>Linked Projects</Label>
                        <div className="flex space-x-2">
                            <Input
                                value={newProject}
                                onChange={(e) => setNewProject(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="Add project name"
                                className="flex-1"
                            />
                            <Button type="button" onClick={addProject} size="sm">
                                <Plus className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-2">
                            {linkedProjects.map((project, index) => (
                                <Badge key={index} variant="secondary" className="flex items-center gap-1">
                                    {project}
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => removeProject(project)}
                                        className="h-4 w-4 p-0 hover:bg-transparent"
                                    >
                                        <X className="h-3 w-3" />
                                    </Button>
                                </Badge>
                            ))}
                        </div>
                    </div>

                    {/* Form Actions */}
                    <div className="flex justify-end space-x-2 pt-4">
                        <Button type="button" variant="outline" onClick={onCancel}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? 'Saving...' : subscription ? 'Update Subscription' : 'Add Subscription'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}