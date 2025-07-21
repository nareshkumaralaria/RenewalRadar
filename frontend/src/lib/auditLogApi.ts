import { api } from './api';

export interface AuditLog {
    _id: string;
    userId: {
        _id: string;
        email: string;
        role: string;
    };
    action: string;
    resourceType: string;
    resourceId?: string;
    changes: Record<string, unknown>;
    timestamp: string;
    ipAddress: string;
    userAgent: string;
    sessionId?: string;
    success: boolean;
    errorMessage?: string;
    metadata?: Record<string, unknown>;
}

export interface AuditLogFilters {
    userId?: string;
    action?: string;
    resourceType?: string;
    success?: boolean;
    startDate?: string;
    endDate?: string;
    ipAddress?: string;
    search?: string;
}

export interface AuditLogStats {
    totalLogs: number;
    successfulActions: number;
    failedActions: number;
    uniqueUsers: number;
    topActions: {
        action: string;
        count: number;
    }[];
    activityByDay: {
        date: string;
        count: number;
    }[];
}

export const auditLogApi = {
    // Get audit logs with filtering and pagination
    async getAuditLogs(
        filters: AuditLogFilters = {},
        page = 1,
        limit = 20,
        sortBy = 'timestamp',
        sortOrder: 'asc' | 'desc' = 'desc'
    ) {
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

        const response = await api.get(`/audit/logs?${params}`);
        return response.data;
    },

    // Get user activity logs
    async getUserActivity(
        userId: string,
        filters: Partial<AuditLogFilters> = {},
        page = 1,
        limit = 20
    ) {
        const params = new URLSearchParams();
        params.append('page', page.toString());
        params.append('limit', limit.toString());

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/audit/user-activity/${userId}?${params}`);
        return response.data;
    },

    // Get resource activity logs
    async getResourceActivity(
        resourceType: string,
        resourceId: string,
        filters: Partial<AuditLogFilters> = {},
        page = 1,
        limit = 20
    ) {
        const params = new URLSearchParams();
        params.append('page', page.toString());
        params.append('limit', limit.toString());

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/audit/resource-activity/${resourceType}/${resourceId}?${params}`);
        return response.data;
    },

    // Get security events
    async getSecurityEvents(
        filters: Partial<AuditLogFilters> = {},
        page = 1,
        limit = 20
    ) {
        const params = new URLSearchParams();
        params.append('page', page.toString());
        params.append('limit', limit.toString());

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/audit/security-events?${params}`);
        return response.data;
    },

    // Get audit log statistics
    async getAuditStats(filters: Partial<AuditLogFilters> = {}) {
        const params = new URLSearchParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/audit/stats?${params}`);
        return response.data;
    },

    // Export audit logs
    async exportAuditLogs(
        filters: AuditLogFilters = {},
        format: 'csv' | 'json' = 'csv'
    ) {
        const params = new URLSearchParams();
        params.append('format', format);

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                params.append(key, value.toString());
            }
        });

        const response = await api.get(`/audit/export?${params}`, {
            responseType: 'blob'
        });

        return response;
    },

    // Archive old audit logs
    async archiveAuditLogs(beforeDate: string) {
        const response = await api.post('/audit/archive', { beforeDate });
        return response.data;
    },

    // Get audit log retention settings
    async getRetentionSettings() {
        const response = await api.get('/audit/retention-settings');
        return response.data;
    },

    // Update audit log retention settings
    async updateRetentionSettings(settings: {
        retentionDays: number;
        autoArchive: boolean;
        archiveAfterDays: number;
    }) {
        const response = await api.put('/audit/retention-settings', settings);
        return response.data;
    }
};