import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController';
import { authenticate } from '../middleware/auth';
import { sanitizeRequest } from '../middleware/validation';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// All notification routes require authentication
router.use(authenticate);

// POST /api/notifications/settings - Create notification settings for a subscription
router.post('/settings', NotificationController.createNotificationSettings);

// GET /api/notifications/settings/:subscriptionId - Get notification settings for a subscription
router.get('/settings/:subscriptionId', NotificationController.getNotificationSettings);

// PUT /api/notifications/settings/:subscriptionId - Update notification settings
router.put('/settings/:subscriptionId', NotificationController.updateNotificationSettings);

// DELETE /api/notifications/settings/:subscriptionId - Delete notification settings (Admin and Super Admin only)
router.delete('/settings/:subscriptionId', NotificationController.deleteNotificationSettings);

// POST /api/notifications/test/:subscriptionId - Send test notification
router.post('/test/:subscriptionId', NotificationController.sendTestNotification);

// GET /api/notifications/template/preview - Get email template preview
router.get('/template/preview', NotificationController.getTemplatePreview);

// GET /api/notifications/stats - Get notification statistics (Admin and Super Admin only)
router.get('/stats', NotificationController.getNotificationStats);

// GET /api/notifications/scheduler/status - Get reminder scheduler status (Admin and Super Admin only)
router.get('/scheduler/status', NotificationController.getSchedulerStatus);

// POST /api/notifications/scheduler/trigger - Trigger manual reminder check (Admin and Super Admin only)
router.post('/scheduler/trigger', NotificationController.triggerManualReminderCheck);

// PUT /api/notifications/scheduler/config - Update scheduler configuration (Super Admin only)
router.put('/scheduler/config', NotificationController.updateSchedulerConfig);

export default router;