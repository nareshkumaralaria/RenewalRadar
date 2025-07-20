'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
    Activity,
    User,
    Clock,
    Shield,
    Eye,
    Calendar,
    TrendingUp,
    AlertTriangle,
    CheckCircle,
    Search,
    Filter,
    BarChart3
} from 'lucide-react';
import { userManagementApi, UserActivity, User as UserType } from '@/lib/userManagementApi';

interface UserActivityDashboardProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function UserActivityDashboard({ userRole }: UserActivityDashboardProps) {
    const [users, setUsers] = useState<UserType[]>([]);
    const [selectedUser, setSelectedUser] = useState<UserType | null>(null);
    const [userActivity, setUserActivity] = useState<UserActivity | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [showActivityDialog, setShowActivityDialog] = useState(false);

    const canViewActivity = userRole === 'super_admin';

    useEffect(() => {
        if (canViewActivity) {
            loadUsers();
        }
    }, [canViewActivity]);

    const loadUsers = async () => {
        try {
            setLoading(true);
            setError(null);

            const filters = searchTerm ? { search: searchTerm } : {};
            const response = await userManagementApi.getUsers(filters, 1, 50);

            if (response.success) {
                setUsers(response.data.users);
            }
        } catch (error) {
            console.error('Failed to load users:', error);
            setError('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    const loadUserActivity = async (userId: string) => {
        try {
            setLoading(true);
            setError(null);

            const response = await userManagementApi.getUserActivity(userId);

            if (response.success) {
                setUserActivity(response.data.activity);
                setShowActivityDialog(true);
            }
        } catch (error: any) {
            setError(error.response?.data?.message || 'Failed to load user activity');
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        loadUsers();
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    const getActivityIcon = (action: string) => {
        switch (action.toLowerCase()) {
            case 'login':
                return <Shield className="w-4 h-4 text-green-600" />;
            case 'logout':
                return <Shield className="w-4 h-4 text-gray-600" />;
            case 'view_subscription':
            case 'view_user':
                return <Eye className="w-4 h-4 text-blue-600" />;
            case 'create_subscription':
            case 'create_user':
                return <CheckCircle className="w-4 h-4 text-green-600" />;
            case 'update_subscription':
            case 'update_user':
                return <Activity className="w-4 h-4 text-yellow-600" />;
            case 'delete_subscription':
            case 'delete_user':
                return <AlertTriangle className="w-4 h-4 text-red-600" />;
            default:
                return <Activity className="w-4 h-4 text-gray-600" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-100 text-green-800';
            case 'inactive': return 'bg-red-100 text-red-800';
            case 'suspended': return 'bg-yellow-100 text-yellow-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getRoleBadgeColor = (role: string) => {
        switch (role) {
            case 'super_admin': return 'bg-red-100 text-red-800';
            case 'admin': return 'bg-blue-100 text-blue-800';
            case 'developer': return 'bg-green-100 text-green-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    if (!canViewActivity) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <Activity className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need Super Admin privileges to view user activity.
                            </p>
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
                    <h2 className="text-xl font-bold flex items-center">
                        <Activity className="w-5 h-5 mr-2" />
                        User Activity Monitoring
                    </h2>
                    <p className="text-gray-600">Monitor user activities and system access</p>
                </div>
            </div>

            {/* Messages */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Search */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center">
                        <Search className="w-5 h-5 mr-2" />
                        Search Users
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex space-x-2">
                        <Input
                            placeholder="Search by email..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                        />
                        <Button onClick={handleSearch}>
                            <Search className="w-4 h-4" />
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Users List */}
            <Card>
                <CardHeader>
                    <CardTitle>Users</CardTitle>
                    <CardDescription>
                        Click on a user to view their activity details
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                            <p className="mt-2 text-gray-600">Loading users...</p>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="text-center py-8">
                            <User className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
                            <p className="text-gray-600">
                                No users match your search criteria.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {users.map((user) => (
                                <div
                                    key={user._id}
                                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer"
                                    onClick={() => loadUserActivity(user._id)}
                                >
                                    <div className="flex items-center space-x-4">
                                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                            <User className="w-5 h-5 text-blue-600" />
                                        </div>
                                        <div>
                                            <h4 className="font-medium">{user.email}</h4>
                                            <div className="flex items-center space-x-2 text-sm text-gray-600">
                                                <Badge className={getRoleBadgeColor(user.role)}>
                                                    {user.role.replace('_', ' ')}
                                                </Badge>
                                                <Badge variant={user.isActive ? 'default' : 'secondary'}>
                                                    {user.isActive ? 'Active' : 'Inactive'}
                                                </Badge>
                                                <span className="flex items-center">
                                                    <Calendar className="w-3 h-3 mr-1" />
                                                    Joined: {new Date(user.createdAt).toLocaleDateString()}
                                                </span>
                                                {user.lastLogin && (
                                                    <span className="flex items-center">
                                                        <Clock className="w-3 h-3 mr-1" />
                                                        Last login: {new Date(user.lastLogin).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <Button variant="outline" size="sm">
                                        <Eye className="w-4 h-4 mr-2" />
                                        View Activity
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Activity Detail Dialog */}
            <Dialog open={showActivityDialog} onOpenChange={setShowActivityDialog}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center">
                            <Activity className="w-5 h-5 mr-2" />
                            User Activity Details
                        </DialogTitle>
                        <DialogDescription>
                            {userActivity && `Activity details for ${userActivity.email}`}
                        </DialogDescription>
                    </DialogHeader>

                    {userActivity && (
                        <div className="space-y-6">
                            {/* Activity Summary */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <Card>
                                    <CardContent className="pt-6">
                                        <div className="flex items-center">
                                            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                                                <User className="w-4 h-4 text-blue-600" />
                                            </div>
                                            <div className="ml-3">
                                                <p className="text-sm font-medium text-gray-600">Role</p>
                                                <p className="text-lg font-bold text-gray-900">{userActivity.role}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardContent className="pt-6">
                                        <div className="flex items-center">
                                            <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                                                <Shield className="w-4 h-4 text-green-600" />
                                            </div>
                                            <div className="ml-3">
                                                <p className="text-sm font-medium text-gray-600">Total Logins</p>
                                                <p className="text-lg font-bold text-gray-900">{userActivity.totalLogins}</p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardContent className="pt-6">
                                        <div className="flex items-center">
                                            <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                                                <Clock className="w-4 h-4 text-yellow-600" />
                                            </div>
                                            <div className="ml-3">
                                                <p className="text-sm font-medium text-gray-600">Last Login</p>
                                                <p className="text-sm font-bold text-gray-900">
                                                    {userActivity.lastLogin ? new Date(userActivity.lastLogin).toLocaleDateString() : 'Never'}
                                                </p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardContent className="pt-6">
                                        <div className="flex items-center">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${userActivity.accountStatus === 'active' ? 'bg-green-100' : 'bg-red-100'
                                                }`}>
                                                <Activity className={`w-4 h-4 ${userActivity.accountStatus === 'active' ? 'text-green-600' : 'text-red-600'
                                                    }`} />
                                            </div>
                                            <div className="ml-3">
                                                <p className="text-sm font-medium text-gray-600">Status</p>
                                                <Badge className={getStatusColor(userActivity.accountStatus)}>
                                                    {userActivity.accountStatus}
                                                </Badge>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Recent Activities */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center">
                                        <BarChart3 className="w-5 h-5 mr-2" />
                                        Recent Activities
                                    </CardTitle>
                                    <CardDescription>
                                        Latest user actions and system interactions
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {userActivity.recentActivities.length === 0 ? (
                                        <div className="text-center py-8">
                                            <Activity className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                            <h3 className="text-lg font-medium text-gray-900 mb-2">No recent activity</h3>
                                            <p className="text-gray-600">
                                                This user hasn't performed any recent actions.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {userActivity.recentActivities.map((activity, index) => (
                                                <div key={index} className="flex items-center space-x-4 p-3 border rounded-lg">
                                                    <div className="flex-shrink-0">
                                                        {getActivityIcon(activity.action)}
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex items-center justify-between">
                                                            <h4 className="font-medium text-gray-900">
                                                                {activity.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                                                            </h4>
                                                            <span className="text-sm text-gray-500">
                                                                {formatDate(activity.timestamp)}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                                                            {activity.resourceType && (
                                                                <span>Resource: {activity.resourceType}</span>
                                                            )}
                                                            {activity.ipAddress && (
                                                                <span>IP: {activity.ipAddress}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}