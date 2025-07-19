import { User, IUser } from '../models/User';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface UserFilters {
    role?: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
    search?: string;
    createdAfter?: Date;
    createdBefore?: Date;
    lastLoginAfter?: Date;
    lastLoginBefore?: Date;
}

export interface UserCreateRequest {
    email: string;
    password: string;
    role: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
}

export interface UserUpdateRequest {
    email?: string;
    role?: 'super_admin' | 'admin' | 'developer';
    isActive?: boolean;
    emailVerified?: boolean;
    password?: string;
}

export interface UserInvitation {
    _id: Types.ObjectId;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    invitedBy: Types.ObjectId;
    invitedAt: Date;
    expiresAt: Date;
    status: 'pending' | 'accepted' | 'expired' | 'cancelled';
    token: string;
}

export interface UserActivity {
    userId: Types.ObjectId;
    email: string;
    role: string;
    lastLogin?: Date;
    totalLogins: number;
    recentActivities: {
        action: string;
        timestamp: Date;
        resourceType?: string;
        ipAddress?: string;
    }[];
    accountStatus: 'active' | 'inactive' | 'suspended';
}

export class UserManagementService {
    /**
     * Get all users with filtering and pagination
     */
    async getUsers(
        filters: UserFilters = {},
        page: number = 1,
        limit: number = 10,
        sortBy: string = 'createdAt',
        sortOrder: 'asc' | 'desc' = 'desc'
    ) {
        try {
            const query: any = {};

            // Apply filters
            if (filters.role) query.role = filters.role;
            if (filters.isActive !== undefined) query.isActive = filters.isActive;
            if (filters.emailVerified !== undefined) query.emailVerified = filters.emailVerified;

            if (filters.search) {
                query.$or = [
                    { email: { $regex: filters.search, $options: 'i' } }
                ];
            }

            if (filters.createdAfter || filters.createdBefore) {
                query.createdAt = {};
                if (filters.createdAfter) query.createdAt.$gte = filters.createdAfter;
                if (filters.createdBefore) query.createdAt.$lte = filters.createdBefore;
            }

            if (filters.lastLoginAfter || filters.lastLoginBefore) {
                query.lastLogin = {};
                if (filters.lastLoginAfter) query.lastLogin.$gte = filters.lastLoginAfter;
                if (filters.lastLoginBefore) query.lastLogin.$lte = filters.lastLoginBefore;
            }

            const skip = (page - 1) * limit;
            const sortOptions: any = {};
            sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

            const [users, total] = await Promise.all([
                User.find(query)
                    .sort(sortOptions)
                    .skip(skip)
                    .limit(limit)
                    .lean(),
                User.countDocuments(query)
            ]);

            return {
                users,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            logger.error('Failed to get users', error);
            throw new Error('Failed to retrieve users');
        }
    }

    /**
     * Get a single user by ID
     */
    async getUserById(userId: string): Promise<IUser | null> {
        try {
            if (!Types.ObjectId.isValid(userId)) {
                throw new Error('Invalid user ID');
            }

            const user = await User.findById(userId).lean();
            return user;
        } catch (error) {
            logger.error('Failed to get user by ID', error);
            throw new Error('Failed to retrieve user');
        }
    }

    /**
     * Create a new user (Super Admin only)
     */
    async createUser(
        userData: UserCreateRequest,
        createdBy: Types.ObjectId
    ): Promise<IUser> {
        try {
            // Validate company domain if required
            const companyDomain = process.env.COMPANY_DOMAIN;
            if (companyDomain) {
                const emailDomain = userData.email.split('@')[1];
                if (emailDomain !== companyDomain) {
                    throw new Error(`Email must be from company domain: @${companyDomain}`);
                }
            }

            // Check if user already exists
            const existingUser = await User.findOne({ email: userData.email });
            if (existingUser) {
                throw new Error('User with this email already exists');
            }

            // Create new user
            const newUser = new User({
                email: userData.email,
                hashedPassword: userData.password, // Will be hashed by pre-save middleware
                role: userData.role,
                isActive: userData.isActive !== undefined ? userData.isActive : true,
                emailVerified: userData.emailVerified !== undefined ? userData.emailVerified : false
            });

            const savedUser = await newUser.save();

            // Log the user creation
            await AuditLog.logActivity(
                createdBy,
                'CREATE_USER',
                'User',
                {
                    resourceId: savedUser._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email: userData.email,
                        role: userData.role,
                        isActive: userData.isActive
                    }
                }
            );

            logger.info('User created successfully', {
                userId: savedUser._id,
                email: userData.email,
                role: userData.role,
                createdBy
            });

            return savedUser;
        } catch (error) {
            logger.error('Failed to create user', error);
            throw error;
        }
    }

