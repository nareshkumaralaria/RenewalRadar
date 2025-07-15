'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    History,
    Mail,
    CheckCircle,
    XCircle,
    AlertTriangle,
    RefreshCw,
    Filter,
    Calendar,
    User,
    MessageSquare
} from 'lucide-react';
import { api } from '@/lib/api';

interface NotificationHistoryProps {
    subscriptionId?: string;
    subscriptionName?: string;
}

interface NotificationLog {
    _id: string;
    userId: string;
    userEmail: string;
    action: string;
    timestamp: string;
    success: boolean;
    errorMessage?: string;
    metadata?: {
        templateType?: string;
        recipients?: string[];
        recipientCount?: number;
        notificationType?: string;
    };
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

export function NotificationHistory({ subscriptionId, subscriptionName }: NotificationHistoryProps) {
    const [logs, setLogs] = useState<NotificationLog[]>([]);
    const [stats, setStats] = useState<NotificationStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [filterPeriod, setFilterPeriod] = useState('30');
    const [filterStatus, setFilterStatus] = useState('all');

    const loadNotificationHistory = React.useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            // For now, we'll use the audit logs endpoint to get notification history
            // In a real implementation, you might want a dedicated notification history endpoint
            const params = new URLSearchParams({
                action: 'SEND_NOTIFICATION',
                limit: '50',
                page: '1'
            });

            if (subscriptionId) {
                params.append('resourceId', subscriptionId);
            }

            const response = await api.get(`/audit/logs?${params}`);
            if (response.data.success) {
                setLogs(response.data.data.logs || []);
            }
        } catch (error: unknown) {
            const message = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load notification history'
                : 'Failed to load notification history';
            setError(message);
        } finally {
            setLoading(false);
        }
    }, [subscriptionId]);

    const loadNotificationStats = React.useCallback(async () => {
        try {
            const response = await api.get(`/notifications/stats?days=${filterPeriod}`);
            if (response.data.success) {
                setStats(response.data.data.stats);
            }
        } catch (error) {
            console.error('Failed to load notification stats:', error);
        }
    }, [filterPeriod]);

    useEffect(() => {
        loadNotificationHistory();
        loadNotificationStats();
    }, [subscriptionId, filterPeriod, loadNotificationHistory, loadNotificationStats]);

    const getStatusBadge = (success: boolean, errorMessage?: string) => {
        if (success) {
            return (
                <Badge variant="default" className="bg-green-500">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Success
                </Badge>
            );
        } else {
            return (
                <Badge variant="destructive">
                    <XCircle className="w-3 h-3 mr-1" />
                    Failed
                </Badge>
            );
        }
    };

    const getActionIcon = (action: string) => {
        switch (action.toLowerCase()) {
            case 'send_notification':
            case 'send notification':
                return <Mail className="w-4 h-4" />;
            case 'send_test_notification':
            case 'send test notification':
                return <MessageSquare className="w-4 h-4" />;
            default:
                return <History className="w-4 h-4" />;
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    const filteredLogs = logs.filter(log => {
        if (filterStatus === 'success') return log.success;
        if (filterStatus === 'failed') return !log.success;
        return true;
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Loading notification history...</p>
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
                        <History className="w-6 h-6 mr-2" />
                        Notification History
                    </h2>
                    <p className="text-gray-600">
                        {subscriptionName
                            ? `Notification history for ${subscriptionName}`
                            : 'System-wide notification history'
                        }
                    </p>
                </div>
                <Button variant="outline" onClick={() => {
                    loadNotificationHistory();
                    loadNotificationStats();
                }}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Refresh
                </Button>
            </div>

            {/* Error Alert */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Statistics */}
            {stats && (
                <Card>
                    <CardHeader>
                        <CardTitle>Notification Statistics</CardTitle>
                        <CardDescription>
                            Statistics for the last {filterPeriod} days
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="text-center">
                                <div className="text-2xl font-bold text-blue-600">{stats.totalSent}</div>
                                <div className="text-sm text-gray-600">Total Sent</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-green-600">{stats.successRate.toFixed(1)}%</div>
                                <div className="text-sm text-gray-600">Success Rate</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-red-600">{stats.failureCount}</div>
                                <div className="text-sm text-gray-600">Failures</div>
                            </div>
                            <div className="text-center">
                                <div className="text-2xl font-bold text-gray-600">
                                    {stats.totalSent - stats.failureCount}
                                </div>
                                <div className="text-sm text-gray-600">Successful</div>
                            </div>
                        </div>

                        {stats.topFailureReasons.length > 0 && (
                            <div className="mt-4">
                                <h4 className="font-medium mb-2">Top Failure Reasons:</h4>
                                <div className="space-y-1">
                                    {stats.topFailureReasons.slice(0, 3).map((reason, index) => (
                                        <div key={index} className="flex justify-between text-sm">
                                            <span className="text-gray-600 truncate">{reason.reason}</span>
                                            <span className="font-medium">{reason.count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Filters */}
            <Card>
                <CardContent className="pt-6">
                    <div className="flex space-x-4">
                        <div className="flex items-center space-x-2">
                            <Filter className="w-4 h-4 text-gray-500" />
                            <Select value={filterPeriod} onValueChange={setFilterPeriod}>
                                <SelectTrigger className="w-32">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="7">Last 7 days</SelectItem>
                                    <SelectItem value="30">Last 30 days</SelectItem>
                                    <SelectItem value="90">Last 90 days</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                            <SelectTrigger className="w-32">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="success">Success Only</SelectItem>
                                <SelectItem value="failed">Failed Only</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Notification History */}
            <Card>
                <CardHeader>
                    <CardTitle>Recent Notifications</CardTitle>
                    <CardDescription>
                        {filteredLogs.length} notification{filteredLogs.length !== 1 ? 's' : ''} found
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {filteredLogs.length === 0 ? (
                        <div className="text-center py-8">
                            <History className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No notifications found</h3>
                            <p className="text-gray-600">
                                {filterStatus !== 'all'
                                    ? `No ${filterStatus} notifications found for the selected period.`
                                    : 'No notifications have been sent yet.'
                                }
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredLogs.map((log) => (
                                <div key={log._id} className="border rounded-lg p-4">
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-start space-x-3">
                                            <div className="mt-1">
                                                {getActionIcon(log.action)}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center space-x-2 mb-1">
                                                    <span className="font-medium">
                                                        {log.action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                                    </span>
                                                    {getStatusBadge(log.success, log.errorMessage)}
                                                </div>

                                                <div className="text-sm text-gray-600 space-y-1">
                                                    <div className="flex items-center space-x-4">
                                                        <div className="flex items-center space-x-1">
                                                            <User className="w-3 h-3" />
                                                            <span>{log.userEmail}</span>
                                                        </div>
                                                        <div className="flex items-center space-x-1">
                                                            <Calendar className="w-3 h-3" />
                                                            <span>{formatDate(log.timestamp)}</span>
                                                        </div>
                                                    </div>

                                                    {log.metadata && (
                                                        <div className="flex flex-wrap gap-2 mt-2">
                                                            {log.metadata.templateType && (
                                                                <Badge variant="outline" className="text-xs">
                                                                    Template: {log.metadata.templateType}
                                                                </Badge>
                                                            )}
                                                            {log.metadata.recipientCount && (
                                                                <Badge variant="outline" className="text-xs">
                                                                    Recipients: {log.metadata.recipientCount}
                                                                </Badge>
                                                            )}
                                                            {log.metadata.notificationType && (
                                                                <Badge variant="outline" className="text-xs">
                                                                    Type: {log.metadata.notificationType}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>

                                                {!log.success && log.errorMessage && (
                                                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                                                        <strong>Error:</strong> {log.errorMessage}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}