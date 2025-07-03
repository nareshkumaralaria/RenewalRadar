import { Request, Response, NextFunction } from 'express';
import { JWTService } from '../utils/jwt';
import { User, IUser } from '../models/User';
import { logger } from '../utils/logger';

// Extend Request interface to include user
declare global {
    namespace Express {
        interface Request {
            user?: IUser;
        }
    }
}

export interface AuthenticatedRequest extends Request {
    user: IUser;
}

/**
 * Authentication middleware - verifies JWT token and attaches user to request
 */
export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;
        const token = JWTService.extractTokenFromHeader(authHeader);

        if (!token) {
            res.status(401).json({
                success: false,
                message: 'Access token is required'
            });
            return;
        }

        // Verify token
        const decoded = JWTService.verifyToken(token);

        // Find user in database
        const user = await User.findById(decoded.userId);
        if (!user || !user.isActive) {
            res.status(401).json({
                success: false,
                message: 'Invalid or expired token'
            });
            return;
        }

        // Attach user to request
        req.user = user;
        next();

    } catch (error) {
        logger.error('Authentication error:', error);
        res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
};

/**
 * Role-based authorization middleware factory
 * @param allowedRoles - Array of roles that can access the route
 */
export const authorize = (allowedRoles: Array<'super_admin' | 'admin' | 'developer'>) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
        try {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
                return;
            }

            if (!allowedRoles.includes(req.user.role)) {
                logger.warn(`Access denied for user ${req.user.email} with role ${req.user.role} to route requiring roles: ${allowedRoles.join(', ')}`);
                res.status(403).json({
                    success: false,
                    message: 'Insufficient permissions to access this resource'
                });
                return;
            }

            next();
        } catch (error) {
            logger.error('Authorization error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during authorization'
            });
        }
    };
};

/**
 * Super Admin only middleware
 */
export const requireSuperAdmin = authorize(['super_admin']);

/**
 * Admin and Super Admin middleware
 */
export const requireAdmin = authorize(['super_admin', 'admin']);

/**
 * All authenticated users middleware (any role)
 */
export const requireAuth = authenticate;

/**
 * Optional authentication middleware - doesn't fail if no token provided
 * Useful for routes that have different behavior for authenticated vs anonymous users
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;
        const token = JWTService.extractTokenFromHeader(authHeader);

        if (token) {
            try {
                const decoded = JWTService.verifyToken(token);
                const user = await User.findById(decoded.userId);

                if (user && user.isActive) {
                    req.user = user;
                }
            } catch (error) {
                // Silently ignore token errors for optional auth
                logger.debug('Optional auth token error:', error);
            }
        }

        next();
    } catch (error) {
        logger.error('Optional authentication error:', error);
        next(); // Continue even if there's an error
    }
};