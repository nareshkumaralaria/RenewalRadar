import { APISubscription, IAPISubscription } from '../models/APISubscription';
import { Types } from 'mongoose';

export interface CostBreakdown {
    provider: string;
    totalCost: number;
    subscriptionCount: number;
    averageCost: number;
    subscriptions: Array<{
        id: string;
        apiName: string;
        subscriptionPlan: string;
        monthlyCost: number;
        status: string;
    }>;
}

export interface CostTrend {
    period: string;
    totalCost: number;
    subscriptionCount: number;
    newSubscriptions: number;
    expiredSubscriptions: number;
}

export interface CostForecast {
    period: string;
    projectedCost: number;
    confidence: number;
    factors: string[];
}

export interface CostAnalytics {
    totalMonthlyCost: number;
    totalAnnualCost: number;
    activeSubscriptions: number;
    averageCostPerSubscription: number;
    costByProvider: CostBreakdown[];
    costByPlan: CostBreakdown[];
    monthlyTrends: CostTrend[];
    forecast: CostForecast[];
    topExpensiveSubscriptions: Array<{
        id: string;
        apiName: string;
        provider: string;
        monthlyCost: number;
        annualCost: number;
    }>;
}

export interface CostAnalyticsFilters {
    startDate?: Date;
    endDate?: Date;
    providers?: string[];
    status?: string[];
    minCost?: number;
    maxCost?: number;
}

export class CostAnalyticsService {
    /**
     * Get comprehensive cost analytics for a given time period
     */
    async getCostAnalytics(filters: CostAnalyticsFilters = {}): Promise<CostAnalytics> {
        const subscriptions = await this.getFilteredSubscriptions(filters);

        const totalMonthlyCost = this.calculateTotalMonthlyCost(subscriptions);
        const totalAnnualCost = totalMonthlyCost * 12;
        const activeSubscriptions = subscriptions.filter(sub => sub.currentStatus === 'active').length;
        const averageCostPerSubscription = activeSubscriptions > 0 ? totalMonthlyCost / activeSubscriptions : 0;

        return {
            totalMonthlyCost,
            totalAnnualCost,
            activeSubscriptions,
            averageCostPerSubscription,
            costByProvider: await this.getCostBreakdownByProvider(subscriptions),
            costByPlan: await this.getCostBreakdownByPlan(subscriptions),
            monthlyTrends: await this.getMonthlyTrends(filters),
            forecast: await this.generateCostForecast(subscriptions),
            topExpensiveSubscriptions: this.getTopExpensiveSubscriptions(subscriptions, 10)
        };
    }

    /**
     * Get cost breakdown by provider
     */
    async getCostBreakdownByProvider(subscriptions?: IAPISubscription[]): Promise<CostBreakdown[]> {
        if (!subscriptions) {
            subscriptions = await this.getFilteredSubscriptions();
        }

        const providerMap = new Map<string, {
            totalCost: number;
            subscriptions: IAPISubscription[];
        }>();

        subscriptions.forEach(sub => {
            if (sub.currentStatus === 'active' && sub.monthlyPrice && sub.monthlyPrice > 0) {
                const existing = providerMap.get(sub.provider) || { totalCost: 0, subscriptions: [] };
                existing.totalCost += sub.monthlyPrice;
                existing.subscriptions.push(sub);
                providerMap.set(sub.provider, existing);
            }
        });

        return Array.from(providerMap.entries()).map(([provider, data]) => ({
            provider,
            totalCost: data.totalCost,
            subscriptionCount: data.subscriptions.length,
            averageCost: data.totalCost / data.subscriptions.length,
            subscriptions: data.subscriptions.map(sub => ({
                id: sub._id.toString(),
                apiName: sub.apiName,
                subscriptionPlan: sub.subscriptionPlan,
                monthlyCost: sub.monthlyPrice || 0,
                status: sub.currentStatus
            }))
        })).sort((a, b) => b.totalCost - a.totalCost);
    }

