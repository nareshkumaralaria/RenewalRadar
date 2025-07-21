'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    FileText,
    Download,
    Search,
    Filter,
    Shield,
    Activity,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Eye,
    Archive,
    Settings,
    BarChart3,
    Clock,
    User
} from 'lucide-react';
import { auditLogApi, AuditLog, AuditLogFilters, AuditLogStats } from '@/lib/auditLogApi';

interface AuditLogViewerProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function AuditLogViewer({ userRole }: AuditLogViewerProps) {
    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
    const [statistics, setStatistics] = useState<AuditLogStats | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Pagination and filtering
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filters, setFilters] = useState<AuditLogFilters>({});
    const [searchTerm, setSearchTerm] = useState('');

    // Selected log for details
    const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
    const [showDetailsDialog, setShowDetailsDialog] = useState(false);

    // Retention and archiving
    const [showRetentionDialog, setShowRetentionDialog] = useState(false);
    const [showArchiveDialog, setShowArchiveDialog] = useState(false);
    const [retentionDays, setRetentionDays] = useState(90);
    const [autoArchive, setAutoArchive] = useState(false);
    const [archiveAfterDays, setArchiveAfterDays] = useState(365);
    const [archiveDate, setArchiveDate] = useState('');

    const canViewAuditLogs = ['super_admin', 'admin'].includes(userRole);

    useEffect(() => {
        if (canViewAuditLogs) {
            loadAuditLogs();
            loadStatistics();
        }
    }, [canViewAuditLogs, currentPage, filters]);

    const loadAuditLogs = async () => {
        try {
            setLoading(true);
            setError(null);

            const searchFilters = { ...filters };
            if (searchTerm) {
                searchFilters.search = searchTerm;
            }

            const response = await auditLogApi.getAuditLogs(
                searchFilters,
                currentPage,
                20,
                'timestamp',
                'desc'
            );

            if (response.success) {
                setAuditLogs(response.data.logs);
                setTotalPages(response.data.pagination.pages);
            }
        } catch (error) {
            console.error('Failed to load audit logs:', error);
            setError('Failed to load audit logs');
        } finally {
            setLoading(false);
        }
    };
    const loadStatistics = async () => {
        try {
            const response = await auditLogApi.getAuditStats(filters);
            if (response.success) {
                setStatistics(response.data.statistics);
            }
        } catch (error) {
            console.error('Failed to load statistics:', error);
        }
    };

    const handleSearch = () => {
        setCurrentPage(1);
        loadAuditLogs();
    };

    const handleFilterChange = (key: keyof AuditLogFilters, value: string | boolean | undefined) => {
        setFilters(prev => ({
            ...prev,
            [key]: value === '' ? undefined : value
        }));
        setCurrentPage(1);
    };

    const handleExportLogs = async (format: 'csv' | 'json') => {
        try {
            setError(null);
            const response = await auditLogApi.exportAuditLogs(filters, format);

            // Create download link
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `audit-logs-${new Date().toISOString().split('T')[0]}.${format}`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            setSuccess(`Audit logs exported successfully as ${format.toUpperCase()}`);
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to export audit logs'
                : 'Failed to export audit logs';
            setError(errorMessage);
        }
    };

    const handleUpdateRetentionSettings = async () => {
        try {
            setError(null);
            const response = await auditLogApi.updateRetentionSettings({
                retentionDays,
                autoArchive,
                archiveAfterDays
            });

            if (response.success) {
                setSuccess('Retention settings updated successfully');
                setShowRetentionDialog(false);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to update retention settings'
                : 'Failed to update retention settings';
            setError(errorMessage);
        }
    };

    const handleArchiveLogs = async () => {
        if (!archiveDate) {
            setError('Please select a date for archiving');
            return;
        }

        try {
            setError(null);
            const response = await auditLogApi.archiveAuditLogs(archiveDate);

            if (response.success) {
                setSuccess(`Successfully archived logs older than ${new Date(archiveDate).toLocaleDateString()}`);
                setShowArchiveDialog(false);
                setArchiveDate('');
                loadAuditLogs(); // Refresh the logs
                loadStatistics(); // Refresh statistics
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to archive logs'
                : 'Failed to archive logs';
            setError(errorMessage);
        }
    };

    const loadRetentionSettings = async () => {
        try {
            const response = await auditLogApi.getRetentionSettings();
            if (response.success) {
                const settings = response.data.settings;
                setRetentionDays(settings.retentionDays || 90);
                setAutoArchive(settings.autoArchive || false);
                setArchiveAfterDays(settings.archiveAfterDays || 365);
            }
        } catch (error) {
            console.error('Failed to load retention settings:', error);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    const getActionIcon = (action: string) => {
        switch (action.toLowerCase()) {
            case 'login':
                return <Shield className="w-4 h-4 text-green-600" />;
            case 'logout':
                return <Shield className="w-4 h-4 text-gray-600" />;
            case 'failed_login':
                return <Shield className="w-4 h-4 text-red-600" />;
            case 'create_user':
            case 'create_subscription':
                return <CheckCircle className="w-4 h-4 text-green-600" />;
            case 'update_user':
            case 'update_subscription':
                return <Activity className="w-4 h-4 text-yellow-600" />;
            case 'delete_user':
            case 'delete_subscription':
                return <XCircle className="w-4 h-4 text-red-600" />;
            case 'view_user':
            case 'view_subscription':
                return <Eye className="w-4 h-4 text-blue-600" />;
            default:
                return <Activity className="w-4 h-4 text-gray-600" />;
        }
    };

    const getStatusBadge = (success: boolean) => {
        return success ? (
            <Badge className="bg-green-100 text-green-800">
                <CheckCircle className="w-3 h-3 mr-1" />
                Success
            </Badge>
        ) : (
            <Badge className="bg-red-100 text-red-800">
                <XCircle className="w-3 h-3 mr-1" />
                Failed
            </Badge>
        );
    };

    const getResourceTypeColor = (resourceType: string) => {
        switch (resourceType.toLowerCase()) {
            case 'user': return 'bg-blue-100 text-blue-800';
            case 'apisubscription': return 'bg-green-100 text-green-800';
            case 'system': return 'bg-purple-100 text-purple-800';
            case 'authentication': return 'bg-yellow-100 text-yellow-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };
    if (!canViewAuditLogs) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need Admin or Super Admin privileges to view audit logs.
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

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center">
                        <FileText className="w-6 h-6 mr-2" />
                        Audit Log Viewer
                    </h1>
                    <p className="text-gray-600">Monitor system activities and security events</p>
                </div>
                <div className="flex space-x-2">
                    <Button variant="outline" onClick={() => handleExportLogs('csv')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export CSV
                    </Button>
                    <Button variant="outline" onClick={() => handleExportLogs('json')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export JSON
                    </Button>
                </div>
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

            {/* Statistics Cards */}
            {statistics && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                                    <FileText className="w-4 h-4 text-blue-600" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-600">Total Logs</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.totalLogs}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                                    <CheckCircle className="w-4 h-4 text-green-600" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-600">Successful</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.successfulActions}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                                    <XCircle className="w-4 h-4 text-red-600" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-600">Failed</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.failedActions}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center">
                                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                                    <User className="w-4 h-4 text-purple-600" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-600">Unique Users</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.uniqueUsers}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
            <Tabs defaultValue="logs" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="logs">Audit Logs</TabsTrigger>
                    <TabsTrigger value="security">Security Events</TabsTrigger>
                    <TabsTrigger value="analytics">Analytics</TabsTrigger>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                </TabsList>

                <TabsContent value="logs" className="space-y-6">
                    {/* Search and Filters */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Filter className="w-5 h-5 mr-2" />
                                Search & Filter
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <Label htmlFor="search">Search</Label>
                                    <div className="flex space-x-2">
                                        <Input
                                            id="search"
                                            placeholder="Search logs..."
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                                        />
                                        <Button onClick={handleSearch} size="sm">
                                            <Search className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>

                                <div>
                                    <Label htmlFor="actionFilter">Action</Label>
                                    <Select value={filters.action || ''} onValueChange={(value) => handleFilterChange('action', value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All actions" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All actions</SelectItem>
                                            <SelectItem value="LOGIN">Login</SelectItem>
                                            <SelectItem value="LOGOUT">Logout</SelectItem>
                                            <SelectItem value="CREATE_USER">Create User</SelectItem>
                                            <SelectItem value="UPDATE_USER">Update User</SelectItem>
                                            <SelectItem value="DELETE_USER">Delete User</SelectItem>
                                            <SelectItem value="CREATE_SUBSCRIPTION">Create Subscription</SelectItem>
                                            <SelectItem value="UPDATE_SUBSCRIPTION">Update Subscription</SelectItem>
                                            <SelectItem value="DELETE_SUBSCRIPTION">Delete Subscription</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="resourceFilter">Resource Type</Label>
                                    <Select value={filters.resourceType || ''} onValueChange={(value) => handleFilterChange('resourceType', value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All resources" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All resources</SelectItem>
                                            <SelectItem value="User">User</SelectItem>
                                            <SelectItem value="APISubscription">API Subscription</SelectItem>
                                            <SelectItem value="System">System</SelectItem>
                                            <SelectItem value="Authentication">Authentication</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="successFilter">Status</Label>
                                    <Select value={filters.success?.toString() || ''} onValueChange={(value) => handleFilterChange('success', value === '' ? undefined : value === 'true')}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All statuses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All statuses</SelectItem>
                                            <SelectItem value="true">Success</SelectItem>
                                            <SelectItem value="false">Failed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <Label htmlFor="startDate">Start Date</Label>
                                    <Input
                                        id="startDate"
                                        type="datetime-local"
                                        value={filters.startDate || ''}
                                        onChange={(e) => handleFilterChange('startDate', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="endDate">End Date</Label>
                                    <Input
                                        id="endDate"
                                        type="datetime-local"
                                        value={filters.endDate || ''}
                                        onChange={(e) => handleFilterChange('endDate', e.target.value)}
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    {/* Audit Logs Table */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Audit Logs</CardTitle>
                            <CardDescription>
                                System activity logs and user actions
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="text-center py-8">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                                    <p className="mt-2 text-gray-600">Loading audit logs...</p>
                                </div>
                            ) : auditLogs.length === 0 ? (
                                <div className="text-center py-8">
                                    <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No audit logs found</h3>
                                    <p className="text-gray-600">
                                        No logs match your current filters.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {auditLogs.map((log) => (
                                        <div
                                            key={log._id}
                                            className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer"
                                            onClick={() => {
                                                setSelectedLog(log);
                                                setShowDetailsDialog(true);
                                            }}
                                        >
                                            <div className="flex items-center space-x-4">
                                                <div className="flex-shrink-0">
                                                    {getActionIcon(log.action)}
                                                </div>
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-2">
                                                        <h4 className="font-medium text-gray-900">
                                                            {log.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                                                        </h4>
                                                        {getStatusBadge(log.success)}
                                                        <Badge className={getResourceTypeColor(log.resourceType)}>
                                                            {log.resourceType}
                                                        </Badge>
                                                    </div>
                                                    <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                                                        <span className="flex items-center">
                                                            <User className="w-3 h-3 mr-1" />
                                                            {log.userId.email}
                                                        </span>
                                                        <span className="flex items-center">
                                                            <Clock className="w-3 h-3 mr-1" />
                                                            {formatDate(log.timestamp)}
                                                        </span>
                                                        <span>IP: {log.ipAddress}</span>
                                                        {log.errorMessage && (
                                                            <span className="text-red-600">
                                                                Error: {log.errorMessage}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button variant="outline" size="sm">
                                                <Eye className="w-4 h-4 mr-2" />
                                                Details
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between mt-6">
                                    <Button
                                        variant="outline"
                                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                        disabled={currentPage === 1}
                                    >
                                        Previous
                                    </Button>
                                    <span className="text-sm text-gray-600">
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
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="security">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center py-8">
                                <Shield className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                <h3 className="text-lg font-medium text-gray-900 mb-2">Security Events</h3>
                                <p className="text-gray-600">
                                    Security-related audit logs and failed authentication attempts
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="analytics">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="text-center py-8">
                                <BarChart3 className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                <h3 className="text-lg font-medium text-gray-900 mb-2">Analytics</h3>
                                <p className="text-gray-600">
                                    Audit log analytics and trends visualization
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="settings">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Settings className="w-5 h-5 mr-2" />
                                Audit Log Settings
                            </CardTitle>
                            <CardDescription>
                                Configure audit log retention and archiving
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-4 border rounded-lg">
                                    <div>
                                        <h4 className="font-medium">Log Retention</h4>
                                        <p className="text-sm text-gray-600">
                                            Configure how long audit logs are kept
                                        </p>
                                    </div>
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            loadRetentionSettings();
                                            setShowRetentionDialog(true);
                                        }}
                                    >
                                        <Settings className="w-4 h-4 mr-2" />
                                        Configure
                                    </Button>
                                </div>
                                <div className="flex items-center justify-between p-4 border rounded-lg">
                                    <div>
                                        <h4 className="font-medium">Archive Old Logs</h4>
                                        <p className="text-sm text-gray-600">
                                            Archive logs older than specified date
                                        </p>
                                    </div>
                                    <Button
                                        variant="outline"
                                        onClick={() => setShowArchiveDialog(true)}
                                    >
                                        <Archive className="w-4 h-4 mr-2" />
                                        Archive
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Log Details Dialog */}
            <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center">
                            <FileText className="w-5 h-5 mr-2" />
                            Audit Log Details
                        </DialogTitle>
                        <DialogDescription>
                            Detailed information about the selected audit log entry
                        </DialogDescription>
                    </DialogHeader>

                    {selectedLog && (
                        <div className="space-y-6">
                            {/* Basic Information */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">Basic Information</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Action</Label>
                                            <p className="text-sm">{selectedLog.action.replace(/_/g, ' ')}</p>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Status</Label>
                                            <div className="mt-1">{getStatusBadge(selectedLog.success)}</div>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Resource Type</Label>
                                            <div className="mt-1">
                                                <Badge className={getResourceTypeColor(selectedLog.resourceType)}>
                                                    {selectedLog.resourceType}
                                                </Badge>
                                            </div>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Timestamp</Label>
                                            <p className="text-sm">{formatDate(selectedLog.timestamp)}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* User Information */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg">User Information</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Email</Label>
                                            <p className="text-sm">{selectedLog.userId.email}</p>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Role</Label>
                                            <p className="text-sm">{selectedLog.userId.role}</p>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">IP Address</Label>
                                            <p className="text-sm">{selectedLog.ipAddress}</p>
                                        </div>
                                        <div>
                                            <Label className="text-sm font-medium text-gray-600">Session ID</Label>
                                            <p className="text-sm">{selectedLog.sessionId || 'N/A'}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <Label className="text-sm font-medium text-gray-600">User Agent</Label>
                                        <p className="text-sm break-all">{selectedLog.userAgent}</p>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Changes and Metadata */}
                            {(Object.keys(selectedLog.changes).length > 0 || selectedLog.metadata) && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-lg">Changes & Metadata</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {Object.keys(selectedLog.changes).length > 0 && (
                                            <div>
                                                <Label className="text-sm font-medium text-gray-600">Changes</Label>
                                                <pre className="text-xs bg-gray-50 p-3 rounded-lg overflow-x-auto">
                                                    {JSON.stringify(selectedLog.changes, null, 2)}
                                                </pre>
                                            </div>
                                        )}
                                        {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
                                            <div>
                                                <Label className="text-sm font-medium text-gray-600">Metadata</Label>
                                                <pre className="text-xs bg-gray-50 p-3 rounded-lg overflow-x-auto">
                                                    {JSON.stringify(selectedLog.metadata, null, 2)}
                                                </pre>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            )}

                            {/* Error Information */}
                            {selectedLog.errorMessage && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-lg text-red-600">Error Information</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="text-sm text-red-600">{selectedLog.errorMessage}</p>
                                    </CardContent>
                                </Card>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Retention Settings Dialog */}
            <Dialog open={showRetentionDialog} onOpenChange={setShowRetentionDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center">
                            <Settings className="w-5 h-5 mr-2" />
                            Audit Log Retention Settings
                        </DialogTitle>
                        <DialogDescription>
                            Configure how long audit logs are kept in the system
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <Label htmlFor="retentionDays">Retention Period (Days)</Label>
                            <Input
                                id="retentionDays"
                                type="number"
                                value={retentionDays}
                                onChange={(e) => setRetentionDays(parseInt(e.target.value) || 90)}
                                min="1"
                                max="3650"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Logs older than this will be automatically deleted
                            </p>
                        </div>

                        <div className="flex items-center space-x-2">
                            <input
                                type="checkbox"
                                id="autoArchive"
                                checked={autoArchive}
                                onChange={(e) => setAutoArchive(e.target.checked)}
                                className="rounded border-gray-300"
                            />
                            <Label htmlFor="autoArchive">Enable automatic archiving</Label>
                        </div>

                        {autoArchive && (
                            <div>
                                <Label htmlFor="archiveAfterDays">Archive After (Days)</Label>
                                <Input
                                    id="archiveAfterDays"
                                    type="number"
                                    value={archiveAfterDays}
                                    onChange={(e) => setArchiveAfterDays(parseInt(e.target.value) || 365)}
                                    min="30"
                                    max="3650"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Logs older than this will be archived before deletion
                                </p>
                            </div>
                        )}

                        <div className="flex justify-end space-x-2 pt-4">
                            <Button variant="outline" onClick={() => setShowRetentionDialog(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleUpdateRetentionSettings}>
                                Save Settings
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Archive Logs Dialog */}
            <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center">
                            <Archive className="w-5 h-5 mr-2" />
                            Archive Audit Logs
                        </DialogTitle>
                        <DialogDescription>
                            Archive logs older than the specified date
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <Label htmlFor="archiveDate">Archive logs older than</Label>
                            <Input
                                id="archiveDate"
                                type="date"
                                value={archiveDate}
                                onChange={(e) => setArchiveDate(e.target.value)}
                                max={new Date().toISOString().split('T')[0]}
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Logs older than this date will be archived and removed from the active database
                            </p>
                        </div>

                        <Alert>
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription>
                                This action cannot be undone. Archived logs will be exported and then removed from the active database.
                            </AlertDescription>
                        </Alert>

                        <div className="flex justify-end space-x-2 pt-4">
                            <Button variant="outline" onClick={() => setShowArchiveDialog(false)}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleArchiveLogs}
                                disabled={!archiveDate}
                                variant="destructive"
                            >
                                Archive Logs
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}