import { APISubscription, IAPISubscription } from '../models/APISubscription';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

export interface SearchFilters {
    search?: string;
    provider?: string | string[];
    status?: string | string[];
    linkedProject?: string | string[];
    priceMin?: number;
    priceMax?: number;
    autoRenew?: boolean;
    hasRenewals?: boolean;
    expiryDateFrom?: Date;
    expiryDateTo?: Date;
    createdBy?: Types.ObjectId;
}

export interface SortOptions {
    sortBy: string;
    sortOrder: 'asc' | 'desc';
}

export interface PaginationOptions {
    page: number;
    limit: number;
}

export interface SearchResult {
    subscriptions: IAPISubscription[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
    filters: SearchFilters;
    sort: SortOptions;
}

export class SubscriptionSearchService {
    /**
     * Advanced search for API subscriptions
     */
    static async searchSubscriptions(
        filters: SearchFilters,
        sortOptions: SortOptions,
        paginationOptions: PaginationOptions
    ): Promise<SearchResult> {
        try {
            const query = this.buildSearchQuery(filters);
            const sortObj = this.buildSortObject(sortOptions);

            const { page, limit } = paginationOptions;
            const skip = (page - 1) * limit;

            // Get total count for pagination
            const total = await APISubscription.countDocuments(query);

            // Get subscriptions with all the filters applied
            const subscriptions = await APISubscription.find(query)
                .sort(sortObj)
                .limit(limit)
                .skip(skip)
                .populate('createdBy', 'email role')
                .lean();

            return {
                subscriptions,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                },
                filters,
                sort: sortOptions
            };
        } catch (error) {
            logger.error('Search subscriptions error:', error);
            throw error;
        }
    }

    /**
     * Build MongoDB query from search filters
     */
    private static buildSearchQuery(filters: SearchFilters): any {
        const query: any = {};

        // Role-based filtering
        if (filters.createdBy) {
            query.createdBy = filters.createdBy;
        }

        // Text search across multiple fields
        if (filters.search) {
            const searchRegex = new RegExp(filters.search, 'i');
            query.$or = [
                { apiName: searchRegex },
                { provider: searchRegex },
                { subscriptionPlan: searchRegex },
                { linkedProjects: { $in: [searchRegex] } }
            ];
        }

        // Provider filter
        if (filters.provider) {
            if (Array.isArray(filters.provider)) {
                query.provider = { $in: filters.provider.map(p => new RegExp(p, 'i')) };
            } else {
                query.provider = new RegExp(filters.provider, 'i');
            }
        }

        // Status filter
        if (filters.status) {
            if (Array.isArray(filters.status)) {
                query.currentStatus = { $in: filters.status };
            } else {
                query.currentStatus = filters.status;
            }
        }

        // Linked project filter
        if (filters.linkedProject) {
            if (Array.isArray(filters.linkedProject)) {
                query.linkedProjects = { $in: filters.linkedProject };
            } else {
                query.linkedProjects = { $in: [filters.linkedProject] };
            }
        }

        // Price range filter
        if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
            query.$or = query.$or || [];
            const priceConditions: any[] = [];

            if (filters.priceMin !== undefined && filters.priceMax !== undefined) {
                priceConditions.push(
                    { monthlyPrice: { $gte: filters.priceMin, $lte: filters.priceMax } },
                    { yearlyPrice: { $gte: filters.priceMin * 12, $lte: filters.priceMax * 12 } }
                );
            } else if (filters.priceMin !== undefined) {
                priceConditions.push(
                    { monthlyPrice: { $gte: filters.priceMin } },
                    { yearlyPrice: { $gte: filters.priceMin * 12 } }
                );
            } else if (filters.priceMax !== undefined) {
                priceConditions.push(
                    { monthlyPrice: { $lte: filters.priceMax } },
                    { yearlyPrice: { $lte: filters.priceMax * 12 } }
                );
            }

            if (query.$or && query.$or.length > 0) {
                // Combine with existing $or conditions
                query.$and = [
                    { $or: query.$or },
                    { $or: priceConditions }
                ];
                delete query.$or;
            } else {
                query.$or = priceConditions;
            }
        }

        // Auto-renew filter
        if (filters.autoRenew !== undefined) {
            query.autoRenew = filters.autoRenew;
        }

        // Has renewals filter
        if (filters.hasRenewals !== undefined) {
            if (filters.hasRenewals) {
                query['renewalHistory.0'] = { $exists: true };
            } else {
                query.renewalHistory = { $size: 0 };
            }
        }

        // Expiry date range filter
        if (filters.expiryDateFrom || filters.expiryDateTo) {
            query.expiryDate = {};
            if (filters.expiryDateFrom) {
                query.expiryDate.$gte = filters.expiryDateFrom;
            }
            if (filters.expiryDateTo) {
                query.expiryDate.$lte = filters.expiryDateTo;
            }
        }

