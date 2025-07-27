import { Request, Response, NextFunction } from 'express';
import { loggingService, LogCategory } from '../services/loggingService';
import { monitoringService } from '../services/monitoringService';

/**
 * Custom error class with status code and additional metadata
 */
export class AppError extends Error {
    statusCode: number;
    isOperational: boolean;
    metadata?: Record<string, any>;

    constructor(message: string, statusCode: number, isOperational = true, metadata?: Record<string, any>) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.metadata = metadata;

        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Global error handling middleware
 * Handles all errors thrown in the application
 */
export const errorHandler = (err: Error | AppError, req: Request, res: Response, next: NextFunction): void => {
    // Default values
    let statusCode = 500;
    let message = 'Internal Server Error';
    let isOperational = false;
    let errorType = 'server_error';

    // Handle AppError instances
    if (err instanceof AppError) {
        statusCode = err.statusCode;
        message = err.message;
        isOperational = err.isOperational;

        // Determine error type based on status code
        if (statusCode >= 400 && statusCode < 500) {
            errorType = 'client_error';
        }
    } else if (err.name === 'ValidationError') {
        // Mongoose validation error
        statusCode = 400;
        message = err.message;
        isOperational = true;
        errorType = 'validation_error';
    } else if (err.name === 'CastError') {
        // Mongoose cast error
        statusCode = 400;
        message = 'Invalid ID format';
        isOperational = true;
        errorType = 'validation_error';
    } else if (err.name === 'JsonWebTokenError') {
        // JWT error
        statusCode = 401;
        message = 'Invalid token';
        isOperational = true;
        errorType = 'authentication_error';
    } else if (err.name === 'TokenExpiredError') {
        // JWT expiration error
        statusCode = 401;
        message = 'Token expired';
        isOperational = true;
        errorType = 'authentication_error';
    } else if (err.message.includes('duplicate key')) {
        // MongoDB duplicate key error
        statusCode = 409;
        message = 'Duplicate entry';
        isOperational = true;
        errorType = 'database_error';
    }

    // Log error
    if (isOperational) {
        loggingService.warn(`${statusCode} - ${message}`, {
            category: LogCategory.ERROR,
            statusCode,
            requestId: req.headers['x-request-id'] as string,
            method: req.method,
            url: req.originalUrl,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            userId: req.user?._id?.toString(),
            error: err,
            metadata: err instanceof AppError ? err.metadata : undefined
        });
    } else {
        loggingService.error(`${statusCode} - ${message}`, err, {
            category: LogCategory.ERROR,
            statusCode,
            requestId: req.headers['x-request-id'] as string,
            method: req.method,
            url: req.originalUrl,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            userId: req.user?._id?.toString(),
            metadata: err instanceof AppError ? err.metadata : undefined
        });
    }

    // Record error in monitoring
    monitoringService.recordError(errorType, req.path);

    // Send response
    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV === 'development' && {
            stack: err.stack,
            error: err.name
        })
    });
};

/**
 * Not found handler middleware
 * Handles 404 errors for undefined routes
 */
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
    const err = new AppError(`Not Found - ${req.originalUrl}`, 404, true);
    next(err);
};