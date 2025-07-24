import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { authenticateToken, authorizeRoles } from '../../src/middleware/auth';
import { User } from '../../src/models/User';

// Mock the User model
jest.mock('../../src/models/User');
const MockedUser = User as jest.Mocked<typeof User>;

describe('Authentication Middleware', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;

    beforeEach(() => {
        mockRequest = {
            headers: {},
            user: undefined
        };
        mockResponse = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        nextFunction = jest.fn();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('authenticateToken', () => {
        it('should authenticate valid token', async () => {
            const testUser = {
                _id: 'user123',
                email: 'test@example.com',
                role: 'developer',
                isActive: true
            };

            const token = jwt.sign(
                { userId: testUser._id, email: testUser.email, role: testUser.role },
                process.env.JWT_SECRET!,
                { expiresIn: '1h' }
            );

            mockRequest.headers = {
                authorization: `Bearer ${token}`
            };

            MockedUser.findById = jest.fn().mockResolvedValue(testUser);

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockRequest.user).toEqual(testUser);
            expect(nextFunction).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should reject request without authorization header', async () => {
            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Access token required'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request with invalid token format', async () => {
            mockRequest.headers = {
                authorization: 'InvalidTokenFormat'
            };

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Invalid token format'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request with expired token', async () => {
            const expiredToken = jwt.sign(
                { userId: 'user123', email: 'test@example.com', role: 'developer' },
                process.env.JWT_SECRET!,
                { expiresIn: '-1h' } // Expired token
            );

            mockRequest.headers = {
                authorization: `Bearer ${expiredToken}`
            };

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Token expired'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request with invalid token', async () => {
            mockRequest.headers = {
                authorization: 'Bearer invalid.token.here'
            };

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Invalid token'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request when user not found', async () => {
            const token = jwt.sign(
                { userId: 'nonexistent', email: 'test@example.com', role: 'developer' },
                process.env.JWT_SECRET!,
                { expiresIn: '1h' }
            );

            mockRequest.headers = {
                authorization: `Bearer ${token}`
            };

            MockedUser.findById = jest.fn().mockResolvedValue(null);

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'User not found'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request when user is inactive', async () => {
            const testUser = {
                _id: 'user123',
                email: 'test@example.com',
                role: 'developer',
                isActive: false
            };

            const token = jwt.sign(
                { userId: testUser._id, email: testUser.email, role: testUser.role },
                process.env.JWT_SECRET!,
                { expiresIn: '1h' }
            );

            mockRequest.headers = {
                authorization: `Bearer ${token}`
            };

            MockedUser.findById = jest.fn().mockResolvedValue(testUser);

            await authenticateToken(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'User account is inactive'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });
    });

    describe('authorizeRoles', () => {
        it('should authorize user with correct role', () => {
            mockRequest.user = {
                _id: 'user123',
                email: 'admin@example.com',
                role: 'admin',
                isActive: true
            };

            const middleware = authorizeRoles(['admin', 'super_admin']);
            middleware(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(nextFunction).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should reject user with insufficient role', () => {
            mockRequest.user = {
                _id: 'user123',
                email: 'dev@example.com',
                role: 'developer',
                isActive: true
            };

            const middleware = authorizeRoles(['admin', 'super_admin']);
            middleware(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(403);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Insufficient permissions'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should reject request without user', () => {
            mockRequest.user = undefined;

            const middleware = authorizeRoles(['admin']);
            middleware(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(mockResponse.status).toHaveBeenCalledWith(401);
            expect(mockResponse.json).toHaveBeenCalledWith({
                success: false,
                message: 'Authentication required'
            });
            expect(nextFunction).not.toHaveBeenCalled();
        });

        it('should authorize super_admin for all roles', () => {
            mockRequest.user = {
                _id: 'user123',
                email: 'superadmin@example.com',
                role: 'super_admin',
                isActive: true
            };

            const middleware = authorizeRoles(['developer']);
            middleware(mockRequest as Request, mockResponse as Response, nextFunction);

            expect(nextFunction).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });
    });
});