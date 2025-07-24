import request from 'supertest';
import express from 'express';
import { APISubscription } from '../../src/models/APISubscription';
import { User } from '../../src/models/User';
import { generateToken } from '../../src/utils/jwt';
import subscriptionRoutes from '../../src/routes/subscriptionRoutes';

// Mock the models
jest.mock('../../src/models/APISubscription');
jest.mock('../../src/models/User');

const MockedAPISubscription = APISubscription as jest.Mocked<typeof APISubscription>;
const MockedUser = User as jest.Mocked<typeof User>;

describe('Subscription Controller', () => {
    let app: express.Application;
    let authToken: string;
    let testUser: any;

    beforeEach(() => {
        app = express();
        app.use(express.json());
        app.use('/api/subscriptions', subscriptionRoutes);

        testUser = {
            _id: 'user123',
            email: 'test@example.com',
            role: 'developer',
            isActive: true
        };

        authToken = generateToken(testUser);

        // Mock User.findById for authentication
        MockedUser.findById = jest.fn().mockResolvedValue(testUser);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /api/subscriptions', () => {
        it('should create a new subscription successfully', async () => {
            const subscriptionData = {
                apiName: 'OpenAI API',
                provider: 'OpenAI',
                subscriptionPlan: 'Pro',
                apiKey: 'test-api-key',
                renewalDate: '2024-12-31',
                monthlyCost: 500.00,
                linkedProjects: ['project1', 'project2'],
                notes: 'Test subscription'
            };

            const createdSubscription = {
                _id: 'sub123',
                ...subscriptionData,
                userId: testUser._id,
                status: 'active',
                createdAt: new Date(),
                updatedAt: new Date()
            };

            MockedAPISubscription.prototype.save = jest.fn().mockResolvedValue(createdSubscription);

            const response = await request(app)
                .post('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .send(subscriptionData);

            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.data.subscription.apiName).toBe(subscriptionData.apiName);
            expect(response.body.data.subscription.userId).toBe(testUser._id);
        });

        it('should return 400 for invalid subscription data', async () => {
            const invalidData = {
                apiName: '', // Empty required field
                provider: 'OpenAI'
                // Missing other required fields
            };

            const response = await request(app)
                .post('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .send(invalidData);

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('validation');
        });

        it('should return 401 without authentication', async () => {
            const subscriptionData = {
                apiName: 'Test API',
                provider: 'Test Provider'
            };

            const response = await request(app)
                .post('/api/subscriptions')
                .send(subscriptionData);

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });

        it('should encrypt sensitive data', async () => {
            const subscriptionData = {
                apiName: 'Secure API',
                provider: 'Secure Provider',
                apiKey: 'sensitive-api-key',
                subscriptionPlan: 'Pro',
                renewalDate: '2024-12-31',
                monthlyCost: 100.00
            };

            MockedAPISubscription.prototype.save = jest.fn().mockImplementation(function () {
                expect(this.apiKey).not.toBe('sensitive-api-key'); // Should be encrypted
                return Promise.resolve({ ...this, _id: 'sub123' });
            });

            const response = await request(app)
                .post('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .send(subscriptionData);

            expect(response.status).toBe(201);
            expect(MockedAPISubscription.prototype.save).toHaveBeenCalled();
        });
    });

    describe('GET /api/subscriptions', () => {
        it('should get user subscriptions with pagination', async () => {
            const mockSubscriptions = [
                {
                    _id: 'sub1',
                    apiName: 'API 1',
                    provider: 'Provider 1',
                    userId: testUser._id,
                    status: 'active'
                },
                {
                    _id: 'sub2',
                    apiName: 'API 2',
                    provider: 'Provider 2',
                    userId: testUser._id,
                    status: 'expired'
                }
            ];

            MockedAPISubscription.find = jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({
                    limit: jest.fn().mockReturnValue({
                        skip: jest.fn().mockResolvedValue(mockSubscriptions)
                    })
                })
            });

            MockedAPISubscription.countDocuments = jest.fn().mockResolvedValue(2);

            const response = await request(app)
                .get('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .query({ page: 1, limit: 10 });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.subscriptions).toHaveLength(2);
            expect(response.body.data.pagination.total).toBe(2);
        });

        it('should filter subscriptions by status', async () => {
            const activeSubscriptions = [
                {
                    _id: 'sub1',
                    apiName: 'Active API',
                    status: 'active',
                    userId: testUser._id
                }
            ];

            MockedAPISubscription.find = jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({
                    limit: jest.fn().mockReturnValue({
                        skip: jest.fn().mockResolvedValue(activeSubscriptions)
                    })
                })
            });

            MockedAPISubscription.countDocuments = jest.fn().mockResolvedValue(1);

            const response = await request(app)
                .get('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .query({ status: 'active' });

            expect(response.status).toBe(200);
            expect(MockedAPISubscription.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: testUser._id,
                    status: 'active'
                })
            );
        });

        it('should search subscriptions by API name', async () => {
            const searchResults = [
                {
                    _id: 'sub1',
                    apiName: 'OpenAI API',
                    userId: testUser._id
                }
            ];

            MockedAPISubscription.find = jest.fn().mockReturnValue({
                sort: jest.fn().mockReturnValue({
                    limit: jest.fn().mockReturnValue({
                        skip: jest.fn().mockResolvedValue(searchResults)
                    })
                })
            });

            MockedAPISubscription.countDocuments = jest.fn().mockResolvedValue(1);

            const response = await request(app)
                .get('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .query({ search: 'OpenAI' });

            expect(response.status).toBe(200);
            expect(MockedAPISubscription.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: testUser._id,
                    $or: expect.arrayContaining([
                        { apiName: expect.objectContaining({ $regex: 'OpenAI', $options: 'i' }) }
                    ])
                })
            );
        });
    });

    describe('GET /api/subscriptions/:id', () => {
        it('should get subscription by ID', async () => {
            const mockSubscription = {
                _id: 'sub123',
                apiName: 'Test API',
                provider: 'Test Provider',
                userId: testUser._id,
                status: 'active'
            };

            MockedAPISubscription.findOne = jest.fn().mockResolvedValue(mockSubscription);

            const response = await request(app)
                .get('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.subscription._id).toBe('sub123');
            expect(MockedAPISubscription.findOne).toHaveBeenCalledWith({
                _id: 'sub123',
                userId: testUser._id
            });
        });

        it('should return 404 for non-existent subscription', async () => {
            MockedAPISubscription.findOne = jest.fn().mockResolvedValue(null);

            const response = await request(app)
                .get('/api/subscriptions/nonexistent')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Subscription not found');
        });

        it('should not allow access to other users subscriptions', async () => {
            const otherUserSubscription = {
                _id: 'sub123',
                apiName: 'Other User API',
                userId: 'other-user-id'
            };

            MockedAPISubscription.findOne = jest.fn().mockResolvedValue(null);

            const response = await request(app)
                .get('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(404);
            expect(MockedAPISubscription.findOne).toHaveBeenCalledWith({
                _id: 'sub123',
                userId: testUser._id // Should only look for current user's subscriptions
            });
        });
    });

    describe('PUT /api/subscriptions/:id', () => {
        it('should update subscription successfully', async () => {
            const updateData = {
                subscriptionPlan: 'Enterprise',
                monthlyCost: 1000.00,
                notes: 'Updated notes'
            };

            const existingSubscription = {
                _id: 'sub123',
                apiName: 'Test API',
                userId: testUser._id,
                subscriptionPlan: 'Pro',
                monthlyCost: 500.00
            };

            const updatedSubscription = {
                ...existingSubscription,
                ...updateData,
                updatedAt: new Date()
            };

            MockedAPISubscription.findOneAndUpdate = jest.fn().mockResolvedValue(updatedSubscription);

            const response = await request(app)
                .put('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`)
                .send(updateData);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.subscription.subscriptionPlan).toBe('Enterprise');
            expect(response.body.data.subscription.monthlyCost).toBe(1000.00);
        });

        it('should return 404 when updating non-existent subscription', async () => {
            MockedAPISubscription.findOneAndUpdate = jest.fn().mockResolvedValue(null);

            const response = await request(app)
                .put('/api/subscriptions/nonexistent')
                .set('Authorization', `Bearer ${authToken}`)
                .send({ notes: 'Updated notes' });

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });

        it('should validate update data', async () => {
            const invalidUpdateData = {
                monthlyCost: -100, // Invalid negative cost
                renewalDate: 'invalid-date'
            };

            const response = await request(app)
                .put('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`)
                .send(invalidUpdateData);

            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });

    describe('DELETE /api/subscriptions/:id', () => {
        it('should delete subscription successfully', async () => {
            const mockSubscription = {
                _id: 'sub123',
                apiName: 'Test API',
                userId: testUser._id
            };

            MockedAPISubscription.findOneAndDelete = jest.fn().mockResolvedValue(mockSubscription);

            const response = await request(app)
                .delete('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Subscription deleted successfully');
            expect(MockedAPISubscription.findOneAndDelete).toHaveBeenCalledWith({
                _id: 'sub123',
                userId: testUser._id
            });
        });

        it('should return 404 when deleting non-existent subscription', async () => {
            MockedAPISubscription.findOneAndDelete = jest.fn().mockResolvedValue(null);

            const response = await request(app)
                .delete('/api/subscriptions/nonexistent')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
        });

        it('should only allow users to delete their own subscriptions', async () => {
            MockedAPISubscription.findOneAndDelete = jest.fn().mockResolvedValue(null);

            const response = await request(app)
                .delete('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`);

            expect(MockedAPISubscription.findOneAndDelete).toHaveBeenCalledWith({
                _id: 'sub123',
                userId: testUser._id // Should only delete current user's subscriptions
            });
        });
    });

    describe('Authorization and Security', () => {
        it('should require authentication for all endpoints', async () => {
            const endpoints = [
                { method: 'get', path: '/api/subscriptions' },
                { method: 'post', path: '/api/subscriptions' },
                { method: 'get', path: '/api/subscriptions/sub123' },
                { method: 'put', path: '/api/subscriptions/sub123' },
                { method: 'delete', path: '/api/subscriptions/sub123' }
            ];

            for (const endpoint of endpoints) {
                const response = await request(app)[endpoint.method](endpoint.path);
                expect(response.status).toBe(401);
            }
        });

        it('should handle expired tokens', async () => {
            const expiredToken = 'expired.jwt.token';

            const response = await request(app)
                .get('/api/subscriptions')
                .set('Authorization', `Bearer ${expiredToken}`);

            expect(response.status).toBe(401);
        });

        it('should sanitize sensitive data in responses', async () => {
            const mockSubscription = {
                _id: 'sub123',
                apiName: 'Test API',
                apiKey: 'encrypted-api-key',
                userId: testUser._id
            };

            MockedAPISubscription.findOne = jest.fn().mockResolvedValue(mockSubscription);

            const response = await request(app)
                .get('/api/subscriptions/sub123')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            // API key should be masked or excluded from response
            expect(response.body.data.subscription.apiKey).not.toBe('encrypted-api-key');
        });
    });

    describe('Error Handling', () => {
        it('should handle database errors gracefully', async () => {
            MockedAPISubscription.find = jest.fn().mockRejectedValue(new Error('Database connection failed'));

            const response = await request(app)
                .get('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(500);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('error');
        });

        it('should handle malformed request data', async () => {
            const response = await request(app)
                .post('/api/subscriptions')
                .set('Authorization', `Bearer ${authToken}`)
                .send('invalid json');

            expect(response.status).toBe(400);
        });

        it('should handle concurrent operations safely', async () => {
            const subscriptionData = {
                apiName: 'Concurrent API',
                provider: 'Test Provider',
                subscriptionPlan: 'Pro',
                renewalDate: '2024-12-31',
                monthlyCost: 100.00
            };

            MockedAPISubscription.prototype.save = jest.fn().mockResolvedValue({
                _id: 'sub123',
                ...subscriptionData
            });

            const promises = Array.from({ length: 5 }, () =>
                request(app)
                    .post('/api/subscriptions')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send(subscriptionData)
            );

            const responses = await Promise.all(promises);

            responses.forEach(response => {
                expect(response.status).toBe(201);
            });
        });
    });
});