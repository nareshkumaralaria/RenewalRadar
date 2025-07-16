import { Request, Response } from 'express';
import { costAnalyticsService, CostAnalyticsFilters } from '../services/costAnalyticsService';
import { AuditLog } from '../models/AuditLog';

export class CostAnalyticsController {
    /**
     * Get comprehensive cost analytics
     */
    async getCostAnalytics(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined,
                minCost: req.query.minCost ? parseFloat(req.query.minCost as string) : undefined,
                maxCost: req.query.maxCost ? parseFloat(req.query.maxCost as string) : undefined
            };

            const analytics = await costAnalyticsService.getCostAnalytics(filters);

            // Log the analytics access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_ANALYTICS',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    analytics,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting cost analytics:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get cost analytics',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get cost breakdown by provider
     */
    async getCostBreakdownByProvider(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined
            };

            const subscriptions = await costAnalyticsService.getFilteredSubscriptions(filters);
            const breakdown = await costAnalyticsService.getCostBreakdownByProvider(subscriptions);

            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_BREAKDOWN_PROVIDER',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    breakdown,
                    totalProviders: breakdown.length,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting cost breakdown by provider:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get cost breakdown by provider',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get cost breakdown by subscription plan
     */
    async getCostBreakdownByPlan(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined
            };

            const subscriptions = await costAnalyticsService.getFilteredSubscriptions(filters);
            const breakdown = await costAnalyticsService.getCostBreakdownByPlan(subscriptions);

            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_BREAKDOWN_PLAN',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    breakdown,
                    totalPlans: breakdown.length,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting cost breakdown by plan:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get cost breakdown by plan',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get monthly cost trends
     */
    async getMonthlyTrends(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined
            };

            const trends = await costAnalyticsService.getMonthlyTrends(filters);

            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_TRENDS',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    trends,
                    totalPeriods: trends.length,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting monthly trends:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get monthly trends',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get cost forecast
     */
    async getCostForecast(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined
            };

            const subscriptions = await costAnalyticsService.getFilteredSubscriptions(filters);
            const forecast = await costAnalyticsService.generateCostForecast(subscriptions);

            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_FORECAST',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    forecast,
                    totalPeriods: forecast.length,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting cost forecast:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get cost forecast',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get cost summary statistics
     */
    async getCostSummary(req: Request, res: Response) {
        try {
            const filters: CostAnalyticsFilters = {
                startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
                endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
                providers: req.query.providers ? (req.query.providers as string).split(',') : undefined,
                status: req.query.status ? (req.query.status as string).split(',') : undefined
            };

            const analytics = await costAnalyticsService.getCostAnalytics(filters);

            const summary = {
                totalMonthlyCost: analytics.totalMonthlyCost,
                totalAnnualCost: analytics.totalAnnualCost,
                activeSubscriptions: analytics.activeSubscriptions,
                averageCostPerSubscription: analytics.averageCostPerSubscription,
                topProviders: analytics.costByProvider.slice(0, 5),
                topExpensiveSubscriptions: analytics.topExpensiveSubscriptions.slice(0, 5)
            };

            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_COST_SUMMARY',
                    'CostAnalytics',
                    {
                        metadata: { filters },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    summary,
                    filters: filters
                }
            });
        } catch (error) {
            console.error('Error getting cost summary:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get cost summary',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}

export const costAnalyticsController = new CostAnalyticsController();