import { Router } from 'express';
import { monitoringService } from '../services/monitoringService';
import { loggingService, LogCategory } from '../services/loggingService';
import { alertingService, AlertSeverity, AlertType } from '../services/alertingService';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

/**
 * @route   GET /api/monitoring/metrics
 * @desc    Get Prometheus metrics
 * @access  Admin only
 */
router.get('/metrics', authenticate, requireAdmin, async (req, res) => {
    try {
        const metrics = await monitoringService.getMetrics();
        res.set('Content-Type', monitoringService.getRegistry().contentType);
        res.end(metrics);

        loggingService.info('Metrics endpoint accessed', {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
    } catch (error) {
        loggingService.error('Failed to get metrics', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to get metrics' });
    }
});

/**
 * @route   GET /api/monitoring/health
 * @desc    Get application health status
 * @access  Public
 */
router.get('/health', (req, res) => {
    try {
        const health = monitoringService.getHealthStatus();

        // Set appropriate status code based on health status
        const statusCode = health.status === 'healthy' ? 200 :
            health.status === 'degraded' ? 200 : 503;

        res.status(statusCode).json({
            success: true,
            status: health.status,
            timestamp: health.timestamp,
            uptime: health.uptime,
            checks: health.checks
        });
    } catch (error) {
        loggingService.error('Health check failed', error as Error, {
            category: LogCategory.ERROR,
            ipAddress: req.ip
        });
        res.status(500).json({
            success: false,
            status: 'unhealthy',
            message: 'Health check failed',
            timestamp: new Date()
        });
    }
});

/**
 * @route   GET /api/monitoring/performance
 * @desc    Get performance metrics summary
 * @access  Admin only
 */
router.get('/performance', authenticate, requireAdmin, async (req, res) => {
    try {
        const performance = await monitoringService.getPerformanceSummary();
        res.json({
            success: true,
            data: performance,
            timestamp: new Date()
        });

        loggingService.info('Performance metrics accessed', {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
    } catch (error) {
        loggingService.error('Failed to get performance metrics', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to get performance metrics' });
    }
});

/**
 * @route   GET /api/monitoring/alerts
 * @desc    Get system alerts
 * @access  Admin only
 */
router.get('/alerts', authenticate, requireAdmin, (req, res) => {
    try {
        const { limit = 100, unresolved } = req.query;

        const alerts = unresolved === 'true'
            ? alertingService.getUnresolvedAlerts()
            : alertingService.getAlerts(Number(limit));

        res.json({
            success: true,
            data: alerts,
            timestamp: new Date()
        });

        loggingService.info('Alerts accessed', {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
    } catch (error) {
        loggingService.error('Failed to get alerts', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to get alerts' });
    }
});

/**
 * @route   POST /api/monitoring/alerts/:id/resolve
 * @desc    Resolve an alert
 * @access  Admin only
 */
router.post('/alerts/:id/resolve', authenticate, requireAdmin, (req, res) => {
    try {
        const { id } = req.params;
        const resolved = alertingService.resolveAlert(id);

        if (resolved) {
            res.json({
                success: true,
                message: 'Alert resolved successfully'
            });

            loggingService.info(`Alert resolved: ${id}`, {
                category: LogCategory.AUDIT,
                userId: req.user?._id.toString(),
                ipAddress: req.ip
            });
        } else {
            res.status(404).json({
                success: false,
                message: 'Alert not found or already resolved'
            });
        }
    } catch (error) {
        loggingService.error('Failed to resolve alert', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to resolve alert' });
    }
});

/**
 * @route   GET /api/monitoring/alert-rules
 * @desc    Get alert rules
 * @access  Admin only
 */
router.get('/alert-rules', authenticate, requireAdmin, (req, res) => {
    try {
        const rules = alertingService.getAlertRules();
        res.json({
            success: true,
            data: rules,
            timestamp: new Date()
        });
    } catch (error) {
        loggingService.error('Failed to get alert rules', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to get alert rules' });
    }
});

/**
 * @route   POST /api/monitoring/alert-rules
 * @desc    Create custom alert rule
 * @access  Admin only
 */
router.post('/alert-rules', authenticate, requireAdmin, (req, res): void => {
    try {
        const { name, type, severity, condition, threshold, recipients, cooldownMinutes } = req.body;

        // Validate required fields
        if (!name || !type || !severity || !condition || threshold === undefined) {
            res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
            return;
        }

        const ruleId = alertingService.addAlertRule({
            name,
            type: type as AlertType,
            severity: severity as AlertSeverity,
            condition,
            threshold: Number(threshold),
            enabled: true,
            recipients: recipients || [],
            cooldownMinutes: Number(cooldownMinutes) || 15
        });

        res.status(201).json({
            success: true,
            data: { id: ruleId },
            message: 'Alert rule created successfully'
        });

        loggingService.info(`Alert rule created: ${name}`, {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip,
            metadata: { ruleId }
        });
    } catch (error) {
        loggingService.error('Failed to create alert rule', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to create alert rule' });
    }
});

/**
 * @route   POST /api/monitoring/alerts/custom
 * @desc    Trigger custom alert
 * @access  Admin only
 */
router.post('/alerts/custom', authenticate, requireAdmin, async (req, res): Promise<void> => {
    try {
        const { title, message, severity = 'medium', type = 'custom', metadata } = req.body;

        if (!title || !message) {
            res.status(400).json({
                success: false,
                message: 'Title and message are required'
            });
            return;
        }

        const alertId = await alertingService.triggerCustomAlert(
            title,
            message,
            severity as AlertSeverity,
            type as AlertType,
            metadata
        );

        res.status(201).json({
            success: true,
            data: { alertId },
            message: 'Custom alert triggered successfully'
        });

        loggingService.info(`Custom alert triggered: ${title}`, {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip,
            metadata: { alertId }
        });
    } catch (error) {
        loggingService.error('Failed to trigger custom alert', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to trigger custom alert' });
    }
});

/**
 * @route   GET /api/monitoring/logs/stats
 * @desc    Get log statistics
 * @access  Admin only
 */
router.get('/logs/stats', authenticate, requireAdmin, (req, res) => {
    try {
        const stats = loggingService.getLogStats();
        res.json({
            success: true,
            data: stats,
            timestamp: new Date()
        });
    } catch (error) {
        loggingService.error('Failed to get log statistics', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to get log statistics' });
    }
});

/**
 * @route   POST /api/monitoring/logs/clean
 * @desc    Clean old log files
 * @access  Admin only
 */
router.post('/logs/clean', authenticate, requireAdmin, (req, res) => {
    try {
        const { daysToKeep = 30 } = req.body;
        loggingService.cleanOldLogs(daysToKeep);

        res.json({
            success: true,
            message: `Cleaned logs older than ${daysToKeep} days`,
            timestamp: new Date()
        });

        loggingService.info(`Log cleanup initiated for logs older than ${daysToKeep} days`, {
            category: LogCategory.AUDIT,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
    } catch (error) {
        loggingService.error('Failed to clean logs', error as Error, {
            category: LogCategory.ERROR,
            userId: req.user?._id.toString(),
            ipAddress: req.ip
        });
        res.status(500).json({ success: false, message: 'Failed to clean logs' });
    }
});

export default router;