import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { connectDB } from './config/database';
import { loggingService, LogCategory } from './services/loggingService';
import { monitoringService } from './services/monitoringService';
import { healthCheckService } from './services/healthCheckService';
import { alertingService } from './services/alertingService';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalLimiter } from './middleware/rateLimiting';
import { sanitizeRequest } from './middleware/validation';
import { EncryptionManager } from './services/encryptionService';
import { SchedulerService } from './services/schedulerService';
import { requestTimingMiddleware } from './middleware/audit';
import { EmailConfigService } from './config/email';
import { ReminderSchedulerService } from './services/reminderSchedulerService';

// Enhanced security imports
import {
    securityHeaders,
    xssProtection,
    mongoSanitization,
    parameterPollutionProtection,
    requestSizeLimit,
    securityLogging,
    validateContentType
} from './middleware/security';
import { EnhancedSecurityMiddleware } from './middleware/enhancedSecurity';
import { SecurityConfig, getSecurityConfig } from './config/security';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const securityConfig = getSecurityConfig();

// Trust proxy settings for proper IP detection
if (securityConfig.trustedProxies.length > 0) {
    app.set('trust proxy', securityConfig.trustedProxies);
} else {
    app.set('trust proxy', true);
}

// Enhanced security headers
app.use(securityHeaders);

// CORS with enhanced security
app.use(cors(securityConfig.cors));

// MongoDB injection protection
app.use(mongoSanitization);

// HTTP Parameter Pollution protection
app.use(parameterPollutionProtection);

// XSS protection
app.use(xssProtection);

// Content type validation
app.use(validateContentType(['application/json', 'multipart/form-data']));

// Request size limiting
app.use(requestSizeLimit(securityConfig.requestLimits.json));

// Security logging and monitoring
app.use(securityLogging);

// Enhanced security analysis
app.use(EnhancedSecurityMiddleware.securityAnalysis);

// Progressive delay for suspicious activity
app.use(EnhancedSecurityMiddleware.progressiveDelay);

// Enhanced rate limiting
app.use(EnhancedSecurityMiddleware.createEnhancedRateLimit(securityConfig.rateLimiting.general));

// Unauthorized access monitoring
app.use(EnhancedSecurityMiddleware.unauthorizedAccessMonitor);

// Request logging middleware
app.use(requestLogger);

// Monitoring middleware
app.use(monitoringService.httpMetricsMiddleware());

// Request timing middleware for audit logging
app.use(requestTimingMiddleware);

// Body parsing middleware with size limits
app.use(express.json({
    limit: securityConfig.requestLimits.json,
    verify: (req, res, buf) => {
        // Additional verification can be added here
        if (buf.length > securityConfig.fileUpload.maxSize) {
            throw new Error('Request entity too large');
        }
    }
}));
app.use(express.urlencoded({
    extended: true,
    limit: securityConfig.requestLimits.urlencoded
}));

// Health check endpoint
app.get('/health', async (req, res) => {
    try {
        const health = await healthCheckService.checkHealth();
        const statusCode = health.status === 'healthy' ? 200 :
            health.status === 'degraded' ? 200 : 503;

        res.status(statusCode).json({
            status: health.status,
            timestamp: health.timestamp,
            version: health.version,
            environment: health.environment,
            checks: health.checks
        });
    } catch (error) {
        loggingService.error('Health check endpoint failed', error as Error);
        res.status(500).json({
            status: 'unhealthy',
            timestamp: new Date(),
            message: 'Health check failed'
        });
    }
});

// Security metrics endpoint (admin only)
app.get('/api/security/metrics',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60000, max: 10 }),
    EnhancedSecurityMiddleware.getSecurityMetrics
);

// Import routes
import authRoutes from './routes/authRoutes';
import auditRoutes from './routes/auditRoutes';
import subscriptionRoutes from './routes/subscriptionRoutes';
import notificationRoutes from './routes/notificationRoutes';
import costAnalyticsRoutes from './routes/costAnalyticsRoutes';
import reportRoutes from './routes/reportRoutes';
import userManagementRoutes from './routes/userManagementRoutes';
import publicInvitationRoutes from './routes/publicInvitationRoutes';
import monitoringRoutes from './routes/monitoringRoutes';

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/cost-analytics', costAnalyticsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/users', userManagementRoutes);
app.use('/api/invitations', publicInvitationRoutes);
app.use('/api/monitoring', monitoringRoutes);

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

// Start server
const startServer = async () => {
    try {
        // Initialize encryption service
        await EncryptionManager.initialize();

        // Initialize email service
        EmailConfigService.initialize();

        // Connect to database
        await connectDB();

        const server = app.listen(PORT, () => {
            loggingService.info(`Server running on port ${PORT}`, {
                category: LogCategory.APPLICATION,
                metadata: {
                    port: PORT,
                    environment: process.env.NODE_ENV || 'development',
                    nodeVersion: process.version
                }
            });
            loggingService.info('Encryption service initialized and ready', {
                category: LogCategory.APPLICATION
            });

            // Initialize scheduler service
            SchedulerService.initialize();

            // Initialize reminder scheduler service
            ReminderSchedulerService.initialize();
        });

        // Graceful shutdown
        process.on('SIGTERM', () => {
            loggingService.info('SIGTERM received, shutting down gracefully', {
                category: LogCategory.APPLICATION
            });

            server.close(() => {
                loggingService.info('Server closed', {
                    category: LogCategory.APPLICATION
                });
                process.exit(0);
            });

            // Force close after 10s
            setTimeout(() => {
                loggingService.error('Forced shutdown after timeout', new Error('Shutdown timeout'), {
                    category: LogCategory.APPLICATION
                });
                process.exit(1);
            }, 10000);
        });

        process.on('unhandledRejection', (reason, promise) => {
            loggingService.error('Unhandled Promise Rejection', reason as Error, {
                category: LogCategory.ERROR,
                metadata: { promise }
            });
        });

        process.on('uncaughtException', (error) => {
            loggingService.error('Uncaught Exception', error, {
                category: LogCategory.ERROR
            });

            // Exit with error
            process.exit(1);
        });
    } catch (error) {
        loggingService.error('Failed to start server', error as Error, {
            category: LogCategory.ERROR
        });
        process.exit(1);
    }
};

startServer();