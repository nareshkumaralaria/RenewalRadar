'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
    Eye,
    EyeOff,
    RefreshCw,
    Key,
    Shield,
    AlertTriangle,
    CheckCircle,
    Copy,
    RotateCcw,
    Save,
    History,
    Lock
} from 'lucide-react';
import { api } from '@/lib/api';

interface APIKeyManagerProps {
    subscriptionId: string;
    userRole: 'super_admin' | 'admin' | 'developer';
    onKeyUpdated?: () => void;
}

interface KeyAccessLog {
    _id: string;
    userId: string;
    userEmail: string;
    action: 'view' | 'update' | 'rotate';
    timestamp: string;
    ipAddress: string;
    userAgent: string;
}

export function APIKeyManager({ subscriptionId, userRole, onKeyUpdated }: APIKeyManagerProps) {
    const [apiKey, setApiKey] = useState<string | null>(null);
    const [secrets, setSecrets] = useState<string | null>(null);
    const [showApiKey, setShowApiKey] = useState(false);
    const [showSecrets, setShowSecrets] = useState(false);
    const [loading, setLoading] = useState(false);
    const [updating, setUpdating] = useState(false);
    const [rotating, setRotating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [accessLogs, setAccessLogs] = useState<KeyAccessLog[]>([]);
    const [showLogs, setShowLogs] = useState(false);

    // Edit mode states
    const [editMode, setEditMode] = useState(false);
    const [newApiKey, setNewApiKey] = useState('');
    const [newSecrets, setNewSecrets] = useState('');
    const [updateNotes, setUpdateNotes] = useState('');

    // Role-based permissions
    const canViewKey = ['super_admin', 'admin', 'developer'].includes(userRole);
    const canEditKey = ['super_admin', 'admin'].includes(userRole);
    const canRotateKey = ['super_admin', 'admin'].includes(userRole);
    const canViewLogs = ['super_admin', 'admin'].includes(userRole);

    // Load API key and secrets
    const loadApiKey = async () => {
        if (!canViewKey) {
            setError('You do not have permission to view API keys');
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const response = await api.get(`/subscriptions/${subscriptionId}/key`);
            if (response.data.success) {
                setApiKey(response.data.data.apiKey);
                setSecrets(response.data.data.secrets || null);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load API key'
                : 'Failed to load API key';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    // Load access logs
    const loadAccessLogs = async () => {
        if (!canViewLogs) return;

        try {
            const response = await api.get(`/subscriptions/${subscriptionId}/key/logs`);
            if (response.data.success) {
                setAccessLogs(response.data.data.logs);
            }
        } catch {
            console.error('Failed to load access logs');
        }
    };

    // Handle showing API key
    const handleShowApiKey = () => {
        if (!apiKey) {
            loadApiKey();
        }
        setShowApiKey(!showApiKey);
    };

    // Handle showing secrets
    const handleShowSecrets = () => {
        if (!secrets && !showSecrets) {
            loadApiKey();
        }
        setShowSecrets(!showSecrets);
    };

    // Copy to clipboard
    const copyToClipboard = async (text: string, type: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setSuccess(`${type} copied to clipboard`);
            setTimeout(() => setSuccess(null), 2000);
        } catch (error) {
            setError(`Failed to copy ${type.toLowerCase()}`);
        }
    };

    // Update API key
    const handleUpdateKey = async () => {
        if (!canEditKey) {
            setError('You do not have permission to update API keys');
            return;
        }

        if (!newApiKey.trim()) {
            setError('API key cannot be empty');
            return;
        }

        try {
            setUpdating(true);
            setError(null);

            const response = await api.put(`/subscriptions/${subscriptionId}/key`, {
                apiKey: newApiKey,
                secrets: newSecrets || undefined,
                notes: updateNotes || undefined
            });

            if (response.data.success) {
                setApiKey(newApiKey);
                setSecrets(newSecrets || null);
                setSuccess('API key updated successfully');
                setEditMode(false);
                setNewApiKey('');
                setNewSecrets('');
                setUpdateNotes('');
                loadAccessLogs(); // Refresh logs
                onKeyUpdated?.();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to update API key'
                : 'Failed to update API key';
            setError(errorMessage);
        } finally {
            setUpdating(false);
        }
    };

    // Rotate API key
    const handleRotateKey = async () => {
        if (!canRotateKey) {
            setError('You do not have permission to rotate API keys');
            return;
        }

        if (!confirm('Are you sure you want to rotate this API key? This will generate a new key and invalidate the current one.')) {
            return;
        }

        try {
            setRotating(true);
            setError(null);

            const response = await api.post(`/subscriptions/${subscriptionId}/key/rotate`, {
                notes: updateNotes || undefined
            });

            if (response.data.success) {
                setApiKey(response.data.data.newApiKey);
                setSuccess('API key rotated successfully. Please update your applications with the new key.');
                setUpdateNotes('');
                loadAccessLogs(); // Refresh logs
                onKeyUpdated?.();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to rotate API key'
                : 'Failed to rotate API key';
            setError(errorMessage);
        } finally {
            setRotating(false);
        }
    };

    // Start edit mode
    const startEdit = () => {
        setNewApiKey(apiKey || '');
        setNewSecrets(secrets || '');
        setEditMode(true);
    };

    // Cancel edit mode
    const cancelEdit = () => {
        setEditMode(false);
        setNewApiKey('');
        setNewSecrets('');
        setUpdateNotes('');
        setError(null);
    };

    // Load logs on component mount
    useEffect(() => {
        if (canViewLogs) {
            loadAccessLogs();
        }
    }, [subscriptionId, canViewLogs]);

    // Clear success message after 3 seconds
    useEffect(() => {
        if (success) {
            const timer = setTimeout(() => setSuccess(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [success]);

    if (!canViewKey) {
        return (
            <Card>
                <CardContent className="pt-6">
                    <div className="text-center py-8">
                        <Lock className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                        <p className="text-gray-600">You do not have permission to view API keys.</p>
                        <Badge variant="outline" className="mt-2">
                            Role: {userRole}
                        </Badge>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Main API Key Management Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center">
                        <Key className="w-5 h-5 mr-2" />
                        API Key Management
                    </CardTitle>
                    <CardDescription>
                        Securely view and manage your API credentials. All access is logged for security purposes.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Error and Success Messages */}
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

                    {/* Role and Permissions Info */}
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-2">
                            <Shield className="w-4 h-4 text-blue-600" />
                            <span className="text-sm font-medium">Your Role:</span>
                            <Badge variant="outline">{userRole}</Badge>
                        </div>
                        <div className="text-xs text-gray-600">
                            {canEditKey ? 'Full Access' : 'Read Only'}
                        </div>
                    </div>

                    {!editMode ? (
                        <>
                            {/* View Mode */}
                            <div className="space-y-4">
                                {/* API Key Section */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <Label className="text-sm font-medium">API Key</Label>
                                        <div className="flex space-x-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleShowApiKey}
                                                disabled={loading}
                                            >
                                                {loading ? (
                                                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                                ) : showApiKey ? (
                                                    <EyeOff className="w-4 h-4 mr-2" />
                                                ) : (
                                                    <Eye className="w-4 h-4 mr-2" />
                                                )}
                                                {showApiKey ? 'Hide' : 'Show'}
                                            </Button>
                                            {showApiKey && apiKey && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => copyToClipboard(apiKey, 'API Key')}
                                                >
                                                    <Copy className="w-4 h-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    {showApiKey && apiKey && (
                                        <div className="p-3 bg-gray-50 rounded-lg">
                                            <code className="block text-sm font-mono break-all">
                                                {apiKey}
                                            </code>
                                        </div>
                                    )}
                                </div>

                                {/* Secrets Section */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <Label className="text-sm font-medium">Additional Secrets</Label>
                                        <div className="flex space-x-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleShowSecrets}
                                                disabled={loading}
                                            >
                                                {showSecrets ? (
                                                    <EyeOff className="w-4 h-4 mr-2" />
                                                ) : (
                                                    <Eye className="w-4 h-4 mr-2" />
                                                )}
                                                {showSecrets ? 'Hide' : 'Show'}
                                            </Button>
                                            {showSecrets && secrets && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => copyToClipboard(secrets, 'Secrets')}
                                                >
                                                    <Copy className="w-4 h-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    {showSecrets && (
                                        <div className="p-3 bg-gray-50 rounded-lg">
                                            <code className="block text-sm font-mono break-all">
                                                {secrets || 'No additional secrets configured'}
                                            </code>
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                {canEditKey && (
                                    <div className="flex space-x-2 pt-4 border-t">
                                        <Button
                                            variant="outline"
                                            onClick={startEdit}
                                            disabled={loading}
                                        >
                                            <Key className="w-4 h-4 mr-2" />
                                            Update Key
                                        </Button>
                                        {canRotateKey && (
                                            <Button
                                                variant="outline"
                                                onClick={handleRotateKey}
                                                disabled={rotating}
                                            >
                                                {rotating ? (
                                                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                                ) : (
                                                    <RotateCcw className="w-4 h-4 mr-2" />
                                                )}
                                                Rotate Key
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Edit Mode */}
                            <div className="space-y-4">
                                <div>
                                    <Label htmlFor="newApiKey">New API Key *</Label>
                                    <Input
                                        id="newApiKey"
                                        type="password"
                                        value={newApiKey}
                                        onChange={(e) => setNewApiKey(e.target.value)}
                                        placeholder="Enter new API key"
                                        className="mt-1"
                                    />
                                </div>

                                <div>
                                    <Label htmlFor="newSecrets">Additional Secrets (Optional)</Label>
                                    <Textarea
                                        id="newSecrets"
                                        value={newSecrets}
                                        onChange={(e) => setNewSecrets(e.target.value)}
                                        placeholder="Enter additional secrets or tokens"
                                        className="mt-1"
                                        rows={3}
                                    />
                                </div>

                                <div>
                                    <Label htmlFor="updateNotes">Update Notes (Optional)</Label>
                                    <Textarea
                                        id="updateNotes"
                                        value={updateNotes}
                                        onChange={(e) => setUpdateNotes(e.target.value)}
                                        placeholder="Reason for update (for audit log)"
                                        className="mt-1"
                                        rows={2}
                                    />
                                </div>

                                <div className="flex space-x-2 pt-4 border-t">
                                    <Button
                                        onClick={handleUpdateKey}
                                        disabled={updating || !newApiKey.trim()}
                                    >
                                        {updating ? (
                                            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                        ) : (
                                            <Save className="w-4 h-4 mr-2" />
                                        )}
                                        Save Changes
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={cancelEdit}
                                        disabled={updating}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Security Warning */}
                    <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex items-start space-x-2">
                            <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
                            <div className="text-sm text-yellow-800">
                                <p className="font-medium">Security Notice</p>
                                <p>Keep your API keys secure and never share them publicly. All access to this page is logged for security purposes.</p>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Access Logs Card */}
            {canViewLogs && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                            <div className="flex items-center">
                                <History className="w-5 h-5 mr-2" />
                                Access Logs
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setShowLogs(!showLogs)}
                            >
                                {showLogs ? 'Hide' : 'Show'} Logs
                            </Button>
                        </CardTitle>
                        <CardDescription>
                            Track all API key access and modifications for security auditing.
                        </CardDescription>
                    </CardHeader>
                    {showLogs && (
                        <CardContent>
                            {accessLogs.length === 0 ? (
                                <div className="text-center py-8">
                                    <History className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No access logs</h3>
                                    <p className="text-gray-600">Access logs will appear here once users interact with the API key.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {accessLogs.map((log) => (
                                        <div key={log._id} className="flex items-center justify-between p-3 border rounded-lg">
                                            <div>
                                                <div className="flex items-center space-x-2">
                                                    <Badge variant={log.action === 'view' ? 'secondary' : 'default'}>
                                                        {log.action}
                                                    </Badge>
                                                    <span className="text-sm font-medium">{log.userEmail}</span>
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {new Date(log.timestamp).toLocaleString()} • {log.ipAddress}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    )}
                </Card>
            )}
        </div>
    );
}