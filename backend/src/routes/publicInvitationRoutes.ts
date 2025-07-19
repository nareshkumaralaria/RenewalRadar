import { Router } from 'express';
import { userInvitationService } from '../services/userInvitationService';
import { UserInvitation } from '../models/UserInvitation';
import { logger } from '../utils/logger';

const router = Router();

/**
 * Accept an invitation (public endpoint)
 */
router.post('/accept', async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                success: false,
                message: 'Token and password are required'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long'
            });
        }

        const result = await userInvitationService.acceptInvitation(token, password);

        return res.status(201).json({
            success: true,
            data: {
                user: result.user,
                invitation: result.invitation
            },
            message: 'Invitation accepted successfully. You can now log in.'
        });
    } catch (error) {
        logger.error('Error accepting invitation:', error);
        return res.status(400).json({
            success: false,
            message: 'Failed to accept invitation',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

/**
 * Validate invitation token (public endpoint)
 */
router.get('/validate/:token', async (req, res) => {
    try {
        const { token } = req.params;

        if (!token) {
            return res.status(400).json({
                success: false,
                message: 'Token is required'
            });
        }

        const invitation = await UserInvitation.findOne({
            token,
            status: 'pending'
        }).populate('invitedBy', 'email role');

        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: 'Invalid invitation token'
            });
        }

        if (invitation.isExpired()) {
            invitation.status = 'expired';
            await invitation.save();

            return res.status(400).json({
                success: false,
                message: 'Invitation has expired'
            });
        }

        return res.json({
            success: true,
            data: {
                invitation: {
                    email: invitation.email,
                    role: invitation.role,
                    invitedBy: invitation.invitedBy,
                    expiresAt: invitation.expiresAt
                }
            }
        });
    } catch (error) {
        logger.error('Error validating invitation:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to validate invitation',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});

export default router;