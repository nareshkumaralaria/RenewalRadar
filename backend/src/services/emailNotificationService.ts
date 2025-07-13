import { EmailConfigService } from '../config/email';
import { EmailTemplateService, EmailTemplateData } from './emailTemplateService';
import { NotificationSettings } from '../models/NotificationSettings';
import { APISubscription } from '../models/APISubscription';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export interface EmailNotificationResult {
    success: boolean;
    messageId?: string;
    error?: string;
    recipients: string[];
}

export interface NotificationQueueItem {
    subscriptionId: Types.ObjectId;
    recipients: string[];
    templateType: string;
    customMessage?: string;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    scheduledFor?: Date;
    retryCount?: number;
    maxRetries?: number;
}

export class EmailNotificationService {
    private static notificationQueue: NotificationQueueItem[] = [];
    private static isProcessing = false;
    private static readonly MAX_RETRIES = 3;
    private static readonly RETRY_DELAY = 5 * 60 * 1000; // 5 minutes

    /**
     * Send renewal reminder email
     */
    static async sendRenewalReminder(
        subscriptionId: Types.ObjectId,
        recipients: string[],
        templateType: string = 'default',
        customMessage?: string
    ): Promise<EmailNotificationResult> {
        try {
            // Get subscription details
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                throw new Error('Subscription not found');
            }

            // Calculate days until expiry
            const now = new Date();
            const expiryDate = new Date(subscription.expiryDate);
            const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

            // Prepare template data
            const templateData: EmailTemplateData = {
                apiName: subscription.apiName,
                provider: subscription.provider,
                subscriptionPlan: subscription.subscriptionPlan,
                expiryDate: expiryDate.toLocaleDateString(),
                daysUntilExpiry,
                customMessage,
                companyName: process.env.COMPANY_NAME || 'Your Company',
                dashboardUrl: process.env.DASHBOARD_URL || 'https://your-dashboard.com'
            };

            // Generate email template
            const template = EmailTemplateService.getTemplate(templateType, templateData);

            // Send email
            const result = await this.sendEmail(recipients, template.subject, template.html, template.text);

            // Log the notification
            await this.logNotification(subscriptionId, recipients, templateType, result.success, result.error);

            return result;

        } catch (error) {
            logger.error('Failed to send renewal reminder:', error);
            const result: EmailNotificationResult = {
                success: false,
                error: (error as Error).message,
                recipients
            };

            // Log failed notification
            await this.logNotification(subscriptionId, recipients, templateType, false, (error as Error).message);

            return result;
        }
    }

    /**
     * Send email using configured transporter
     */
    private static async sendEmail(
        recipients: string[],
        subject: string,
        html: string,
        text: string
    ): Promise<EmailNotificationResult> {
        try {
            const transporter = EmailConfigService.getTransporter();
            const fromAddress = EmailConfigService.getFromAddress();

            const mailOptions = {
                from: fromAddress,
                to: recipients.join(', '),
                subject,
                html,
                text
            };

            const info = await transporter.sendMail(mailOptions);

            logger.info(`Email sent successfully to ${recipients.join(', ')}`, {
                messageId: info.messageId,
                recipients
            });

            return {
                success: true,
                messageId: info.messageId,
                recipients
            };

        } catch (error) {
            logger.error('Failed to send email:', error);
            return {
                success: false,
                error: (error as Error).message,
                recipients
            };
        }
    }

    /**
     * Add notification to queue for batch processing
     */
    static async queueNotification(item: NotificationQueueItem): Promise<void> {
        // Set defaults
        item.retryCount = item.retryCount || 0;
        item.maxRetries = item.maxRetries || this.MAX_RETRIES;
        item.scheduledFor = item.scheduledFor || new Date();

        this.notificationQueue.push(item);
        logger.info(`Notification queued for subscription ${item.subscriptionId}`, {
            recipients: item.recipients,
            priority: item.priority
        });

        // Start processing if not already running
        if (!this.isProcessing) {
            this.processQueue();
        }
    }

    /**
     * Process notification queue
     */
    private static async processQueue(): Promise<void> {
        if (this.isProcessing || this.notificationQueue.length === 0) {
            return;
        }

        this.isProcessing = true;
        logger.info(`Processing notification queue with ${this.notificationQueue.length} items`);

        while (this.notificationQueue.length > 0) {
            // Sort by priority and scheduled time
            this.notificationQueue.sort((a, b) => {
                const priorityOrder = { urgent: 4, high: 3, normal: 2, low: 1 };
                const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
                if (priorityDiff !== 0) return priorityDiff;

                return (a.scheduledFor?.getTime() || 0) - (b.scheduledFor?.getTime() || 0);
            });

            const item = this.notificationQueue.shift()!;

            // Check if scheduled time has arrived
            if (item.scheduledFor && item.scheduledFor > new Date()) {
                // Put back in queue and wait
                this.notificationQueue.unshift(item);
                break;
            }

            try {
                const result = await this.sendRenewalReminder(
                    item.subscriptionId,
                    item.recipients,
                    item.templateType,
                    item.customMessage
                );

                if (!result.success && item.retryCount! < item.maxRetries!) {
                    // Retry with exponential backoff
                    item.retryCount!++;
                    item.scheduledFor = new Date(Date.now() + this.RETRY_DELAY * Math.pow(2, item.retryCount! - 1));

                    logger.warn(`Notification failed, scheduling retry ${item.retryCount}/${item.maxRetries}`, {
                        subscriptionId: item.subscriptionId,
                        error: result.error,
                        nextRetry: item.scheduledFor
                    });

                    this.notificationQueue.push(item);
                } else if (!result.success) {
                    logger.error(`Notification failed after ${item.maxRetries} retries`, {
                        subscriptionId: item.subscriptionId,
                        error: result.error
                    });
                }

            } catch (error) {
                logger.error('Error processing notification queue item:', error);
            }

            // Small delay between processing items
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        this.isProcessing = false;
        logger.info('Notification queue processing completed');
    }

    /**
     * Get queue status
     */
    static getQueueStatus(): {
        queueLength: number;
        isProcessing: boolean;
        nextScheduled?: Date;
    } {
        const nextScheduled = this.notificationQueue
            .filter(item => item.scheduledFor && item.scheduledFor > new Date())
            .sort((a, b) => (a.scheduledFor?.getTime() || 0) - (b.scheduledFor?.getTime() || 0))[0]?.scheduledFor;

        return {
            queueLength: this.notificationQueue.length,
            isProcessing: this.isProcessing,
            nextScheduled
        };
    }

    /**
     * Send test email
     */
    static async sendTestEmail(
        recipients: string[],
        templateType: string = 'default'
    ): Promise<EmailNotificationResult> {
        try {
            const template = EmailTemplateService.generateTestEmail(templateType);
            const result = await this.sendEmail(recipients, template.subject, template.html, template.text);

            logger.info(`Test email sent`, {
                recipients,
                templateType,
                success: result.success
            });

            return result;

        } catch (error) {
            logger.error('Failed to send test email:', error);
            return {
                success: false,
                error: (error as Error).message,
                recipients
            };
        }
    }

    /**
     * Log notification activity
     */
    private static async logNotification(
        subscriptionId: Types.ObjectId,
        recipients: string[],
        templateType: string,
        success: boolean,
        error?: string
    ): Promise<void> {
        try {
            await AuditLog.create({
                userId: new Types.ObjectId(), // System user - you might want to create a system user
                action: 'SEND_NOTIFICATION',
                resourceType: 'APISubscription',
                resourceId: subscriptionId,
                changes: {
                    recipients,
                    templateType,
                    success,
                    error
                },
                timestamp: new Date(),
                ipAddress: 'system',
                userAgent: 'notification-service',
                success,
                errorMessage: error,
                metadata: {
                    notificationType: 'renewal_reminder',
                    recipientCount: recipients.length,
                    templateType
                }
            });
        } catch (logError) {
            logger.error('Failed to log notification activity:', logError);
        }
    }

    /**
     * Get notification statistics
     */
    static async getNotificationStats(days: number = 30): Promise<{
        totalSent: number;
        successRate: number;
        failureCount: number;
        topFailureReasons: Array<{ reason: string; count: number }>;
    }> {
        try {
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);

            const stats = await AuditLog.aggregate([
                {
                    $match: {
                        action: 'SEND_NOTIFICATION',
                        timestamp: { $gte: startDate }
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalSent: { $sum: 1 },
                        successCount: {
                            $sum: { $cond: [{ $eq: ['$success', true] }, 1, 0] }
                        },
                        failureCount: {
                            $sum: { $cond: [{ $eq: ['$success', false] }, 1, 0] }
                        },
                        failures: {
                            $push: {
                                $cond: [
                                    { $eq: ['$success', false] },
                                    '$errorMessage',
                                    null
                                ]
                            }
                        }
                    }
                }
            ]);

            if (stats.length === 0) {
                return {
                    totalSent: 0,
                    successRate: 0,
                    failureCount: 0,
                    topFailureReasons: []
                };
            }

            const result = stats[0];
            const successRate = result.totalSent > 0 ? (result.successCount / result.totalSent) * 100 : 0;

            // Count failure reasons
            const failureReasons = result.failures.filter((reason: string) => reason !== null);
            const reasonCounts: { [key: string]: number } = {};

            failureReasons.forEach((reason: string) => {
                reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
            });

            const topFailureReasons = Object.entries(reasonCounts)
                .map(([reason, count]) => ({ reason, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            return {
                totalSent: result.totalSent,
                successRate: Math.round(successRate * 100) / 100,
                failureCount: result.failureCount,
                topFailureReasons
            };

        } catch (error) {
            logger.error('Failed to get notification stats:', error);
            return {
                totalSent: 0,
                successRate: 0,
                failureCount: 0,
                topFailureReasons: []
            };
        }
    }
}