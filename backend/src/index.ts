import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { connectDB } from './config/database';
import { logger } from './utils/logger';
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
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        service: 'API Subscription Manager Backend'
    });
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

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/cost-analytics', costAnalyticsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/users', userManagementRoutes);
app.use('/api/invitations', publicInvitationRoutes);

// Catch-all for undefined API routes
app.use('/api', (req, res) => {
    res.status(404).json({ message: 'API endpoint not found' });
});

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('Unhandled error:', err);
    res.status(500).json({
        message: 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { error: err.message })
    });
});

// Start server
const startServer = async () => {
    try {
        // Initialize encryption service
        await EncryptionManager.initialize();

        // Initialize email service
        EmailConfigService.initialize();

        // Connect to database
        await connectDB();

        app.listen(PORT, () => {
            logger.info(`Server running on port ${PORT}`);
            logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
            logger.info('Encryption service initialized and ready');

            // Initialize scheduler service
            SchedulerService.initialize();

            // Initialize reminder scheduler service
            ReminderSchedulerService.initialize();
        });
    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();