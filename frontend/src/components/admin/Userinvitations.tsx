'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
    Mail,
    Send,
    Clock,
    CheckCircle,
    XCircle,
    RefreshCw,
    UserPlus,
    AlertTriangle,
    Calendar,
    Filter
} from 'lucide-react';
import { userManagementApi, UserInvitation, InvitationRequest } from '@/lib/userManagementApi';

interface UserInvitationsProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function UserInvitations({ userRole }: UserInvitationsProps) {
    const [invitations, setInvitations] = useState<UserInvitation[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Pagination and filtering
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [roleFilter, setRoleFilter] = useState<string>('');

    // New invitation form
    const [showInviteDialog, setShowInviteDialog] = useState(false);
    const [inviteForm, setInviteForm] = useState<InvitationRequest>({
        email: '',
        role: 'developer',
        customMessage: ''
    });

    const canManageInvitations = userRole === 'super_admin';

    useEffect(() => {
        if (canManageInvitations) {
            loadInvitations();
        }
    }, [canManageInvitations, currentPage, statusFilter, roleFilter]);

    const loadInvitations = async () => {
        try {
            setLoading(true);
            setError(null);

            const filters: Record<string, string> = {};
            if (statusFilter) filters.status = statusFilter;
            if (roleFilter) filters.role = roleFilter;

            const response = await userManagementApi.getInvitations(
                filters,
                currentPage,
                10,
                'invitedAt',
                'desc'
            );

            if (response.success) {
                setInvitations(response.data.invitations);
                setTotalPages(response.data.pagination.pages);
            }
        } catch (error) {
            console.error('Failed to load invitations:', error);
            setError('Failed to load invitations');
        } finally {
            setLoading(false);
        }
    };

    const handleSendInvitation = async () => {
        try {
            setError(null);
            setLoading(true);

            if (!inviteForm.email || !inviteForm.role) {
                setError('Email and role are required');
                return;
            }

            const response = await userManagementApi.sendInvitation(inviteForm);

            if (response.success) {
                setSuccess('Invitation sent successfully!');
                setShowInviteDialog(false);
                setInviteForm({ email: '', role: 'developer', customMessage: '' });
                loadInvitations();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to send invitation'
                : 'Failed to send invitation';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelInvitation = async (invitationId: string) => {
        if (!confirm('Are you sure you want to cancel this invitation?')) {
            return;
        }

        try {
            setError(null);
            const response = await userManagementApi.cancelInvitation(invitationId);

            if (response.success) {
                setSuccess('Invitation cancelled successfully');
                loadInvitations();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to cancel invitation'
                : 'Failed to cancel invitation';
            setError(errorMessage);
        }
    };

    const handleResendInvitation = async (invitationId: string) => {
        try {
            setError(null);
            const response = await userManagementApi.resendInvitation(invitationId);

            if (response.success) {
                setSuccess('Invitation resent successfully');
                loadInvitations();
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to resend invitation'
                : 'Failed to resend invitation';
            setError(errorMessage);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString();
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'pending':
                return <Badge className="bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
            case 'accepted':
                return <Badge className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" />Accepted</Badge>;
            case 'expired':
                return <Badge className="bg-red-100 text-red-800"><XCircle className="w-3 h-3 mr-1" />Expired</Badge>;
            case 'cancelled':
                return <Badge className="bg-gray-100 text-gray-800"><XCircle className="w-3 h-3 mr-1" />Cancelled</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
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

    if (!canManageInvitations) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <Mail className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need Super Admin privileges to manage invitations.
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
                        <Mail className="w-5 h-5 mr-2" />
                        User Invitations
                    </h2>
                    <p className="text-gray-600">Send and manage user invitations</p>
                </div>
                <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
                    <DialogTrigger asChild>
                        <Button>
                            <UserPlus className="w-4 h-4 mr-2" />
                            Send Invitation
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Send User Invitation</DialogTitle>
                            <DialogDescription>
                                Invite a new user to join the API Subscription Manager
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div>
                                <Label htmlFor="email">Email Address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="user@company.com"
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                                />
                            </div>
                            <div>
                                <Label htmlFor="role">Role</Label>
                                <Select
                                    value={inviteForm.role}
                                    onValueChange={(value: 'super_admin' | 'admin' | 'developer') =>
                                        setInviteForm(prev => ({ ...prev, role: value }))
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="developer">Developer</SelectItem>
                                        <SelectItem value="admin">Admin</SelectItem>
                                        <SelectItem value="super_admin">Super Admin</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label htmlFor="message">Custom Message (Optional)</Label>
                                <Textarea
                                    id="message"
                                    placeholder="Add a personal message to the invitation..."
                                    value={inviteForm.customMessage}
                                    onChange={(e) => setInviteForm(prev => ({ ...prev, customMessage: e.target.value }))}
                                    rows={3}
                                />
                            </div>
                            <div className="flex justify-end space-x-2">
                                <Button variant="outline" onClick={() => setShowInviteDialog(false)}>
                                    Cancel
                                </Button>
                                <Button onClick={handleSendInvitation} disabled={loading}>
                                    {loading ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                            Sending...
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-4 h-4 mr-2" />
                                            Send Invitation
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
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

            {/* Filters */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center">
                        <Filter className="w-5 h-5 mr-2" />
                        Filter Invitations
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Label htmlFor="statusFilter">Status</Label>
                            <Select value={statusFilter} onValueChange={setStatusFilter}>
                                <SelectTrigger>
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="">All statuses</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="accepted">Accepted</SelectItem>
                                    <SelectItem value="expired">Expired</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label htmlFor="roleFilter">Role</Label>
                            <Select value={roleFilter} onValueChange={setRoleFilter}>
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
                    </div>
                </CardContent>
            </Card>

            {/* Invitations List */}
            <Card>
                <CardHeader>
                    <CardTitle>Invitations</CardTitle>
                    <CardDescription>
                        Manage sent invitations and their status
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                            <p className="mt-2 text-gray-600">Loading invitations...</p>
                        </div>
                    ) : invitations.length === 0 ? (
                        <div className="text-center py-8">
                            <Mail className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No invitations found</h3>
                            <p className="text-gray-600">
                                No invitations match your current filters.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {invitations.map((invitation) => (
                                <div key={invitation._id} className="flex items-center justify-between p-4 border rounded-lg">
                                    <div className="flex items-center space-x-4">
                                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                            <Mail className="w-5 h-5 text-blue-600" />
                                        </div>
                                        <div>
                                            <h4 className="font-medium">{invitation.email}</h4>
                                            <div className="flex items-center space-x-2 text-sm text-gray-600">
                                                {getStatusBadge(invitation.status)}
                                                <Badge className={getRoleBadgeColor(invitation.role)}>
                                                    {invitation.role.replace('_', ' ')}
                                                </Badge>
                                                <span className="flex items-center">
                                                    <Calendar className="w-3 h-3 mr-1" />
                                                    Invited: {formatDate(invitation.invitedAt)}
                                                </span>
                                                <span className="flex items-center">
                                                    <Clock className="w-3 h-3 mr-1" />
                                                    Expires: {formatDate(invitation.expiresAt)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                Invited by: {invitation.invitedBy.email}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex space-x-2">
                                        {invitation.status === 'pending' && (
                                            <>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleResendInvitation(invitation._id)}
                                                >
                                                    <RefreshCw className="w-4 h-4 mr-2" />
                                                    Resend
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleCancelInvitation(invitation._id)}
                                                >
                                                    <XCircle className="w-4 h-4 mr-2" />
                                                    Cancel
                                                </Button>
                                            </>
                                        )}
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
        </div>
    );
}