import { UserInvitation, IUserInvitation } from '../models/UserInvitation';
import { User } from '../models/User';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import { Types } from 'mongoose';
import { EmailService } from './emailService';

export interface InvitationRequest {
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    customMessage?: string;
}

export interface InvitationFilters {
    status?: 'pending' | 'accepted' | 'expired' | 'cancelled';
    role?: 'super_admin' | 'admin' | 'developer';
    invitedBy?: string;
    search?: string;
    createdAfter?: Date;
    createdBefore?: Date;
}

export class UserInvitationService {
    /**
     * Send a user invitation
     */
    async sendInvitation(
        invitationData: InvitationRequest,
        invitedBy: Types.ObjectId
    ): Promise<IUserInvitation> {
        try {
            const { email, role, customMessage } = invitationData;

            // Validate company domain if required
            const companyDomain = process.env.COMPANY_DOMAIN;
            if (companyDomain) {
                const emailDomain = email.split('@')[1];
                if (emailDomain !== companyDomain) {
                    throw new Error(`Email must be from company domain: @${companyDomain}`);
                }
            }

            // Check if user already exists
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                throw new Error('User with this email already exists');
            }

            // Check if there's already a pending invitation for this email
            const existingInvitation = await UserInvitation.findOne({
                email,
                status: 'pending'
            });

            if (existingInvitation && !existingInvitation.isExpired()) {
                throw new Error('A pending invitation already exists for this email');
            }

            // Cancel any existing pending invitations for this email
            if (existingInvitation) {
                existingInvitation.status = 'cancelled';
                existingInvitation.cancelledAt = new Date();
                existingInvitation.cancelledBy = invitedBy;
                await existingInvitation.save();
            }

            // Create new invitation
            const invitation = new UserInvitation({
                email,
                role,
                invitedBy
            });

            await invitation.save();

            // Send invitation email
            try {
                await this.sendInvitationEmail(invitation, customMessage);
            } catch (emailError) {
                logger.error('Failed to send invitation email', emailError);
                // Don't fail the invitation creation if email fails
            }

            // Log the invitation
            await AuditLog.logActivity(
                invitedBy,
                'SEND_USER_INVITATION',
                'UserInvitation',
                {
                    resourceId: invitation._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email,
                        role,
                        invitationId: invitation._id
                    }
                }
            );

            logger.info('User invitation sent successfully', {
                invitationId: invitation._id,
                email,
                role,
                invitedBy
            });

