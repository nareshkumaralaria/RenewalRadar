import mongoose, { Document, Schema, Types } from 'mongoose';
import { encryptionPlugin, createEncryptedField } from '../utils/mongooseEncryption';

// Renewal record interface
export interface IRenewalRecord {
    renewalDate: Date;
    cost: number;
    renewedBy: Types.ObjectId;
    notes?: string;
}

// API Subscription interface
export interface IAPISubscription extends Document {
    _id: Types.ObjectId;
    apiName: string;
    provider: string;
    encryptedApiKey: string; // Field-level encrypted
    encryptedSecrets?: string; // Additional encrypted secrets
    subscriptionPlan: string;
    expiryDate: Date;
    autoRenew: boolean;
    monthlyPrice?: number;
    yearlyPrice?: number;
    currentStatus: 'active' | 'expired' | 'expiring_soon';
    linkedProjects: string[];
    renewalHistory: IRenewalRecord[];
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;

    // Instance methods
    decryptField(fieldName: string): string | null;
    decryptFields(): Record<string, string>;
    updateStatus(): void;
    addRenewal(cost: number, renewedBy: Types.ObjectId, notes?: string): void;
    isExpiringSoon(days?: number): boolean;
    getTotalCost(): number;
}

// Renewal record schema
const renewalRecordSchema = new Schema<IRenewalRecord>({
    renewalDate: {
        type: Date,
        required: [true, 'Renewal date is required'],
        default: Date.now
    },
    cost: {
        type: Number,
        required: [true, 'Renewal cost is required'],
        min: [0, 'Cost cannot be negative']
    },
    renewedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Renewed by user is required']
    },
    notes: {
        type: String,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    }
}, {
    _id: false // Don't create separate _id for subdocuments
});

// API Subscription schema
const apiSubscriptionSchema = new Schema<IAPISubscription>({
    apiName: {
        type: String,
        required: [true, 'API name is required'],
        trim: true,
        maxlength: [100, 'API name cannot exceed 100 characters'],
        index: true
    },
    provider: {
        type: String,
        required: [true, 'Provider is required'],
        trim: true,
        maxlength: [100, 'Provider name cannot exceed 100 characters'],
        index: true
    },
    encryptedApiKey: createEncryptedField(true),
    encryptedSecrets: createEncryptedField(false),
    subscriptionPlan: {
        type: String,
        required: [true, 'Subscription plan is required'],
        trim: true,
        maxlength: [100, 'Subscription plan cannot exceed 100 characters']
    },
    expiryDate: {
        type: Date,
        required: [true, 'Expiry date is required'],
        index: true,
        validate: {
            validator: function (date: Date) {
                return date > new Date();
            },
            message: 'Expiry date must be in the future'
        }
    },
    autoRenew: {
        type: Boolean,
        default: false,
        index: true
    },
    monthlyPrice: {
        type: Number,
        min: [0, 'Monthly price cannot be negative'],
        validate: {
            validator: function (this: IAPISubscription, price: number) {
                return price !== undefined || this.yearlyPrice !== undefined;
            },
            message: 'Either monthly price or yearly price must be specified'
        }
    },
    yearlyPrice: {
        type: Number,
        min: [0, 'Yearly price cannot be negative']
    },
    currentStatus: {
        type: String,
        enum: {
            values: ['active', 'expired', 'expiring_soon'],
            message: 'Status must be active, expired, or expiring_soon'
        },
        default: 'active',
        index: true
    },
    linkedProjects: [{
        type: String,
        trim: true,
        maxlength: [100, 'Project name cannot exceed 100 characters']
    }],
    renewalHistory: [renewalRecordSchema],
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Created by user is required'],
        index: true
    }
}, {
    timestamps: true,
    toJSON: {
        transform: function (_doc, ret: any) {
            // Don't expose encrypted fields in JSON output
            delete ret.encryptedApiKey;
            delete ret.encryptedSecrets;
            delete ret.__v;
            return ret;
        }
    }
});

// Apply encryption plugin for sensitive fields
apiSubscriptionSchema.plugin(encryptionPlugin, {
    fields: ['encryptedApiKey', 'encryptedSecrets']
});

// Indexes for efficient querying
apiSubscriptionSchema.index({ apiName: 1, provider: 1 });
apiSubscriptionSchema.index({ expiryDate: 1, currentStatus: 1 });
apiSubscriptionSchema.index({ createdBy: 1, currentStatus: 1 });
apiSubscriptionSchema.index({ provider: 1, currentStatus: 1 });
apiSubscriptionSchema.index({ linkedProjects: 1 });

// Instance method to update subscription status based on expiry date
apiSubscriptionSchema.methods.updateStatus = function (): void {
    const now = new Date();
    const expiryDate = new Date(this.expiryDate);
    const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (daysUntilExpiry < 0) {
        this.currentStatus = 'expired';
    } else if (daysUntilExpiry <= 7) { // Default 7 days warning
        this.currentStatus = 'expiring_soon';
    } else {
        this.currentStatus = 'active';
    }
};

// Instance method to add renewal record
apiSubscriptionSchema.methods.addRenewal = function (cost: number, renewedBy: Types.ObjectId, notes?: string): void {
    this.renewalHistory.push({
        renewalDate: new Date(),
        cost,
        renewedBy,
        notes
    });
};

// Instance method to check if subscription is expiring soon
apiSubscriptionSchema.methods.isExpiringSoon = function (days: number = 7): boolean {
    const now = new Date();
    const expiryDate = new Date(this.expiryDate);
    const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return daysUntilExpiry <= days && daysUntilExpiry >= 0;
};

// Instance method to calculate total cost from renewal history
apiSubscriptionSchema.methods.getTotalCost = function (): number {
    return this.renewalHistory.reduce((total: number, renewal: IRenewalRecord) => {
        return total + renewal.cost;
    }, 0);
};

// Static method to find expiring subscriptions
apiSubscriptionSchema.statics.findExpiring = function (days: number = 7) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);

    return this.find({
        expiryDate: { $lte: futureDate },
        currentStatus: { $in: ['active', 'expiring_soon'] }
    });
};

// Static method to find by provider
apiSubscriptionSchema.statics.findByProvider = function (provider: string) {
    return this.find({ provider: new RegExp(provider, 'i') });
};

// Static method to get cost analytics
apiSubscriptionSchema.statics.getCostAnalytics = async function () {
    const pipeline = [
        {
            $unwind: '$renewalHistory'
        },
        {
            $group: {
                _id: null,
                totalCost: { $sum: '$renewalHistory.cost' },
                averageCost: { $avg: '$renewalHistory.cost' },
                renewalCount: { $sum: 1 }
            }
        }
    ];

    const result = await this.aggregate(pipeline);
    return result[0] || { totalCost: 0, averageCost: 0, renewalCount: 0 };
};

// Pre-save middleware to update status
apiSubscriptionSchema.pre('save', function (next) {
    this.updateStatus();
    next();
});

// Pre-update middleware to update status
apiSubscriptionSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function (next) {
    const update = this.getUpdate() as any;

    if (update && update.expiryDate) {
        // If expiry date is being updated, we need to recalculate status
        const now = new Date();
        const expiryDate = new Date(update.expiryDate);
        const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        let status = 'active';
        if (daysUntilExpiry < 0) {
            status = 'expired';
        } else if (daysUntilExpiry <= 7) {
            status = 'expiring_soon';
        }

        if (update.$set) {
            update.$set.currentStatus = status;
        } else {
            update.currentStatus = status;
        }
    }

    next();
});

export const APISubscription = mongoose.model<IAPISubscription>('APISubscription', apiSubscriptionSchema);