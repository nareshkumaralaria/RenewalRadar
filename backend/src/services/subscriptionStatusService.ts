import { APISubscription, IAPISubscription } from '../models/APISubscription';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export class SubscriptionStatusService {
    /**
     * Calculate subscription status based on expiry date
     */
    static calculateStatus(expiryDate: Date, warningDays: number = 7): 'active' | 'expired' | 'expiring_soon' {
        const now = new Date();
        const expiry = new Date(expiryDate);
        const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry < 0) {
            return 'expired';
        } else if (daysUntilExpiry <= warningDays) {
            return 'expiring_soon';
        } else {
            return 'active';
        }
    }

    /**
     * Update status for a single subscription
     */
    static async updateSubscriptionStatus(subscriptionId: string | Types.ObjectId, warningDays: number = 7): Promise<IAPISubscription | null> {
        try {
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                logger.warn(`Subscription not found for status update: ${subscriptionId}`);
                return null;
            }

            const oldStatus = subscription.currentStatus;
            const newStatus = this.calculateStatus(subscription.expiryDate, warningDays);

            if (oldStatus !== newStatus) {
                subscription.currentStatus = newStatus;
                await subscription.save();

                logger.info(`Subscription status updated: ${subscription.apiName} (${subscription._id}) from ${oldStatus} to ${newStatus}`);
            }

            return subscription;
        } catch (error) {
            logger.error(`Failed to update subscription status for ${subscriptionId}:`, error);
            throw error;
        }
    }

    /**
     * Update status for all subscriptions
     */
    static async updateAllSubscriptionStatuses(warningDays: number = 7): Promise<{ updated: number; errors: number }> {
        let updated = 0;
        let errors = 0;

        try {
            const subscriptions = await APISubscription.find({}).select('_id apiName expiryDate currentStatus');

            logger.info(`Starting status update for ${subscriptions.length} subscriptions`);

            for (const subscription of subscriptions) {
                try {
                    const oldStatus = subscription.currentStatus;
                    const newStatus = this.calculateStatus(subscription.expiryDate, warningDays);

                    if (oldStatus !== newStatus) {
                        await APISubscription.findByIdAndUpdate(
                            subscription._id,
                            { currentStatus: newStatus },
                            { new: true }
                        );
                        updated++;
                        logger.debug(`Updated ${subscription.apiName}: ${oldStatus} → ${newStatus}`);
                    }
                } catch (error) {
                    errors++;
                    logger.error(`Failed to update status for subscription ${subscription._id}:`, error);
                }
            }

            logger.info(`Status update completed: ${updated} updated, ${errors} errors`);
            return { updated, errors };
        } catch (error) {
            logger.error('Failed to update subscription statuses:', error);
            throw error;
        }
    }

    /**
     * Get subscriptions by status
     */
    static async getSubscriptionsByStatus(status: 'active' | 'expired' | 'expiring_soon'): Promise<IAPISubscription[]> {
        try {
            return await APISubscription.find({ currentStatus: status })
                .populate('createdBy', 'email role')
                .sort({ expiryDate: 1 });
        } catch (error) {
            logger.error(`Failed to get subscriptions by status ${status}:`, error);
            throw error;
        }
    }

    /**
     * Get expiring subscriptions within specified days
     */
    static async getExpiringSubscriptions(days: number = 7): Promise<IAPISubscription[]> {
        try {
            const futureDate = new Date();
            futureDate.setDate(futureDate.getDate() + days);

            return await APISubscription.find({
                expiryDate: { $lte: futureDate },
                currentStatus: { $in: ['active', 'expiring_soon'] }
            })
                .populate('createdBy', 'email role')
                .sort({ expiryDate: 1 });
        } catch (error) {
            logger.error(`Failed to get expiring subscriptions within ${days} days:`, error);
            throw error;
        }
    }

    /**
     * Get expired subscriptions
     */
    static async getExpiredSubscriptions(): Promise<IAPISubscription[]> {
        try {
            return await APISubscription.find({
                currentStatus: 'expired'
            })
                .populate('createdBy', 'email role')
                .sort({ expiryDate: -1 });
        } catch (error) {
            logger.error('Failed to get expired subscriptions:', error);
            throw error;
        }
    }

    /**
     * Get subscription status summary
     */
    static async getStatusSummary(): Promise<{
        active: number;
        expiring_soon: number;
        expired: number;
        total: number;
    }> {
        try {
            const [active, expiring_soon, expired, total] = await Promise.all([
                APISubscription.countDocuments({ currentStatus: 'active' }),
                APISubscription.countDocuments({ currentStatus: 'expiring_soon' }),
                APISubscription.countDocuments({ currentStatus: 'expired' }),
                APISubscription.countDocuments({})
            ]);

            return { active, expiring_soon, expired, total };
        } catch (error) {
            logger.error('Failed to get status summary:', error);
            throw error;
        }
    }
}