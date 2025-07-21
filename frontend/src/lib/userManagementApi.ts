import { api } from './api';

export interface User {
    _id: string;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    isActive: boolean;
    emailVerified: boolean;
    createdAt: string;
    lastLogin?: string;
}

export interface UserFilters {
    role?: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
    search?: string;
    createdAfter?: string;
    createdBefore?: string;
    lastLoginAfter?: string;
    lastLoginBefore?: string;
}

export interface UserCreateRequest {
    email: string;
    password: string;
    role: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
}

export interface UserUpdateRequest {
    email?: string;
    role?: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
    password?: string;
}

export interface UserActivity {
    userId: string;
    email: string;
    role: string;
    lastLogin?: string;
    totalLogins: number;
    recentActivities: {
        action: string;
        timestamp: string;
        resourceType?: string;
        ipAddress?: string;
    }[];
    accountStatus: 'active' | 'inactive' | 'suspended';
}

export interface UserStatistics {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    unverifiedUsers: number;
    roleDistribution: {
        super_admin: number;
        admin: number;
        developer: number;
    };
    recentUsers: User[];
}

export interface UserInvitation {
    _id: string;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    invitedBy: {
        email: string;
        role: string;
    };
    invitedAt: string;
    expiresAt: string;
    status: 'pending' | 'accepted' | 'expired' | 'cancelled';
}

export interface InvitationRequest {
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    customMessage?: string;
}

export const userManagementApi = {
    // User CRUD operations
    async getUsers(filters: UserFilters = {}, page = 1, limit = 10, sortBy = 'createdAt', sortOrder: 'asc' | 'desc' = 'desc') {
        const params = new URLSearchParams();
        params.append('page', page.toString());
        params.append('limit', limit.toString());
        params.append('sortBy', sortBy);
        params.append('sortOrder', sortOrder);

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/users?${params}`);
        return response.data;
    },

    async getUserById(userId: string) {
        const response = await api.get(`/users/${userId}`);
        return response.data;
    },

    async createUser(userData: UserCreateRequest) {
        const response = await api.post('/users', userData);
        return response.data;
    },

    async updateUser(userId: string, updateData: UserUpdateRequest) {
        const response = await api.put(`/users/${userId}`, updateData);
        return response.data;
    },

    async deleteUser(userId: string, hardDelete = false) {
        const response = await api.delete(`/users/${userId}`, { data: { hardDelete } });
        return response.data;
    },

    async changeUserRole(userId: string, role: 'super_admin' | 'admin' | 'developer') {
        const response = await api.patch(`/users/${userId}/role`, { role });
        return response.data;
    },

    async toggleUserStatus(userId: string) {
        const response = await api.patch(`/users/${userId}/toggle-status`);
        return response.data;
    },

    async bulkUpdateUsers(userIds: string[], updateData: Partial<UserUpdateRequest>) {
        const response = await api.patch('/users/bulk-update', { userIds, updateData });
        return response.data;
    },

    // User activity and statistics
    async getUserActivity(userId: string) {
        const response = await api.get(`/users/${userId}/activity`);
        return response.data;
    },

    async getUserStatistics() {
        const response = await api.get('/users/statistics');
        return response.data;
    },

    // User invitations
    async getInvitations(filters: Record<string, string> = {}, page = 1, limit = 10, sortBy = 'invitedAt', sortOrder: 'asc' | 'desc' = 'desc') {
        const params = new URLSearchParams();
        params.append('page', page.toString());
        params.append('limit', limit.toString());
        params.append('sortBy', sortBy);
        params.append('sortOrder', sortOrder);

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value);
            }
        });

        const response = await api.get(`/users/invitations?${params}`);
        return response.data;
    },

    async sendInvitation(invitationData: InvitationRequest) {
        const response = await api.post('/users/invitations', invitationData);
        return response.data;
    },

    async cancelInvitation(invitationId: string) {
        const response = await api.patch(`/users/invitations/${invitationId}/cancel`);
        return response.data;
    },

    async resendInvitation(invitationId: string, customMessage?: string) {
        const response = await api.patch(`/users/invitations/${invitationId}/resend`, { customMessage });
        return response.data;
    },

    async getInvitationStatistics() {
        const response = await api.get('/users/invitations/statistics');
        return response.data;
    }
};