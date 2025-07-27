import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User, IUser } from '../models/User';
import { JWTService } from '../utils/jwt';
import { logger } from '../utils/logger';

export interface RegisterRequest {
    email: string;
    password: string;
    role?: 'admin' | 'developer';
}

export interface LoginRequest {
    email: string;
    password: string;
}

export class AuthController {
    /**
     * Register a new user
     */
    static async register(req: Request<{}, {}, RegisterRequest>, res: Response): Promise<void> {
        try {
            const { email, password, role = 'developer' } = req.body;

            // Validate required fields
            if (!email || !password) {
                res.status(400).json({
                    success: false,
                    message: 'Email and password are required'
                });
                return;
            }

            // Validate company domain (unless super admin is creating the user)
            const companyDomain = process.env.COMPANY_DOMAIN || 'company.com';
            const emailDomain = email.split('@')[1];

            if (emailDomain !== companyDomain) {
                // Check if request is from super admin (for manual approval)
                const authHeader = req.headers.authorization;
                if (authHeader) {
                    try {
                        const token = JWTService.extractTokenFromHeader(authHeader);
                        if (token) {
                            const decoded = JWTService.verifyToken(token);
                            if (decoded.role !== 'super_admin') {
                                res.status(403).json({
                                    success: false,
                                    message: `Only ${companyDomain} email addresses are allowed`
                                });
                                return;
                            }
                        }
                    } catch (error) {
                        res.status(403).json({
                            success: false,
                            message: `Only ${companyDomain} email addresses are allowed`
                        });
                        return;
                    }
                } else {
                    res.status(403).json({
                        success: false,
                        message: `Only ${companyDomain} email addresses are allowed`
                    });
                    return;
                }
            }

            // Check if user already exists
            const existingUser = await User.findOne({ email: email.toLowerCase() });
            if (existingUser) {
                res.status(409).json({
                    success: false,
                    message: 'User with this email already exists'
                });
                return;
            }

            // Validate role
            if (role && !['admin', 'developer'].includes(role)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid role specified'
                });
                return;
            }

            // Create new user
            const newUser = new User({
                email: email.toLowerCase(),
                hashedPassword: password, // Will be hashed by pre-save middleware
                role: role,
                emailVerified: true // Auto-verify for company domain emails
            });

            await newUser.save();

            // Generate tokens
            const accessToken = JWTService.generateToken(newUser);
            const refreshToken = JWTService.generateRefreshToken(newUser);

            logger.info(`New user registered: ${email} with role: ${role}`);

