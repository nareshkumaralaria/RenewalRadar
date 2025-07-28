import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import xss from 'xss';
import { body, query, param, validationResult } from 'express-validator';
import { logger } from '../utils/logger';

/**
 * Enhanced XSS protection middleware
 */
export const xssProtection = (req: Request, res: Response, next: NextFunction): void => {
    try {
        // Sanitize request body
        if (req.body && typeof req.body === 'object') {
            req.body = sanitizeObject(req.body);
        }

        // Sanitize query parameters
        if (req.query && typeof req.query === 'object') {
            req.query = sanitizeObject(req.query);
        }

        // Sanitize URL parameters
        if (req.params && typeof req.params === 'object') {
            req.params = sanitizeObject(req.params);
        }

        next();
    } catch (error) {
        logger.error('XSS protection error:', error);
        res.status(400).json({
            success: false,
            message: 'Invalid request data detected'
        });
    }
};

/**
 * Recursively sanitize object properties
 */
const sanitizeObject = (obj: any): any => {
    if (obj === null || obj === undefined) {
        return obj;
    }

    if (typeof obj === 'string') {
        return xss(obj, {
            whiteList: {}, // No HTML tags allowed
            stripIgnoreTag: true,
            stripIgnoreTagBody: ['script', 'style']
        });
    }

    if (Array.isArray(obj)) {
        return obj.map(item => sanitizeObject(item));
    }

    if (typeof obj === 'object') {
        const sanitized: any = {};
        for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                sanitized[key] = sanitizeObject(obj[key]);
            }
        }
        return sanitized;
    }

    return obj;
};

/**
 * Enhanced security headers middleware
 */
export const securityHeaders = helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
    crossOriginEmbedderPolicy: false, // Disable for API compatibility
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    },
    noSniff: true,
    frameguard: { action: 'deny' },
    xssFilter: true,
    referrerPolicy: { policy: 'same-origin' }
});

/**
 * MongoDB injection protection
 */
export const mongoSanitization = (req: Request, res: Response, next: NextFunction): void => {
    try {
        // Manually sanitize request data to avoid the read-only property issue
        if (req.body && typeof req.body === 'object') {
            req.body = sanitizeMongoData(req.body);
        }

        if (req.query && typeof req.query === 'object') {
            // Create a new query object instead of modifying the read-only one
            const sanitizedQuery = sanitizeMongoData(req.query);
            Object.defineProperty(req, 'query', {
                value: sanitizedQuery,
                writable: true,
                enumerable: true,
                configurable: true
            });
        }

        if (req.params && typeof req.params === 'object') {
            req.params = sanitizeMongoData(req.params);
        }

        next();
    } catch (error) {
        logger.error('MongoDB sanitization error:', error);
        res.status(400).json({
            success: false,
            message: 'Invalid request data detected'
        });
    }
};

/**
 * Sanitize MongoDB injection patterns
 */
const sanitizeMongoData = (obj: any): any => {
    if (obj === null || obj === undefined) {
        return obj;
    }

    if (typeof obj === 'string') {
        // Remove MongoDB operators and injection patterns
        return obj.replace(/^\$/, '_').replace(/\./g, '_');
    }

    if (Array.isArray(obj)) {
        return obj.map(item => sanitizeMongoData(item));
    }

    if (typeof obj === 'object') {
        const sanitized: any = {};
        for (const key in obj) {
            if (Object.prototype.hasOwnProperty.call(obj, key)) {
                // Sanitize keys that start with $ or contain dots
                const sanitizedKey = key.replace(/^\$/, '_').replace(/\./g, '_');
                sanitized[sanitizedKey] = sanitizeMongoData(obj[key]);

                // Log potential injection attempts
                if (key !== sanitizedKey) {
                    logger.warn(`MongoDB injection attempt detected - key sanitized: ${key} -> ${sanitizedKey}`);
                }
            }
        }
        return sanitized;
    }

    return obj;
};

/**
 * HTTP Parameter Pollution protection
 */
export const parameterPollutionProtection = hpp({
    whitelist: ['sort', 'fields', 'page', 'limit', 'filter'] // Allow these parameters to be arrays
});

/**
 * Input validation middleware factory
 */
export const validateInput = (validations: any[]) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        // Run all validations
        await Promise.all(validations.map(validation => validation.run(req)));

        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            logger.warn(`Validation failed for IP ${req.ip}:`, errors.array());
            res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array().map((error: any) => ({
                    field: error.param,
                    message: error.msg,
                    value: error.value
                }))
            });
            return;
        }

        next();
    };
};

/**
 * Common validation rules
 */
