import { Request, Response } from 'express';
import { APISubscription } from '../models/APISubscription';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';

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
     * Get all API subscriptions with filtering and pagination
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
                sortBy = 'createdAt',
                sortOrder = 'desc'
            } = req.query;

            const pageNum = parseInt(page as string);
            const limitNum = Math.min(parseInt(limit as string), 100); // Max 100 per page
            const skip = (pageNum - 1) * limitNum;

            // Build query
            const query: any = {};

            // Role-based filtering
            if (req.user!.role === 'developer') {
                // Developers can only see subscriptions they created
                query.createdBy = req.user!._id;
            }

            // Search filter
            if (search) {
                query.$or = [
                    { apiName: { $regex: search, $options: 'i' } },
                    { provider: { $regex: search, $options: 'i' } },
                    { subscriptionPlan: { $regex: search, $options: 'i' } }
                ];
            }

            // Provider filter
            if (provider) {
                query.provider = { $regex: provider, $options: 'i' };
            }

            // Status filter
            if (status) {
                if (Array.isArray(status)) {
                    query.currentStatus = { $in: status };
                } else {
                    query.currentStatus = status;
                }
            }

            // Expiry date range filter
            if (expiryDateFrom || expiryDateTo) {
                query.expiryDate = {};
                if (expiryDateFrom) query.expiryDate.$gte = new Date(expiryDateFrom as string);
                if (expiryDateTo) query.expiryDate.$lte = new Date(expiryDateTo as string);
            }

            // Linked project filter
            if (linkedProject) {
                query.linkedProjects = { $in: [linkedProject] };
            }

            // Build sort object
            const sortObj: any = {};
            sortObj[sortBy as string] = sortOrder === 'asc' ? 1 : -1;

            // Get total count for pagination
            const total = await APISubscription.countDocuments(query);

            // Get subscriptions
            const subscriptions = await APISubscription.find(query)
                .sort(sortObj)
                .limit(limitNum)
                .skip(skip)
                .populate('createdBy', 'email role')
                .lean();

            res.status(200).json({
                success: true,
                data: {
                    subscriptions,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total,
                        pages: Math.ceil(total / limitNum)
                    }
                }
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
}