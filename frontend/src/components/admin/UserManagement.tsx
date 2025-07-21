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
import {
    Users,
    Search,
    Filter,
    Trash2,
    Shield,
    CheckCircle,
    XCircle,
    Clock,
    AlertTriangle
} from 'lucide-react';
import { userManagementApi, User, UserFilters, UserStatistics } from '@/lib/userManagementApi';
import { UserInvitations } from './UserInvitations';
import { UserActivityDashboard } from './UserActivityDashboard';

interface UserManagementProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function UserManagement({ userRole }: UserManagementProps) {
    const [users, setUsers] = useState<User[]>([]);
    const [statistics, setStatistics] = useState<UserStatistics | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Pagination and filtering
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filters, setFilters] = useState<UserFilters>({});
    const [searchTerm, setSearchTerm] = useState('');

    // Selected users for bulk operations
    const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

    const canManageUsers = userRole === 'super_admin';

    useEffect(() => {
        if (canManageUsers) {
            loadUsers();
            loadStatistics();
        }
    }, [canManageUsers, currentPage, filters]);

    const loadUsers = async () => {
        try {
            setLoading(true);
            setError(null);

            const searchFilters = { ...filters };
            if (searchTerm) {
                searchFilters.search = searchTerm;
            }

            const response = await userManagementApi.getUsers(
                searchFilters,
                currentPage,
                10,
                'createdAt',
                'desc'
            );

            if (response.success) {
                setUsers(response.data.users);
                setTotalPages(response.data.pagination.pages);
            }
        } catch (error) {
            console.error('Failed to load users:', error);
            setError('Failed to load users');
        } finally {
            setLoading(false);
        }
    };

    const loadStatistics = async () => {
        try {
            const response = await userManagementApi.getUserStatistics();
            if (response.success) {
                setStatistics(response.data.statistics);
            }
        } catch (error) {
            console.error('Failed to load statistics:', error);
        }
    };

    const handleSearch = () => {
        setCurrentPage(1);
        loadUsers();
    };

    const handleFilterChange = (key: keyof UserFilters, value: string | boolean | undefined) => {
        setFilters(prev => ({
            ...prev,
            [key]: value === '' ? undefined : value
        }));
        setCurrentPage(1);
    };

    const handleToggleUserStatus = async (userId: string) => {
        try {
            setError(null);
            const response = await userManagementApi.toggleUserStatus(userId);

            if (response.success) {
                setSuccess(`User ${response.data.user.isActive ? 'activated' : 'deactivated'} successfully`);
                loadUsers();
                loadStatistics();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to toggle user status'
                : 'Failed to toggle user status';
            setError(errorMessage);
        }
    };

    const handleChangeUserRole = async (userId: string, newRole: 'super_admin' | 'admin' | 'developer') => {
        try {
            setError(null);
            const response = await userManagementApi.changeUserRole(userId, newRole);

            if (response.success) {
                setSuccess('User role updated successfully');
                loadUsers();
                loadStatistics();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to change user role'
                : 'Failed to change user role';
            setError(errorMessage);
        }
    };

    const handleDeleteUser = async (userId: string, hardDelete = false) => {
        if (!confirm(`Are you sure you want to ${hardDelete ? 'permanently delete' : 'deactivate'} this user?`)) {
            return;
        }

        try {
            setError(null);
            const response = await userManagementApi.deleteUser(userId, hardDelete);

            if (response.success) {
                setSuccess(response.message);
                loadUsers();
                loadStatistics();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to delete user'
                : 'Failed to delete user';
            setError(errorMessage);
        }
    };

    const handleBulkUpdate = async (updateData: { isActive?: boolean; role?: 'super_admin' | 'admin' | 'developer' }) => {
        if (selectedUsers.length === 0) {
            setError('Please select users to update');
            return;
        }

        try {
            setError(null);
            const response = await userManagementApi.bulkUpdateUsers(selectedUsers, updateData);

            if (response.success) {
                setSuccess(`Successfully updated ${response.data.updated} users`);
                setSelectedUsers([]);
                loadUsers();
                loadStatistics();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to bulk update users'
                : 'Failed to bulk update users';
            setError(errorMessage);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString();
    };

    const getRoleBadgeColor = (role: string) => {
        switch (role) {
            case 'super_admin': return 'bg-red-100 text-red-800';
            case 'admin': return 'bg-blue-100 text-blue-800';
            case 'developer': return 'bg-green-100 text-green-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    if (!canManageUsers) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <Shield className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need Super Admin privileges to manage users.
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
                        <Users className="w-6 h-6 mr-2" />
                        User Management
                    </h1>
                    <p className="text-gray-600">Manage users, roles, and permissions</p>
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
                                    <Users className="w-4 h-4 text-blue-600" />
                                </div>
                                <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-600">Total Users</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.totalUsers}</p>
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
                                    <p className="text-sm font-medium text-gray-600">Active Users</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.activeUsers}</p>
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
                                    <p className="text-sm font-medium text-gray-600">Inactive Users</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.inactiveUsers}</p>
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
                                    <p className="text-sm font-medium text-gray-600">Unverified</p>
                                    <p className="text-2xl font-bold text-gray-900">{statistics.unverifiedUsers}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            <Tabs defaultValue="users" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="users">Users</TabsTrigger>
                    <TabsTrigger value="invitations">Invitations</TabsTrigger>
                    <TabsTrigger value="activity">Activity</TabsTrigger>
                </TabsList>

                <TabsContent value="users" className="space-y-6">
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
                                    <Label htmlFor="search">Search Users</Label>
                                    <div className="flex space-x-2">
                                        <Input
                                            id="search"
                                            placeholder="Search by email..."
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
                                    <Label htmlFor="roleFilter">Role</Label>
                                    <Select value={filters.role || ''} onValueChange={(value) => handleFilterChange('role', value)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All roles" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All roles</SelectItem>
                                            <SelectItem value="super_admin">Super Admin</SelectItem>
                                            <SelectItem value="admin">Admin</SelectItem>
                                            <SelectItem value="developer">Developer</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="statusFilter">Status</Label>
                                    <Select value={filters.isActive?.toString() || ''} onValueChange={(value) => handleFilterChange('isActive', value === '' ? undefined : value === 'true')}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All statuses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All statuses</SelectItem>
                                            <SelectItem value="true">Active</SelectItem>
                                            <SelectItem value="false">Inactive</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="verifiedFilter">Email Verified</Label>
                                    <Select value={filters.emailVerified?.toString() || ''} onValueChange={(value) => handleFilterChange('emailVerified', value === '' ? undefined : value === 'true')}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="All" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">All</SelectItem>
                                            <SelectItem value="true">Verified</SelectItem>
                                            <SelectItem value="false">Unverified</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Bulk Actions */}
                    {selectedUsers.length > 0 && (
                        <Card>
                            <CardContent className="pt-6">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-gray-600">
                                        {selectedUsers.length} user(s) selected
                                    </span>
                                    <div className="flex space-x-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleBulkUpdate({ isActive: true })}
                                        >
                                            Activate Selected
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleBulkUpdate({ isActive: false })}
                                        >
                                            Deactivate Selected
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setSelectedUsers([])}
                                        >
                                            Clear Selection
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Users Table */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Users</CardTitle>
                            <CardDescription>
                                Manage user accounts and permissions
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
                                    <Users className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
                                    <p className="text-gray-600">
                                        No users match your current filters.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {users.map((user) => (
                                        <div key={user._id} className="flex items-center justify-between p-4 border rounded-lg">
                                            <div className="flex items-center space-x-4">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedUsers.includes(user._id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedUsers(prev => [...prev, user._id]);
                                                        } else {
                                                            setSelectedUsers(prev => prev.filter(id => id !== user._id));
                                                        }
                                                    }}
                                                    className="rounded border-gray-300"
                                                />
                                                <div>
                                                    <h4 className="font-medium">{user.email}</h4>
                                                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                                                        <Badge className={getRoleBadgeColor(user.role)}>
                                                            {user.role.replace('_', ' ')}
                                                        </Badge>
                                                        <Badge variant={user.isActive ? 'default' : 'secondary'}>
                                                            {user.isActive ? 'Active' : 'Inactive'}
                                                        </Badge>
                                                        {user.emailVerified ? (
                                                            <Badge variant="outline" className="text-green-600">
                                                                Verified
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline" className="text-yellow-600">
                                                                Unverified
                                                            </Badge>
                                                        )}
                                                        <span>Created: {formatDate(user.createdAt)}</span>
                                                        {user.lastLogin && (
                                                            <span>Last login: {formatDate(user.lastLogin)}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex space-x-2">
                                                <Select
                                                    value={user.role}
                                                    onValueChange={(newRole: 'super_admin' | 'admin' | 'developer') =>
                                                        handleChangeUserRole(user._id, newRole)
                                                    }
                                                >
                                                    <SelectTrigger className="w-32">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="super_admin">Super Admin</SelectItem>
                                                        <SelectItem value="admin">Admin</SelectItem>
                                                        <SelectItem value="developer">Developer</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleToggleUserStatus(user._id)}
                                                >
                                                    {user.isActive ? 'Deactivate' : 'Activate'}
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleDeleteUser(user._id, false)}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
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

                <TabsContent value="invitations">
                    <UserInvitations userRole={userRole} />
                </TabsContent>

                <TabsContent value="activity">
                    <UserActivityDashboard userRole={userRole} />
                </TabsContent>
            </Tabs>
        </div>
    );
}