            return invitation;
        } catch (error) {
            logger.error('Failed to send user invitation', error);
            throw error;
        }
    }

    /**
     * Get all invitations with filtering and pagination
     */
    async getInvitations(
        filters: InvitationFilters = {},
        page: number = 1,
        limit: number = 10,
        sortBy: string = 'invitedAt',
        sortOrder: 'asc' | 'desc' = 'desc'
    ) {
        try {
            const query: any = {};

            // Apply filters
            if (filters.status) query.status = filters.status;
            if (filters.role) query.role = filters.role;
            if (filters.invitedBy) query.invitedBy = filters.invitedBy;

            if (filters.search) {
                query.$or = [
                    { email: { $regex: filters.search, $options: 'i' } }
                ];
            }

            if (filters.createdAfter || filters.createdBefore) {
                query.invitedAt = {};
                if (filters.createdAfter) query.invitedAt.$gte = filters.createdAfter;
                if (filters.createdBefore) query.invitedAt.$lte = filters.createdBefore;
            }

            const skip = (page - 1) * limit;
            const sortOptions: any = {};
            sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

            const [invitations, total] = await Promise.all([
                UserInvitation.find(query)
                    .populate('invitedBy', 'email role')
                    .populate('cancelledBy', 'email role')
                    .sort(sortOptions)
                    .skip(skip)
                    .limit(limit)
                    .lean(),
                UserInvitation.countDocuments(query)
            ]);

            return {
                invitations,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            };
        } catch (error) {
            logger.error('Failed to get invitations', error);
            throw new Error('Failed to retrieve invitations');
        }
    }

    /**
     * Accept an invitation and create user account
     */
    async acceptInvitation(
        token: string,
        password: string
    ): Promise<{ user: any; invitation: IUserInvitation }> {
        try {
            const invitation = await UserInvitation.findOne({
                token,
                status: 'pending'
            }).populate('invitedBy', 'email role');

            if (!invitation) {
                throw new Error('Invalid or expired invitation');
            }

            if (invitation.isExpired()) {
                invitation.status = 'expired';
                await invitation.save();
                throw new Error('Invitation has expired');
            }

            // Check if user already exists (race condition protection)
            const existingUser = await User.findOne({ email: invitation.email });
            if (existingUser) {
                invitation.status = 'cancelled';
                invitation.cancelledAt = new Date();
                await invitation.save();
                throw new Error('User with this email already exists');
            }

            // Create new user
            const newUser = new User({
                email: invitation.email,
                hashedPassword: password, // Will be hashed by pre-save middleware
                role: invitation.role,
                isActive: true,
                emailVerified: true // Auto-verify since they accepted invitation
            });

            await newUser.save();

            // Update invitation status
            invitation.status = 'accepted';
            invitation.acceptedAt = new Date();
            await invitation.save();

            // Log the acceptance
            await AuditLog.logActivity(
                newUser._id,
                'ACCEPT_USER_INVITATION',
                'UserInvitation',
                {
                    resourceId: invitation._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email: invitation.email,
                        role: invitation.role,
                        invitationId: invitation._id,
                        invitedBy: invitation.invitedBy
                    }
                }
            );

            logger.info('User invitation accepted successfully', {
                invitationId: invitation._id,
                userId: newUser._id,
                email: invitation.email,
                role: invitation.role
            });

            return { user: newUser, invitation };
        } catch (error) {
            logger.error('Failed to accept invitation', error);
            throw error;
        }
    }

    /**
     * Cancel an invitation
     */
    async cancelInvitation(
        invitationId: string,
        cancelledBy: Types.ObjectId
    ): Promise<IUserInvitation> {
        try {
            if (!Types.ObjectId.isValid(invitationId)) {
                throw new Error('Invalid invitation ID');
            }

            const invitation = await UserInvitation.findById(invitationId);
            if (!invitation) {
                throw new Error('Invitation not found');
            }

            if (invitation.status !== 'pending') {
                throw new Error('Only pending invitations can be cancelled');
            }

            invitation.status = 'cancelled';
            invitation.cancelledAt = new Date();
            invitation.cancelledBy = cancelledBy;
            await invitation.save();

            // Log the cancellation
            await AuditLog.logActivity(
                cancelledBy,
                'CANCEL_USER_INVITATION',
                'UserInvitation',
                {
                    resourceId: invitation._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email: invitation.email,
                        role: invitation.role,
                        invitationId: invitation._id
                    }
                }
            );

            logger.info('User invitation cancelled successfully', {
                invitationId: invitation._id,
                email: invitation.email,
                cancelledBy
            });

            return invitation;
        } catch (error) {
            logger.error('Failed to cancel invitation', error);
            throw error;
        }
    }

    /**
     * Resend an invitation
     */
    async resendInvitation(
        invitationId: string,
        resentBy: Types.ObjectId,
        customMessage?: string
    ): Promise<IUserInvitation> {
        try {
            if (!Types.ObjectId.isValid(invitationId)) {
                throw new Error('Invalid invitation ID');
            }

            const invitation = await UserInvitation.findById(invitationId);
            if (!invitation) {
                throw new Error('Invitation not found');
            }

            if (invitation.status !== 'pending') {
                throw new Error('Only pending invitations can be resent');
            }

            // Extend expiration date
            invitation.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            invitation.token = invitation.generateToken(); // Generate new token
            await invitation.save();

            // Send invitation email
            try {
                await this.sendInvitationEmail(invitation, customMessage);
            } catch (emailError) {
                logger.error('Failed to send resent invitation email', emailError);
            }

            // Log the resend
            await AuditLog.logActivity(
                resentBy,
                'RESEND_USER_INVITATION',
                'UserInvitation',
                {
                    resourceId: invitation._id,
                    ipAddress: 'system',
                    userAgent: 'system',
                    metadata: {
                        email: invitation.email,
                        role: invitation.role,
                        invitationId: invitation._id
                    }
                }
            );

            logger.info('User invitation resent successfully', {
                invitationId: invitation._id,
                email: invitation.email,
                resentBy
            });

            return invitation;
        } catch (error) {
            logger.error('Failed to resend invitation', error);
            throw error;
        }
    }

    /**
     * Get invitation statistics
     */
    async getInvitationStatistics() {
        try {
            const [
                totalInvitations,
                pendingInvitations,
                acceptedInvitations,
                expiredInvitations,
                cancelledInvitations,
                invitationsByRole,
                recentInvitations
            ] = await Promise.all([
                UserInvitation.countDocuments(),
                UserInvitation.countDocuments({ status: 'pending' }),
                UserInvitation.countDocuments({ status: 'accepted' }),
                UserInvitation.countDocuments({ status: 'expired' }),
                UserInvitation.countDocuments({ status: 'cancelled' }),
                UserInvitation.aggregate([
                    { $group: { _id: '$role', count: { $sum: 1 } } }
                ]),
                UserInvitation.find()
                    .populate('invitedBy', 'email role')
                    .sort({ invitedAt: -1 })
                    .limit(5)
                    .select('email role status invitedAt')
                    .lean()
            ]);

            const roleStats = invitationsByRole.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {} as Record<string, number>);

            return {
                totalInvitations,
                pendingInvitations,
                acceptedInvitations,
                expiredInvitations,
                cancelledInvitations,
                roleDistribution: {
                    super_admin: roleStats.super_admin || 0,
                    admin: roleStats.admin || 0,
                    developer: roleStats.developer || 0
                },
                recentInvitations
            };
        } catch (error) {
            logger.error('Failed to get invitation statistics', error);
            throw new Error('Failed to retrieve invitation statistics');
        }
    }

    /**
     * Clean up expired invitations
     */
    async cleanupExpiredInvitations(): Promise<number> {
        try {
            const result = await UserInvitation.updateMany(
                {
                    status: 'pending',
                    expiresAt: { $lt: new Date() }
                },
                {
                    status: 'expired'
                }
            );

            logger.info('Cleaned up expired invitations', {
                expiredCount: result.modifiedCount
            });

            return result.modifiedCount;
        } catch (error) {
            logger.error('Failed to cleanup expired invitations', error);
            throw error;
        }
    }

    /**
     * Send invitation email
     */
    private async sendInvitationEmail(
        invitation: IUserInvitation,
        customMessage?: string
    ): Promise<void> {
        try {
            const inviteUrl = `${process.env.FRONTEND_URL}/accept-invitation?token=${invitation.token}`;

            const emailContent = {
                to: invitation.email,
                subject: 'You\'re invited to join API Subscription Manager',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2>You're Invited!</h2>
                        <p>You have been invited to join the API Subscription Manager as a <strong>${invitation.role.replace('_', ' ')}</strong>.</p>
                        
                        ${customMessage ? `<p><em>${customMessage}</em></p>` : ''}
                        
                        <p>Click the button below to accept your invitation and create your account:</p>
                        
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="${inviteUrl}" 
                               style="background-color: #007bff; color: white; padding: 12px 24px; 
                                      text-decoration: none; border-radius: 5px; display: inline-block;">
                                Accept Invitation
                            </a>
                        </div>
                        
                        <p>Or copy and paste this link into your browser:</p>
                        <p style="word-break: break-all; color: #666;">${inviteUrl}</p>
                        
                        <p><strong>Note:</strong> This invitation will expire on ${invitation.expiresAt.toLocaleDateString()}.</p>
                        
                        <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
                        <p style="color: #666; font-size: 12px;">
                            If you didn't expect this invitation, you can safely ignore this email.
                        </p>
                    </div>
                `
            };

            await EmailService.sendEmail(emailContent);
        } catch (error) {
            logger.error('Failed to send invitation email', error);
            throw error;
        }
    }
}

export const userInvitationService = new UserInvitationService();