    /**
     * Get cost breakdown by subscription plan
     */
    async getCostBreakdownByPlan(subscriptions?: IAPISubscription[]): Promise<CostBreakdown[]> {
        if (!subscriptions) {
            subscriptions = await this.getFilteredSubscriptions();
        }

        const planMap = new Map<string, {
            totalCost: number;
            subscriptions: IAPISubscription[];
        }>();

        subscriptions.forEach(sub => {
            if (sub.currentStatus === 'active' && sub.monthlyPrice && sub.monthlyPrice > 0) {
                const planKey = `${sub.provider} - ${sub.subscriptionPlan}`;
                const existing = planMap.get(planKey) || { totalCost: 0, subscriptions: [] };
                existing.totalCost += sub.monthlyPrice;
                existing.subscriptions.push(sub);
                planMap.set(planKey, existing);
            }
        });

        return Array.from(planMap.entries()).map(([plan, data]) => ({
            provider: plan,
            totalCost: data.totalCost,
            subscriptionCount: data.subscriptions.length,
            averageCost: data.totalCost / data.subscriptions.length,
            subscriptions: data.subscriptions.map(sub => ({
                id: sub._id.toString(),
                apiName: sub.apiName,
                subscriptionPlan: sub.subscriptionPlan,
                monthlyCost: sub.monthlyPrice || 0,
                status: sub.currentStatus
            }))
        })).sort((a, b) => b.totalCost - a.totalCost);
    }

    /**
     * Get monthly cost trends
     */
    async getMonthlyTrends(filters: CostAnalyticsFilters = {}): Promise<CostTrend[]> {
        const endDate = filters.endDate || new Date();
        const startDate = filters.startDate || new Date(endDate.getFullYear() - 1, endDate.getMonth(), 1);

        const trends: CostTrend[] = [];
        const currentDate = new Date(startDate);

        while (currentDate <= endDate) {
            const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
            const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

            const monthlySubscriptions = await APISubscription.find({
                createdAt: { $lte: monthEnd },
                $or: [
                    { expiryDate: { $gte: monthStart } },
                    { currentStatus: 'active' }
                ]
            });

            const newSubscriptions = await APISubscription.countDocuments({
                createdAt: { $gte: monthStart, $lte: monthEnd }
            });

            const expiredSubscriptions = await APISubscription.countDocuments({
                expiryDate: { $gte: monthStart, $lte: monthEnd },
                currentStatus: 'expired'
            });

            const totalCost = this.calculateTotalMonthlyCost(
                monthlySubscriptions.filter(sub =>
                    sub.currentStatus === 'active' ||
                    (sub.expiryDate >= monthStart && sub.createdAt <= monthEnd)
                )
            );

            trends.push({
                period: `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`,
                totalCost,
                subscriptionCount: monthlySubscriptions.length,
                newSubscriptions,
                expiredSubscriptions
            });

            currentDate.setMonth(currentDate.getMonth() + 1);
        }

        return trends;
    }

    /**
     * Generate cost forecast based on current trends
     */
    async generateCostForecast(subscriptions?: IAPISubscription[]): Promise<CostForecast[]> {
        if (!subscriptions) {
            subscriptions = await this.getFilteredSubscriptions();
        }

        const activeSubscriptions = subscriptions.filter(sub => sub.currentStatus === 'active');
        const currentMonthlyCost = this.calculateTotalMonthlyCost(activeSubscriptions);

        // Get historical trends for better forecasting
        const trends = await this.getMonthlyTrends({
            startDate: new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000) // Last 6 months
        });

        const forecast: CostForecast[] = [];
        const currentDate = new Date();

        // Simple linear regression for trend analysis
        const trendSlope = this.calculateTrendSlope(trends);

        for (let i = 1; i <= 12; i++) {
            const forecastDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + i, 1);
            const period = `${forecastDate.getFullYear()}-${String(forecastDate.getMonth() + 1).padStart(2, '0')}`;

            // Base projection on current cost plus trend
            let projectedCost = currentMonthlyCost + (trendSlope * i);

            // Factor in upcoming renewals and expirations
            const upcomingRenewals = this.getUpcomingRenewals(activeSubscriptions, forecastDate);
            const upcomingExpirations = this.getUpcomingExpirations(activeSubscriptions, forecastDate);

            projectedCost += upcomingRenewals.totalCost - upcomingExpirations.totalCost;

            // Ensure non-negative projection
            projectedCost = Math.max(0, projectedCost);

            const factors = [];
            if (upcomingRenewals.count > 0) factors.push(`${upcomingRenewals.count} renewals`);
            if (upcomingExpirations.count > 0) factors.push(`${upcomingExpirations.count} expirations`);
            if (Math.abs(trendSlope) > 10) factors.push(trendSlope > 0 ? 'increasing trend' : 'decreasing trend');

