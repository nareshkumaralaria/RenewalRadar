import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { authLimiter, strictLimiter } from '../middleware/rateLimiting';
import { validateRegistration, validateLogin, sanitizeRequest } from '../middleware/validation';
import { authenticate } from '../middleware/auth';
import { validateInput } from '../middleware/security';
import { authValidation } from '../middleware/validationSchemas';
import { EnhancedSecurityMiddleware } from '../middleware/enhancedSecurity';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// Apply login attempt monitoring to auth routes
router.use(EnhancedSecurityMiddleware.loginAttemptMonitor);

// POST /api/auth/register - Register new user
router.post('/register',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 60 * 1000, max: 3 }), // 3 registrations per hour
    validateInput(authValidation.register),
    AuthController.register
);

// POST /api/auth/login - Login user
router.post('/login',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 15 * 60 * 1000, max: 5 }), // 5 attempts per 15 minutes
    validateInput(authValidation.login),
    AuthController.login
);

// POST /api/auth/refresh - Refresh access token
router.post('/refresh',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 5 * 60 * 1000, max: 10 }), // 10 refreshes per 5 minutes
    AuthController.refreshToken
);

// GET /api/auth/verify - Verify token and get user info
router.get('/verify',
    authenticate,
    AuthController.verifyToken
);

// POST /api/auth/logout - Logout user
router.post('/logout',
    authenticate,
    AuthController.logout
);

// POST /api/auth/change-password - Change user password
router.post('/change-password',
    authenticate,
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 60 * 1000, max: 3 }), // 3 password changes per hour
    validateInput(authValidation.changePassword),
    AuthController.changePassword
);

// POST /api/auth/reset-password - Reset password with token
router.post('/reset-password',
    EnhancedSecurityMiddleware.createEnhancedRateLimit({ windowMs: 60 * 60 * 1000, max: 3 }), // 3 resets per hour
    validateInput(authValidation.resetPassword),
    AuthController.resetPassword
);

export default router;