import { Request, Response } from 'express';
import { NotificationSettings } from '../models/NotificationSettings';
import { APISubscription } from '../models/APISubscription';
import { EmailNotificationService } from '../services/emailNotificationService';
import { EmailTemplateService } from '../services/emailTemplateService';
import { ReminderSchedulerService } from '../services/reminderSchedulerService';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export class NotificationController {
    /**
     * Create notification settings for a subscription
     */
    static async createNotificationSettings(req: Request, res: Response): Promise<void> {
        try {
            const {
                apiSubscriptionId,
                reminderDays,
                recipients,
                emailTemplate = 'default',
                customMessage
            } = req.body;

            // Validate required fields
            if (!apiSubscriptionId || !reminderDays || !recipients || recipients.length === 0) {
                res.status(400).json({
                    success: false,
                    message: 'Missing required fields: apiSubscriptionId, reminderDays, recipients'
                });
                return;
            }

            // Validate subscription exists
            const subscription = await APISubscription.findById(apiSubscriptionId);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only configure notifications for your own subscriptions'
                });
                return;
            }

            // Check if settings already exist
            const existingSettings = await NotificationSettings.findOne({
                apiSubscriptionId: new Types.ObjectId(apiSubscriptionId)
            });

            if (existingSettings) {
                res.status(409).json({
                    success: false,
                    message: 'Notification settings already exist for this subscription. Use PUT to update.'
                });
                return;
            }

            // Create notification settings
            const settings = new NotificationSettings({
                apiSubscriptionId: new Types.ObjectId(apiSubscriptionId),
                reminderDays: Array.isArray(reminderDays) ? reminderDays : [reminderDays],
                recipients: recipients.map((id: string) => new Types.ObjectId(id)),
                emailTemplate,
                customMessage,
                createdBy: req.user!._id
            });

            await settings.save();

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'CREATE_NOTIFICATION_SETTINGS',
                'NotificationSettings',
                {
                    resourceId: settings._id,
                    changes: {
                        apiSubscriptionId,
                        reminderDays: settings.reminderDays,
                        recipientCount: recipients.length,
                        emailTemplate
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName
                    }
                }
            );

            logger.info(`Notification settings created for subscription: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(201).json({
                success: true,
                message: 'Notification settings created successfully',
                data: {
                    settings: await settings.populate('recipients', 'email role')
                }
            });

        } catch (error) {
            logger.error('Create notification settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while creating notification settings'
            });
        }
    }

    /**
     * Get notification settings for a subscription
     */
    static async getNotificationSettings(req: Request, res: Response): Promise<void> {
        try {
            const { subscriptionId } = req.params;

            if (!Types.ObjectId.isValid(subscriptionId)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Validate subscription exists
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only view notifications for your own subscriptions'
                });
                return;
            }

            const settings = await NotificationSettings.findOne({
                apiSubscriptionId: new Types.ObjectId(subscriptionId)
            }).populate('recipients', 'email role');

            res.status(200).json({
                success: true,
                data: {
                    settings: settings || null,
                    hasSettings: !!settings
                }
            });

        } catch (error) {
            logger.error('Get notification settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching notification settings'
            });
        }
    }

    /**
     * Update notification settings
     */
    static async updateNotificationSettings(req: Request, res: Response): Promise<void> {
        try {
            const { subscriptionId } = req.params;
            const {
                reminderDays,
                recipients,
                isActive,
                emailTemplate,
                customMessage
            } = req.body;

            if (!Types.ObjectId.isValid(subscriptionId)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find existing settings
            const settings = await NotificationSettings.findOne({
                apiSubscriptionId: new Types.ObjectId(subscriptionId)
            });

            if (!settings) {
                res.status(404).json({
                    success: false,
                    message: 'Notification settings not found'
                });
                return;
            }

            // Validate subscription exists and access control
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only update notifications for your own subscriptions'
                });
                return;
            }

            // Store old values for audit
            const oldValues = {
                reminderDays: settings.reminderDays,
                recipients: settings.recipients,
                isActive: settings.isActive,
                emailTemplate: settings.emailTemplate,
                customMessage: settings.customMessage
            };

            // Update fields
            if (reminderDays !== undefined) {
                settings.reminderDays = Array.isArray(reminderDays) ? reminderDays : [reminderDays];
            }
            if (recipients !== undefined) {
                settings.recipients = recipients.map((id: string) => new Types.ObjectId(id));
            }
            if (isActive !== undefined) {
                settings.isActive = isActive;
            }
            if (emailTemplate !== undefined) {
                settings.emailTemplate = emailTemplate;
            }
            if (customMessage !== undefined) {
                settings.customMessage = customMessage;
            }

            await settings.save();

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'UPDATE_NOTIFICATION_SETTINGS',
                'NotificationSettings',
                {
                    resourceId: settings._id,
                    changes: {
                        old: oldValues,
                        new: {
                            reminderDays: settings.reminderDays,
                            recipientCount: settings.recipients.length,
                            isActive: settings.isActive,
                            emailTemplate: settings.emailTemplate
                        }
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName
                    }
                }
            );

            logger.info(`Notification settings updated for subscription: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'Notification settings updated successfully',
                data: {
                    settings: await settings.populate('recipients', 'email role')
                }
            });

        } catch (error) {
            logger.error('Update notification settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while updating notification settings'
            });
        }
    }

    /**
     * Delete notification settings
     */
    static async deleteNotificationSettings(req: Request, res: Response): Promise<void> {
        try {
            const { subscriptionId } = req.params;

            if (!Types.ObjectId.isValid(subscriptionId)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find existing settings
            const settings = await NotificationSettings.findOne({
                apiSubscriptionId: new Types.ObjectId(subscriptionId)
            });

            if (!settings) {
                res.status(404).json({
                    success: false,
                    message: 'Notification settings not found'
                });
                return;
            }

            // Validate subscription exists and access control
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - only super admin and admin can delete
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can delete notification settings'
                });
                return;
            }

            await NotificationSettings.findByIdAndDelete(settings._id);

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'DELETE_NOTIFICATION_SETTINGS',
                'NotificationSettings',
                {
                    resourceId: settings._id,
                    changes: {
                        deletedSettings: {
                            reminderDays: settings.reminderDays,
                            recipientCount: settings.recipients.length,
                            emailTemplate: settings.emailTemplate
                        }
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName
                    }
                }
            );

            logger.info(`Notification settings deleted for subscription: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'Notification settings deleted successfully'
            });

        } catch (error) {
            logger.error('Delete notification settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while deleting notification settings'
            });
        }
    }

    /**
     * Send test notification
     */
    static async sendTestNotification(req: Request, res: Response): Promise<void> {
        try {
            const { subscriptionId } = req.params;
            const { templateType = 'default', recipients } = req.body;

            if (!Types.ObjectId.isValid(subscriptionId)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Validate subscription exists
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only send test notifications for your own subscriptions'
                });
                return;
            }

            // Use provided recipients or get from settings
            let emailRecipients = recipients;
            if (!emailRecipients) {
                const settings = await NotificationSettings.findOne({
                    apiSubscriptionId: new Types.ObjectId(subscriptionId)
                }).populate('recipients', 'email');

                if (!settings) {
                    res.status(404).json({
                        success: false,
                        message: 'No notification settings found and no recipients provided'
                    });
                    return;
                }

                emailRecipients = settings.recipients.map((user: any) => user.email);
            }

            // Send test notification
            const result = await EmailNotificationService.sendRenewalReminder(
                new Types.ObjectId(subscriptionId),
                emailRecipients,
                templateType,
                'This is a test notification to verify your email configuration.'
            );

            // Log test notification
            await AuditLog.logActivity(
                req.user!._id,
                'SEND_TEST_NOTIFICATION',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(subscriptionId),
                    changes: {
                        templateType,
                        recipients: emailRecipients,
                        success: result.success
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: result.success,
                    errorMessage: result.error,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName
                    }
                }
            );

            if (result.success) {
                logger.info(`Test notification sent for subscription: ${subscription.apiName} by user ${req.user!.email}`);
                res.status(200).json({
                    success: true,
                    message: 'Test notification sent successfully',
                    data: {
                        messageId: result.messageId,
                        recipients: result.recipients
                    }
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Failed to send test notification',
                    error: result.error
                });
            }

        } catch (error) {
            logger.error('Send test notification error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while sending test notification'
            });
        }
    }

    /**
     * Get email template preview
     */
    static async getTemplatePreview(req: Request, res: Response): Promise<void> {
        try {
            const { templateType = 'default' } = req.query;

            const template = EmailTemplateService.generateTestEmail(templateType as string);

            res.status(200).json({
                success: true,
                data: {
                    template: {
                        subject: template.subject,
                        html: template.html,
                        text: template.text
                    },
                    templateType
                }
            });

        } catch (error) {
            logger.error('Get template preview error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while generating template preview'
            });
        }
    }

    /**
     * Get notification statistics
     */
    static async getNotificationStats(req: Request, res: Response): Promise<void> {
        try {
            const { days = 30 } = req.query;

            // Only super admin and admin can view stats
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can view notification statistics'
                });
                return;
            }

            const stats = await EmailNotificationService.getNotificationStats(Number(days));
            const queueStatus = EmailNotificationService.getQueueStatus();

            res.status(200).json({
                success: true,
                data: {
                    stats,
                    queue: queueStatus,
                    period: `${days} days`
                }
            });

        } catch (error) {
            logger.error('Get notification stats error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching notification statistics'
            });
        }
    }

    /**
     * Get reminder scheduler status
     */
    static async getSchedulerStatus(req: Request, res: Response): Promise<void> {
        try {
            // Only super admin and admin can view scheduler status
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can view scheduler status'
                });
                return;
            }

            const scheduler = ReminderSchedulerService.getInstance();
            const status = scheduler.getStatus();
            const config = scheduler.getConfig();

            res.status(200).json({
                success: true,
                data: {
                    status,
                    config
                }
            });

        } catch (error) {
            logger.error('Get scheduler status error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching scheduler status'
            });
        }
    }

    /**
     * Trigger manual reminder check
     */
    static async triggerManualReminderCheck(req: Request, res: Response): Promise<void> {
        try {
            // Only super admin and admin can trigger manual checks
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can trigger manual reminder checks'
                });
                return;
            }

            const scheduler = ReminderSchedulerService.getInstance();
            const result = await scheduler.triggerManualCheck();

            // Log manual trigger
            await AuditLog.logActivity(
                req.user!._id,
                'TRIGGER_MANUAL_REMINDER_CHECK',
                'System',
                {
                    changes: {
                        result: {
                            totalChecked: result.totalChecked,
                            remindersFound: result.remindersFound,
                            notificationsSent: result.notificationsSent,
                            notificationsFailed: result.notificationsFailed,
                            processingTimeMs: result.processingTimeMs
                        }
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        triggeredBy: req.user!.email
                    }
                }
            );

            logger.info(`Manual reminder check triggered by user ${req.user!.email}`, {
                result
            });

            res.status(200).json({
                success: true,
                message: 'Manual reminder check completed',
                data: {
                    result
                }
            });

        } catch (error) {
            logger.error('Trigger manual reminder check error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while triggering manual reminder check'
            });
        }
    }

    /**
     * Update scheduler configuration
     */
    static async updateSchedulerConfig(req: Request, res: Response): Promise<void> {
        try {
            // Only super admin can update scheduler configuration
            if (req.user!.role !== 'super_admin') {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins can update scheduler configuration'
                });
                return;
            }

            const {
                enabled,
                cronExpression,
                batchSize,
                maxConcurrentNotifications,
                retryDelayMinutes,
                maxRetries
            } = req.body;

            const scheduler = ReminderSchedulerService.getInstance();
            const oldConfig = scheduler.getConfig();

            // Validate cron expression if provided
            if (cronExpression) {
                try {
                    // Basic validation - you might want to use a cron validation library
                    const cronParts = cronExpression.split(' ');
                    if (cronParts.length !== 5) {
                        res.status(400).json({
                            success: false,
                            message: 'Invalid cron expression format. Expected 5 parts (minute hour day month weekday)'
                        });
                        return;
                    }
                } catch (error) {
                    res.status(400).json({
                        success: false,
                        message: 'Invalid cron expression'
                    });
                    return;
                }
            }

            // Update configuration
            const newConfig: any = {};
            if (enabled !== undefined) newConfig.enabled = enabled;
            if (cronExpression !== undefined) newConfig.cronExpression = cronExpression;
            if (batchSize !== undefined) newConfig.batchSize = Math.max(1, Math.min(1000, batchSize));
            if (maxConcurrentNotifications !== undefined) newConfig.maxConcurrentNotifications = Math.max(1, Math.min(100, maxConcurrentNotifications));
            if (retryDelayMinutes !== undefined) newConfig.retryDelayMinutes = Math.max(1, Math.min(1440, retryDelayMinutes));
            if (maxRetries !== undefined) newConfig.maxRetries = Math.max(0, Math.min(10, maxRetries));

            scheduler.updateConfig(newConfig);

            // Log configuration update
            await AuditLog.logActivity(
                req.user!._id,
                'UPDATE_SCHEDULER_CONFIG',
                'System',
                {
                    changes: {
                        old: oldConfig,
                        new: scheduler.getConfig()
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        updatedBy: req.user!.email
                    }
                }
            );

            logger.info(`Scheduler configuration updated by user ${req.user!.email}`, {
                oldConfig,
                newConfig: scheduler.getConfig()
            });

            res.status(200).json({
                success: true,
                message: 'Scheduler configuration updated successfully',
                data: {
                    config: scheduler.getConfig()
                }
            });

        } catch (error) {
            logger.error('Update scheduler config error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while updating scheduler configuration'
            });
        }
    }
}