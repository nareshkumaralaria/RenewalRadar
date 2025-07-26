// MongoDB initialization script for Docker container
// This script runs when the MongoDB container starts for the first time

// Switch to the application database
db = db.getSiblingDB('api_subscription_manager');

// Create application user with appropriate permissions
db.createUser({
    user: 'app_user',
    pwd: 'app_password_change_in_production',
    roles: [
        {
            role: 'readWrite',
            db: 'api_subscription_manager'
        }
    ]
});

// Create collections with validation schemas
db.createCollection('users', {
    validator: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['email', 'hashedPassword', 'role', 'isActive'],
            properties: {
                email: {
                    bsonType: 'string',
                    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
                    description: 'must be a valid email address'
                },
                hashedPassword: {
                    bsonType: 'string',
                    minLength: 60,
                    description: 'must be a bcrypt hashed password'
                },
                role: {
                    bsonType: 'string',
                    enum: ['super_admin', 'admin', 'developer'],
                    description: 'must be a valid user role'
                },
                isActive: {
                    bsonType: 'bool',
                    description: 'must be a boolean'
                },
                firstName: {
                    bsonType: 'string',
                    maxLength: 50,
                    description: 'must be a string with max length 50'
                },
                lastName: {
                    bsonType: 'string',
                    maxLength: 50,
                    description: 'must be a string with max length 50'
                },
                emailVerified: {
                    bsonType: 'bool',
                    description: 'must be a boolean'
                },
                createdAt: {
                    bsonType: 'date',
                    description: 'must be a date'
                },
                updatedAt: {
                    bsonType: 'date',
                    description: 'must be a date'
                },
                lastLogin: {
                    bsonType: ['date', 'null'],
                    description: 'must be a date or null'
                }
            }
        }
    }
});

db.createCollection('apisubscriptions', {
    validator: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['apiName', 'provider', 'encryptedApiKey', 'expiryDate', 'createdBy'],
            properties: {
                apiName: {
                    bsonType: 'string',
                    minLength: 1,
                    maxLength: 100,
                    description: 'must be a string between 1 and 100 characters'
                },
                provider: {
                    bsonType: 'string',
                    minLength: 1,
                    maxLength: 50,
                    description: 'must be a string between 1 and 50 characters'
                },
                encryptedApiKey: {
                    bsonType: 'string',
                    description: 'must be an encrypted string'
                },
                subscriptionPlan: {
                    bsonType: 'string',
                    maxLength: 50,
                    description: 'must be a string with max length 50'
                },
                expiryDate: {
                    bsonType: 'date',
                    description: 'must be a date'
                },
                autoRenew: {
                    bsonType: 'bool',
                    description: 'must be a boolean'
                },
                monthlyPrice: {
                    bsonType: ['double', 'null'],
                    minimum: 0,
                    description: 'must be a positive number or null'
                },
                yearlyPrice: {
                    bsonType: ['double', 'null'],
                    minimum: 0,
                    description: 'must be a positive number or null'
                },
                currentStatus: {
                    bsonType: 'string',
                    enum: ['active', 'expired', 'expiring_soon'],
                    description: 'must be a valid status'
                },
                linkedProjects: {
                    bsonType: 'array',
                    items: {
                        bsonType: 'string'
                    },
                    description: 'must be an array of strings'
                },
                createdBy: {
                    bsonType: 'objectId',
                    description: 'must be a valid ObjectId'
                },
                createdAt: {
                    bsonType: 'date',
                    description: 'must be a date'
                },
                updatedAt: {
                    bsonType: 'date',
                    description: 'must be a date'
                }
            }
        }
    }
});

db.createCollection('auditlogs', {
    validator: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['action', 'timestamp', 'ipAddress'],
            properties: {
                userId: {
                    bsonType: ['objectId', 'null'],
                    description: 'must be a valid ObjectId or null'
                },
                action: {
                    bsonType: 'string',
                    minLength: 1,
                    maxLength: 100,
                    description: 'must be a string between 1 and 100 characters'
                },
                resourceType: {
                    bsonType: ['string', 'null'],
                    maxLength: 50,
                    description: 'must be a string with max length 50 or null'
                },
                resourceId: {
                    bsonType: ['objectId', 'null'],
                    description: 'must be a valid ObjectId or null'
                },
                changes: {
                    bsonType: ['object', 'null'],
                    description: 'must be an object or null'
                },
                timestamp: {
                    bsonType: 'date',
                    description: 'must be a date'
                },
                ipAddress: {
                    bsonType: 'string',
                    maxLength: 45,
                    description: 'must be a valid IP address'
                },
                userAgent: {
                    bsonType: ['string', 'null'],
                    maxLength: 500,
                    description: 'must be a string with max length 500 or null'
                }
            }
        }
    }
});

// Create indexes for better performance
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ role: 1 });
db.users.createIndex({ isActive: 1 });
db.users.createIndex({ createdAt: 1 });

db.apisubscriptions.createIndex({ createdBy: 1 });
db.apisubscriptions.createIndex({ provider: 1 });
db.apisubscriptions.createIndex({ expiryDate: 1 });
db.apisubscriptions.createIndex({ currentStatus: 1 });
db.apisubscriptions.createIndex({ apiName: 'text', provider: 'text' });
db.apisubscriptions.createIndex({ createdAt: 1 });

db.auditlogs.createIndex({ userId: 1 });
db.auditlogs.createIndex({ action: 1 });
db.auditlogs.createIndex({ timestamp: -1 });
db.auditlogs.createIndex({ resourceType: 1, resourceId: 1 });
db.auditlogs.createIndex({ ipAddress: 1 });

// Create TTL index for audit logs (optional - remove old logs after 1 year)
db.auditlogs.createIndex({ timestamp: 1 }, { expireAfterSeconds: 31536000 });

print('Database initialization completed successfully');
print('Collections created: users, apisubscriptions, auditlogs');
print('Indexes created for optimal performance');
print('Application user created with readWrite permissions');