        return query;
    }

    /**
     * Build MongoDB sort object from sort options
     */
    private static buildSortObject(sortOptions: SortOptions): any {
        const { sortBy, sortOrder } = sortOptions;
        const sortObj: any = {};

        // Validate sort field
        const allowedSortFields = [
            'apiName', 'provider', 'subscriptionPlan', 'expiryDate',
            'currentStatus', 'monthlyPrice', 'yearlyPrice', 'autoRenew',
            'createdAt', 'updatedAt'
        ];

        if (allowedSortFields.includes(sortBy)) {
            sortObj[sortBy] = sortOrder === 'asc' ? 1 : -1;
        } else {
            // Default sort
            sortObj.createdAt = -1;
        }

        return sortObj;
    }

    /**
     * Get search suggestions for autocomplete
     */
    static async getSearchSuggestions(query: string, field: 'provider' | 'apiName' | 'linkedProjects'): Promise<string[]> {
        try {
            const searchRegex = new RegExp(query, 'i');
            let aggregationPipeline: any[];

            switch (field) {
                case 'provider':
                    aggregationPipeline = [
                        { $match: { provider: searchRegex } },
                        { $group: { _id: '$provider' } },
                        { $sort: { _id: 1 } },
                        { $limit: 10 }
                    ];
                    break;
                case 'apiName':
                    aggregationPipeline = [
                        { $match: { apiName: searchRegex } },
                        { $group: { _id: '$apiName' } },
                        { $sort: { _id: 1 } },
                        { $limit: 10 }
                    ];
                    break;
                case 'linkedProjects':
                    aggregationPipeline = [
                        { $unwind: '$linkedProjects' },
                        { $match: { linkedProjects: searchRegex } },
                        { $group: { _id: '$linkedProjects' } },
                        { $sort: { _id: 1 } },
                        { $limit: 10 }
                    ];
                    break;
                default:
                    return [];
            }

            const results = await APISubscription.aggregate(aggregationPipeline);
            return results.map(result => result._id);
        } catch (error) {
            logger.error(`Get search suggestions error for field ${field}:`, error);
            return [];
        }
    }

    /**
     * Get filter options for UI dropdowns
     */
    static async getFilterOptions(): Promise<{
        providers: string[];
        statuses: string[];
        linkedProjects: string[];
        priceRanges: Array<{ label: string; min: number; max: number }>;
    }> {
        try {
            const [providers, linkedProjects] = await Promise.all([
                APISubscription.distinct('provider'),
                APISubscription.aggregate([
                    { $unwind: '$linkedProjects' },
                    { $group: { _id: '$linkedProjects' } },
                    { $sort: { _id: 1 } }
                ])
            ]);

            const statuses = ['active', 'expired', 'expiring_soon'];

            const priceRanges = [
                { label: 'Under $10', min: 0, max: 10 },
                { label: '$10 - $50', min: 10, max: 50 },
                { label: '$50 - $100', min: 50, max: 100 },
                { label: '$100 - $500', min: 100, max: 500 },
                { label: 'Over $500', min: 500, max: 999999 }
            ];

            return {
                providers: providers.sort(),
                statuses,
                linkedProjects: linkedProjects.map(p => p._id).sort(),
                priceRanges
            };
        } catch (error) {
            logger.error('Get filter options error:', error);
            throw error;
        }
    }

    /**
     * Advanced search with complex filters and aggregations
     */
    static async advancedSearch(searchParams: {
        filters: SearchFilters;
        sortOptions: SortOptions;
        paginationOptions: PaginationOptions;
        includeAnalytics?: boolean;
    }): Promise<SearchResult & { analytics?: any }> {
        try {
            const result = await this.searchSubscriptions(
                searchParams.filters,
                searchParams.sortOptions,
                searchParams.paginationOptions
            );

            if (searchParams.includeAnalytics) {
                const analytics = await this.getSearchAnalytics(searchParams.filters);
                return { ...result, analytics };
            }

            return result;
        } catch (error) {
            logger.error('Advanced search error:', error);
            throw error;
        }
    }

    /**
     * Get analytics for search results
     */
    private static async getSearchAnalytics(filters: SearchFilters): Promise<{
        totalCost: number;
        averageCost: number;
        statusBreakdown: Record<string, number>;
        providerBreakdown: Record<string, number>;
    }> {
        try {
            const query = this.buildSearchQuery(filters);

            const pipeline: any[] = [
                { $match: query },
                {
                    $group: {
                        _id: null,
                        totalMonthly: { $sum: { $ifNull: ['$monthlyPrice', 0] } },
                        totalYearly: { $sum: { $ifNull: ['$yearlyPrice', 0] } },
                        count: { $sum: 1 },
                        statuses: { $push: '$currentStatus' },
                        providers: { $push: '$provider' }
                    }
                }
            ];

            const [analytics] = await APISubscription.aggregate(pipeline);

            if (!analytics) {
                return {
                    totalCost: 0,
                    averageCost: 0,
                    statusBreakdown: {},
                    providerBreakdown: {}
                };
            }

            const totalCost = analytics.totalMonthly + (analytics.totalYearly / 12);
            const averageCost = analytics.count > 0 ? totalCost / analytics.count : 0;

            // Calculate breakdowns
            const statusBreakdown = analytics.statuses.reduce((acc: any, status: string) => {
                acc[status] = (acc[status] || 0) + 1;
                return acc;
            }, {});

            const providerBreakdown = analytics.providers.reduce((acc: any, provider: string) => {
                acc[provider] = (acc[provider] || 0) + 1;
                return acc;
            }, {});

            return {
                totalCost,
                averageCost,
                statusBreakdown,
                providerBreakdown
            };
        } catch (error) {
            logger.error('Get search analytics error:', error);
            throw error;
        }
    }
}