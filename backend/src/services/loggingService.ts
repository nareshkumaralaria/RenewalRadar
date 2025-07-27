import winston from 'winston';
import path from 'path';
import fs from 'fs';

/**
 * Log levels
 */
export enum LogLevel {
    ERROR = 'error',
    WARN = 'warn',
    INFO = 'info',
    HTTP = 'http',
    DEBUG = 'debug'
}

/**
 * Log categories for better organization
 */
export enum LogCategory {
    APPLICATION = 'application',
    AUTHENTICATION = 'authentication',
    DATABASE = 'database',
    API = 'api',
    SECURITY = 'security',
    AUDIT = 'audit',
    ERROR = 'error',
    ALERT = 'alert'
}

/**
 * Log metadata interface
 */
export interface LogMetadata {
    category?: LogCategory;
    userId?: string;
    ipAddress?: string;
    userAgent?: string;
    requestId?: string;
    duration?: number;
    statusCode?: number;
    method?: string;
    url?: string;
    error?: Error;
    metadata?: Record<string, any>;
}

/**
 * Log statistics interface
 */
export interface LogStats {
    totalLogs: number;
    logsByLevel: Record<LogLevel, number>;
    logsByCategory: Record<LogCategory, number>;
    recentErrors: number;
    oldestLogDate?: Date;
    newestLogDate?: Date;
}

/**
 * Enhanced logging service with structured logging and multiple transports
 */
export class LoggingService {
    private static instance: LoggingService;
    private logger!: winston.Logger;
    private logStats!: LogStats;
    private logDir: string;

    private constructor() {
        this.logDir = path.join(process.cwd(), 'logs');
        this.ensureLogDirectory();
        this.initializeLogger();
        this.initializeStats();
    }

    public static getInstance(): LoggingService {
        if (!LoggingService.instance) {
            LoggingService.instance = new LoggingService();
        }
        return LoggingService.instance;
    }

    /**
     * Ensure log directory exists
     */
    private ensureLogDirectory(): void {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
    }

    /**
     * Initialize Winston logger with multiple transports
     */
    private initializeLogger(): void {
        // Custom format for structured logging
        const customFormat = winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.json(),
            winston.format.printf(({ timestamp, level, message, ...meta }) => {
                const logEntry = {
                    timestamp,
                    level,
                    message,
                    ...meta
                };
                return JSON.stringify(logEntry);
            })
        );

