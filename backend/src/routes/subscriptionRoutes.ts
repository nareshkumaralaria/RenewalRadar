import { Router } from 'express';
import { SubscriptionController } from '../controllers/subscriptionController';
import { authenticate } from '../middleware/auth';
import { sanitizeRequest } from '../middleware/validation';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// All subscription routes require authentication
router.use(authenticate);

// POST /api/subscriptions - Create new API subscription
router.post('/', SubscriptionController.createSubscription);

// GET /api/subscriptions - Get all API subscriptions with filtering and pagination
router.get('/', SubscriptionController.getSubscriptions);

// GET /api/subscriptions/:id - Get single API subscription by ID
router.get('/:id', SubscriptionController.getSubscriptionById);

// PUT /api/subscriptions/:id - Update API subscription
router.put('/:id', SubscriptionController.updateSubscription);

// DELETE /api/subscriptions/:id - Delete API subscription (Admin and Super Admin only)
router.delete('/:id', SubscriptionController.deleteSubscription);

// GET /api/subscriptions/:id/key - Get decrypted API key (with proper authorization)
router.get('/:id/key', SubscriptionController.getDecryptedApiKey);

// PUT /api/subscriptions/:id/key - Update API key and secrets (Admin and Super Admin only)
router.put('/:id/key', SubscriptionController.updateApiKey);

// POST /api/subscriptions/:id/key/rotate - Rotate API key (Admin and Super Admin only)
router.post('/:id/key/rotate', SubscriptionController.rotateApiKey);

// GET /api/subscriptions/:id/key/logs - Get API key access logs (Admin and Super Admin only)
router.get('/:id/key/logs', SubscriptionController.getApiKeyLogs);

// GET /api/subscriptions/:id/history - Get renewal history for a subscription
router.get('/:id/history', SubscriptionController.getSubscriptionHistory);

// POST /api/subscriptions/:id/renewal - Add a renewal record
router.post('/:id/renewal', SubscriptionController.addRenewal);

// POST /api/subscriptions/:id/renew - Renew a subscription (add renewal and update expiry)
router.post('/:id/renew', SubscriptionController.renewSubscription);

// GET /api/subscriptions/status/summary - Get subscription status summary
router.get('/status/summary', SubscriptionController.getStatusSummary);

// GET /api/subscriptions/status/expiring - Get expiring subscriptions
router.get('/status/expiring', SubscriptionController.getExpiringSubscriptions);

// POST /api/subscriptions/status/update - Manually trigger status update (Admin only)
router.post('/status/update', SubscriptionController.updateAllStatuses);

// GET /api/subscriptions/search/options - Get filter options for search UI
router.get('/search/options', SubscriptionController.getFilterOptions);

// GET /api/subscriptions/search/suggestions - Get search suggestions
router.get('/search/suggestions', SubscriptionController.getSearchSuggestions);

// POST /api/subscriptions/search/advanced - Advanced search with complex filters
router.post('/search/advanced', SubscriptionController.advancedSearch);

export default router;