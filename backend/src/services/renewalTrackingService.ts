import { APISubscription, IAPISubscription, IRenewalRecord } from '../models/APISubscription';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export class RenewalTrackingService {
    /**
     * Add a renewal record to a subscription
     */
    static async addRenewal(
        subscriptionId: string | Types.ObjectId,
        renewalData: {
            cost: number;
            renewedBy: Types.ObjectId;
            notes?: string;
            newExpiryDate?: Date;
        }
    ): Promise<IAPISubscription | null> {
        try {
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                throw new Error('Subscription not found');
            }

            // Add renewal record
            const renewalRecord: IRenewalRecord = {
                renewalDate: new Date(),
                cost: renewalData.cost,
                renewedBy: renewalData.renewedBy,
                notes: renewalData.notes
            };

            subscription.renewalHistory.push(renewalRecord);

            // Update expiry date if provided
            if (renewalData.newExpiryDate) {
                subscription.expiryDate = renewalData.newExpiryDate;
            }

            // Update status based on new expiry date
            subscription.updateStatus();

            await subscription.save();

            // Log audit event
            await AuditLog.logActivity(
                renewalData.renewedBy,
                'ADD_RENEWAL',
                'APISubscription',
                {
                    resourceId: subscription._id,
                    changes: {
                        renewalCost: renewalData.cost,
                        newExpiryDate: renewalData.newExpiryDate,
                        notes: renewalData.notes,
                        previousStatus: subscription.currentStatus
                    },
                    ipAddress: 'system',
                    userAgent: 'renewal-service',
                    success: true,
                    metadata: {
                        subscriptionName: subscription.apiName,
                        provider: subscription.provider,
                        renewalCount: subscription.renewalHistory.length
                    }
                }
            );

            logger.info(`Renewal added for subscription: ${subscription.apiName} (${subscription._id}) - Cost: $${renewalData.cost}`);

            return subscription;
        } catch (error) {
            logger.error(`Failed to add renewal for subscription ${subscriptionId}:`, error);
            throw error;
        }
    }

    /**
     * Get renewal history for a subscription
     */
    static async getRenewalHistory(subscriptionId: string | Types.ObjectId): Promise<IRenewalRecord[]> {
        try {
            const subscription = await APISubscription.findById(subscriptionId)
                .populate('renewalHistory.renewedBy', 'email role')
                .lean();

            if (!subscription) {
                throw new Error('Subscription not found');
            }

            return subscription.renewalHistory.sort((a, b) =>
                new Date(b.renewalDate).getTime() - new Date(a.renewalDate).getTime()
            );
        } catch (error) {
            logger.error(`Failed to get renewal history for subscription ${subscriptionId}:`, error);
            throw error;
        }
    }

    /**
     * Get renewal statistics for a subscription
     */
    static async getRenewalStats(subscriptionId: string | Types.ObjectId): Promise<{
        totalRenewals: number;
        totalCost: number;
        averageCost: number;
        lastRenewalDate?: Date;
        nextRenewalDue?: Date;
    }> {
        try {
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                throw new Error('Subscription not found');
            }

            const renewals = subscription.renewalHistory;
            const totalRenewals = renewals.length;
            const totalCost = renewals.reduce((sum, renewal) => sum + renewal.cost, 0);
            const averageCost = totalRenewals > 0 ? totalCost / totalRenewals : 0;

            const lastRenewalDate = totalRenewals > 0
                ? renewals[renewals.length - 1].renewalDate
                : undefined;

            // Calculate next renewal due date (assuming yearly renewals)
            const nextRenewalDue = subscription.expiryDate;

            return {
                totalRenewals,
                totalCost,
                averageCost,
                lastRenewalDate,
                nextRenewalDue
            };
        } catch (error) {
            logger.error(`Failed to get renewal stats for subscription ${subscriptionId}:`, error);
            throw error;
        }
    }

    /**
     * Get all renewals within a date range
     */
    static async getRenewalsByDateRange(
        startDate: Date,
        endDate: Date,
        userId?: Types.ObjectId
    ): Promise<Array<{
        subscription: IAPISubscription;
        renewal: IRenewalRecord;
    }>> {
        try {
            const matchStage: any = {};
            if (userId) {
                matchStage.createdBy = userId;
            }

            const pipeline: any[] = [
                { $match: matchStage },
                { $unwind: '$renewalHistory' },
                {
                    $match: {
                        'renewalHistory.renewalDate': {
                            $gte: startDate,
                            $lte: endDate
                        }
                    }
                },
                {
                    $lookup: {
                        from: 'users',
                        localField: 'renewalHistory.renewedBy',
                        foreignField: '_id',
                        as: 'renewalHistory.renewedByUser'
                    }
                },
                {
                    $project: {
                        apiName: 1,
                        provider: 1,
                        subscriptionPlan: 1,
                        currentStatus: 1,
                        renewal: '$renewalHistory'
                    }
                },
                { $sort: { 'renewal.renewalDate': -1 } }
            ];

            const results = await APISubscription.aggregate(pipeline);

            return results.map(result => ({
                subscription: result as IAPISubscription,
                renewal: result.renewal as IRenewalRecord
            }));
        } catch (error) {
            logger.error('Failed to get renewals by date range:', error);
            throw error;
        }
    }

    /**
     * Get renewal cost analytics
     */
    static async getRenewalCostAnalytics(userId?: Types.ObjectId): Promise<{
        totalSpent: number;
        monthlyAverage: number;
        yearlyProjection: number;
        renewalCount: number;
        costByProvider: Array<{ provider: string; totalCost: number; count: number }>;
    }> {
        try {
            const matchStage: any = {};
            if (userId) {
                matchStage.createdBy = userId;
            }

            const pipeline = [
                { $match: matchStage },
                { $unwind: '$renewalHistory' },
                {
                    $group: {
                        _id: null,
                        totalSpent: { $sum: '$renewalHistory.cost' },
                        renewalCount: { $sum: 1 },
                        providers: { $addToSet: '$provider' }
                    }
                }
            ];

            const [generalStats] = await APISubscription.aggregate(pipeline);

            // Get cost by provider
            const providerPipeline: any[] = [
                { $match: matchStage },
                { $unwind: '$renewalHistory' },
                {
                    $group: {
                        _id: '$provider',
                        totalCost: { $sum: '$renewalHistory.cost' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { totalCost: -1 } }
            ];

            const providerStats = await APISubscription.aggregate(providerPipeline);

            const totalSpent = generalStats?.totalSpent || 0;
            const renewalCount = generalStats?.renewalCount || 0;
            const monthlyAverage = renewalCount > 0 ? totalSpent / Math.max(renewalCount / 12, 1) : 0;
            const yearlyProjection = monthlyAverage * 12;

            const costByProvider = providerStats.map(stat => ({
                provider: stat._id,
                totalCost: stat.totalCost,
                count: stat.count
            }));

            return {
                totalSpent,
                monthlyAverage,
                yearlyProjection,
                renewalCount,
                costByProvider
            };
        } catch (error) {
            logger.error('Failed to get renewal cost analytics:', error);
            throw error;
        }
    }

    /**
     * Update subscription expiry date and add renewal record
     */
    static async renewSubscription(
        subscriptionId: string | Types.ObjectId,
        renewalData: {
            cost: number;
            renewedBy: Types.ObjectId;
            newExpiryDate: Date;
            notes?: string;
        }
    ): Promise<IAPISubscription | null> {
        try {
            const subscription = await APISubscription.findById(subscriptionId);
            if (!subscription) {
                throw new Error('Subscription not found');
            }

            const oldExpiryDate = subscription.expiryDate;
            const oldStatus = subscription.currentStatus;

            // Add renewal record and update expiry date
            await this.addRenewal(subscriptionId, renewalData);

            // Refresh subscription data
            const updatedSubscription = await APISubscription.findById(subscriptionId);

            // Log renewal completion
            await AuditLog.logActivity(
                renewalData.renewedBy,
                'RENEW_SUBSCRIPTION',
                'APISubscription',
                {
                    resourceId: subscription._id,
                    changes: {
                        oldExpiryDate,
                        newExpiryDate: renewalData.newExpiryDate,
                        oldStatus,
                        newStatus: updatedSubscription?.currentStatus,
                        renewalCost: renewalData.cost
                    },
                    ipAddress: 'system',
                    userAgent: 'renewal-service',
                    success: true,
                    metadata: {
                        subscriptionName: subscription.apiName,
                        provider: subscription.provider
                    }
                }
            );

            logger.info(`Subscription renewed: ${subscription.apiName} - New expiry: ${renewalData.newExpiryDate}`);

            return updatedSubscription;
        } catch (error) {
            logger.error(`Failed to renew subscription ${subscriptionId}:`, error);
            throw error;
        }
    }
}