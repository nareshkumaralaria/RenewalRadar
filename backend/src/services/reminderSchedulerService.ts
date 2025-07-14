import * as cron from 'node-cron';
import { NotificationSettings } from '../models/NotificationSettings';
import { APISubscription } from '../models/APISubscription';
import { EmailNotificationService } from './emailNotificationService';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export interface ReminderScheduleConfig {
    enabled: boolean;
    cronExpression: string;
    batchSize: number;
    maxConcurrentNotifications: number;
    retryDelayMinutes: number;
    maxRetries: number;
}

export interface ReminderCheckResult {
    totalChecked: number;
    remindersFound: number;
    notificationsSent: number;
    notificationsFailed: number;
    errors: string[];
    processingTimeMs: number;
}

export class ReminderSchedulerService {
    private static instance: ReminderSchedulerService | null = null;
    private static config: ReminderScheduleConfig = {
        enabled: process.env.REMINDER_SCHEDULER_ENABLED !== 'false',
        cronExpression: process.env.REMINDER_CRON_EXPRESSION || '0 9 * * *', // Daily at 9 AM
        batchSize: parseInt(process.env.REMINDER_BATCH_SIZE || '50'),
        maxConcurrentNotifications: parseInt(process.env.MAX_CONCURRENT_NOTIFICATIONS || '10'),
        retryDelayMinutes: parseInt(process.env.REMINDER_RETRY_DELAY_MINUTES || '30'),
        maxRetries: parseInt(process.env.REMINDER_MAX_RETRIES || '3')
    };

    private cronJob: cron.ScheduledTask | null = null;
    private isRunning = false;
    private lastRunTime: Date | null = null;
    private lastRunResult: ReminderCheckResult | null = null;

    /**
     * Get singleton instance
     */
    static getInstance(): ReminderSchedulerService {
        if (!this.instance) {
            this.instance = new ReminderSchedulerService();
        }
        return this.instance;
    }

    /**
     * Initialize the reminder scheduler
     */
    static initialize(): void {
        const scheduler = this.getInstance();
        scheduler.start();
    }

    /**
     * Start the cron job
     */
    start(): void {
        if (!ReminderSchedulerService.config.enabled) {
            logger.info('Reminder scheduler is disabled');
            return;
        }

        if (this.cronJob) {
            logger.warn('Reminder scheduler is already running');
            return;
        }

        try {
            this.cronJob = cron.schedule(
                ReminderSchedulerService.config.cronExpression,
                () => this.checkAndSendReminders(),
                {
                    timezone: process.env.TZ || 'UTC'
                }
            );

            // Start the cron job
            this.cronJob.start();

            logger.info(`Reminder scheduler started with cron expression: ${ReminderSchedulerService.config.cronExpression}`);
            logger.info(`Timezone: ${process.env.TZ || 'UTC'}`);
            logger.info(`Batch size: ${ReminderSchedulerService.config.batchSize}`);
            logger.info(`Max concurrent notifications: ${ReminderSchedulerService.config.maxConcurrentNotifications}`);

        } catch (error) {
            logger.error('Failed to start reminder scheduler:', error);
            throw error;
        }
    }

    /**
     * Stop the cron job
     */
    stop(): void {
        if (this.cronJob) {
            this.cronJob.stop();
            this.cronJob = null;
            logger.info('Reminder scheduler stopped');
        }
    }

    /**
     * Restart the cron job with new configuration
     */
    restart(newConfig?: Partial<ReminderScheduleConfig>): void {
        this.stop();

        if (newConfig) {
            ReminderSchedulerService.config = { ...ReminderSchedulerService.config, ...newConfig };
        }

        this.start();
    }

    /**
     * Main method to check and send reminders
     */
    async checkAndSendReminders(): Promise<ReminderCheckResult> {
        if (this.isRunning) {
            logger.warn('Reminder check is already running, skipping this execution');
            return this.lastRunResult || this.getEmptyResult();
        }

        const startTime = Date.now();
        this.isRunning = true;
        this.lastRunTime = new Date();

        logger.info('Starting automated reminder check');

        const result: ReminderCheckResult = {
            totalChecked: 0,
            remindersFound: 0,
            notificationsSent: 0,
            notificationsFailed: 0,
            errors: [],
            processingTimeMs: 0
        };

        try {
            // Find all subscriptions that might need reminders
            const subscriptionsNeedingCheck = await this.findSubscriptionsNeedingCheck();
            result.totalChecked = subscriptionsNeedingCheck.length;

            logger.info(`Found ${subscriptionsNeedingCheck.length} subscriptions to check for reminders`);

            // Process subscriptions in batches
            const batches = this.createBatches(subscriptionsNeedingCheck, ReminderSchedulerService.config.batchSize);

            for (const batch of batches) {
                await this.processBatch(batch, result);
            }

            result.processingTimeMs = Date.now() - startTime;
            this.lastRunResult = result;

            // Log summary
            logger.info('Reminder check completed', {
                totalChecked: result.totalChecked,
                remindersFound: result.remindersFound,
                notificationsSent: result.notificationsSent,
                notificationsFailed: result.notificationsFailed,
                processingTimeMs: result.processingTimeMs,
                errorCount: result.errors.length
            });

            // Log audit event
            await this.logReminderCheckAudit(result);

        } catch (error) {
            const errorMessage = (error as Error).message;
            result.errors.push(errorMessage);
            logger.error('Error during reminder check:', error);

            // Log failed audit event
            await this.logReminderCheckAudit(result, errorMessage);
        } finally {
            this.isRunning = false;
        }

        return result;
    }

