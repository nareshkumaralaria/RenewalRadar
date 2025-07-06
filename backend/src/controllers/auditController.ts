import { Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export class AuditController {
    /**
     * Get audit logs with filtering and pagination
     */
    static async getAuditLogs(req: Request, res: Response): Promise<void> {
        try {
            const {
                page = 1,
                limit = 50,
                userId,
                action,
                resourceType,
                resourceId,
                startDate,
                endDate,
                success,
                ipAddress
            } = req.query;

            const pageNum = parseInt(page as string);
            const limitNum = Math.min(parseInt(limit as string), 100); // Max 100 per page
            const skip = (pageNum - 1) * limitNum;

            // Build query
            const query: any = {};

            if (userId) {
                try {
                    query.userId = new Types.ObjectId(userId as string);
                } catch (error) {
                    res.status(400).json({
                        success: false,
                        message: 'Invalid user ID format'
                    });
                    return;
                }
            }

            if (action) {
                if (Array.isArray(action)) {
                    query.action = { $in: action };
                } else {
                    query.action = action;
                }
            }

            if (resourceType) {
                if (Array.isArray(resourceType)) {
                    query.resourceType = { $in: resourceType };
                } else {
                    query.resourceType = resourceType;
                }
            }

            if (resourceId) {
                try {
                    query.resourceId = new Types.ObjectId(resourceId as string);
                } catch (error) {
                    res.status(400).json({
                        success: false,
                        message: 'Invalid resource ID format'
                    });
                    return;
                }
            }

            if (startDate || endDate) {
                query.timestamp = {};
                if (startDate) query.timestamp.$gte = new Date(startDate as string);
                if (endDate) query.timestamp.$lte = new Date(endDate as string);
            }

            if (success !== undefined) {
                query.success = success === 'true';
            }

            if (ipAddress) {
                query.ipAddress = ipAddress;
            }

            // Get total count for pagination
            const total = await AuditLog.countDocuments(query);

            // Get audit logs
            const auditLogs = await AuditLog.find(query)
                .sort({ timestamp: -1 })
                .limit(limitNum)
                .skip(skip)
                .populate('userId', 'email role')
                .lean();

            res.status(200).json({
                success: true,
                data: {
                    auditLogs,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total,
                        pages: Math.ceil(total / limitNum)
                    }
                }
            });

        } catch (error) {
            logger.error('Get audit logs error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching audit logs'
            });
        }
    }

    /**
     * Get user activity history
     */
    static async getUserActivity(req: Request, res: Response): Promise<void> {
        try {
            const { userId } = req.params;
            const {
                page = 1,
                limit = 50,
                startDate,
                endDate,
                actions,
                resourceTypes
            } = req.query;

            const pageNum = parseInt(page as string);
            const limitNum = Math.min(parseInt(limit as string), 100);
            const skip = (pageNum - 1) * limitNum;

            let userObjectId: Types.ObjectId;
            try {
                userObjectId = new Types.ObjectId(userId);
            } catch (error) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid user ID format'
                });
                return;
            }

            const options: any = {
                limit: limitNum,
                skip,
            };

            if (startDate) options.startDate = new Date(startDate as string);
            if (endDate) options.endDate = new Date(endDate as string);
            if (actions) options.actions = Array.isArray(actions) ? actions : [actions];
            if (resourceTypes) options.resourceTypes = Array.isArray(resourceTypes) ? resourceTypes : [resourceTypes];

            const userActivity = await AuditLog.getUserActivity(userObjectId, options);

            // Get total count
            const countQuery: any = { userId: userObjectId };
            if (options.startDate || options.endDate) {
                countQuery.timestamp = {};
                if (options.startDate) countQuery.timestamp.$gte = options.startDate;
                if (options.endDate) countQuery.timestamp.$lte = options.endDate;
            }
            if (options.actions) countQuery.action = { $in: options.actions };
            if (options.resourceTypes) countQuery.resourceType = { $in: options.resourceTypes };

            const total = await AuditLog.countDocuments(countQuery);

            res.status(200).json({
                success: true,
                data: {
                    userActivity,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total,
                        pages: Math.ceil(total / limitNum)
                    }
                }
            });

        } catch (error) {
            logger.error('Get user activity error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching user activity'
            });
        }
    }

    /**
     * Get resource activity history
     */
    static async getResourceActivity(req: Request, res: Response): Promise<void> {
        try {
            const { resourceType, resourceId } = req.params;
            const {
                page = 1,
                limit = 50,
                startDate,
                endDate
            } = req.query;

            const pageNum = parseInt(page as string);
            const limitNum = Math.min(parseInt(limit as string), 100);
            const skip = (pageNum - 1) * limitNum;

            let resourceObjectId: Types.ObjectId;
            try {
                resourceObjectId = new Types.ObjectId(resourceId);
            } catch (error) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid resource ID format'
                });
                return;
            }

            const options: any = {
                limit: limitNum,
                skip,
            };

            if (startDate) options.startDate = new Date(startDate as string);
            if (endDate) options.endDate = new Date(endDate as string);

            const resourceActivity = await AuditLog.getResourceActivity(resourceType, resourceObjectId, options);

            // Get total count
            const countQuery: any = { resourceType, resourceId: resourceObjectId };
            if (options.startDate || options.endDate) {
                countQuery.timestamp = {};
                if (options.startDate) countQuery.timestamp.$gte = options.startDate;
                if (options.endDate) countQuery.timestamp.$lte = options.endDate;
            }

            const total = await AuditLog.countDocuments(countQuery);

            res.status(200).json({
                success: true,
                data: {
                    resourceActivity,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total,
                        pages: Math.ceil(total / limitNum)
                    }
                }
            });

        } catch (error) {
            logger.error('Get resource activity error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching resource activity'
            });
        }
    }

    /**
     * Get security events
     */
    static async getSecurityEvents(req: Request, res: Response): Promise<void> {
        try {
            const {
                page = 1,
                limit = 50,
                startDate,
                endDate,
                ipAddress
            } = req.query;

            const pageNum = parseInt(page as string);
            const limitNum = Math.min(parseInt(limit as string), 100);
            const skip = (pageNum - 1) * limitNum;

            const options: any = {
                limit: limitNum,
                skip,
            };

            if (startDate) options.startDate = new Date(startDate as string);
            if (endDate) options.endDate = new Date(endDate as string);
            if (ipAddress) options.ipAddress = ipAddress as string;

            const securityEvents = await AuditLog.getSecurityEvents(options);

            // Get total count for security events
            const securityActions = ['FAILED_LOGIN', 'UNAUTHORIZED_ACCESS', 'PERMISSION_DENIED'];
            const countQuery: any = {
                $or: [
                    { action: { $in: securityActions } },
                    { success: false }
                ]
            };

            if (options.startDate || options.endDate) {
                countQuery.timestamp = {};
                if (options.startDate) countQuery.timestamp.$gte = options.startDate;
                if (options.endDate) countQuery.timestamp.$lte = options.endDate;
            }

            if (options.ipAddress) {
                countQuery.ipAddress = options.ipAddress;
            }

            const total = await AuditLog.countDocuments(countQuery);

            res.status(200).json({
                success: true,
                data: {
                    securityEvents,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total,
                        pages: Math.ceil(total / limitNum)
                    }
                }
            });

        } catch (error) {
            logger.error('Get security events error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching security events'
            });
        }
    }

    /**
     * Get activity statistics
     */
    static async getActivityStats(req: Request, res: Response): Promise<void> {
        try {
            const {
                startDate,
                endDate,
                userId
            } = req.query;

            const options: any = {};

            if (startDate) options.startDate = new Date(startDate as string);
            if (endDate) options.endDate = new Date(endDate as string);
            if (userId) {
                try {
                    options.userId = new Types.ObjectId(userId as string);
                } catch (error) {
                    res.status(400).json({
                        success: false,
                        message: 'Invalid user ID format'
                    });
                    return;
                }
            }

            const stats = await AuditLog.getActivityStats(options);

            res.status(200).json({
                success: true,
                data: {
                    stats
                }
            });

        } catch (error) {
            logger.error('Get activity stats error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching activity statistics'
            });
        }
    }

    /**
     * Export audit logs (CSV format)
     */
    static async exportAuditLogs(req: Request, res: Response): Promise<void> {
        try {
            const {
                startDate,
                endDate,
                userId,
                action,
                resourceType,
                format = 'csv'
            } = req.query;

            // Build query (similar to getAuditLogs)
            const query: any = {};

            if (userId) {
                try {
                    query.userId = new Types.ObjectId(userId as string);
                } catch (error) {
                    res.status(400).json({
                        success: false,
                        message: 'Invalid user ID format'
                    });
                    return;
                }
            }

            if (action) query.action = action;
            if (resourceType) query.resourceType = resourceType;

            if (startDate || endDate) {
                query.timestamp = {};
                if (startDate) query.timestamp.$gte = new Date(startDate as string);
                if (endDate) query.timestamp.$lte = new Date(endDate as string);
            }

            // Limit export to prevent memory issues
            const auditLogs = await AuditLog.find(query)
                .sort({ timestamp: -1 })
                .limit(10000) // Max 10k records
                .populate('userId', 'email role')
                .lean();

            if (format === 'csv') {
                // Generate CSV
                const csvHeader = 'Timestamp,User Email,User Role,Action,Resource Type,Resource ID,Success,IP Address,User Agent,Error Message\n';
                const csvRows = auditLogs.map(log => {
                    const user = log.userId as any;
                    return [
                        log.timestamp.toISOString(),
                        user?.email || 'Unknown',
                        user?.role || 'Unknown',
                        log.action,
                        log.resourceType,
                        log.resourceId || '',
                        log.success,
                        log.ipAddress,
                        `"${log.userAgent.replace(/"/g, '""')}"`, // Escape quotes
                        `"${(log.errorMessage || '').replace(/"/g, '""')}"`
                    ].join(',');
                }).join('\n');

                const csv = csvHeader + csvRows;

                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename="audit-logs-${new Date().toISOString().split('T')[0]}.csv"`);
                res.status(200).send(csv);
            } else {
                // Return JSON
                res.status(200).json({
                    success: true,
                    data: {
                        auditLogs,
                        exportedAt: new Date().toISOString(),
                        totalRecords: auditLogs.length
                    }
                });
            }

        } catch (error) {
            logger.error('Export audit logs error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while exporting audit logs'
            });
        }
    }
}