'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Bell,
    Settings,
    Mail,
    Play,
    RefreshCw,
    AlertTriangle,
    CheckCircle,
    TrendingUp,
    Activity
} from 'lucide-react';
import { api } from '@/lib/api';
import { NotificationHistory } from './NotificationHistory';
import { EmailTemplatePreview } from './EmailTemplatePreview';

interface NotificationDashboardProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

interface SchedulerStatus {
    enabled: boolean;
    running: boolean;
    cronExpression: string;
    lastRunTime: string | null;
    lastRunResult: {
        totalChecked: number;
        remindersFound: number;
        notificationsSent: number;
        notificationsFailed: number;
        processingTimeMs: number;
    } | null;
    nextRunTime: string | null;
}

interface SchedulerConfig {
    enabled: boolean;
    cronExpression: string;
    batchSize: number;
    maxConcurrentNotifications: number;
    retryDelayMinutes: number;
    maxRetries: number;
}

interface NotificationStats {
    totalSent: number;
    successRate: number;
    failureCount: number;
    topFailureReasons: Array<{
        reason: string;
        count: number;
    }>;
}

export function NotificationDashboard({ userRole }: NotificationDashboardProps) {
    const [schedulerStatus, setSchedulerStatus] = useState<SchedulerStatus | null>(null);
    const [schedulerConfig, setSchedulerConfig] = useState<SchedulerConfig | null>(null);
    const [stats, setStats] = useState<NotificationStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [triggering, setTriggering] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const canManageScheduler = ['super_admin', 'admin'].includes(userRole);

    useEffect(() => {
        if (canManageScheduler) {
            loadSchedulerStatus();
            loadNotificationStats();
        }
    }, [canManageScheduler]);

    const loadSchedulerStatus = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await api.get('/notifications/scheduler/status');
            if (response.data.success) {
                setSchedulerStatus(response.data.data.status);
                setSchedulerConfig(response.data.data.config);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load scheduler status'
                : 'Failed to load scheduler status';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const loadNotificationStats = async () => {
        try {
            const response = await api.get('/notifications/stats?days=30');
            if (response.data.success) {
                setStats(response.data.data.stats);
            }
        } catch (error) {
            console.error('Failed to load notification stats:', error);
        }
    };

    const triggerManualCheck = async () => {
        try {
            setTriggering(true);
            setError(null);

            const response = await api.post('/notifications/scheduler/trigger');
            if (response.data.success) {
                const result = response.data.data.result;
                setSuccess(
                    `Manual check completed: ${result.notificationsSent} notifications sent, ` +
                    `${result.notificationsFailed} failed, processed in ${result.processingTimeMs}ms`
                );

                // Reload status to get updated information
                await loadSchedulerStatus();
                await loadNotificationStats();

                // Clear success message after 5 seconds
                setTimeout(() => setSuccess(null), 5000);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to trigger manual check'
                : 'Failed to trigger manual check';
            setError(errorMessage);
        } finally {
            setTriggering(false);
        }
    };

    const formatDate = (dateString: string | null) => {
        if (!dateString) return 'Never';
        return new Date(dateString).toLocaleString();
    };

    const getStatusBadge = (enabled: boolean, running: boolean) => {
        if (!enabled) {
            return <Badge variant="secondary">Disabled</Badge>;
        }
        if (running) {
            return <Badge variant="default" className="bg-green-500">Running</Badge>;
        }
        return <Badge variant="outline">Idle</Badge>;
    };

    if (!canManageScheduler) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <Bell className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need admin privileges to access the notification dashboard.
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
                    <p className="mt-2 text-gray-600">Loading notification dashboard...</p>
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
                        <Bell className="w-6 h-6 mr-2" />
                        Notification Dashboard
                    </h1>
                    <p className="text-gray-600">Monitor and manage automated reminder notifications</p>
                </div>
                <Button variant="outline" onClick={() => {
                    loadSchedulerStatus();
                    loadNotificationStats();
                }}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                </Button>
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

            <Tabs defaultValue="overview" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="scheduler">Scheduler</TabsTrigger>
                    <TabsTrigger value="history">History</TabsTrigger>
                    <TabsTrigger value="templates">Templates</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-6">
                    {/* Statistics Cards */}
                    {stats && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <Mail className="h-8 w-8 text-blue-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Total Sent</p>
                                            <p className="text-2xl font-bold">{stats.totalSent}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <TrendingUp className="h-8 w-8 text-green-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Success Rate</p>
                                            <p className="text-2xl font-bold">{stats.successRate.toFixed(1)}%</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <CheckCircle className="h-8 w-8 text-green-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Successful</p>
                                            <p className="text-2xl font-bold">{stats.totalSent - stats.failureCount}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardContent className="pt-6">
                                    <div className="flex items-center">
                                        <AlertTriangle className="h-8 w-8 text-red-600" />
                                        <div className="ml-4">
                                            <p className="text-sm font-medium text-gray-600">Failed</p>
                                            <p className="text-2xl font-bold">{stats.failureCount}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}

                    {/* Scheduler Status */}
                    {schedulerStatus && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center">
                                    <Activity className="w-5 h-5 mr-2" />
                                    Scheduler Status
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-medium text-gray-600">Status:</span>
                                            {getStatusBadge(schedulerStatus.enabled, schedulerStatus.running)}
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-medium text-gray-600">Schedule:</span>
                                            <code className="text-sm bg-gray-100 px-2 py-1 rounded">
                                                {schedulerStatus.cronExpression}
                                            </code>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-medium text-gray-600">Last Run:</span>
                                            <span className="text-sm">{formatDate(schedulerStatus.lastRunTime)}</span>
                                        </div>
                                    </div>

                                    {schedulerStatus.lastRunResult && (
                                        <div className="space-y-2">
                                            <h4 className="font-medium text-sm">Last Run Results:</h4>
                                            <div className="text-sm space-y-1">
                                                <div className="flex justify-between">
                                                    <span>Checked:</span>
                                                    <span>{schedulerStatus.lastRunResult.totalChecked}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Reminders Found:</span>
                                                    <span>{schedulerStatus.lastRunResult.remindersFound}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Sent:</span>
                                                    <span className="text-green-600">{schedulerStatus.lastRunResult.notificationsSent}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Failed:</span>
                                                    <span className="text-red-600">{schedulerStatus.lastRunResult.notificationsFailed}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Processing Time:</span>
                                                    <span>{schedulerStatus.lastRunResult.processingTimeMs}ms</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Top Failure Reasons */}
                    {stats && stats.topFailureReasons.length > 0 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Top Failure Reasons</CardTitle>
                                <CardDescription>Most common notification delivery failures</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    {stats.topFailureReasons.slice(0, 5).map((reason, index) => (
                                        <div key={index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                                            <span className="text-sm text-gray-700 truncate flex-1 mr-2">
                                                {reason.reason}
                                            </span>
                                            <Badge variant="outline">{reason.count}</Badge>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                <TabsContent value="scheduler" className="space-y-6">
                    {/* Scheduler Controls */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Settings className="w-5 h-5 mr-2" />
                                Scheduler Controls
                            </CardTitle>
                            <CardDescription>
                                Manage the automated reminder scheduler
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between p-4 border rounded-lg">
                                <div>
                                    <h4 className="font-medium">Manual Reminder Check</h4>
                                    <p className="text-sm text-gray-600">
                                        Trigger an immediate check for due reminders
                                    </p>
                                </div>
                                <Button
                                    onClick={triggerManualCheck}
                                    disabled={triggering}
                                >
                                    {triggering ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                            Running...
                                        </>
                                    ) : (
                                        <>
                                            <Play className="w-4 h-4 mr-2" />
                                            Trigger Check
                                        </>
                                    )}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Scheduler Configuration */}
                    {schedulerConfig && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Current Configuration</CardTitle>
                                <CardDescription>
                                    Current scheduler settings and parameters
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Enabled:</span>
                                            <Badge variant={schedulerConfig.enabled ? 'default' : 'secondary'}>
                                                {schedulerConfig.enabled ? 'Yes' : 'No'}
                                            </Badge>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Cron Expression:</span>
                                            <code className="text-sm bg-gray-100 px-2 py-1 rounded">
                                                {schedulerConfig.cronExpression}
                                            </code>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Batch Size:</span>
                                            <span className="text-sm">{schedulerConfig.batchSize}</span>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Max Concurrent:</span>
                                            <span className="text-sm">{schedulerConfig.maxConcurrentNotifications}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Retry Delay:</span>
                                            <span className="text-sm">{schedulerConfig.retryDelayMinutes} min</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-sm font-medium text-gray-600">Max Retries:</span>
                                            <span className="text-sm">{schedulerConfig.maxRetries}</span>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                <TabsContent value="history">
                    <NotificationHistory />
                </TabsContent>

                <TabsContent value="templates">
                    <EmailTemplatePreview />
                </TabsContent>
            </Tabs>
        </div>
    );
}