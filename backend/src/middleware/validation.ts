import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * Email validation regex
 */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Password validation - at least 8 characters, 1 uppercase, 1 lowercase, 1 number
 */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;

/**
 * Sanitize string input - remove potentially dangerous characters
 */
export const sanitizeString = (input: string): string => {
    if (typeof input !== 'string') return '';

    return input
        .trim()
        .replace(/[<>]/g, '') // Remove < and > to prevent basic XSS
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/on\w+=/gi, '') // Remove event handlers
        .substring(0, 1000); // Limit length
};

/**
 * Validate email format and company domain
 */
export const validateEmail = (email: string): { isValid: boolean; message?: string } => {
    if (!email || typeof email !== 'string') {
        return { isValid: false, message: 'Email is required' };
    }

    const sanitizedEmail = sanitizeString(email).toLowerCase();

    if (!EMAIL_REGEX.test(sanitizedEmail)) {
        return { isValid: false, message: 'Invalid email format' };
    }

    return { isValid: true };
};

/**
 * Validate password strength
 */
export const validatePassword = (password: string): { isValid: boolean; message?: string } => {
    if (!password || typeof password !== 'string') {
        return { isValid: false, message: 'Password is required' };
    }

    if (password.length < 8) {
        return { isValid: false, message: 'Password must be at least 8 characters long' };
    }

    if (password.length > 128) {
        return { isValid: false, message: 'Password is too long' };
    }

    if (!PASSWORD_REGEX.test(password)) {
        return {
            isValid: false,
            message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number'
        };
    }

    return { isValid: true };
};

/**
 * Validate user role
 */
export const validateRole = (role: string): { isValid: boolean; message?: string } => {
    const validRoles = ['super_admin', 'admin', 'developer'];

    if (!role || typeof role !== 'string') {
        return { isValid: false, message: 'Role is required' };
    }

    if (!validRoles.includes(role)) {
        return { isValid: false, message: 'Invalid role specified' };
    }

    return { isValid: true };
};

/**
 * Registration validation middleware
 */
export const validateRegistration = (req: Request, res: Response, next: NextFunction): void => {
    try {
        const { email, password, role } = req.body;

        // Validate email
        const emailValidation = validateEmail(email);
        if (!emailValidation.isValid) {
            res.status(400).json({
                success: false,
                message: emailValidation.message
            });
            return;
        }

        // Validate password
        const passwordValidation = validatePassword(password);
        if (!passwordValidation.isValid) {
            res.status(400).json({
                success: false,
                message: passwordValidation.message
            });
            return;
        }

        // Validate role if provided
        if (role) {
            const roleValidation = validateRole(role);
            if (!roleValidation.isValid) {
                res.status(400).json({
                    success: false,
                    message: roleValidation.message
                });
                return;
            }
        }

        // Sanitize inputs
        req.body.email = sanitizeString(email).toLowerCase();
        req.body.password = password; // Don't sanitize password as it might remove valid characters
        if (role) {
            req.body.role = sanitizeString(role);
        }

        next();
    } catch (error) {
        logger.error('Registration validation error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during validation'
        });
    }
};

/**
 * Login validation middleware
 */
export const validateLogin = (req: Request, res: Response, next: NextFunction): void => {
    try {
        const { email, password } = req.body;

        // Validate email
        const emailValidation = validateEmail(email);
        if (!emailValidation.isValid) {
            res.status(400).json({
                success: false,
                message: emailValidation.message
            });
            return;
        }

        // Basic password validation (just check if provided)
        if (!password || typeof password !== 'string') {
            res.status(400).json({
                success: false,
                message: 'Password is required'
            });
            return;
        }

        // Sanitize email
        req.body.email = sanitizeString(email).toLowerCase();

        next();
    } catch (error) {
        logger.error('Login validation error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error during validation'
        });
    }
};

/**
 * General request sanitization middleware
 */
export const sanitizeRequest = (req: Request, res: Response, next: NextFunction): void => {
    try {
        // Sanitize query parameters
        for (const key in req.query) {
            if (typeof req.query[key] === 'string') {
                req.query[key] = sanitizeString(req.query[key] as string);
            }
        }

        // Sanitize URL parameters
        for (const key in req.params) {
            if (typeof req.params[key] === 'string') {
                req.params[key] = sanitizeString(req.params[key]);
            }
        }

        next();
    } catch (error) {
        logger.error('Request sanitization error:', error);
        next(); // Continue even if sanitization fails
    }
};