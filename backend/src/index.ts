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

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));

// Rate limiting
app.use(generalLimiter);

// Request timing middleware for audit logging
app.use(requestTimingMiddleware);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        service: 'API Subscription Manager Backend'
    });
});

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