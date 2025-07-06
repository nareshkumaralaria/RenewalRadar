import { Request, Response, NextFunction } from 'express';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

// Extend Request interface to include audit information
declare global {
    namespace Express {
        interface Request {
            auditInfo?: {
                action?: string;
                resourceType?: string;
                resourceId?: Types.ObjectId;
                changes?: Record<string, any>;
                metadata?: Record<string, any>;
            };
            startTime?: number;
            sessionID?: string;
        }
    }
}

/**
 * Middleware to capture request timing for audit logs
 */
export const requestTimingMiddleware = (req: Request, res: Response, next: NextFunction) => {
    req.startTime = Date.now();
    next();
};

/**
 * Audit logging middleware factory
 */
export const auditMiddleware = (action: string, resourceType: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        // Store audit info in request for later use
        req.auditInfo = {
            action,
            resourceType,
            changes: {},
            metadata: {}
        };

        // Capture original res.json to intercept response
        const originalJson = res.json;
        let responseData: any = null;
        let responseStatus = 200;

        res.json = function (data: any) {
            responseData = data;
            responseStatus = res.statusCode;
            return originalJson.call(this, data);
        };

        // Capture original res.status to track status changes
        const originalStatus = res.status;
        res.status = function (code: number) {
            responseStatus = code;
            return originalStatus.call(this, code);
        };

        // Continue with the request
        next();

        // Log audit after response is sent
        res.on('finish', async () => {
            try {
                if (req.user && req.auditInfo) {
                    const duration = req.startTime ? Date.now() - req.startTime : 0;

                    await AuditLog.logActivity(
                        req.user._id,
                        req.auditInfo.action || action,
                        req.auditInfo.resourceType || resourceType,
                        {
                            resourceId: req.auditInfo.resourceId,
                            changes: req.auditInfo.changes || {},
                            ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                            userAgent: req.get('User-Agent') || 'unknown',
                            sessionId: req.sessionID,
                            success: responseStatus < 400,
                            errorMessage: responseStatus >= 400 ? responseData?.message : undefined,
                            metadata: {
                                ...req.auditInfo.metadata,
                                method: req.method,
                                url: req.originalUrl,
                                statusCode: responseStatus,
                                duration,
                                requestSize: req.get('Content-Length') || 0
                            }
                        }
                    );
                }
            } catch (error) {
                logger.error('Audit logging failed:', error);
            }
        });
    };
};

/**
 * Middleware to log authentication events
 */
export const auditAuthMiddleware = (action: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const originalJson = res.json;
        let responseData: any = null;
        let responseStatus = 200;

        res.json = function (data: any) {
            responseData = data;
            responseStatus = res.statusCode;
            return originalJson.call(this, data);
        };

        const originalStatus = res.status;
        res.status = function (code: number) {
            responseStatus = code;
            return originalStatus.call(this, code);
        };

        next();

        res.on('finish', async () => {
            try {
                const duration = req.startTime ? Date.now() - req.startTime : 0;
                const userId = req.user?._id || (responseData?.data?.user?.id ? new Types.ObjectId(responseData.data.user.id) : null);

                if (userId) {
                    await AuditLog.logActivity(
                        userId,
                        action,
                        'Authentication',
                        {
                            ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                            userAgent: req.get('User-Agent') || 'unknown',
                            sessionId: req.sessionID,
                            success: responseStatus < 400,
                            errorMessage: responseStatus >= 400 ? responseData?.message : undefined,
                            metadata: {
                                method: req.method,
                                url: req.originalUrl,
                                statusCode: responseStatus,
                                duration,
                                email: responseData?.data?.user?.email || req.body?.email
                            }
                        }
                    );
                } else if (responseStatus >= 400) {
                    // Log failed authentication attempts even without user ID
                    await AuditLog.logActivity(
                        new Types.ObjectId(), // Temporary ID for failed attempts
                        'FAILED_' + action,
                        'Authentication',
                        {
                            ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                            userAgent: req.get('User-Agent') || 'unknown',
                            success: false,
                            errorMessage: responseData?.message,
                            metadata: {
                                method: req.method,
                                url: req.originalUrl,
                                statusCode: responseStatus,
                                duration,
                                attemptedEmail: req.body?.email
                            }
                        }
                    );
                }
            } catch (error) {
                logger.error('Auth audit logging failed:', error);
            }
        });
    };
};

/**
 * Middleware to capture data changes for audit logging
 */
export const captureChanges = (req: Request, res: Response, next: NextFunction) => {
    if (req.auditInfo) {
        // Capture request body as changes
        if (req.body && typeof req.body === 'object') {
            req.auditInfo.changes = { ...req.body };

            // Remove sensitive data from audit logs
            if (req.auditInfo.changes && req.auditInfo.changes.password) {
                req.auditInfo.changes.password = '[REDACTED]';
            }
            if (req.auditInfo.changes && req.auditInfo.changes.encryptedApiKey) {
                req.auditInfo.changes.encryptedApiKey = '[ENCRYPTED]';
            }
            if (req.auditInfo.changes && req.auditInfo.changes.encryptedSecrets) {
                req.auditInfo.changes.encryptedSecrets = '[ENCRYPTED]';
            }
        }

        // Capture resource ID from params
        if (req.params.id) {
            try {
                req.auditInfo.resourceId = new Types.ObjectId(req.params.id);
            } catch (error) {
                logger.warn('Invalid resource ID in audit capture:', req.params.id);
            }
        }
    }

    next();
};

/**
 * Middleware to log unauthorized access attempts
 */
export const logUnauthorizedAccess = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.user?._id || new Types.ObjectId();

        await AuditLog.logActivity(
            userId,
            'UNAUTHORIZED_ACCESS',
            'System',
            {
                ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                sessionId: req.sessionID,
                success: false,
                errorMessage: 'Unauthorized access attempt',
                metadata: {
                    method: req.method,
                    url: req.originalUrl,
                    userRole: req.user?.role,
                    userEmail: req.user?.email
                }
            }
        );
    } catch (error) {
        logger.error('Failed to log unauthorized access:', error);
    }

    next();
};

/**
 * Middleware to log permission denied events
 */
export const logPermissionDenied = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.user?._id || new Types.ObjectId();

        await AuditLog.logActivity(
            userId,
            'PERMISSION_DENIED',
            'System',
            {
                ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                sessionId: req.sessionID,
                success: false,
                errorMessage: 'Insufficient permissions',
                metadata: {
                    method: req.method,
                    url: req.originalUrl,
                    userRole: req.user?.role,
                    userEmail: req.user?.email,
                    requiredPermission: 'Unknown'
                }
            }
        );
    } catch (error) {
        logger.error('Failed to log permission denied:', error);
    }

    next();
};