export const validationRules = {
    // Email validation
    email: body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email address')
        .isLength({ max: 254 })
        .withMessage('Email address is too long'),

    // Password validation
    password: body('password')
        .isLength({ min: 8, max: 128 })
        .withMessage('Password must be between 8 and 128 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),

    // Name validation
    name: (field: string) => body(field)
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage(`${field} must be between 1 and 50 characters`)
        .matches(/^[a-zA-Z\s'-]+$/)
        .withMessage(`${field} can only contain letters, spaces, hyphens, and apostrophes`),

    // Role validation
    role: body('role')
        .isIn(['super_admin', 'admin', 'developer'])
        .withMessage('Invalid role specified'),

    // MongoDB ObjectId validation
    objectId: (field: string) => param(field)
        .isMongoId()
        .withMessage(`Invalid ${field} format`),

    // API key validation
    apiKey: body('apiKey')
        .isLength({ min: 8, max: 512 })
        .withMessage('API key must be between 8 and 512 characters')
        .matches(/^[A-Za-z0-9\-_\.]+$/)
        .withMessage('API key contains invalid characters'),

    // URL validation
    url: (field: string) => body(field)
        .optional()
        .isURL({ protocols: ['http', 'https'], require_protocol: true })
        .withMessage(`${field} must be a valid URL`),

    // Date validation
    date: (field: string) => body(field)
        .isISO8601()
        .withMessage(`${field} must be a valid date`)
        .custom((value) => {
            const date = new Date(value);
            if (date < new Date()) {
                throw new Error(`${field} must be in the future`);
            }
            return true;
        }),

    // Price validation
    price: (field: string) => body(field)
        .optional()
        .isFloat({ min: 0, max: 999999.99 })
        .withMessage(`${field} must be a valid price between 0 and 999999.99`),

    // Pagination validation
    page: query('page')
        .optional()
        .isInt({ min: 1, max: 1000 })
        .withMessage('Page must be a number between 1 and 1000'),

    limit: query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be a number between 1 and 100'),

    // Search query validation
    search: query('search')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Search query is too long')
        .matches(/^[a-zA-Z0-9\s\-_.@]+$/)
        .withMessage('Search query contains invalid characters')
};

/**
 * Request size limiting middleware
 */
export const requestSizeLimit = (maxSize: string = '10mb') => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const contentLength = req.headers['content-length'];
        if (contentLength) {
            const sizeInMB = parseInt(contentLength) / (1024 * 1024);
            const maxSizeInMB = parseInt(maxSize.replace('mb', ''));

            if (sizeInMB > maxSizeInMB) {
                logger.warn(`Request size limit exceeded from IP ${req.ip}: ${sizeInMB}MB`);
                res.status(413).json({
                    success: false,
                    message: 'Request entity too large'
                });
                return;
            }
        }
        next();
    };
};

/**
 * IP whitelist middleware (for admin operations)
 */
export const ipWhitelist = (allowedIPs: string[] = []) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (allowedIPs.length === 0) {
            return next(); // No whitelist configured, allow all
        }

        const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress || 'unknown';

        if (!allowedIPs.includes(clientIP)) {
            logger.warn(`Access denied for IP ${clientIP} - not in whitelist`);
            res.status(403).json({
                success: false,
                message: 'Access denied from this IP address'
            });
            return;
        }

        next();
    };
};

/**
 * Request logging middleware for security monitoring
 */
export const securityLogging = (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    // Log suspicious patterns
    const suspiciousPatterns = [
        /\.\./,  // Directory traversal
        /<script/i,  // XSS attempts
        /union.*select/i,  // SQL injection
        /javascript:/i,  // JavaScript protocol
        /vbscript:/i,  // VBScript protocol
        /on\w+=/i,  // Event handlers
    ];

    const requestData = JSON.stringify({
        body: req.body,
        query: req.query,
        params: req.params
    });

    const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(requestData));

    if (isSuspicious) {
        logger.warn('Suspicious request detected:', {
            ip: req.ip,
            method: req.method,
            url: req.url,
            userAgent: req.headers['user-agent'],
            body: req.body,
            query: req.query,
            params: req.params
        });
    }

    // Log response time and status
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        if (duration > 5000) { // Log slow requests
            logger.warn('Slow request detected:', {
                ip: req.ip,
                method: req.method,
                url: req.url,
                duration: `${duration}ms`,
                status: res.statusCode
            });
        }
    });

    next();
};

/**
 * CSRF protection middleware
 */
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
    // Skip CSRF for GET, HEAD, OPTIONS requests
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }

    // Skip CSRF for API endpoints with proper authentication
    if (req.headers.authorization) {
        return next();
    }

    const csrfToken = req.headers['x-csrf-token'] || req.body._csrf;
    const sessionToken = (req as any).session?.csrfToken;

    if (!csrfToken || !sessionToken || csrfToken !== sessionToken) {
        logger.warn(`CSRF token mismatch from IP ${req.ip}`);
        return res.status(403).json({
            success: false,
            message: 'Invalid CSRF token'
        });
    }

    next();
};

/**
 * Content type validation middleware
 */
export const validateContentType = (allowedTypes: string[] = ['application/json']) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            return next();
        }

        const contentType = req.headers['content-type'];
        if (!contentType || !allowedTypes.some(type => contentType.includes(type))) {
            logger.warn(`Invalid content type from IP ${req.ip}: ${contentType}`);
            return res.status(415).json({
                success: false,
                message: 'Unsupported media type'
            });
        }

        next();
    };
};