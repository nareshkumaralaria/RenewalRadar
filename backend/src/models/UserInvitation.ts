import mongoose, { Document, Schema, Types } from 'mongoose';
import crypto from 'crypto';

export interface IUserInvitation extends Document {
    _id: Types.ObjectId;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    invitedBy: Types.ObjectId;
    invitedAt: Date;
    expiresAt: Date;
    status: 'pending' | 'accepted' | 'expired' | 'cancelled';
    token: string;
    acceptedAt?: Date;
    cancelledAt?: Date;
    cancelledBy?: Types.ObjectId;
    generateToken(): string;
    isExpired(): boolean;
}

const userInvitationSchema = new Schema<IUserInvitation>({
    email: {
        type: String,
        required: [true, 'Email is required'],
        lowercase: true,
        trim: true,
        validate: {
            validator: function (email: string) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                return emailRegex.test(email);
            },
            message: 'Please provide a valid email address'
        }
    },
    role: {
        type: String,
        enum: ['super_admin', 'admin', 'developer'],
        required: [true, 'Role is required']
    },
    invitedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Inviter is required']
    },
    invitedAt: {
        type: Date,
        default: Date.now
    },
    expiresAt: {
        type: Date,
        required: true,
        default: function () {
            // Default expiration: 7 days from now
            return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        }
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'expired', 'cancelled'],
        default: 'pending'
    },
    token: {
        type: String,
        required: true,
        unique: true
    },
    acceptedAt: {
        type: Date
    },
    cancelledAt: {
        type: Date
    },
    cancelledBy: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true,
    toJSON: {
        transform: function (doc, ret: any) {
            delete ret.__v;
            return ret;
        }
    }
});

// Indexes for efficient queries (email and token already have unique indexes)
userInvitationSchema.index({ status: 1 });
userInvitationSchema.index({ expiresAt: 1 });
userInvitationSchema.index({ invitedBy: 1 });

// Pre-save middleware to generate token
userInvitationSchema.pre('save', function (next) {
    if (!this.token) {
        this.token = this.generateToken();
    }
    next();
});

// Instance method to generate secure token
userInvitationSchema.methods.generateToken = function (): string {
    return crypto.randomBytes(32).toString('hex');
};

// Instance method to check if invitation is expired
userInvitationSchema.methods.isExpired = function (): boolean {
    return new Date() > this.expiresAt || this.status === 'expired';
};

// Static method to clean up expired invitations
userInvitationSchema.statics.cleanupExpired = async function () {
    const now = new Date();
    const result = await this.updateMany(
        {
            status: 'pending',
            expiresAt: { $lt: now }
        },
        {
            status: 'expired'
        }
    );
    return result.modifiedCount;
};

// Static method to validate company domain
userInvitationSchema.statics.validateCompanyDomain = function (email: string): boolean {
    const companyDomain = process.env.COMPANY_DOMAIN;
    if (!companyDomain) return true; // If no domain restriction, allow all

    const emailDomain = email.split('@')[1];
    return emailDomain === companyDomain;
};

export const UserInvitation = mongoose.model<IUserInvitation>('UserInvitation', userInvitationSchema);