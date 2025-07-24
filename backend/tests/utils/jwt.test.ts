import { generateToken, verifyToken, generateRefreshToken } from '../../src/utils/jwt';
import jwt from 'jsonwebtoken';

describe('JWT Utilities', () => {
    const mockUser = {
        _id: 'user123',
        email: 'test@example.com',
        role: 'developer' as const
    };

    describe('generateToken', () => {
        it('should generate a valid JWT token', () => {
            const token = generateToken(mockUser);

            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
        });

        it('should include correct payload in token', () => {
            const token = generateToken(mockUser);
            const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

            expect(decoded.userId).toBe(mockUser._id);
            expect(decoded.email).toBe(mockUser.email);
            expect(decoded.role).toBe(mockUser.role);
            expect(decoded.iat).toBeDefined();
            expect(decoded.exp).toBeDefined();
        });

        it('should generate tokens with correct expiration', () => {
            const token = generateToken(mockUser);
            const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

            const now = Math.floor(Date.now() / 1000);
            const expectedExp = now + (24 * 60 * 60); // 24 hours

            expect(decoded.exp).toBeGreaterThan(now);
            expect(decoded.exp).toBeLessThanOrEqual(expectedExp + 10); // Allow 10 second tolerance
        });

        it('should generate different tokens for same user', () => {
            const token1 = generateToken(mockUser);
            const token2 = generateToken(mockUser);

            expect(token1).not.toBe(token2);

            // Both should be valid
            const decoded1 = jwt.verify(token1, process.env.JWT_SECRET!) as any;
            const decoded2 = jwt.verify(token2, process.env.JWT_SECRET!) as any;

            expect(decoded1.userId).toBe(mockUser._id);
            expect(decoded2.userId).toBe(mockUser._id);
        });

        it('should handle different user roles', () => {
            const adminUser = { ...mockUser, role: 'admin' as const };
            const superAdminUser = { ...mockUser, role: 'super_admin' as const };

            const adminToken = generateToken(adminUser);
            const superAdminToken = generateToken(superAdminUser);

            const decodedAdmin = jwt.verify(adminToken, process.env.JWT_SECRET!) as any;
            const decodedSuperAdmin = jwt.verify(superAdminToken, process.env.JWT_SECRET!) as any;

            expect(decodedAdmin.role).toBe('admin');
            expect(decodedSuperAdmin.role).toBe('super_admin');
        });
    });

    describe('verifyToken', () => {
        it('should verify valid token', () => {
            const token = generateToken(mockUser);
            const decoded = verifyToken(token);

            expect(decoded).toBeDefined();
            expect(decoded.userId).toBe(mockUser._id);
            expect(decoded.email).toBe(mockUser.email);
            expect(decoded.role).toBe(mockUser.role);
        });

        it('should throw error for invalid token', () => {
            expect(() => verifyToken('invalid.token.here')).toThrow();
        });

        it('should throw error for expired token', () => {
            const expiredToken = jwt.sign(
                { userId: mockUser._id, email: mockUser.email, role: mockUser.role },
                process.env.JWT_SECRET!,
                { expiresIn: '-1h' }
            );

            expect(() => verifyToken(expiredToken)).toThrow();
        });

        it('should throw error for token with wrong secret', () => {
            const tokenWithWrongSecret = jwt.sign(
                { userId: mockUser._id, email: mockUser.email, role: mockUser.role },
                'wrong-secret',
                { expiresIn: '1h' }
            );

            expect(() => verifyToken(tokenWithWrongSecret)).toThrow();
        });

        it('should throw error for malformed token', () => {
            expect(() => verifyToken('not-a-jwt-token')).toThrow();
            expect(() => verifyToken('')).toThrow();
            expect(() => verifyToken('header.payload')).toThrow(); // Missing signature
        });

        it('should handle token without required fields', () => {
            const incompleteToken = jwt.sign(
                { userId: mockUser._id }, // Missing email and role
                process.env.JWT_SECRET!,
                { expiresIn: '1h' }
            );

            const decoded = verifyToken(incompleteToken);
            expect(decoded.userId).toBe(mockUser._id);
            expect(decoded.email).toBeUndefined();
            expect(decoded.role).toBeUndefined();
        });
    });

    describe('generateRefreshToken', () => {
        it('should generate a valid refresh token', () => {
            const refreshToken = generateRefreshToken(mockUser._id);

            expect(refreshToken).toBeDefined();
            expect(typeof refreshToken).toBe('string');
            expect(refreshToken.split('.')).toHaveLength(3);
        });

        it('should include correct payload in refresh token', () => {
            const refreshToken = generateRefreshToken(mockUser._id);
            const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET!) as any;

            expect(decoded.userId).toBe(mockUser._id);
            expect(decoded.type).toBe('refresh');
            expect(decoded.iat).toBeDefined();
            expect(decoded.exp).toBeDefined();
        });

        it('should generate refresh tokens with longer expiration', () => {
            const refreshToken = generateRefreshToken(mockUser._id);
            const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET!) as any;

            const now = Math.floor(Date.now() / 1000);
            const expectedExp = now + (7 * 24 * 60 * 60); // 7 days

            expect(decoded.exp).toBeGreaterThan(now + (24 * 60 * 60)); // More than 1 day
            expect(decoded.exp).toBeLessThanOrEqual(expectedExp + 10); // Allow 10 second tolerance
        });

        it('should generate different refresh tokens for same user', () => {
            const token1 = generateRefreshToken(mockUser._id);
            const token2 = generateRefreshToken(mockUser._id);

            expect(token1).not.toBe(token2);

            // Both should be valid
            const decoded1 = jwt.verify(token1, process.env.JWT_SECRET!) as any;
            const decoded2 = jwt.verify(token2, process.env.JWT_SECRET!) as any;

            expect(decoded1.userId).toBe(mockUser._id);
            expect(decoded2.userId).toBe(mockUser._id);
            expect(decoded1.type).toBe('refresh');
            expect(decoded2.type).toBe('refresh');
        });
    });

    describe('Token Security', () => {
        it('should use secure signing algorithm', () => {
            const token = generateToken(mockUser);
            const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64').toString());

            expect(header.alg).toBe('HS256');
            expect(header.typ).toBe('JWT');
        });

        it('should not include sensitive information in payload', () => {
            const userWithSensitiveData = {
                ...mockUser,
                password: 'secretPassword',
                apiKey: 'secret-api-key'
            };

            const token = generateToken(userWithSensitiveData);
            const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());

            expect(payload.password).toBeUndefined();
            expect(payload.apiKey).toBeUndefined();
            expect(payload.userId).toBeDefined();
            expect(payload.email).toBeDefined();
            expect(payload.role).toBeDefined();
        });

        it('should handle concurrent token generation', async () => {
            const promises = Array.from({ length: 100 }, () =>
                Promise.resolve(generateToken(mockUser))
            );

            const tokens = await Promise.all(promises);
            const uniqueTokens = new Set(tokens);

            expect(uniqueTokens.size).toBe(100); // All tokens should be unique

            // All tokens should be valid
            tokens.forEach(token => {
                const decoded = verifyToken(token);
                expect(decoded.userId).toBe(mockUser._id);
            });
        });

        it('should handle edge cases in user data', () => {
            const edgeCaseUsers = [
                { _id: '', email: '', role: 'developer' as const },
                { _id: 'very-long-id-'.repeat(100), email: 'test@example.com', role: 'admin' as const },
                { _id: 'user123', email: 'email-with-special-chars+test@example.com', role: 'super_admin' as const }
            ];

            edgeCaseUsers.forEach(user => {
                const token = generateToken(user);
                const decoded = verifyToken(token);

                expect(decoded.userId).toBe(user._id);
                expect(decoded.email).toBe(user.email);
                expect(decoded.role).toBe(user.role);
            });
        });
    });
});