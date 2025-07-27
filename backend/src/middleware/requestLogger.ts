import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { loggingService, LogCategory } from '../services/loggingService';

/**
 * Request logging middleware
 * Logs all incoming HTTP requests with detailed information
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
    // Generate unique request ID if not present
    const requestId = req.headers['x-request-id'] as string || uuidv4();
    req.headers['x-request-id'] = requestId;

    // Set request start time
    const startTime = Date.now();

    // Log request
    loggingService.http(`${req.method} ${req.originalUrl}`, {
        requestId,
        method: req.method,
        url: req.originalUrl,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        userId: req.user?._id?.toString(),
        metadata: {
            query: req.query,
            params: req.params,
            // Don't log sensitive body data
            body: sanitizeRequestBody(req.body)
        }
    });

    // Override res.end to log response
    const originalEnd = res.end;
    res.end = function (chunk?: any, encoding?: any) {
        const responseTime = Date.now() - startTime;

        // Log response
        loggingService.http(`${req.method} ${req.originalUrl} ${res.statusCode} ${responseTime}ms`, {
            requestId,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration: responseTime,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            userId: req.user?._id?.toString()
        });

        // Call original end method
        return originalEnd.call(this, chunk, encoding);
    };

    next();
};

/**
 * Sanitize request body to remove sensitive information
 */
function sanitizeRequestBody(body: any): any {
    if (!body) return body;

    const sensitiveFields = ['password', 'apiKey', 'token', 'secret', 'key'];
    const sanitized = { ...body };

    for (const field of sensitiveFields) {
        if (sanitized[field]) {
            sanitized[field] = '[REDACTED]';
        }
    }

    return sanitized;
}