        // Console format for development
        const consoleFormat = winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            winston.format.printf(({ timestamp, level, message, category, ...meta }) => {
                const categoryStr = category ? `[${(category as string).toUpperCase()}]` : '';
                const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
                return `${timestamp} ${level} ${categoryStr} ${message}${metaStr}`;
            })
        );

        // Create transports
        const transports: winston.transport[] = [
            // Console transport for development
            new winston.transports.Console({
                format: process.env.NODE_ENV === 'production' ? customFormat : consoleFormat,
                level: process.env.LOG_LEVEL || 'info'
            }),

            // File transport for all logs
            new winston.transports.File({
                filename: path.join(this.logDir, 'application.log'),
                format: customFormat,
                maxsize: 10 * 1024 * 1024, // 10MB
                maxFiles: 5,
                tailable: true
            }),

            // Separate file for errors
            new winston.transports.File({
                filename: path.join(this.logDir, 'error.log'),
                level: 'error',
                format: customFormat,
                maxsize: 10 * 1024 * 1024, // 10MB
                maxFiles: 5,
                tailable: true
            }),

            // Separate file for audit logs
            new winston.transports.File({
                filename: path.join(this.logDir, 'audit.log'),
                format: customFormat,
                maxsize: 10 * 1024 * 1024, // 10MB
                maxFiles: 10,
                tailable: true
            }),

            // HTTP access logs
            new winston.transports.File({
                filename: path.join(this.logDir, 'access.log'),
                format: customFormat,
                maxsize: 10 * 1024 * 1024, // 10MB
                maxFiles: 5,
                tailable: true
            })
        ];

        // Create logger instance
        this.logger = winston.createLogger({
            level: process.env.LOG_LEVEL || 'info',
            format: customFormat,
            transports,
            exitOnError: false
        });

        // Handle uncaught exceptions and unhandled rejections
        this.logger.exceptions.handle(
            new winston.transports.File({
                filename: path.join(this.logDir, 'exceptions.log'),
                format: customFormat
            })
        );

        this.logger.rejections.handle(
            new winston.transports.File({
                filename: path.join(this.logDir, 'rejections.log'),
                format: customFormat
            })
        );
    }

    /**
     * Initialize log statistics
     */
    private initializeStats(): void {
        this.logStats = {
            totalLogs: 0,
            logsByLevel: {
                [LogLevel.ERROR]: 0,
                [LogLevel.WARN]: 0,
                [LogLevel.INFO]: 0,
                [LogLevel.HTTP]: 0,
                [LogLevel.DEBUG]: 0
            },
            logsByCategory: {
                [LogCategory.APPLICATION]: 0,
                [LogCategory.AUTHENTICATION]: 0,
                [LogCategory.DATABASE]: 0,
                [LogCategory.API]: 0,
                [LogCategory.SECURITY]: 0,
                [LogCategory.AUDIT]: 0,
                [LogCategory.ERROR]: 0,
                [LogCategory.ALERT]: 0
            },
            recentErrors: 0
        };
    }

    /**
     * Update statistics
     */
    private updateStats(level: LogLevel, category?: LogCategory): void {
        this.logStats.totalLogs++;
        this.logStats.logsByLevel[level]++;

        if (category) {
            this.logStats.logsByCategory[category]++;
        }

        if (level === LogLevel.ERROR) {
            this.logStats.recentErrors++;
        }

        // Update timestamps
        const now = new Date();
        if (!this.logStats.oldestLogDate) {
            this.logStats.oldestLogDate = now;
        }
        this.logStats.newestLogDate = now;
    }

    /**
     * Log error message
     */
    public error(message: string, error?: Error, metadata?: LogMetadata): void {
        const logData = {
            message,
            error: error ? {
                name: error.name,
                message: error.message,
                stack: error.stack
            } : undefined,
            ...metadata
        };

        this.logger.error(logData);
        this.updateStats(LogLevel.ERROR, metadata?.category);
    }

    /**
     * Log warning message
     */
    public warn(message: string, metadata?: LogMetadata): void {
        const logData = {
            message,
            ...metadata
        };

        this.logger.warn(logData);
        this.updateStats(LogLevel.WARN, metadata?.category);
    }

    /**
     * Log info message
     */
    public info(message: string, metadata?: LogMetadata): void {
        const logData = {
            message,
            ...metadata
        };

        this.logger.info(logData);
        this.updateStats(LogLevel.INFO, metadata?.category);
    }

    /**
     * Log HTTP request
     */
    public http(message: string, metadata?: LogMetadata): void {
        const logData = {
            message,
            ...metadata
        };

        this.logger.http(logData);
        this.updateStats(LogLevel.HTTP, metadata?.category);
    }

    /**
     * Log debug message
     */
    public debug(message: string, metadata?: LogMetadata): void {
        const logData = {
            message,
            ...metadata
        };

        this.logger.debug(logData);
        this.updateStats(LogLevel.DEBUG, metadata?.category);
    }

    /**
     * Get log statistics
     */
    public getLogStats(): LogStats {
        return { ...this.logStats };
    }

    /**
     * Clean old log files
     */
    public cleanOldLogs(daysToKeep: number = 30): void {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

        try {
            const files = fs.readdirSync(this.logDir);
            let cleanedCount = 0;

            for (const file of files) {
                const filePath = path.join(this.logDir, file);
                const stats = fs.statSync(filePath);

                if (stats.mtime < cutoffDate) {
                    fs.unlinkSync(filePath);
                    cleanedCount++;
                }
            }

            this.info(`Cleaned ${cleanedCount} old log files`, {
                category: LogCategory.APPLICATION,
                metadata: { daysToKeep, cleanedCount }
            });
        } catch (error) {
            this.error('Failed to clean old log files', error as Error, {
                category: LogCategory.ERROR
            });
        }
    }

    /**
     * Get recent error count (last hour)
     */
    public getRecentErrorCount(): number {
        // This is a simplified implementation
        // In a real scenario, you'd query the log files or use a time-based counter
        return this.logStats.recentErrors;
    }

    /**
     * Reset error count (for periodic cleanup)
     */
    public resetRecentErrorCount(): void {
        this.logStats.recentErrors = 0;
    }

    /**
     * Create child logger with default metadata
     */
    public child(defaultMetadata: LogMetadata): LoggingService {
        // This is a simplified implementation
        // In a real scenario, you'd create a child logger with bound metadata
        return this;
    }

    /**
     * Flush all logs (useful for testing or shutdown)
     */
    public async flush(): Promise<void> {
        return new Promise((resolve) => {
            // Winston doesn't have a direct flush method, but we can end all transports
            const transports = this.logger.transports;
            let pending = transports.length;

            if (pending === 0) {
                resolve();
                return;
            }

            transports.forEach((transport) => {
                if (typeof (transport as any).flush === 'function') {
                    (transport as any).flush(() => {
                        pending--;
                        if (pending === 0) resolve();
                    });
                } else {
                    pending--;
                    if (pending === 0) resolve();
                }
            });
        });
    }

    /**
     * Get Winston logger instance (for advanced usage)
     */
    public getWinstonLogger(): winston.Logger {
        return this.logger;
    }
}

// Export singleton instance
export const loggingService = LoggingService.getInstance();