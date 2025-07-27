#!/usr/bin/env node

/**
 * Database Migration Script for API Subscription Manager
 * This script handles database initialization and migrations
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const readline = require('readline');
require('dotenv').config({ path: '../backend/.env' });

// Database connection
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return conn;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        process.exit(1);
    }
};

// User Schema (simplified for migration)
const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },
    password: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['super_admin', 'admin', 'developer'],
        default: 'developer'
    },
    isActive: {
        type: Boolean,
        default: true
    },
    emailVerified: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastLogin: {
        type: Date
    }
});

const User = mongoose.model('User', userSchema);

// API Subscription Schema (simplified for migration)
const apiSubscriptionSchema = new mongoose.Schema({
    apiName: {
        type: String,
        required: true
    },
    provider: {
        type: String,
        required: true
    },
    encryptedApiKey: {
        type: String,
        required: true
    },
    subscriptionPlan: String,
    expiryDate: {
        type: Date,
        required: true
    },
    autoRenew: {
        type: Boolean,
        default: false
    },
    monthlyPrice: Number,
    yearlyPrice: Number,
    currentStatus: {
        type: String,
        enum: ['active', 'expired', 'expiring_soon'],
        default: 'active'
    },
    linkedProjects: [String],
    renewalHistory: [{
        renewalDate: Date,
        cost: Number,
        renewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        notes: String
    }],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

const APISubscription = mongoose.model('APISubscription', apiSubscriptionSchema);

// Audit Log Schema (simplified for migration)
const auditLogSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    action: {
        type: String,
        required: true
    },
    resourceType: {
        type: String,
        required: true
    },
    resourceId: {
        type: mongoose.Schema.Types.ObjectId
    },
    changes: {
        type: mongoose.Schema.Types.Mixed
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    ipAddress: String,
    userAgent: String
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

// Create database indexes
const createIndexes = async () => {
    console.log('Creating database indexes...');

    try {
        // User indexes
        await User.collection.createIndex({ email: 1 }, { unique: true });
        await User.collection.createIndex({ role: 1 });
        await User.collection.createIndex({ createdAt: -1 });

        // API Subscription indexes
        await APISubscription.collection.createIndex({ provider: 1 });
        await APISubscription.collection.createIndex({ expiryDate: 1 });
        await APISubscription.collection.createIndex({ currentStatus: 1 });
        await APISubscription.collection.createIndex({ createdBy: 1 });
        await APISubscription.collection.createIndex({ apiName: 1, provider: 1 });
        await APISubscription.collection.createIndex({ createdAt: -1 });

        // Audit Log indexes
        await AuditLog.collection.createIndex({ timestamp: -1 });
        await AuditLog.collection.createIndex({ userId: 1 });
        await AuditLog.collection.createIndex({ resourceType: 1 });
        await AuditLog.collection.createIndex({ action: 1 });

        console.log('✓ Database indexes created successfully');
    } catch (error) {
        console.error('Error creating indexes:', error.message);
        throw error;
    }
};

// Create initial admin user
const createAdminUser = async () => {
    console.log('\n=== Creating Initial Admin User ===');

    // Check if any users exist
    const userCount = await User.countDocuments();
    if (userCount > 0) {
        console.log('Users already exist in the database. Skipping admin user creation.');
        return;
    }

    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const question = (prompt) => {
        return new Promise((resolve) => {
            rl.question(prompt, resolve);
        });
    };

    try {
        console.log('No users found. Creating initial admin user...');

        const email = await question('Enter admin email: ');
        if (!email || !email.includes('@')) {
            throw new Error('Invalid email address');
        }

        const password = await question('Enter admin password (min 8 characters): ');
        if (!password || password.length < 8) {
            throw new Error('Password must be at least 8 characters long');
        }

        const confirmPassword = await question('Confirm password: ');
        if (password !== confirmPassword) {
            throw new Error('Passwords do not match');
        }

        // Hash password
        const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Create admin user
        const adminUser = new User({
            email: email.toLowerCase(),
            password: hashedPassword,
            role: 'super_admin',
            isActive: true,
            emailVerified: true
        });

        await adminUser.save();

        console.log('✓ Admin user created successfully');
        console.log(`Email: ${email}`);
        console.log(`Role: super_admin`);

    } catch (error) {
        console.error('Error creating admin user:', error.message);
        throw error;
    } finally {
        rl.close();
    }
};

// Run database migrations
const runMigrations = async () => {
    console.log('Running database migrations...');

    try {
        // Add any future migration logic here
        console.log('✓ Database migrations completed');
    } catch (error) {
        console.error('Error running migrations:', error.message);
        throw error;
    }
};

// Verify database setup
const verifySetup = async () => {
    console.log('\n=== Verifying Database Setup ===');

    try {
        // Check collections
        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log(`✓ Found ${collections.length} collections`);

        // Check indexes
        const userIndexes = await User.collection.getIndexes();
        const subscriptionIndexes = await APISubscription.collection.getIndexes();
        const auditIndexes = await AuditLog.collection.getIndexes();

        console.log(`✓ User collection has ${Object.keys(userIndexes).length} indexes`);
        console.log(`✓ API Subscription collection has ${Object.keys(subscriptionIndexes).length} indexes`);
        console.log(`✓ Audit Log collection has ${Object.keys(auditIndexes).length} indexes`);

        // Check admin user
        const adminCount = await User.countDocuments({ role: 'super_admin' });
        console.log(`✓ Found ${adminCount} admin user(s)`);

        console.log('\n✓ Database setup verification completed successfully');

    } catch (error) {
        console.error('Error verifying setup:', error.message);
        throw error;
    }
};

// Main migration function
const main = async () => {
    console.log('=== API Subscription Manager Database Migration ===\n');

    try {
        // Connect to database
        await connectDB();

        // Create indexes
        await createIndexes();

        // Run migrations
        await runMigrations();

        // Create admin user if needed
        await createAdminUser();

        // Verify setup
        await verifySetup();

        console.log('\n🎉 Database migration completed successfully!');

    } catch (error) {
        console.error('\n❌ Migration failed:', error.message);
        process.exit(1);
    } finally {
        await mongoose.connection.close();
        console.log('\nDatabase connection closed.');
    }
};

// Handle command line arguments
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
    console.log(`
API Subscription Manager Database Migration Script

Usage: node migrate-database.js [OPTIONS]

Options:
  --help, -h          Show this help message
  --indexes-only      Only create indexes, skip user creation
  --verify-only       Only verify setup, don't make changes

Environment Variables:
  MONGODB_URI         MongoDB connection string (required)
  BCRYPT_ROUNDS       Number of bcrypt rounds (default: 12)

Examples:
  node migrate-database.js                    # Full migration
  node migrate-database.js --indexes-only     # Create indexes only
  node migrate-database.js --verify-only      # Verify setup only
`);
    process.exit(0);
}

if (args.includes('--indexes-only')) {
    // Only create indexes
    (async () => {
        try {
            await connectDB();
            await createIndexes();
            await verifySetup();
            console.log('\n✓ Index creation completed');
        } catch (error) {
            console.error('Error:', error.message);
            process.exit(1);
        } finally {
            await mongoose.connection.close();
        }
    })();
} else if (args.includes('--verify-only')) {
    // Only verify setup
    (async () => {
        try {
            await connectDB();
            await verifySetup();
        } catch (error) {
            console.error('Error:', error.message);
            process.exit(1);
        } finally {
            await mongoose.connection.close();
        }
    })();
} else {
    // Run full migration
    main();
}

// Handle process termination
process.on('SIGINT', async () => {
    console.log('\n\nReceived SIGINT. Closing database connection...');
    await mongoose.connection.close();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n\nReceived SIGTERM. Closing database connection...');
    await mongoose.connection.close();
    process.exit(0);
});