import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { authLimiter, strictLimiter } from '../middleware/rateLimiting';
import { validateRegistration, validateLogin, sanitizeRequest } from '../middleware/validation';
import { authenticate } from '../middleware/auth';

const router = Router();

// Apply sanitization to all routes
router.use(sanitizeRequest);

// POST /api/auth/register - Register new user
router.post('/register',
    strictLimiter,
    validateRegistration,
    AuthController.register
);

// POST /api/auth/login - Login user
router.post('/login',
    authLimiter,
    validateLogin,
    AuthController.login
);

// POST /api/auth/refresh - Refresh access token
router.post('/refresh',
    authLimiter,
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

export default router;