    /**
     * Find subscriptions that might need reminder checks
     */
    private async findSubscriptionsNeedingCheck(): Promise<Array<{
        subscription: any;
        settings: any;
        daysUntilExpiry: number;
    }>> {
        try {
            // Find all active notification settings with their subscriptions
            const pipeline = [
                {
                    $match: {
                        isActive: true
                    }
                },
                {
                    $lookup: {
                        from: 'apisubscriptions',
                        localField: 'apiSubscriptionId',
                        foreignField: '_id',
                        as: 'subscription'
                    }
                },
                {
                    $unwind: '$subscription'
                },
                {
                    $match: {
                        'subscription.currentStatus': { $in: ['active', 'expiring_soon'] }
                    }
                },
                {
                    $addFields: {
                        daysUntilExpiry: {
                            $ceil: {
                                $divide: [
                                    { $subtract: ['$subscription.expiryDate', new Date()] },
                                    1000 * 60 * 60 * 24
                                ]
                            }
                        }
                    }
                },
                {
                    $match: {
                        daysUntilExpiry: { $gte: 0, $lte: 365 } // Only check subscriptions expiring within a year
                    }
                },
                {
                    $lookup: {
                        from: 'users',
                        localField: 'recipients',
                        foreignField: '_id',
                        as: 'recipientUsers'
                    }
                }
            ];

            const results = await NotificationSettings.aggregate(pipeline);

            return results.map(item => ({
                subscription: item.subscription,
                settings: {
                    _id: item._id,
                    reminderDays: item.reminderDays,
                    recipients: item.recipientUsers,
                    emailTemplate: item.emailTemplate,
                    customMessage: item.customMessage,
                    lastNotificationSent: item.lastNotificationSent
                },
                daysUntilExpiry: item.daysUntilExpiry
            }));

        } catch (error) {
            logger.error('Error finding subscriptions needing check:', error);
            throw error;
        }
    }

    /**
     * Process a batch of subscriptions
     */
    private async processBatch(
        batch: Array<{ subscription: any; settings: any; daysUntilExpiry: number }>,
        result: ReminderCheckResult
    ): Promise<void> {
        const promises = batch.map(item => this.processSubscription(item, result));

        // Process with concurrency limit
        const chunks = this.createBatches(promises, ReminderSchedulerService.config.maxConcurrentNotifications);

        for (const chunk of chunks) {
            await Promise.allSettled(chunk);
        }
    }

    /**
     * Process a single subscription for reminders
     */
    private async processSubscription(
        item: { subscription: any; settings: any; daysUntilExpiry: number },
        result: ReminderCheckResult
    ): Promise<void> {
        try {
            const { subscription, settings, daysUntilExpiry } = item;

            // Check if reminder is due for this subscription
            if (!this.isReminderDue(settings.reminderDays, daysUntilExpiry, settings.lastNotificationSent)) {
                return;
            }

            result.remindersFound++;

            // Prepare recipient emails
            const recipients = settings.recipients
                .filter((user: any) => user.email)
                .map((user: any) => user.email);

            if (recipients.length === 0) {
                logger.warn(`No valid recipients found for subscription ${subscription.apiName}`);
                return;
            }

            // Determine template type based on urgency
            const templateType = this.getTemplateType(daysUntilExpiry);

            // Send notification
            const notificationResult = await EmailNotificationService.sendRenewalReminder(
                subscription._id,
                recipients,
                templateType,
                settings.customMessage
            );

            if (notificationResult.success) {
                result.notificationsSent++;

                // Update last notification sent time
                await NotificationSettings.findByIdAndUpdate(
                    settings._id,
                    { lastNotificationSent: new Date() }
                );

                logger.info(`Reminder sent for subscription: ${subscription.apiName}`, {
                    subscriptionId: subscription._id,
                    recipients: recipients.length,
                    daysUntilExpiry,
                    templateType
                });

            } else {
                result.notificationsFailed++;
                result.errors.push(`Failed to send reminder for ${subscription.apiName}: ${notificationResult.error}`);

                logger.error(`Failed to send reminder for subscription: ${subscription.apiName}`, {
                    subscriptionId: subscription._id,
                    error: notificationResult.error,
                    daysUntilExpiry
                });
            }

        } catch (error) {
            result.notificationsFailed++;
            const errorMessage = `Error processing subscription ${item.subscription.apiName}: ${(error as Error).message}`;
            result.errors.push(errorMessage);
            logger.error('Error processing subscription for reminders:', error);
        }
    }

