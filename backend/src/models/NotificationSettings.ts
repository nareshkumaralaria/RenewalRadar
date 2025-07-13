import mongoose, { Document, Schema, Types } from 'mongoose';

// Notification Settings interface
export interface INotificationSettings extends Document {
    _id: Types.ObjectId;
    apiSubscriptionId: Types.ObjectId;
    reminderDays: number[];
    recipients: Types.ObjectId[];
    isActive: boolean;
    lastNotificationSent?: Date;
    emailTemplate?: string;
    customMessage?: string;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;

    // Instance methods
    isReminderDue(daysUntilExpiry: number): boolean;
    getNextReminderDate(): Date | null;
}

// Notification Settings schema
const notificationSettingsSchema = new Schema<INotificationSettings>({
    apiSubscriptionId: {
        type: Schema.Types.ObjectId,
        ref: 'APISubscription',
        required: [true, 'API subscription ID is required'],
        index: true
    },
    reminderDays: [{
        type: Number,
        min: [1, 'Reminder days must be at least 1'],
        max: [365, 'Reminder days cannot exceed 365']
    }],
    recipients: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'At least one recipient is required']
    }],
    isActive: {
        type: Boolean,
        default: true,
        index: true
    },
    lastNotificationSent: {
        type: Date,
        index: true
    },
    emailTemplate: {
        type: String,
        enum: {
            values: ['default', 'urgent', 'friendly', 'formal'],
            message: 'Email template must be one of: default, urgent, friendly, formal'
        },
        default: 'default'
    },
    customMessage: {
        type: String,
        maxlength: [1000, 'Custom message cannot exceed 1000 characters']
    },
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
            delete ret.__v;
            return ret;
        }
    }
});

// Indexes for efficient querying
notificationSettingsSchema.index({ apiSubscriptionId: 1, isActive: 1 });
notificationSettingsSchema.index({ reminderDays: 1, isActive: 1 });
notificationSettingsSchema.index({ lastNotificationSent: 1, isActive: 1 });

// Instance method to check if reminder is due
notificationSettingsSchema.methods.isReminderDue = function (daysUntilExpiry: number): boolean {
    return this.reminderDays.includes(daysUntilExpiry);
};

// Instance method to get next reminder date
notificationSettingsSchema.methods.getNextReminderDate = function (): Date | null {
    if (!this.reminderDays.length) return null;

    const now = new Date();
    const nextReminderDays = Math.min(...this.reminderDays);
    const nextReminderDate = new Date(now);
    nextReminderDate.setDate(now.getDate() + nextReminderDays);

    return nextReminderDate;
};

// Static method to find active settings for subscription
notificationSettingsSchema.statics.findActiveForSubscription = function (subscriptionId: Types.ObjectId) {
    return this.findOne({
        apiSubscriptionId: subscriptionId,
        isActive: true
    }).populate('recipients', 'email role');
};

// Static method to find all due notifications
notificationSettingsSchema.statics.findDueNotifications = async function () {
    const pipeline = [
        {
            $match: {
                isActive: true
            }
        },
        {
            $lookup: {
                from: 'apisubscriptions',
                localField: 'apiSubscriptionId',
                foreignField: '_id',
                as: 'subscription'
            }
        },
        {
            $unwind: '$subscription'
        },
        {
            $addFields: {
                daysUntilExpiry: {
                    $ceil: {
                        $divide: [
                            { $subtract: ['$subscription.expiryDate', new Date()] },
                            1000 * 60 * 60 * 24
                        ]
                    }
                }
            }
        },
        {
            $match: {
                $expr: {
                    $and: [
                        { $gte: ['$daysUntilExpiry', 0] },
                        { $in: ['$daysUntilExpiry', '$reminderDays'] }
                    ]
                }
            }
        },
        {
            $lookup: {
                from: 'users',
                localField: 'recipients',
                foreignField: '_id',
                as: 'recipientUsers'
            }
        }
    ];

    return this.aggregate(pipeline);
};

export const NotificationSettings = mongoose.model<INotificationSettings>('NotificationSettings', notificationSettingsSchema);