import { Router } from 'express';
import { AuditController } from '../controllers/auditController';
import { authenticate } from '../middleware/auth';
import { sanitizeRequest } from '../middleware/validation';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// All audit routes require authentication
router.use(authenticate);

// GET /api/audit/logs - Get audit logs
router.get('/logs', AuditController.getAuditLogs);

// GET /api/audit/user/:userId - Get user activity history
router.get('/user/:userId', AuditController.getUserActivity);

// GET /api/audit/resource/:resourceType/:resourceId - Get resource activity history
router.get('/resource/:resourceType/:resourceId', AuditController.getResourceActivity);

// GET /api/audit/security - Get security events
router.get('/security', AuditController.getSecurityEvents);

// GET /api/audit/stats - Get activity statistics
router.get('/stats', AuditController.getActivityStats);

// GET /api/audit/export - Export audit logs
router.get('/export', AuditController.exportAuditLogs);

export default router;