    /**
     * Check if a reminder is due
     */
    private isReminderDue(
        reminderDays: number[],
        daysUntilExpiry: number,
        lastNotificationSent?: Date
    ): boolean {
        // Check if current days until expiry matches any reminder day
        if (!reminderDays.includes(daysUntilExpiry)) {
            return false;
        }

        // If no previous notification, send it
        if (!lastNotificationSent) {
            return true;
        }

        // Check if we already sent a notification today for this reminder day
        const today = new Date();
        const lastSentDate = new Date(lastNotificationSent);

        // If last notification was sent today, don't send again
        if (
            lastSentDate.getFullYear() === today.getFullYear() &&
            lastSentDate.getMonth() === today.getMonth() &&
            lastSentDate.getDate() === today.getDate()
        ) {
            return false;
        }

        return true;
    }

    /**
     * Get appropriate template type based on urgency
     */
    private getTemplateType(daysUntilExpiry: number): string {
        if (daysUntilExpiry <= 1) {
            return 'urgent';
        } else if (daysUntilExpiry <= 3) {
            return 'urgent';
        } else if (daysUntilExpiry <= 7) {
            return 'default';
        } else {
            return 'friendly';
        }
    }

    /**
     * Create batches from array
     */
    private createBatches<T>(array: T[], batchSize: number): T[][] {
        const batches: T[][] = [];
        for (let i = 0; i < array.length; i += batchSize) {
            batches.push(array.slice(i, i + batchSize));
        }
        return batches;
    }

    /**
     * Log reminder check audit event
     */
    private async logReminderCheckAudit(result: ReminderCheckResult, error?: string): Promise<void> {
        try {
            await AuditLog.create({
                userId: new Types.ObjectId(), // System user
                action: 'AUTOMATED_REMINDER_CHECK',
                resourceType: 'System',
                changes: {
                    result: {
                        totalChecked: result.totalChecked,
                        remindersFound: result.remindersFound,
                        notificationsSent: result.notificationsSent,
                        notificationsFailed: result.notificationsFailed,
                        processingTimeMs: result.processingTimeMs,
                        errorCount: result.errors.length
                    }
                },
                timestamp: new Date(),
                ipAddress: 'system',
                userAgent: 'reminder-scheduler',
                success: !error,
                errorMessage: error,
                metadata: {
                    schedulerConfig: ReminderSchedulerService.config,
                    errors: result.errors.slice(0, 10) // Limit error details
                }
            });
        } catch (auditError) {
            logger.error('Failed to log reminder check audit:', auditError);
        }
    }

    /**
     * Get empty result object
     */
    private getEmptyResult(): ReminderCheckResult {
        return {
            totalChecked: 0,
            remindersFound: 0,
            notificationsSent: 0,
            notificationsFailed: 0,
            errors: [],
            processingTimeMs: 0
        };
    }

    /**
     * Get scheduler status
     */
    getStatus(): {
        enabled: boolean;
        running: boolean;
        cronExpression: string;
        lastRunTime: Date | null;
        lastRunResult: ReminderCheckResult | null;
        nextRunTime: Date | null;
    } {
        return {
            enabled: ReminderSchedulerService.config.enabled,
            running: this.isRunning,
            cronExpression: ReminderSchedulerService.config.cronExpression,
            lastRunTime: this.lastRunTime,
            lastRunResult: this.lastRunResult,
            nextRunTime: null // Note: nextDate method not available in this version of node-cron
        };
    }

    /**
     * Manually trigger reminder check (for testing/admin purposes)
     */
    async triggerManualCheck(): Promise<ReminderCheckResult> {
        logger.info('Manual reminder check triggered');
        return await this.checkAndSendReminders();
    }

    /**
     * Update configuration
     */
    updateConfig(newConfig: Partial<ReminderScheduleConfig>): void {
        const oldConfig = { ...ReminderSchedulerService.config };
        ReminderSchedulerService.config = { ...ReminderSchedulerService.config, ...newConfig };

        logger.info('Reminder scheduler configuration updated', {
            oldConfig,
            newConfig: ReminderSchedulerService.config
        });

        // Restart if cron expression changed
        if (newConfig.cronExpression && newConfig.cronExpression !== oldConfig.cronExpression) {
            this.restart();
        }
    }

    /**
     * Get configuration
     */
    getConfig(): ReminderScheduleConfig {
        return { ...ReminderSchedulerService.config };
    }
}