            res.status(201).json({
                success: true,
                message: 'User registered successfully',
                data: {
                    user: {
                        id: newUser._id,
                        email: newUser.email,
                        role: newUser.role,
                        isActive: newUser.isActive,
                        emailVerified: newUser.emailVerified,
                        createdAt: newUser.createdAt
                    },
                    accessToken,
                    refreshToken
                }
            });

        } catch (error) {
            logger.error('Registration error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during registration'
            });
        }
    }

    /**
     * Login user
     */
    static async login(req: Request<{}, {}, LoginRequest>, res: Response): Promise<void> {
        try {
            const { email, password } = req.body;

            // Validate required fields
            if (!email || !password) {
                res.status(400).json({
                    success: false,
                    message: 'Email and password are required'
                });
                return;
            }

            // Find user by email
            const user = await User.findOne({
                email: email.toLowerCase(),
                isActive: true
            });

            if (!user) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid email or password'
                });
                return;
            }

            // Verify password
            const isPasswordValid = await user.comparePassword(password);
            if (!isPasswordValid) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid email or password'
                });
                return;
            }

            // Update last login
            user.lastLogin = new Date();
            await user.save();

            // Generate tokens
            const accessToken = JWTService.generateToken(user);
            const refreshToken = JWTService.generateRefreshToken(user);

            logger.info(`User logged in: ${email}`);

            res.status(200).json({
                success: true,
                message: 'Login successful',
                data: {
                    user: {
                        id: user._id,
                        email: user.email,
                        role: user.role,
                        isActive: user.isActive,
                        emailVerified: user.emailVerified,
                        lastLogin: user.lastLogin
                    },
                    accessToken,
                    refreshToken
                }
            });

        } catch (error) {
            logger.error('Login error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error during login'
            });
        }
    }

    /**
     * Refresh access token
     */
    static async refreshToken(req: Request, res: Response): Promise<void> {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                res.status(400).json({
                    success: false,
                    message: 'Refresh token is required'
                });
                return;
            }

            // Verify refresh token
            const decoded = JWTService.verifyRefreshToken(refreshToken);

            // Find user
            const user = await User.findById(decoded.userId);
            if (!user || !user.isActive) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid refresh token'
                });
                return;
            }

            // Generate new access token
            const newAccessToken = JWTService.generateToken(user);

            res.status(200).json({
                success: true,
                message: 'Token refreshed successfully',
                data: {
                    accessToken: newAccessToken
                }
            });

        } catch (error) {
            logger.error('Token refresh error:', error);
            res.status(401).json({
                success: false,
                message: 'Invalid refresh token'
            });
        }
    }

    /**
     * Verify token and get user info
     */
    static async verifyToken(req: Request, res: Response): Promise<void> {
        try {
            const authHeader = req.headers.authorization;
            const token = JWTService.extractTokenFromHeader(authHeader);

            if (!token) {
                res.status(401).json({
                    success: false,
                    message: 'No token provided'
                });
                return;
            }

            const decoded = JWTService.verifyToken(token);
            const user = await User.findById(decoded.userId);

            if (!user || !user.isActive) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid token'
                });
                return;
            }

            res.status(200).json({
                success: true,
                message: 'Token is valid',
                data: {
                    user: {
                        id: user._id,
                        email: user.email,
                        role: user.role,
                        isActive: user.isActive,
                        emailVerified: user.emailVerified
                    }
                }
            });

        } catch (error) {
            res.status(401).json({
                success: false,
                message: 'Invalid token'
            });
        }
    }

    /**
     * Logout user (client-side token removal)
     */
    static async logout(req: Request, res: Response): Promise<void> {
        res.status(200).json({
            success: true,
            message: 'Logout successful'
        });
    }

    /**
     * Change user password
     */
    static async changePassword(req: Request, res: Response): Promise<void> {
        try {
            const { currentPassword, newPassword } = req.body;
            const userId = req.user?._id;

            if (!userId) {
                res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
                return;
            }

            // Validate required fields
            if (!currentPassword || !newPassword) {
                res.status(400).json({
                    success: false,
                    message: 'Current password and new password are required'
                });
                return;
            }

            // Get user
            const user = await User.findById(userId);
            if (!user) {
                res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
                return;
            }

            // Verify current password
            const isCurrentPasswordValid = await user.comparePassword(currentPassword);
            if (!isCurrentPasswordValid) {
                res.status(400).json({
                    success: false,
                    message: 'Current password is incorrect'
                });
                return;
            }

            // Hash and update password
            const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
            const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
            user.hashedPassword = hashedPassword;
            await user.save();

            logger.info(`Password changed for user: ${user.email}`);

            res.status(200).json({
                success: true,
                message: 'Password changed successfully'
            });

        } catch (error) {
            logger.error('Change password error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    /**
     * Reset password with token
     */
    static async resetPassword(req: Request, res: Response): Promise<void> {
        try {
            const { token, newPassword } = req.body;

            // Validate required fields
            if (!token || !newPassword) {
                res.status(400).json({
                    success: false,
                    message: 'Reset token and new password are required'
                });
                return;
            }

            // For now, this is a placeholder implementation
            // In a real implementation, you would:
            // 1. Verify the reset token
            // 2. Find the user associated with the token
            // 3. Update their password
            // 4. Invalidate the reset token

            res.status(501).json({
                success: false,
                message: 'Password reset functionality not yet implemented'
            });

        } catch (error) {
            logger.error('Reset password error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}