    /**
     * Update user information (Super Admin only)
     */
    async updateUser(
        userId: string,
        updateData: UserUpdateRequest,
        updatedBy: Types.ObjectId
    ): Promise<IUser | null> {
        try {
            if (!Types.ObjectId.isValid(userId)) {
                throw new Error('Invalid user ID');
            }

            const existingUser = await User.findById(userId);
            if (!existingUser) {
                throw new Error('User not found');
            }

            // Store original values for audit log
            const originalValues = {
                email: existingUser.email,
                role: existingUser.role,
                isActive: existingUser.isActive,
                emailVerified: existingUser.emailVerified
            };

            // Prepare update object
            const updateObject: any = {};

            if (updateData.email && updateData.email !== existingUser.email) {
                // Validate company domain if required
                const companyDomain = process.env.COMPANY_DOMAIN;
                if (companyDomain) {
                    const emailDomain = updateData.email.split('@')[1];
                    if (emailDomain !== companyDomain) {
                        throw new Error(`Email must be from company domain: @${companyDomain}`);
                    }
                }

                // Check if new email is already taken
                const emailExists = await User.findOne({
                    email: updateData.email,
                    _id: { $ne: userId }
                });
                if (emailExists) {
                    throw new Error('Email is already taken by another user');
                }

                updateObject.email = updateData.email;
            }

            if (updateData.role) updateObject.role = updateData.role;
            if (updateData.isActive !== undefined) updateObject.isActive = updateData.isActive;
            if (updateData.emailVerified !== undefined) updateObject.emailVerified = updateData.emailVerified;

            // Handle password update separately
            if (updateData.password) {
                const salt = await bcrypt.genSalt(12);
                updateObject.hashedPassword = await bcrypt.hash(updateData.password, salt);
            }

            const updatedUser = await User.findByIdAndUpdate(
                userId,
                updateObject,
                { new: true, runValidators: true }
            );

            if (!updatedUser) {
                throw new Error('Failed to update user');
            }

            // Log the user update
            await AuditLog.logActivity(
                updatedBy,
                'UPDATE_USER',
                'User',
                {
                    resourceId: updatedUser._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        originalValues,
                        newValues: {
                            email: updatedUser.email,
                            role: updatedUser.role,
                            isActive: updatedUser.isActive,
                            emailVerified: updatedUser.emailVerified
                        },
                        fieldsChanged: Object.keys(updateObject)
                    }
                }
            );

            logger.info('User updated successfully', {
                userId: updatedUser._id,
                updatedBy,
                fieldsChanged: Object.keys(updateObject)
            });

            return updatedUser;
        } catch (error) {
            logger.error('Failed to update user', error);
            throw error;
        }
    }

    /**
     * Delete/deactivate user (Super Admin only)
     */
    async deleteUser(
        userId: string,
        deletedBy: Types.ObjectId,
        hardDelete: boolean = false
    ): Promise<boolean> {
        try {
            if (!Types.ObjectId.isValid(userId)) {
                throw new Error('Invalid user ID');
            }

            const user = await User.findById(userId);
            if (!user) {
                throw new Error('User not found');
            }

            // Prevent deletion of the last super admin
            if (user.role === 'super_admin') {
                const superAdminCount = await User.countDocuments({
                    role: 'super_admin',
                    isActive: true,
                    _id: { $ne: userId }
                });

                if (superAdminCount === 0) {
                    throw new Error('Cannot delete the last active super admin');
                }
            }

            let result;
            if (hardDelete) {
                result = await User.findByIdAndDelete(userId);
            } else {
                // Soft delete - just deactivate
                result = await User.findByIdAndUpdate(
                    userId,
                    { isActive: false },
                    { new: true }
                );
            }

            if (!result) {
                throw new Error('Failed to delete user');
            }

            // Log the user deletion
            await AuditLog.logActivity(
                deletedBy,
                hardDelete ? 'DELETE_USER' : 'DEACTIVATE_USER',
                'User',
                {
                    resourceId: user._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email: user.email,
                        role: user.role,
                        hardDelete
                    }
                }
            );

            logger.info('User deleted successfully', {
                userId: user._id,
                email: user.email,
                deletedBy,
                hardDelete
            });

            return true;
        } catch (error) {
            logger.error('Failed to delete user', error);
            throw error;
        }
    }

    /**
     * Get user activity and statistics
     */
    async getUserActivity(userId: string): Promise<UserActivity | null> {
        try {
            if (!Types.ObjectId.isValid(userId)) {
                throw new Error('Invalid user ID');
            }

            const user = await User.findById(userId);
            if (!user) {
                throw new Error('User not found');
            }

            // Get recent audit logs for this user
            const recentLogs = await AuditLog.find({ userId })
                .sort({ timestamp: -1 })
                .limit(20)
                .lean();

            // Count total login activities
            const totalLogins = await AuditLog.countDocuments({
                userId,
                action: 'LOGIN'
            });

            const activity: UserActivity = {
                userId: user._id,
                email: user.email,
                role: user.role,
                lastLogin: user.lastLogin,
                totalLogins,
                recentActivities: recentLogs.map(log => ({
                    action: log.action,
                    timestamp: log.timestamp,
                    resourceType: log.resourceType,
                    ipAddress: log.ipAddress
                })),
                accountStatus: user.isActive ? 'active' : 'inactive'
            };

            return activity;
        } catch (error) {
            logger.error('Failed to get user activity', error);
            throw error;
        }
    }

    /**
     * Get user statistics for dashboard
     */
    async getUserStatistics() {
        try {
            const [
                totalUsers,
                activeUsers,
                usersByRole,
                recentUsers,
                unverifiedUsers
            ] = await Promise.all([
                User.countDocuments(),
                User.countDocuments({ isActive: true }),
                User.aggregate([
                    { $group: { _id: '$role', count: { $sum: 1 } } }
                ]),
                User.find()
                    .sort({ createdAt: -1 })
                    .limit(5)
                    .select('email role createdAt isActive')
                    .lean(),
                User.countDocuments({ emailVerified: false })
            ]);

            const roleStats = usersByRole.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {} as Record<string, number>);

            return {
                totalUsers,
                activeUsers,
                inactiveUsers: totalUsers - activeUsers,
                unverifiedUsers,
                roleDistribution: {
                    super_admin: roleStats.super_admin || 0,
                    admin: roleStats.admin || 0,
                    developer: roleStats.developer || 0
                },
                recentUsers
            };
        } catch (error) {
            logger.error('Failed to get user statistics', error);
            throw new Error('Failed to retrieve user statistics');
        }
    }

    /**
     * Bulk update users (Super Admin only)
     */
    async bulkUpdateUsers(
        userIds: string[],
        updateData: Partial<UserUpdateRequest>,
        updatedBy: Types.ObjectId
    ): Promise<{ updated: number; failed: string[] }> {
        try {
            const validIds = userIds.filter(id => Types.ObjectId.isValid(id));
            const failed = userIds.filter(id => !Types.ObjectId.isValid(id));

            if (validIds.length === 0) {
                throw new Error('No valid user IDs provided');
            }

            const updateObject: any = {};
            if (updateData.role) updateObject.role = updateData.role;
            if (updateData.isActive !== undefined) updateObject.isActive = updateData.isActive;
            if (updateData.emailVerified !== undefined) updateObject.emailVerified = updateData.emailVerified;

            const result = await User.updateMany(
                { _id: { $in: validIds } },
                updateObject
            );

            // Log bulk update
            await AuditLog.logActivity(
                updatedBy,
                'BULK_UPDATE_USERS',
                'User',
                {
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        userIds: validIds,
                        updateData,
                        modifiedCount: result.modifiedCount
                    }
                }
            );

            logger.info('Bulk user update completed', {
                updatedBy,
                userCount: validIds.length,
                modifiedCount: result.modifiedCount
            });

            return {
                updated: result.modifiedCount,
                failed
            };
        } catch (error) {
            logger.error('Failed to bulk update users', error);
            throw error;
        }
    }
}

export const userManagementService = new UserManagementService();