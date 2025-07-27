import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import { SecurityMonitoringService } from '../services/securityMonitoringService';
import { SecurityEventType } from '../config/security';
import { logger } from '../utils/logger';

/**
 * Enhanced security middleware that combines multiple security measures
 */
export class EnhancedSecurityMiddleware {
    private static securityMonitor = SecurityMonitoringService.getInstance();

    /**
     * Comprehensive security analysis middleware
     */
    public static securityAnalysis = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const ip = req.ip || req.connection.remoteAddress || 'unknown';

            // Check if IP should be blocked
            if (EnhancedSecurityMiddleware.securityMonitor.shouldBlockIP(ip)) {
                logger.warn(`Blocked request from suspicious IP: ${ip}`);
                res.status(403).json({
                    success: false,
                    message: 'Access denied due to suspicious activity'
                });
                return;
            }

            // Analyze request for threats
            const analysis = await EnhancedSecurityMiddleware.securityMonitor.analyzeRequest(req);

            if (analysis.isThreat) {
                if (analysis.threatLevel === 'critical') {
                    // Block critical threats immediately
                    res.status(403).json({
                        success: false,
                        message: 'Request blocked due to security violation'
                    });
                    return;
                } else if (analysis.threatLevel === 'high') {
                    // Add delay for high threats
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }
            }

