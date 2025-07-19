import { Router } from 'express';
import { userManagementController } from '../controllers/userManagementController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Apply authentication to all user management routes
router.use(authenticate);

// All user management routes are restricted to Super Admins only
const superAdminOnly = authorize(['super_admin']);

// Get all users with filtering and pagination
router.get('/',
    superAdminOnly,
    userManagementController.getUsers.bind(userManagementController)
);

// Get user statistics for dashboard
router.get('/statistics',
    superAdminOnly,
    userManagementController.getUserStatistics.bind(userManagementController)
);

// Get a single user by ID
router.get('/:userId',
    superAdminOnly,
    userManagementController.getUserById.bind(userManagementController)
);

// Get user activity and monitoring data
router.get('/:userId/activity',
    superAdminOnly,
    userManagementController.getUserActivity.bind(userManagementController)
);

// Create a new user
router.post('/',
    superAdminOnly,
    userManagementController.createUser.bind(userManagementController)
);

// Update user information
router.put('/:userId',
    superAdminOnly,
    userManagementController.updateUser.bind(userManagementController)
);

// Change user role specifically
router.patch('/:userId/role',
    superAdminOnly,
    userManagementController.changeUserRole.bind(userManagementController)
);

// Toggle user active status
router.patch('/:userId/toggle-status',
    superAdminOnly,
    userManagementController.toggleUserStatus.bind(userManagementController)
);

// Bulk update users
router.patch('/bulk-update',
    superAdminOnly,
    userManagementController.bulkUpdateUsers.bind(userManagementController)
);

// Delete/deactivate user
router.delete('/:userId',
    superAdminOnly,
    userManagementController.deleteUser.bind(userManagementController)
);

// ===== USER INVITATION ROUTES =====

// Get all invitations with filtering and pagination
router.get('/invitations',
    superAdminOnly,
    userManagementController.getInvitations.bind(userManagementController)
);

// Get invitation statistics
router.get('/invitations/statistics',
    superAdminOnly,
    userManagementController.getInvitationStatistics.bind(userManagementController)
);

// Send user invitation
router.post('/invitations',
    superAdminOnly,
    userManagementController.sendInvitation.bind(userManagementController)
);

// Cancel an invitation
router.patch('/invitations/:invitationId/cancel',
    superAdminOnly,
    userManagementController.cancelInvitation.bind(userManagementController)
);

// Resend an invitation
router.patch('/invitations/:invitationId/resend',
    superAdminOnly,
    userManagementController.resendInvitation.bind(userManagementController)
);

export default router;