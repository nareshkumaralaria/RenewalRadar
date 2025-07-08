import * as cron from 'node-cron';
import { SubscriptionStatusService } from './subscriptionStatusService';
import { logger } from '../utils/logger';

export class SchedulerService {
    private static statusUpdateJob: cron.ScheduledTask | null = null;

    /**
     * Initialize all scheduled jobs
     */
    static initialize(): void {
        this.startStatusUpdateJob();
        logger.info('Scheduler service initialized');
    }

    /**
     * Start the subscription status update job
     * Runs every hour to update subscription statuses
     */
    static startStatusUpdateJob(): void {
        if (this.statusUpdateJob) {
            logger.warn('Status update job is already running');
            return;
        }

        // Run every hour at minute 0
        this.statusUpdateJob = cron.schedule('0 * * * *', async () => {
            try {
                logger.info('Starting scheduled subscription status update');
                const result = await SubscriptionStatusService.updateAllSubscriptionStatuses();
                logger.info(`Scheduled status update completed: ${result.updated} updated, ${result.errors} errors`);
            } catch (error) {
                logger.error('Scheduled status update failed:', error);
            }
        }, {
            timezone: process.env.TIMEZONE || 'UTC'
        });

        logger.info('Subscription status update job started (runs every hour)');
    }

    /**
     * Stop the subscription status update job
     */
    static stopStatusUpdateJob(): void {
        if (this.statusUpdateJob) {
            this.statusUpdateJob.stop();
            this.statusUpdateJob = null;
            logger.info('Subscription status update job stopped');
        }
    }

    /**
     * Manually trigger status update
     */
    static async triggerStatusUpdate(): Promise<{ updated: number; errors: number }> {
        try {
            logger.info('Manual subscription status update triggered');
            const result = await SubscriptionStatusService.updateAllSubscriptionStatuses();
            logger.info(`Manual status update completed: ${result.updated} updated, ${result.errors} errors`);
            return result;
        } catch (error) {
            logger.error('Manual status update failed:', error);
            throw error;
        }
    }

    /**
     * Get scheduler status
     */
    static getStatus(): {
        statusUpdateJob: {
            running: boolean;
            nextRun?: Date;
        };
    } {
        return {
            statusUpdateJob: {
                running: this.statusUpdateJob !== null,
                nextRun: this.statusUpdateJob ? new Date(Date.now() + 60 * 60 * 1000) : undefined // Next hour
            }
        };
    }

    /**
     * Shutdown all scheduled jobs
     */
    static shutdown(): void {
        this.stopStatusUpdateJob();
        logger.info('Scheduler service shutdown completed');
    }
}