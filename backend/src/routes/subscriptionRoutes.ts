import { Router } from 'express';
import { SubscriptionController } from '../controllers/subscriptionController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { sanitizeRequest } from '../middleware/validation';
import { validateInput } from '../middleware/security';
import { subscriptionValidation } from '../middleware/validationSchemas';
import { EnhancedSecurityMiddleware } from '../middleware/enhancedSecurity';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// All subscription routes require authentication
router.use(authenticate);

// Apply admin action monitoring
router.use(EnhancedSecurityMiddleware.adminActionMonitor);

// POST /api/subscriptions - Create new API subscription
router.post('/',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 10 }), // 10 creations per minute
    validateInput(subscriptionValidation.createSubscription),
    SubscriptionController.createSubscription
);

// GET /api/subscriptions - Get all API subscriptions with filtering and pagination
router.get('/',
    validateInput(subscriptionValidation.searchSubscriptions),
    SubscriptionController.getSubscriptions
);

// GET /api/subscriptions/:id - Get single API subscription by ID
router.get('/:id',
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.getSubscriptionById
);

// PUT /api/subscriptions/:id - Update API subscription
router.put('/:id',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 20 }), // 20 updates per minute
    validateInput(subscriptionValidation.updateSubscription),
    SubscriptionController.updateSubscription
);

// DELETE /api/subscriptions/:id - Delete API subscription (Admin and Super Admin only)
router.delete('/:id',
    requireAdmin,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 5 }), // 5 deletions per minute
    validateInput(subscriptionValidation.deleteSubscription),
    SubscriptionController.deleteSubscription
);

// GET /api/subscriptions/:id/key - Get decrypted API key (with proper authorization)
router.get('/:id/key',
    requireAdmin,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 5 }), // 5 key accesses per minute
    validateInput(subscriptionValidation.getSubscription),
    EnhancedSecurityMiddleware.dataExportMonitor,
    SubscriptionController.getDecryptedApiKey
);

// PUT /api/subscriptions/:id/key - Update API key and secrets (Admin and Super Admin only)
router.put('/:id/key',
    requireAdmin,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 3 }), // 3 key updates per minute
    validateInput(subscriptionValidation.updateSubscription),
    SubscriptionController.updateApiKey
);

// POST /api/subscriptions/:id/key/rotate - Rotate API key (Admin and Super Admin only)
router.post('/:id/key/rotate',
    requireAdmin,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 2 }), // 2 rotations per minute
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.rotateApiKey
);

// GET /api/subscriptions/:id/key/logs - Get API key access logs (Admin and Super Admin only)
router.get('/:id/key/logs',
    requireAdmin,
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.getApiKeyLogs
);

// GET /api/subscriptions/:id/history - Get renewal history for a subscription
router.get('/:id/history',
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.getSubscriptionHistory
);

// POST /api/subscriptions/:id/renewal - Add a renewal record
router.post('/:id/renewal',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 10 }), // 10 renewals per minute
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.addRenewal
);

// POST /api/subscriptions/:id/renew - Renew a subscription (add renewal and update expiry)
router.post('/:id/renew',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 10 }), // 10 renewals per minute
    validateInput(subscriptionValidation.getSubscription),
    SubscriptionController.renewSubscription
);

// GET /api/subscriptions/status/summary - Get subscription status summary
router.get('/status/summary', SubscriptionController.getStatusSummary);

// GET /api/subscriptions/status/expiring - Get expiring subscriptions
router.get('/status/expiring', SubscriptionController.getExpiringSubscriptions);

// POST /api/subscriptions/status/update - Manually trigger status update (Admin only)
router.post('/status/update',
    requireAdmin,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 1000, max: 1 }), // 1 status update per minute
    SubscriptionController.updateAllStatuses
);

// GET /api/subscriptions/search/options - Get filter options for search UI
router.get('/search/options', SubscriptionController.getFilterOptions);

// GET /api/subscriptions/search/suggestions - Get search suggestions
router.get('/search/suggestions',
    validateInput(subscriptionValidation.searchSubscriptions),
    SubscriptionController.getSearchSuggestions
);

// POST /api/subscriptions/search/advanced - Advanced search with complex filters
router.post('/search/advanced',
    validateInput(subscriptionValidation.searchSubscriptions),
    SubscriptionController.advancedSearch
);

export default router;