            next();
        } catch (error) {
            logger.error('Security analysis error:', error);
            next(); // Continue on error to avoid breaking the application
        }
    };

    /**
     * Enhanced rate limiting with progressive delays
     */
    public static createEnhancedRateLimit = (options: {
        windowMs: number;
        max: number;
        skipSuccessfulRequests?: boolean;
        keyGenerator?: (req: any) => string;
    }) => {
        const limiter = rateLimit({
            windowMs: options.windowMs,
            max: options.max,
            skipSuccessfulRequests: options.skipSuccessfulRequests || false,
            keyGenerator: options.keyGenerator || ((req: any) => {
                // Use a simple IP-based key generator that handles IPv6
                const ip = req.ip || req.connection?.remoteAddress || 'unknown';
                return ip.replace(/:/g, '_'); // Replace colons for IPv6 compatibility
            }),
            handler: (req: any, res: any) => {
                const ip = req.ip || 'unknown';

                // Log rate limit violation
                EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                    type: SecurityEventType.RATE_LIMIT_EXCEEDED,
                    ip,
                    userAgent: req.headers['user-agent'] || '',
                    timestamp: new Date(),
                    details: {
                        url: req.url,
                        method: req.method,
                        limit: options.max,
                        window: options.windowMs
                    },
                    severity: 'medium'
                });

                res.status(429).json({
                    success: false,
                    message: 'Too many requests, please try again later',
                    retryAfter: Math.ceil(options.windowMs / 1000)
                });
            },
            standardHeaders: true,
            legacyHeaders: false,
            validate: {
                keyGeneratorIpFallback: false // Disable IPv6 validation warning
            }
        });

        return limiter;
    };

    /**
     * Progressive delay middleware for suspicious activity
     */
    public static progressiveDelay: any = slowDown({
        windowMs: 15 * 60 * 1000, // 15 minutes
        delayAfter: 2, // Allow 2 requests per window without delay
        delayMs: () => 500, // Fixed delay function for new express-slow-down version
        maxDelayMs: 10000, // Maximum delay of 10 seconds
        skipFailedRequests: false,
        skipSuccessfulRequests: false,
        keyGenerator: (req: any) => {
            const ip = req.ip || req.connection?.remoteAddress || 'unknown';
            return ip.replace(/:/g, '_'); // Replace colons for IPv6 compatibility
        },
        skip: (req: any) => {
            const ip = req.ip || 'unknown';
            logger.warn(`Progressive delay limit reached for IP: ${ip}`);

            EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                type: SecurityEventType.SUSPICIOUS_ACTIVITY,
                ip,
                userAgent: req.headers['user-agent'] || '',
                timestamp: new Date(),
                details: {
                    reason: 'progressive_delay_limit_reached',
                    url: req.url,
                    method: req.method
                },
                severity: 'medium'
            });
            return false; // Don't skip, apply delay
        },
        validate: {
            delayMs: false // Disable delayMs validation warning
        }
    });

    /**
     * Login attempt monitoring middleware
     */
    public static loginAttemptMonitor = (req: Request, res: Response, next: NextFunction): void => {
        const ip = req.ip || 'unknown';
        const email = req.body?.email;

        // Check if account should be locked
        if (EnhancedSecurityMiddleware.securityMonitor.shouldLockAccount(ip, email)) {
            EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                type: SecurityEventType.ACCOUNT_LOCKED,
                ip,
                userAgent: req.headers['user-agent'] || '',
                timestamp: new Date(),
                details: {
                    email,
                    reason: 'too_many_failed_attempts'
                },
                severity: 'high'
            });

            res.status(423).json({
                success: false,
                message: 'Account temporarily locked due to too many failed login attempts'
            });
            return;
        }

        // Monitor the response to track failed attempts
        const originalSend = res.send;
        res.send = function (data: any) {
            try {
                const responseData = typeof data === 'string' ? JSON.parse(data) : data;

                if (res.statusCode === 401 || (responseData && !responseData.success)) {
                    // Failed login attempt
                    EnhancedSecurityMiddleware.securityMonitor.trackFailedLogin(ip, email);

                    EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                        type: SecurityEventType.LOGIN_FAILURE,
                        ip,
                        userAgent: req.headers['user-agent'] || '',
                        timestamp: new Date(),
                        details: {
                            email,
                            reason: responseData?.message || 'authentication_failed'
                        },
                        severity: 'low'
                    });
                } else if (res.statusCode === 200 && responseData?.success) {
                    // Successful login
                    EnhancedSecurityMiddleware.securityMonitor.resetFailedAttempts(ip, email);

                    EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                        type: SecurityEventType.LOGIN_SUCCESS,
                        ip,
                        userAgent: req.headers['user-agent'] || '',
                        timestamp: new Date(),
                        details: {
                            email
                        },
                        severity: 'low'
                    });
                }
            } catch (error) {
                logger.error('Login attempt monitoring error:', error);
            }

            return originalSend.call(this, data);
        };

        next();
    };

    /**
     * Admin action monitoring middleware
     */
    public static adminActionMonitor = (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            return next();
        }

        const isAdminAction = ['POST', 'PUT', 'DELETE'].includes(req.method) &&
            (req.user.role === 'admin' || req.user.role === 'super_admin');

        if (isAdminAction) {
            const originalSend = res.send;
            res.send = function (data: any) {
                try {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                            type: SecurityEventType.ADMIN_ACTION,
                            userId: req.user!._id.toString(),
                            ip: req.ip || 'unknown',
                            userAgent: req.headers['user-agent'] || '',
                            timestamp: new Date(),
                            details: {
                                action: `${req.method} ${req.url}`,
                                userRole: req.user!.role,
                                requestBody: EnhancedSecurityMiddleware.sanitizeRequestBody(req.body)
                            },
                            severity: 'medium'
                        });
                    }
                } catch (error) {
                    logger.error('Admin action monitoring error:', error);
                }

                return originalSend.call(this, data);
            };
        }

        next();
    };

    /**
     * Data export monitoring middleware
     */
    public static dataExportMonitor = (req: Request, res: Response, next: NextFunction): void => {
        if (req.url.includes('/export') || req.query.export) {
            const originalSend = res.send;
            res.send = function (data: any) {
                try {
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                            type: SecurityEventType.DATA_EXPORT,
                            userId: req.user?._id.toString(),
                            ip: req.ip || 'unknown',
                            userAgent: req.headers['user-agent'] || '',
                            timestamp: new Date(),
                            details: {
                                exportType: req.query.format || 'unknown',
                                url: req.url,
                                userRole: req.user?.role || 'anonymous'
                            },
                            severity: 'medium'
                        });
                    }
                } catch (error) {
                    logger.error('Data export monitoring error:', error);
                }

                return originalSend.call(this, data);
            };
        }

        next();
    };

    /**
     * Unauthorized access monitoring middleware
     */
    public static unauthorizedAccessMonitor = (req: Request, res: Response, next: NextFunction): void => {
        const originalSend = res.send;
        res.send = function (data: any) {
            try {
                if (res.statusCode === 401 || res.statusCode === 403) {
                    EnhancedSecurityMiddleware.securityMonitor.logSecurityEvent({
                        type: SecurityEventType.UNAUTHORIZED_ACCESS,
                        userId: req.user?._id.toString(),
                        ip: req.ip || 'unknown',
                        userAgent: req.headers['user-agent'] || '',
                        timestamp: new Date(),
                        details: {
                            url: req.url,
                            method: req.method,
                            userRole: req.user?.role || 'anonymous',
                            statusCode: res.statusCode
                        },
                        severity: res.statusCode === 403 ? 'high' : 'medium'
                    });
                }
            } catch (error) {
                logger.error('Unauthorized access monitoring error:', error);
            }

            return originalSend.call(this, data);
        };

        next();
    };

    /**
     * Security metrics endpoint
     */
    public static getSecurityMetrics = (req: Request, res: Response): void => {
        try {
            const metrics = EnhancedSecurityMiddleware.securityMonitor.getSecurityMetrics();
            res.json({
                success: true,
                data: metrics,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            logger.error('Error getting security metrics:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve security metrics'
            });
        }
    };

    /**
     * Helper method to sanitize request body for logging
     */
    private static sanitizeRequestBody(body: any): any {
        if (!body || typeof body !== 'object') {
            return body;
        }

        const sensitiveFields = ['password', 'apiKey', 'token', 'secret', 'key'];
        const sanitized = { ...body };

        for (const field of sensitiveFields) {
            if (sanitized[field]) {
                sanitized[field] = '[REDACTED]';
            }
        }

        return sanitized;
    }
}