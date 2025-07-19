import { Request, Response } from 'express';
import { userManagementService, UserFilters, UserCreateRequest, UserUpdateRequest } from '../services/userManagementService';
import { userInvitationService, InvitationRequest, InvitationFilters } from '../services/userInvitationService';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';

export class UserManagementController {
    /**
     * Get all users with filtering and pagination
     */
    async getUsers(req: Request, res: Response): Promise<Response | void> {
        try {
            const {
                page = 1,
                limit = 10,
                sortBy = 'createdAt',
                sortOrder = 'desc',
                role,
                isActive,
                emailVerified,
                search,
                createdAfter,
                createdBefore,
                lastLoginAfter,
                lastLoginBefore
            } = req.query;

            const filters: UserFilters = {};
            if (role) filters.role = role as 'super_admin' | 'admin' | 'developer';
            if (isActive !== undefined) filters.isActive = isActive === 'true';
            if (emailVerified !== undefined) filters.emailVerified = emailVerified === 'true';
            if (search) filters.search = search as string;
            if (createdAfter) filters.createdAfter = new Date(createdAfter as string);
            if (createdBefore) filters.createdBefore = new Date(createdBefore as string);
            if (lastLoginAfter) filters.lastLoginAfter = new Date(lastLoginAfter as string);
            if (lastLoginBefore) filters.lastLoginBefore = new Date(lastLoginBefore as string);

            const result = await userManagementService.getUsers(
                filters,
                parseInt(page as string),
                parseInt(limit as string),
                sortBy as string,
                sortOrder as 'asc' | 'desc'
            );

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_USERS',
                    'User',
                    {
                        metadata: { filters, pagination: result.pagination },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: result
            });
        } catch (error) {
            logger.error('Error getting users:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve users',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get a single user by ID
     */
    async getUserById(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            const user = await userManagementService.getUserById(userId);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_USER',
                    'User',
                    {
                        resourceId: user._id,
                        metadata: { viewedUserId: userId },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: { user }
            });
        } catch (error) {
            logger.error('Error getting user by ID:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve user',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Create a new user
     */
    async createUser(req: Request, res: Response): Promise<Response | void> {
        try {
            const { email, password, role, isActive, emailVerified } = req.body;

            if (!email || !password || !role) {
                return res.status(400).json({
                    success: false,
                    message: 'Email, password, and role are required'
                });
            }

            if (!['super_admin', 'admin', 'developer'].includes(role)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid role. Must be super_admin, admin, or developer'
                });
            }

            const userData: UserCreateRequest = {
                email,
                password,
                role,
                isActive,
                emailVerified
            };

            const newUser = await userManagementService.createUser(
                userData,
                req.user!._id
            );

            res.status(201).json({
                success: true,
                data: { user: newUser },
                message: 'User created successfully'
            });
        } catch (error) {
            logger.error('Error creating user:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to create user',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Update user information
     */
    async updateUser(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;
            const { email, role, isActive, emailVerified, password } = req.body;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            const updateData: UserUpdateRequest = {};
            if (email) updateData.email = email;
            if (role) {
                if (!['super_admin', 'admin', 'developer'].includes(role)) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid role. Must be super_admin, admin, or developer'
                    });
                }
                updateData.role = role;
            }
            if (isActive !== undefined) updateData.isActive = isActive;
            if (emailVerified !== undefined) updateData.emailVerified = emailVerified;
            if (password) updateData.password = password;

            const updatedUser = await userManagementService.updateUser(
                userId,
                updateData,
                req.user!._id
            );

            if (!updatedUser) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                data: { user: updatedUser },
                message: 'User updated successfully'
            });
        } catch (error) {
            logger.error('Error updating user:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to update user',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Delete/deactivate user
     */
    async deleteUser(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;
            const { hardDelete = false } = req.body;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            const success = await userManagementService.deleteUser(
                userId,
                req.user!._id,
                hardDelete
            );

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found or could not be deleted'
                });
            }

            res.json({
                success: true,
                message: hardDelete ? 'User deleted successfully' : 'User deactivated successfully'
            });
        } catch (error) {
            logger.error('Error deleting user:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to delete user',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get user activity and statistics
     */
    async getUserActivity(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            const activity = await userManagementService.getUserActivity(userId);

            if (!activity) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_USER_ACTIVITY',
                    'User',
                    {
                        resourceId: activity.userId,
                        metadata: { viewedUserId: userId },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: { activity }
            });
        } catch (error) {
            logger.error('Error getting user activity:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve user activity',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get user statistics for dashboard
     */
    async getUserStatistics(req: Request, res: Response): Promise<Response | void> {
        try {
            const statistics = await userManagementService.getUserStatistics();

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_USER_STATISTICS',
                    'User',
                    {
                        metadata: { statisticsAccessed: true },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: { statistics }
            });
        } catch (error) {
            logger.error('Error getting user statistics:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve user statistics',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Bulk update users
     */
    async bulkUpdateUsers(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userIds, updateData } = req.body;

            if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'User IDs array is required'
                });
            }

            if (!updateData || typeof updateData !== 'object') {
                return res.status(400).json({
                    success: false,
                    message: 'Update data is required'
                });
            }

            // Validate role if provided
            if (updateData.role && !['super_admin', 'admin', 'developer'].includes(updateData.role)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid role. Must be super_admin, admin, or developer'
                });
            }

            const result = await userManagementService.bulkUpdateUsers(
                userIds,
                updateData,
                req.user!._id
            );

            res.json({
                success: true,
                data: result,
                message: `Successfully updated ${result.updated} users`
            });
        } catch (error) {
            logger.error('Error bulk updating users:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to bulk update users',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Change user role
     */
    async changeUserRole(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;
            const { role } = req.body;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            if (!role || !['super_admin', 'admin', 'developer'].includes(role)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid role is required (super_admin, admin, or developer)'
                });
            }

            const updatedUser = await userManagementService.updateUser(
                userId,
                { role },
                req.user!._id
            );

            if (!updatedUser) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                data: { user: updatedUser },
                message: 'User role updated successfully'
            });
        } catch (error) {
            logger.error('Error changing user role:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to change user role',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Toggle user active status
     */
    async toggleUserStatus(req: Request, res: Response): Promise<Response | void> {
        try {
            const { userId } = req.params;

            if (!userId) {
                return res.status(400).json({
                    success: false,
                    message: 'User ID is required'
                });
            }

            // Get current user to toggle status
            const currentUser = await userManagementService.getUserById(userId);
            if (!currentUser) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            const updatedUser = await userManagementService.updateUser(
                userId,
                { isActive: !currentUser.isActive },
                req.user!._id
            );

            res.json({
                success: true,
                data: { user: updatedUser },
                message: `User ${updatedUser?.isActive ? 'activated' : 'deactivated'} successfully`
            });
        } catch (error) {
            logger.error('Error toggling user status:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to toggle user status',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    // ===== USER INVITATION METHODS =====

    /**
     * Send user invitation
     */
    async sendInvitation(req: Request, res: Response): Promise<Response | void> {
        try {
            const { email, role, customMessage } = req.body;

            if (!email || !role) {
                return res.status(400).json({
                    success: false,
                    message: 'Email and role are required'
                });
            }

            if (!['super_admin', 'admin', 'developer'].includes(role)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid role. Must be super_admin, admin, or developer'
                });
            }

            const invitationData: InvitationRequest = {
                email,
                role,
                customMessage
            };

            const invitation = await userInvitationService.sendInvitation(
                invitationData,
                req.user!._id
            );

            res.status(201).json({
                success: true,
                data: { invitation },
                message: 'Invitation sent successfully'
            });
        } catch (error) {
            logger.error('Error sending invitation:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to send invitation',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get all invitations with filtering and pagination
     */
    async getInvitations(req: Request, res: Response): Promise<Response | void> {
        try {
            const {
                page = 1,
                limit = 10,
                sortBy = 'invitedAt',
                sortOrder = 'desc',
                status,
                role,
                invitedBy,
                search,
                createdAfter,
                createdBefore
            } = req.query;

            const filters: InvitationFilters = {};
            if (status) filters.status = status as 'pending' | 'accepted' | 'expired' | 'cancelled';
            if (role) filters.role = role as 'super_admin' | 'admin' | 'developer';
            if (invitedBy) filters.invitedBy = invitedBy as string;
            if (search) filters.search = search as string;
            if (createdAfter) filters.createdAfter = new Date(createdAfter as string);
            if (createdBefore) filters.createdBefore = new Date(createdBefore as string);

            const result = await userInvitationService.getInvitations(
                filters,
                parseInt(page as string),
                parseInt(limit as string),
                sortBy as string,
                sortOrder as 'asc' | 'desc'
            );

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_INVITATIONS',
                    'UserInvitation',
                    {
                        metadata: { filters, pagination: result.pagination },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: result
            });
        } catch (error) {
            logger.error('Error getting invitations:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve invitations',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Cancel an invitation
     */
    async cancelInvitation(req: Request, res: Response): Promise<Response | void> {
        try {
            const { invitationId } = req.params;

            if (!invitationId) {
                return res.status(400).json({
                    success: false,
                    message: 'Invitation ID is required'
                });
            }

            const invitation = await userInvitationService.cancelInvitation(
                invitationId,
                req.user!._id
            );

            res.json({
                success: true,
                data: { invitation },
                message: 'Invitation cancelled successfully'
            });
        } catch (error) {
            logger.error('Error cancelling invitation:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to cancel invitation',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Resend an invitation
     */
    async resendInvitation(req: Request, res: Response): Promise<Response | void> {
        try {
            const { invitationId } = req.params;
            const { customMessage } = req.body;

            if (!invitationId) {
                return res.status(400).json({
                    success: false,
                    message: 'Invitation ID is required'
                });
            }

            const invitation = await userInvitationService.resendInvitation(
                invitationId,
                req.user!._id,
                customMessage
            );

            res.json({
                success: true,
                data: { invitation },
                message: 'Invitation resent successfully'
            });
        } catch (error) {
            logger.error('Error resending invitation:', error);
            res.status(400).json({
                success: false,
                message: 'Failed to resend invitation',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get invitation statistics
     */
    async getInvitationStatistics(req: Request, res: Response): Promise<Response | void> {
        try {
            const statistics = await userInvitationService.getInvitationStatistics();

            // Log the access
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'VIEW_INVITATION_STATISTICS',
                    'UserInvitation',
                    {
                        metadata: { statisticsAccessed: true },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: { statistics }
            });
        } catch (error) {
            logger.error('Error getting invitation statistics:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve invitation statistics',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}

export const userManagementController = new UserManagementController();