import { Request, Response } from 'express';
import { APISubscription } from '../models/APISubscription';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';
import { RenewalTrackingService } from '../services/renewalTrackingService';
import { SubscriptionStatusService } from '../services/subscriptionStatusService';
import { SubscriptionSearchService, SearchFilters, SortOptions, PaginationOptions } from '../services/subscriptionSearchService';

export class SubscriptionController {
    /**
     * Create a new API subscription
     */
    static async createSubscription(req: Request, res: Response): Promise<void> {
        try {
            const {
                apiName,
                provider,
                encryptedApiKey,
                encryptedSecrets,
                subscriptionPlan,
                expiryDate,
                autoRenew = false,
                monthlyPrice,
                yearlyPrice,
                linkedProjects = []
            } = req.body;

            // Validate required fields
            if (!apiName || !provider || !encryptedApiKey || !subscriptionPlan || !expiryDate) {
                res.status(400).json({
                    success: false,
                    message: 'Missing required fields: apiName, provider, encryptedApiKey, subscriptionPlan, expiryDate'
                });
                return;
            }

            // Validate that at least one price is provided
            if (!monthlyPrice && !yearlyPrice) {
                res.status(400).json({
                    success: false,
                    message: 'Either monthlyPrice or yearlyPrice must be provided'
                });
                return;
            }

            // Create new subscription
            const subscription = new APISubscription({
                apiName: apiName.trim(),
                provider: provider.trim(),
                encryptedApiKey, // Will be encrypted by the plugin
                encryptedSecrets,
                subscriptionPlan: subscriptionPlan.trim(),
                expiryDate: new Date(expiryDate),
                autoRenew,
                monthlyPrice,
                yearlyPrice,
                linkedProjects: Array.isArray(linkedProjects) ? linkedProjects : [],
                createdBy: req.user!._id
            });

            await subscription.save();

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'CREATE_SUBSCRIPTION',
                'APISubscription',
                {
                    resourceId: subscription._id,
                    changes: {
                        apiName,
                        provider,
                        subscriptionPlan,
                        expiryDate,
                        autoRenew,
                        monthlyPrice,
                        yearlyPrice,
                        linkedProjects
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl
                    }
                }
            );

            logger.info(`API subscription created: ${apiName} by user ${req.user!.email}`);

            res.status(201).json({
                success: true,
                message: 'API subscription created successfully',
                data: {
                    subscription
                }
            });

        } catch (error) {
            logger.error('Create subscription error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'CREATE_SUBSCRIPTION',
                    'APISubscription',
                    {
                        changes: req.body,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while creating subscription'
            });
        }
    }

    /**
     * Get all API subscriptions with advanced filtering and pagination
     */
    static async getSubscriptions(req: Request, res: Response): Promise<void> {
        try {
            const {
                page = 1,
                limit = 20,
                search,
                provider,
                status,
                expiryDateFrom,
                expiryDateTo,
                linkedProject,
                priceMin,
                priceMax,
                autoRenew,
                hasRenewals,
                sortBy = 'createdAt',
                sortOrder = 'desc'
            } = req.query;

            // Build filters
            const filters: SearchFilters = {
                search: search as string,
                provider: provider as string | string[],
                status: status as string | string[],
                linkedProject: linkedProject as string | string[],
                priceMin: priceMin ? parseFloat(priceMin as string) : undefined,
                priceMax: priceMax ? parseFloat(priceMax as string) : undefined,
                autoRenew: autoRenew !== undefined ? autoRenew === 'true' : undefined,
                hasRenewals: hasRenewals !== undefined ? hasRenewals === 'true' : undefined
            };

            // Add date filters
            if (expiryDateFrom) filters.expiryDateFrom = new Date(expiryDateFrom as string);
            if (expiryDateTo) filters.expiryDateTo = new Date(expiryDateTo as string);

            // Role-based filtering
            if (req.user!.role === 'developer') {
                filters.createdBy = req.user!._id;
            }

            // Sort options
            const sortOptions: SortOptions = {
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc'
            };

            // Pagination options
            const paginationOptions: PaginationOptions = {
                page: parseInt(page as string),
                limit: parseInt(limit as string)
            };

            // Use advanced search service
            const result = await SubscriptionSearchService.searchSubscriptions(
                filters,
                sortOptions,
                paginationOptions
            );

            res.status(200).json({
                success: true,
                data: result
            });

        } catch (error) {
            logger.error('Get subscriptions error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching subscriptions'
            });
        }
    }

    /**
     * Get a single API subscription by ID
     */
    static async getSubscriptionById(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            const subscription = await APISubscription.findById(id)
                .populate('createdBy', 'email role')
                .lean();

            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && subscription.createdBy._id.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only view your own subscriptions'
                });
                return;
            }

            // Log view activity
            await AuditLog.logActivity(
                req.user!._id,
                'VIEW_SUBSCRIPTION',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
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

            res.status(200).json({
                success: true,
                data: {
                    subscription
                }
            });

        } catch (error) {
            logger.error('Get subscription by ID error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching subscription'
            });
        }
    }

    /**
     * Update an API subscription
     */
    static async updateSubscription(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const updateData = req.body;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find existing subscription
            const existingSubscription = await APISubscription.findById(id);
            if (!existingSubscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'developer' && existingSubscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only update your own subscriptions'
                });
                return;
            }

            // Prepare update data (remove sensitive fields that shouldn't be updated directly)
            const allowedUpdates = [
                'apiName', 'provider', 'encryptedApiKey', 'encryptedSecrets',
                'subscriptionPlan', 'expiryDate', 'autoRenew', 'monthlyPrice',
                'yearlyPrice', 'linkedProjects'
            ];

            const filteredUpdates: any = {};
            Object.keys(updateData).forEach(key => {
                if (allowedUpdates.includes(key)) {
                    filteredUpdates[key] = updateData[key];
                }
            });

            // Update subscription
            const updatedSubscription = await APISubscription.findByIdAndUpdate(
                id,
                filteredUpdates,
                { new: true, runValidators: true }
            ).populate('createdBy', 'email role');

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'UPDATE_SUBSCRIPTION',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    changes: filteredUpdates,
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: updatedSubscription!.apiName
                    }
                }
            );

            logger.info(`API subscription updated: ${updatedSubscription!.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'API subscription updated successfully',
                data: {
                    subscription: updatedSubscription
                }
            });

        } catch (error) {
            logger.error('Update subscription error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'UPDATE_SUBSCRIPTION',
                    'APISubscription',
                    {
                        resourceId: Types.ObjectId.isValid(req.params.id) ? new Types.ObjectId(req.params.id) : undefined,
                        changes: req.body,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while updating subscription'
            });
        }
    }

    /**
     * Delete an API subscription
     */
    static async deleteSubscription(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find existing subscription
            const subscription = await APISubscription.findById(id);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - only super admin and admin can delete
            if (req.user!.role === 'developer') {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Developers cannot delete subscriptions'
                });
                return;
            }

            // Delete subscription
            await APISubscription.findByIdAndDelete(id);

            // Log audit event
            await AuditLog.logActivity(
                req.user!._id,
                'DELETE_SUBSCRIPTION',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    changes: {
                        deletedSubscription: {
                            apiName: subscription.apiName,
                            provider: subscription.provider,
                            subscriptionPlan: subscription.subscriptionPlan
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

            logger.info(`API subscription deleted: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'API subscription deleted successfully'
            });

        } catch (error) {
            logger.error('Delete subscription error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'DELETE_SUBSCRIPTION',
                    'APISubscription',
                    {
                        resourceId: Types.ObjectId.isValid(req.params.id) ? new Types.ObjectId(req.params.id) : undefined,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while deleting subscription'
            });
        }
    }

    /**
     * Get decrypted API key (with proper authorization)
     */
    static async getDecryptedApiKey(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find subscription with encrypted fields
            const subscription = await APISubscription.findById(id).select('+encryptedApiKey +encryptedSecrets');
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control
            if (req.user!.role === 'admin') {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Admins cannot access API keys'
                });
                return;
            }

            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only access your own subscription keys'
                });
                return;
            }

            // Decrypt the API key
            const decryptedApiKey = subscription.decryptField('encryptedApiKey');
            const decryptedSecrets = subscription.decryptField('encryptedSecrets');

            // Log sensitive access
            await AuditLog.logActivity(
                req.user!._id,
                'DECRYPT_API_KEY',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName,
                        accessReason: 'API key decryption requested'
                    }
                }
            );

            logger.warn(`API key accessed: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                data: {
                    apiKey: decryptedApiKey,
                    secrets: decryptedSecrets,
                    subscriptionName: subscription.apiName,
                    provider: subscription.provider
                }
            });

        } catch (error) {
            logger.error('Get decrypted API key error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'DECRYPT_API_KEY',
                    'APISubscription',
                    {
                        resourceId: Types.ObjectId.isValid(req.params.id) ? new Types.ObjectId(req.params.id) : undefined,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while accessing API key'
            });
        }
    }

    /**
     * Update API key and secrets
     */
    static async updateApiKey(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { apiKey, secrets, notes } = req.body;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            if (!apiKey || !apiKey.trim()) {
                res.status(400).json({
                    success: false,
                    message: 'API key is required'
                });
                return;
            }

            // Find subscription
            const subscription = await APISubscription.findById(id);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - only super_admin and admin can update keys
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can update API keys'
                });
                return;
            }

            // Store old values for audit
            const oldApiKey = subscription.decryptField('encryptedApiKey');
            const oldSecrets = subscription.decryptField('encryptedSecrets');

            // Update the encrypted fields (encryption will happen automatically in pre-save middleware)
            subscription.encryptedApiKey = apiKey.trim();
            if (secrets) {
                subscription.encryptedSecrets = secrets.trim();
            }

            await subscription.save();

            // Log the update
            await AuditLog.logActivity(
                req.user!._id,
                'UPDATE_API_KEY',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName,
                        notes: notes || 'No notes provided',
                        hasSecretsUpdate: !!secrets,
                        keyChanged: oldApiKey !== apiKey.trim(),
                        secretsChanged: oldSecrets !== (secrets?.trim() || '')
                    }
                }
            );

            logger.info(`API key updated: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'API key updated successfully',
                data: {
                    subscriptionId: id,
                    subscriptionName: subscription.apiName
                }
            });

        } catch (error) {
            logger.error('Update API key error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'UPDATE_API_KEY',
                    'APISubscription',
                    {
                        resourceId: Types.ObjectId.isValid(req.params.id) ? new Types.ObjectId(req.params.id) : undefined,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while updating API key'
            });
        }
    }

    /**
     * Rotate API key (generate new key)
     */
    static async rotateApiKey(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { notes } = req.body;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find subscription
            const subscription = await APISubscription.findById(id);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - only super_admin and admin can rotate keys
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can rotate API keys'
                });
                return;
            }

            // Generate new API key (simple implementation - in production, this would integrate with the actual API provider)
            const newApiKey = `${subscription.provider.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
            const oldApiKey = subscription.decryptField('encryptedApiKey');

            // Update the encrypted field (encryption will happen automatically in pre-save middleware)
            subscription.encryptedApiKey = newApiKey;
            await subscription.save();

            // Log the rotation
            await AuditLog.logActivity(
                req.user!._id,
                'ROTATE_API_KEY',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName,
                        notes: notes || 'No notes provided',
                        oldKeyPrefix: oldApiKey ? oldApiKey.substring(0, 8) + '...' : 'N/A',
                        newKeyPrefix: newApiKey.substring(0, 8) + '...'
                    }
                }
            );

            logger.warn(`API key rotated: ${subscription.apiName} by user ${req.user!.email}`);

            res.status(200).json({
                success: true,
                message: 'API key rotated successfully',
                data: {
                    subscriptionId: id,
                    subscriptionName: subscription.apiName,
                    newApiKey: newApiKey
                }
            });

        } catch (error) {
            logger.error('Rotate API key error:', error);

            // Log failed audit event
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'ROTATE_API_KEY',
                    'APISubscription',
                    {
                        resourceId: Types.ObjectId.isValid(req.params.id) ? new Types.ObjectId(req.params.id) : undefined,
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown',
                        success: false,
                        errorMessage: (error as Error).message,
                        metadata: {
                            method: req.method,
                            url: req.originalUrl
                        }
                    }
                );
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error while rotating API key'
            });
        }
    }

    /**
     * Get API key access logs
     */
    static async getApiKeyLogs(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { limit = 50, page = 1 } = req.query;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Find subscription to verify it exists
            const subscription = await APISubscription.findById(id);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - only super_admin and admin can view logs
            if (!['super_admin', 'admin'].includes(req.user!.role)) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only Super Admins and Admins can view access logs'
                });
                return;
            }

            // Get audit logs for this subscription's API key operations
            const logs = await AuditLog.find({
                resourceId: new Types.ObjectId(id),
                action: { $in: ['DECRYPT_API_KEY', 'UPDATE_API_KEY', 'ROTATE_API_KEY'] }
            })
                .populate('userId', 'email role')
                .sort({ timestamp: -1 })
                .limit(Number(limit))
                .skip((Number(page) - 1) * Number(limit));

            // Transform logs for frontend
            const transformedLogs = logs.map(log => ({
                _id: log._id,
                userId: (log.userId as any)._id,
                userEmail: (log.userId as any).email,
                action: log.action.toLowerCase().replace('_', ' '),
                timestamp: log.timestamp,
                ipAddress: log.ipAddress,
                userAgent: log.userAgent,
                success: log.success,
                notes: log.metadata?.notes || ''
            }));

            // Log this access
            await AuditLog.logActivity(
                req.user!._id,
                'VIEW_API_KEY_LOGS',
                'APISubscription',
                {
                    resourceId: new Types.ObjectId(id),
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl,
                        subscriptionName: subscription.apiName,
                        logsRetrieved: transformedLogs.length
                    }
                }
            );

            res.status(200).json({
                success: true,
                data: {
                    logs: transformedLogs,
                    pagination: {
                        page: Number(page),
                        limit: Number(limit),
                        total: logs.length
                    }
                }
            });

        } catch (error) {
            logger.error('Get API key logs error:', error);

            res.status(500).json({
                success: false,
                message: 'Internal server error while retrieving access logs'
            });
        }
    }

    /**
     * Get filter options for search UI
     */
    static async getFilterOptions(req: Request, res: Response): Promise<void> {
        try {
            const filterOptions = await SubscriptionSearchService.getFilterOptions();

            res.status(200).json({
                success: true,
                data: filterOptions
            });

        } catch (error) {
            logger.error('Get filter options error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching filter options'
            });
        }
    }

    /**
     * Get search suggestions
     */
    static async getSearchSuggestions(req: Request, res: Response): Promise<void> {
        try {
            const { q, field = 'provider' } = req.query;

            if (!q || typeof q !== 'string' || q.trim().length < 2) {
                res.status(400).json({
                    success: false,
                    message: 'Query parameter "q" must be at least 2 characters long'
                });
                return;
            }

            const validFields = ['provider', 'apiName', 'linkedProjects'];
            if (!validFields.includes(field as string)) {
                res.status(400).json({
                    success: false,
                    message: 'Field must be one of: provider, apiName, linkedProjects'
                });
                return;
            }

            const suggestions = await SubscriptionSearchService.getSearchSuggestions(
                q.trim(),
                field as 'provider' | 'apiName' | 'linkedProjects'
            );

            res.status(200).json({
                success: true,
                data: suggestions
            });

        } catch (error) {
            logger.error('Get search suggestions error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching search suggestions'
            });
        }
    }

    /**
     * Advanced search with complex filters
     */
    static async advancedSearch(req: Request, res: Response): Promise<void> {
        try {
            const {
                search,
                providers,
                statuses,
                linkedProjects,
                priceRange,
                expiryDateRange,
                autoRenew,
                hasRenewals,
                sortBy = 'createdAt',
                sortOrder = 'desc',
                page = 1,
                limit = 20
            } = req.body;

            // Build advanced filters
            const filters: SearchFilters = {
                search: search as string,
                provider: providers as string[],
                status: statuses as string[],
                linkedProject: linkedProjects as string[],
                autoRenew: autoRenew as boolean,
                hasRenewals: hasRenewals as boolean
            };

            // Price range filter
            if (priceRange) {
                filters.priceMin = priceRange.min;
                filters.priceMax = priceRange.max;
            }

            // Date range filter
            if (expiryDateRange) {
                if (expiryDateRange.from) filters.expiryDateFrom = new Date(expiryDateRange.from);
                if (expiryDateRange.to) filters.expiryDateTo = new Date(expiryDateRange.to);
            }

            // Role-based filtering
            if (req.user!.role === 'developer') {
                filters.createdBy = req.user!._id;
            }

            // Sort options
            const sortOptions: SortOptions = {
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc'
            };

            // Pagination options
            const paginationOptions: PaginationOptions = {
                page: parseInt(page.toString()),
                limit: parseInt(limit.toString())
            };

            // Perform advanced search
            const result = await SubscriptionSearchService.searchSubscriptions(
                filters,
                sortOptions,
                paginationOptions
            );

            // Log search activity
            await AuditLog.logActivity(
                req.user!._id,
                'ADVANCED_SEARCH',
                'APISubscription',
                {
                    changes: {
                        searchFilters: filters,
                        sortOptions,
                        resultCount: result.subscriptions.length
                    },
                    ipAddress: req.ip || 'unknown',
                    userAgent: req.get('User-Agent') || 'unknown',
                    success: true,
                    metadata: {
                        method: req.method,
                        url: req.originalUrl
                    }
                }
            );

            res.status(200).json({
                success: true,
                data: result
            });

        } catch (error) {
            logger.error('Advanced search error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while performing advanced search'
            });
        }
    }

    /**
     * Get renewal history for a subscription
     */
    static async getSubscriptionHistory(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Check if subscription exists and user has access
            const subscription = await APISubscription.findById(id);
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
                    message: 'Access denied: You can only view your own subscription history'
                });
                return;
            }

            // Get renewal history
            const renewalHistory = await RenewalTrackingService.getRenewalHistory(id);
            const renewalStats = await RenewalTrackingService.getRenewalStats(id);

            res.status(200).json({
                success: true,
                data: {
                    subscription: {
                        _id: subscription._id,
                        apiName: subscription.apiName,
                        provider: subscription.provider,
                        subscriptionPlan: subscription.subscriptionPlan,
                        currentStatus: subscription.currentStatus,
                        expiryDate: subscription.expiryDate
                    },
                    renewalHistory,
                    stats: renewalStats
                }
            });

        } catch (error) {
            logger.error('Get subscription history error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching subscription history'
            });
        }
    }

    /**
     * Add a renewal record to a subscription
     */
    static async addRenewal(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { cost, notes, newExpiryDate } = req.body;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Validate required fields
            if (!cost || cost <= 0) {
                res.status(400).json({
                    success: false,
                    message: 'Valid renewal cost is required'
                });
                return;
            }

            // Check if subscription exists and user has access
            const subscription = await APISubscription.findById(id);
            if (!subscription) {
                res.status(404).json({
                    success: false,
                    message: 'API subscription not found'
                });
                return;
            }

            // Role-based access control - developers can only renew their own subscriptions
            if (req.user!.role === 'developer' && subscription.createdBy.toString() !== req.user!._id.toString()) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: You can only renew your own subscriptions'
                });
                return;
            }

            // Add renewal
            const updatedSubscription = await RenewalTrackingService.addRenewal(id, {
                cost: parseFloat(cost),
                renewedBy: req.user!._id,
                notes,
                newExpiryDate: newExpiryDate ? new Date(newExpiryDate) : undefined
            });

            res.status(200).json({
                success: true,
                message: 'Renewal added successfully',
                data: {
                    subscription: updatedSubscription
                }
            });

        } catch (error) {
            logger.error('Add renewal error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while adding renewal'
            });
        }
    }

    /**
     * Renew a subscription (add renewal and update expiry date)
     */
    static async renewSubscription(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const { cost, newExpiryDate, notes } = req.body;

            if (!Types.ObjectId.isValid(id)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid subscription ID format'
                });
                return;
            }

            // Validate required fields
            if (!cost || cost <= 0) {
                res.status(400).json({
                    success: false,
                    message: 'Valid renewal cost is required'
                });
                return;
            }

            if (!newExpiryDate) {
                res.status(400).json({
                    success: false,
                    message: 'New expiry date is required'
                });
                return;
            }

            // Check if subscription exists and user has access
            const subscription = await APISubscription.findById(id);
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
                    message: 'Access denied: You can only renew your own subscriptions'
                });
                return;
            }

            // Renew subscription
            const renewedSubscription = await RenewalTrackingService.renewSubscription(id, {
                cost: parseFloat(cost),
                renewedBy: req.user!._id,
                newExpiryDate: new Date(newExpiryDate),
                notes
            });

            res.status(200).json({
                success: true,
                message: 'Subscription renewed successfully',
                data: {
                    subscription: renewedSubscription
                }
            });

        } catch (error) {
            logger.error('Renew subscription error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while renewing subscription'
            });
        }
    }

    /**
     * Get subscription status summary
     */
    static async getStatusSummary(req: Request, res: Response): Promise<void> {
        try {
            // Role-based filtering for developers
            let summary;
            if (req.user!.role === 'developer') {
                // For developers, get summary of only their subscriptions
                const [active, expiring_soon, expired, total] = await Promise.all([
                    APISubscription.countDocuments({ createdBy: req.user!._id, currentStatus: 'active' }),
                    APISubscription.countDocuments({ createdBy: req.user!._id, currentStatus: 'expiring_soon' }),
                    APISubscription.countDocuments({ createdBy: req.user!._id, currentStatus: 'expired' }),
                    APISubscription.countDocuments({ createdBy: req.user!._id })
                ]);
                summary = { active, expiring_soon, expired, total };
            } else {
                // For admins and super admins, get full summary
                summary = await SubscriptionStatusService.getStatusSummary();
            }

            res.status(200).json({
                success: true,
                data: summary
            });

        } catch (error) {
            logger.error('Get status summary error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching status summary'
            });
        }
    }

    /**
     * Get expiring subscriptions
     */
    static async getExpiringSubscriptions(req: Request, res: Response): Promise<void> {
        try {
            const { days = 7 } = req.query;
            const warningDays = parseInt(days as string);

            let expiringSubscriptions;
            if (req.user!.role === 'developer') {
                // For developers, get only their expiring subscriptions
                const futureDate = new Date();
                futureDate.setDate(futureDate.getDate() + warningDays);

                expiringSubscriptions = await APISubscription.find({
                    createdBy: req.user!._id,
                    expiryDate: { $lte: futureDate },
                    currentStatus: { $in: ['active', 'expiring_soon'] }
                })
                    .populate('createdBy', 'email role')
                    .sort({ expiryDate: 1 });
            } else {
                // For admins and super admins, get all expiring subscriptions
                expiringSubscriptions = await SubscriptionStatusService.getExpiringSubscriptions(warningDays);
            }

            res.status(200).json({
                success: true,
                data: {
                    subscriptions: expiringSubscriptions,
                    count: expiringSubscriptions.length,
                    warningDays
                }
            });

        } catch (error) {
            logger.error('Get expiring subscriptions error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while fetching expiring subscriptions'
            });
        }
    }

    /**
     * Manually trigger status update (Admin and Super Admin only)
     */
    static async updateAllStatuses(req: Request, res: Response): Promise<void> {
        try {
            // Only allow admins and super admins
            if (req.user!.role === 'developer') {
                res.status(403).json({
                    success: false,
                    message: 'Access denied: Only administrators can trigger status updates'
                });
                return;
            }

            const result = await SubscriptionStatusService.updateAllSubscriptionStatuses();

            // Log the manual update
            await AuditLog.logActivity(
                req.user!._id,
                'MANUAL_STATUS_UPDATE',
                'System',
                {
                    changes: {
                        subscriptionsUpdated: result.updated,
                        errors: result.errors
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

            res.status(200).json({
                success: true,
                message: 'Status update completed successfully',
                data: result
            });

        } catch (error) {
            logger.error('Manual status update error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error while updating statuses'
            });
        }
    }
}