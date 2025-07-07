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

export default router;