import jwt from 'jsonwebtoken';
import { IUser } from '../models/User';

export interface JWTPayload {
    userId: string;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    iat?: number;
    exp?: number;
}

export class JWTService {
    private static readonly JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';
    private static readonly JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

    /**
     * Generate JWT token for user
     */
    static generateToken(user: IUser): string {
        const payload: JWTPayload = {
            userId: user._id.toString(),
            email: user.email,
            role: user.role
        };

        return jwt.sign(payload, this.JWT_SECRET, {
            expiresIn: this.JWT_EXPIRES_IN,
            issuer: 'api-subscription-manager',
            audience: 'api-subscription-manager-users'
        } as jwt.SignOptions);
    }

    /**
     * Verify and decode JWT token
     */
    static verifyToken(token: string): JWTPayload {
        try {
            const decoded = jwt.verify(token, this.JWT_SECRET, {
                issuer: 'api-subscription-manager',
                audience: 'api-subscription-manager-users'
            }) as JWTPayload;

            return decoded;
        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                throw new Error('Token has expired');
            } else if (error instanceof jwt.JsonWebTokenError) {
                throw new Error('Invalid token');
            } else {
                throw new Error('Token verification failed');
            }
        }
    }

    /**
     * Generate refresh token (longer expiry)
     */
    static generateRefreshToken(user: IUser): string {
        const payload: JWTPayload = {
            userId: user._id.toString(),
            email: user.email,
            role: user.role
        };

        return jwt.sign(payload, this.JWT_SECRET, {
            expiresIn: '30d',
            issuer: 'api-subscription-manager',
            audience: 'api-subscription-manager-refresh'
        });
    }

    /**
     * Verify refresh token
     */
    static verifyRefreshToken(token: string): JWTPayload {
        try {
            const decoded = jwt.verify(token, this.JWT_SECRET, {
                issuer: 'api-subscription-manager',
                audience: 'api-subscription-manager-refresh'
            }) as JWTPayload;

            return decoded;
        } catch (error) {
            throw new Error('Invalid refresh token');
        }
    }

    /**
     * Extract token from Authorization header
     */
    static extractTokenFromHeader(authHeader: string | undefined): string | null {
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return null;
        }
        return authHeader.substring(7);
    }
}