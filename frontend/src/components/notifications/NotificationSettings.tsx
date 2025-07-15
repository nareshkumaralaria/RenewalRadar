'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Bell,
    Settings,
    Users,
    Mail,
    Plus,
    X,
    Save,
    TestTube,
    History,
    AlertTriangle,
    CheckCircle,
    Clock,
    Send
} from 'lucide-react';
import { api } from '@/lib/api';

interface NotificationSettingsProps {
    subscriptionId: string;
    subscriptionName: string;
    onClose?: () => void;
}

interface NotificationSettings {
    _id?: string;
    apiSubscriptionId: string;
    reminderDays: number[];
    recipients: Array<{
        _id: string;
        email: string;
        role: string;
    }>;
    isActive: boolean;
    emailTemplate: string;
    customMessage?: string;
    lastNotificationSent?: string;
}

interface User {
    _id: string;
    email: string;
    role: string;
}

export function NotificationSettings({ subscriptionId, subscriptionName, onClose }: NotificationSettingsProps) {
    const [settings, setSettings] = useState<NotificationSettings | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Form state
    const [reminderDays, setReminderDays] = useState<number[]>([7, 3, 1]);
    const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
    const [isActive, setIsActive] = useState(true);
    const [emailTemplate, setEmailTemplate] = useState('default');
    const [customMessage, setCustomMessage] = useState('');
    const [newReminderDay, setNewReminderDay] = useState('');

    // Template options
    const templateOptions = [
        { value: 'default', label: 'Default', description: 'Standard professional reminder' },
        { value: 'urgent', label: 'Urgent', description: 'Critical alert with red styling' },
        { value: 'friendly', label: 'Friendly', description: 'Casual, approachable tone' },
        { value: 'formal', label: 'Formal', description: 'Business-formal template' }
    ];

    // Load notification settings and users
    const loadNotificationSettings = React.useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await api.get(`/notifications/settings/${subscriptionId}`);
            if (response.data.success) {
                const settingsData = response.data.data.settings;
                if (settingsData) {
                    setSettings(settingsData);
                    setReminderDays(settingsData.reminderDays || [7, 3, 1]);
                    setSelectedRecipients(settingsData.recipients.map((r: { _id: string }) => r._id));
                    setIsActive(settingsData.isActive);
                    setEmailTemplate(settingsData.emailTemplate || 'default');
                    setCustomMessage(settingsData.customMessage || '');
                }
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load notification settings'
                : 'Failed to load notification settings';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    }, [subscriptionId]);

    const loadUsers = React.useCallback(async () => {
        try {
            const response = await api.get('/users');
            if (response.data.success) {
                setUsers(response.data.data.users || []);
            }
        } catch (error) {
            console.error('Failed to load users:', error);
        }
    }, []);

    useEffect(() => {
        loadNotificationSettings();
        loadUsers();
    }, [subscriptionId, loadNotificationSettings, loadUsers]);

    const handleSave = async () => {
        try {
            setSaving(true);
            setError(null);

            if (reminderDays.length === 0) {
                setError('At least one reminder day is required');
                return;
            }

            if (selectedRecipients.length === 0) {
                setError('At least one recipient is required');
                return;
            }

            const payload = {
                apiSubscriptionId: subscriptionId,
                reminderDays: reminderDays.sort((a, b) => b - a), // Sort descending
                recipients: selectedRecipients,
                isActive,
                emailTemplate,
                customMessage: customMessage.trim() || undefined
            };

            let response;
            if (settings?._id) {
                // Update existing settings
                response = await api.put(`/notifications/settings/${subscriptionId}`, payload);
            } else {
                // Create new settings
                response = await api.post('/notifications/settings', payload);
            }

            if (response.data.success) {
                setSuccess('Notification settings saved successfully');
                await loadNotificationSettings(); // Reload to get updated data

                // Clear success message after 3 seconds
                setTimeout(() => setSuccess(null), 3000);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to save notification settings'
                : 'Failed to save notification settings';
            setError(errorMessage);
        } finally {
            setSaving(false);
        }
    };

    const handleTestNotification = async () => {
        try {
            setTesting(true);
            setError(null);

            const response = await api.post(`/notifications/test/${subscriptionId}`, {
                templateType: emailTemplate,
                recipients: selectedRecipients.length > 0
                    ? users.filter(u => selectedRecipients.includes(u._id)).map(u => u.email)
                    : undefined
            });

            if (response.data.success) {
                setSuccess(`Test notification sent successfully to ${response.data.data.recipients.length} recipient(s)`);

                // Clear success message after 5 seconds
                setTimeout(() => setSuccess(null), 5000);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to send test notification'
                : 'Failed to send test notification';
            setError(errorMessage);
        } finally {
            setTesting(false);
        }
    };

    const addReminderDay = () => {
        const day = parseInt(newReminderDay);
        if (day > 0 && day <= 365 && !reminderDays.includes(day)) {
            setReminderDays([...reminderDays, day].sort((a, b) => b - a));
            setNewReminderDay('');
        }
    };

    const removeReminderDay = (day: number) => {
        setReminderDays(reminderDays.filter(d => d !== day));
    };

    const toggleRecipient = (userId: string) => {
        if (selectedRecipients.includes(userId)) {
            setSelectedRecipients(selectedRecipients.filter(id => id !== userId));
        } else {
            setSelectedRecipients([...selectedRecipients, userId]);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading notification settings...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center">
                        <Bell className="w-6 h-6 mr-2" />
                        Notification Settings
                    </h2>
                    <p className="text-gray-600">Configure reminders for {subscriptionName}</p>
                </div>
                {onClose && (
                    <Button variant="outline" onClick={onClose}>
                        <X className="w-4 h-4 mr-2" />
                        Close
                    </Button>
                )}
            </div>

            {/* Messages */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {success && (
                <Alert className="border-green-200 bg-green-50">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">{success}</AlertDescription>
                </Alert>
            )}

            <Tabs defaultValue="settings" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                    <TabsTrigger value="template">Template</TabsTrigger>
                    <TabsTrigger value="test">Test & Preview</TabsTrigger>
                </TabsList>

                <TabsContent value="settings" className="space-y-6">
                    {/* Basic Settings */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Settings className="w-5 h-5 mr-2" />
                                Basic Settings
                            </CardTitle>
                            <CardDescription>
                                Configure when and how reminders are sent
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Active Status */}
                            <div className="flex items-center space-x-2">
                                <input
                                    id="isActive"
                                    type="checkbox"
                                    checked={isActive}
                                    onChange={(e) => setIsActive(e.target.checked)}
                                    className="rounded border-gray-300"
                                />
                                <Label htmlFor="isActive">Enable notifications for this subscription</Label>
                            </div>

                            {/* Reminder Days */}
                            <div className="space-y-2">
                                <Label>Reminder Days (days before expiry)</Label>
                                <div className="flex flex-wrap gap-2 mb-2">
                                    {reminderDays.map((day) => (
                                        <Badge key={day} variant="secondary" className="flex items-center gap-1">
                                            {day} day{day !== 1 ? 's' : ''}
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => removeReminderDay(day)}
                                                className="h-4 w-4 p-0 hover:bg-transparent"
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </Badge>
                                    ))}
                                </div>
                                <div className="flex space-x-2">
                                    <Input
                                        type="number"
                                        min="1"
                                        max="365"
                                        value={newReminderDay}
                                        onChange={(e) => setNewReminderDay(e.target.value)}
                                        placeholder="Days before expiry"
                                        className="flex-1"
                                    />
                                    <Button
                                        type="button"
                                        onClick={addReminderDay}
                                        disabled={!newReminderDay || parseInt(newReminderDay) <= 0}
                                    >
                                        <Plus className="h-4 w-4" />
                                    </Button>
                                </div>
                                <p className="text-xs text-gray-500">
                                    Add multiple reminder days (e.g., 30, 7, 1 for reminders at 30, 7, and 1 days before expiry)
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Recipients */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Users className="w-5 h-5 mr-2" />
                                Recipients
                            </CardTitle>
                            <CardDescription>
                                Select who should receive reminder notifications
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {users.map((user) => (
                                    <div key={user._id} className="flex items-center space-x-2">
                                        <input
                                            id={`user-${user._id}`}
                                            type="checkbox"
                                            checked={selectedRecipients.includes(user._id)}
                                            onChange={() => toggleRecipient(user._id)}
                                            className="rounded border-gray-300"
                                        />
                                        <Label htmlFor={`user-${user._id}`} className="flex items-center space-x-2 cursor-pointer">
                                            <span>{user.email}</span>
                                            <Badge variant="outline" className="text-xs">
                                                {user.role}
                                            </Badge>
                                        </Label>
                                    </div>
                                ))}
                                {users.length === 0 && (
                                    <p className="text-gray-500 text-sm">No users available</p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Custom Message */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Mail className="w-5 h-5 mr-2" />
                                Custom Message
                            </CardTitle>
                            <CardDescription>
                                Add a custom message to include in reminder emails (optional)
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Textarea
                                value={customMessage}
                                onChange={(e) => setCustomMessage(e.target.value)}
                                placeholder="Enter a custom message to include in reminder emails..."
                                rows={3}
                                maxLength={1000}
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                {customMessage.length}/1000 characters
                            </p>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="template" className="space-y-6">
                    {/* Email Template Selection */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Mail className="w-5 h-5 mr-2" />
                                Email Template
                            </CardTitle>
                            <CardDescription>
                                Choose the style and tone for reminder emails
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {templateOptions.map((template) => (
                                    <div
                                        key={template.value}
                                        className={`p-4 border rounded-lg cursor-pointer transition-colors ${emailTemplate === template.value
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                            }`}
                                        onClick={() => setEmailTemplate(template.value)}
                                    >
                                        <div className="flex items-center space-x-2 mb-2">
                                            <input
                                                type="radio"
                                                name="emailTemplate"
                                                value={template.value}
                                                checked={emailTemplate === template.value}
                                                onChange={() => setEmailTemplate(template.value)}
                                                className="text-blue-600"
                                            />
                                            <Label className="font-medium cursor-pointer">
                                                {template.label}
                                            </Label>
                                        </div>
                                        <p className="text-sm text-gray-600">{template.description}</p>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="test" className="space-y-6">
                    {/* Test Notification */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <TestTube className="w-5 h-5 mr-2" />
                                Test Notification
                            </CardTitle>
                            <CardDescription>
                                Send a test notification to verify your settings
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="p-4 bg-gray-50 rounded-lg">
                                <h4 className="font-medium mb-2">Test Configuration:</h4>
                                <ul className="text-sm text-gray-600 space-y-1">
                                    <li>• Template: {templateOptions.find(t => t.value === emailTemplate)?.label}</li>
                                    <li>• Recipients: {selectedRecipients.length} selected</li>
                                    <li>• Custom message: {customMessage ? 'Yes' : 'No'}</li>
                                </ul>
                            </div>

                            <Button
                                onClick={handleTestNotification}
                                disabled={testing || selectedRecipients.length === 0}
                                className="w-full"
                            >
                                {testing ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                        Sending Test...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4 mr-2" />
                                        Send Test Notification
                                    </>
                                )}
                            </Button>

                            {selectedRecipients.length === 0 && (
                                <p className="text-sm text-amber-600">
                                    Please select at least one recipient to send a test notification.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    {/* Last Notification Info */}
                    {settings?.lastNotificationSent && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <History className="w-5 h-5 mr-2" />
                                    Last Notification
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center space-x-2 text-sm text-gray-600">
                                    <Clock className="w-4 h-4" />
                                    <span>
                                        Last sent: {new Date(settings.lastNotificationSent).toLocaleString()}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>
            </Tabs>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-2 pt-4 border-t">
                {onClose && (
                    <Button variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                )}
                <Button onClick={handleSave} disabled={saving}>
                    {saving ? (
                        <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Saving...
                        </>
                    ) : (
                        <>
                            <Save className="w-4 h-4 mr-2" />
                            Save Settings
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}