import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * General API rate limiting
 */
export const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        success: false,
        message: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

/**
 * Strict rate limiting for authentication routes
 */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // limit each IP to 5 login attempts per windowMs
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true // Don't count successful requests
});

/**
 * Very strict rate limiting for password reset and sensitive operations
 */
export const strictLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // limit each IP to 3 attempts per hour
    message: {
        success: false,
        message: 'Too many attempts for this operation, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

/**
 * Progressive delay middleware for repeated failed attempts
 */
export const progressiveDelay = (req: Request, res: Response, next: NextFunction) => {
    const attempts = parseInt(req.headers['x-attempt-count'] as string) || 1;

    if (attempts > 1) {
        const delay = Math.min(1000 * Math.pow(2, attempts - 2), 10000); // Max 10 second delay
        logger.info(`Progressive delay applied: ${delay}ms for IP: ${req.ip}`);

        setTimeout(() => {
            next();
        }, delay);
    } else {
        next();
    }
};