            forecast.push({
                period,
                projectedCost: Math.round(projectedCost * 100) / 100,
                confidence: this.calculateConfidence(trends, i),
                factors
            });
        }

        return forecast;
    }

    /**
     * Get top expensive subscriptions
     */
    private getTopExpensiveSubscriptions(subscriptions: IAPISubscription[], limit: number = 10) {
        return subscriptions
            .filter(sub => sub.currentStatus === 'active' && sub.monthlyPrice && sub.monthlyPrice > 0)
            .sort((a, b) => (b.monthlyPrice || 0) - (a.monthlyPrice || 0))
            .slice(0, limit)
            .map(sub => ({
                id: sub._id.toString(),
                apiName: sub.apiName,
                provider: sub.provider,
                monthlyCost: sub.monthlyPrice || 0,
                annualCost: (sub.monthlyPrice || 0) * 12
            }));
    }

    /**
     * Get filtered subscriptions based on criteria
     */
    async getFilteredSubscriptions(filters: CostAnalyticsFilters = {}): Promise<IAPISubscription[]> {
        const query: any = {};

        if (filters.startDate || filters.endDate) {
            query.createdAt = {};
            if (filters.startDate) query.createdAt.$gte = filters.startDate;
            if (filters.endDate) query.createdAt.$lte = filters.endDate;
        }

        if (filters.providers && filters.providers.length > 0) {
            query.provider = { $in: filters.providers };
        }

        if (filters.status && filters.status.length > 0) {
            query.currentStatus = { $in: filters.status };
        }

        if (filters.minCost !== undefined || filters.maxCost !== undefined) {
            query.monthlyPrice = {};
            if (filters.minCost !== undefined) query.monthlyPrice.$gte = filters.minCost;
            if (filters.maxCost !== undefined) query.monthlyPrice.$lte = filters.maxCost;
        }

        return await APISubscription.find(query);
    }

    /**
     * Calculate total monthly cost for given subscriptions
     */
    private calculateTotalMonthlyCost(subscriptions: IAPISubscription[]): number {
        return subscriptions
            .filter(sub => sub.currentStatus === 'active')
            .reduce((total, sub) => total + (sub.monthlyPrice || 0), 0);
    }

    /**
     * Calculate trend slope for forecasting
     */
    private calculateTrendSlope(trends: CostTrend[]): number {
        if (trends.length < 2) return 0;

        const n = trends.length;
        const sumX = trends.reduce((sum, _, index) => sum + index, 0);
        const sumY = trends.reduce((sum, trend) => sum + trend.totalCost, 0);
        const sumXY = trends.reduce((sum, trend, index) => sum + (index * trend.totalCost), 0);
        const sumXX = trends.reduce((sum, _, index) => sum + (index * index), 0);

        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }

    /**
     * Get upcoming renewals for a specific month
     */
    private getUpcomingRenewals(subscriptions: IAPISubscription[], targetDate: Date) {
        const monthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
        const monthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0);

        const renewals = subscriptions.filter(sub =>
            sub.expiryDate >= monthStart && sub.expiryDate <= monthEnd
        );

        return {
            count: renewals.length,
            totalCost: renewals.reduce((sum, sub) => sum + (sub.monthlyPrice || 0), 0)
        };
    }

    /**
     * Get upcoming expirations for a specific month
     */
    private getUpcomingExpirations(subscriptions: IAPISubscription[], targetDate: Date) {
        const monthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
        const monthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0);

        const expirations = subscriptions.filter(sub =>
            sub.expiryDate >= monthStart && sub.expiryDate <= monthEnd &&
            !sub.autoRenew // Assuming non-auto-renewal subscriptions will expire
        );

        return {
            count: expirations.length,
            totalCost: expirations.reduce((sum, sub) => sum + (sub.monthlyPrice || 0), 0)
        };
    }

    /**
     * Calculate confidence level for forecast
     */
    private calculateConfidence(trends: CostTrend[], monthsAhead: number): number {
        // Confidence decreases with time and increases with data consistency
        const baseConfidence = 0.9;
        const timeDecay = 0.05 * monthsAhead;
        const dataConsistency = this.calculateDataConsistency(trends);

        return Math.max(0.1, Math.min(0.95, baseConfidence - timeDecay + dataConsistency));
    }

    /**
     * Calculate data consistency for confidence calculation
     */
    private calculateDataConsistency(trends: CostTrend[]): number {
        if (trends.length < 2) return 0;

        const costs = trends.map(t => t.totalCost);
        const mean = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;
        const variance = costs.reduce((sum, cost) => sum + Math.pow(cost - mean, 2), 0) / costs.length;
        const standardDeviation = Math.sqrt(variance);

        // Lower standard deviation relative to mean indicates higher consistency
        const coefficientOfVariation = mean > 0 ? standardDeviation / mean : 1;
        return Math.max(0, 0.3 - coefficientOfVariation);
    }
}

export const costAnalyticsService = new CostAnalyticsService();