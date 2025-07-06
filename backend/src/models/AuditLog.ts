import mongoose, { Document, Schema, Types } from 'mongoose';

// Audit Log interface
export interface IAuditLog extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    action: string;
    resourceType: string;
    resourceId?: Types.ObjectId;
    changes: Record<string, any>;
    timestamp: Date;
    ipAddress: string;
    userAgent: string;
    sessionId?: string;
    success: boolean;
    errorMessage?: string;
    metadata?: Record<string, any>;
}

// Static methods interface
export interface IAuditLogModel extends mongoose.Model<IAuditLog> {
    logActivity(
        userId: Types.ObjectId,
        action: string,
        resourceType: string,
        options: {
            resourceId?: Types.ObjectId;
            changes?: Record<string, any>;
            ipAddress: string;
            userAgent: string;
            sessionId?: string;
            success?: boolean;
            errorMessage?: string;
            metadata?: Record<string, any>;
        }
    ): Promise<IAuditLog | null>;

    getUserActivity(
        userId: Types.ObjectId,
        options?: {
            limit?: number;
            skip?: number;
            startDate?: Date;
            endDate?: Date;
            actions?: string[];
            resourceTypes?: string[];
        }
    ): Promise<any[]>;

    getResourceActivity(
        resourceType: string,
        resourceId: Types.ObjectId,
        options?: {
            limit?: number;
            skip?: number;
            startDate?: Date;
            endDate?: Date;
        }
    ): Promise<any[]>;

    getSecurityEvents(
        options?: {
            limit?: number;
            skip?: number;
            startDate?: Date;
            endDate?: Date;
            ipAddress?: string;
        }
    ): Promise<any[]>;

    getActivityStats(
        options?: {
            startDate?: Date;
            endDate?: Date;
            userId?: Types.ObjectId;
        }
    ): Promise<any[]>;
}

// Audit Log schema
const auditLogSchema = new Schema<IAuditLog>({
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User ID is required'],
        index: true
    },
    action: {
        type: String,
        required: [true, 'Action is required'],
        trim: true,
        maxlength: [100, 'Action cannot exceed 100 characters'],
        index: true,
        enum: {
            values: [
                // Authentication actions
                'LOGIN', 'LOGOUT', 'REGISTER', 'TOKEN_REFRESH',
                // API Subscription actions
                'CREATE_SUBSCRIPTION', 'UPDATE_SUBSCRIPTION', 'DELETE_SUBSCRIPTION', 'VIEW_SUBSCRIPTION',
                'DECRYPT_API_KEY', 'RENEW_SUBSCRIPTION',
                // User management actions
                'CREATE_USER', 'UPDATE_USER', 'DELETE_USER', 'CHANGE_USER_ROLE',
                // System actions
                'EXPORT_DATA', 'IMPORT_DATA', 'SYSTEM_CONFIG_CHANGE',
                // Security actions
                'FAILED_LOGIN', 'UNAUTHORIZED_ACCESS', 'PERMISSION_DENIED'
            ],
            message: 'Invalid action type'
        }
    },
    resourceType: {
        type: String,
        required: [true, 'Resource type is required'],
        trim: true,
        maxlength: [50, 'Resource type cannot exceed 50 characters'],
        index: true,
        enum: {
            values: ['User', 'APISubscription', 'System', 'Authentication'],
            message: 'Invalid resource type'
        }
    },
    resourceId: {
        type: Schema.Types.ObjectId,
        index: true
    },
    changes: {
        type: Schema.Types.Mixed,
        default: {}
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    ipAddress: {
        type: String,
        required: [true, 'IP address is required'],
        trim: true,
        maxlength: [45, 'IP address cannot exceed 45 characters'], // IPv6 max length
        index: true
    },
    userAgent: {
        type: String,
        required: [true, 'User agent is required'],
        trim: true,
        maxlength: [500, 'User agent cannot exceed 500 characters']
    },
    sessionId: {
        type: String,
        trim: true,
        maxlength: [100, 'Session ID cannot exceed 100 characters'],
        index: true
    },
    success: {
        type: Boolean,
        required: true,
        default: true,
        index: true
    },
    errorMessage: {
        type: String,
        trim: true,
        maxlength: [1000, 'Error message cannot exceed 1000 characters']
    },
    metadata: {
        type: Schema.Types.Mixed,
        default: {}
    }
}, {
    timestamps: false, // We use our own timestamp field
    toJSON: {
        transform: function (doc, ret: any) {
            delete ret.__v;
            return ret;
        }
    }
});

// Indexes for efficient querying
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, timestamp: -1 });
auditLogSchema.index({ ipAddress: 1, timestamp: -1 });
auditLogSchema.index({ success: 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 }); // For general time-based queries

// Static method to log user activity
auditLogSchema.statics.logActivity = async function (
    userId: Types.ObjectId,
    action: string,
    resourceType: string,
    options: {
        resourceId?: Types.ObjectId;
        changes?: Record<string, any>;
        ipAddress: string;
        userAgent: string;
        sessionId?: string;
        success?: boolean;
        errorMessage?: string;
        metadata?: Record<string, any>;
    }
) {
    try {
        const auditLog = new this({
            userId,
            action,
            resourceType,
            resourceId: options.resourceId,
            changes: options.changes || {},
            ipAddress: options.ipAddress,
            userAgent: options.userAgent,
            sessionId: options.sessionId,
            success: options.success !== undefined ? options.success : true,
            errorMessage: options.errorMessage,
            metadata: options.metadata || {}
        });

        await auditLog.save();
        return auditLog;
    } catch (error) {
        console.error('Failed to log audit activity:', error);
        // Don't throw error to avoid breaking the main operation
        return null;
    }
};

// Static method to get user activity history
auditLogSchema.statics.getUserActivity = function (
    userId: Types.ObjectId,
    options: {
        limit?: number;
        skip?: number;
        startDate?: Date;
        endDate?: Date;
        actions?: string[];
        resourceTypes?: string[];
    } = {}
) {
    const query: any = { userId };

    // Date range filter
    if (options.startDate || options.endDate) {
        query.timestamp = {};
        if (options.startDate) query.timestamp.$gte = options.startDate;
        if (options.endDate) query.timestamp.$lte = options.endDate;
    }

    // Action filter
    if (options.actions && options.actions.length > 0) {
        query.action = { $in: options.actions };
    }

    // Resource type filter
    if (options.resourceTypes && options.resourceTypes.length > 0) {
        query.resourceType = { $in: options.resourceTypes };
    }

    return this.find(query)
        .sort({ timestamp: -1 })
        .limit(options.limit || 100)
        .skip(options.skip || 0)
        .populate('userId', 'email role')
        .lean();
};

// Static method to get resource activity history
auditLogSchema.statics.getResourceActivity = function (
    resourceType: string,
    resourceId: Types.ObjectId,
    options: {
        limit?: number;
        skip?: number;
        startDate?: Date;
        endDate?: Date;
    } = {}
) {
    const query: any = { resourceType, resourceId };

    // Date range filter
    if (options.startDate || options.endDate) {
        query.timestamp = {};
        if (options.startDate) query.timestamp.$gte = options.startDate;
        if (options.endDate) query.timestamp.$lte = options.endDate;
    }

    return this.find(query)
        .sort({ timestamp: -1 })
        .limit(options.limit || 50)
        .skip(options.skip || 0)
        .populate('userId', 'email role')
        .lean();
};

// Static method to get security events
auditLogSchema.statics.getSecurityEvents = function (
    options: {
        limit?: number;
        skip?: number;
        startDate?: Date;
        endDate?: Date;
        ipAddress?: string;
    } = {}
) {
    const securityActions = ['FAILED_LOGIN', 'UNAUTHORIZED_ACCESS', 'PERMISSION_DENIED'];
    const query: any = {
        $or: [
            { action: { $in: securityActions } },
            { success: false }
        ]
    };

    // Date range filter
    if (options.startDate || options.endDate) {
        query.timestamp = {};
        if (options.startDate) query.timestamp.$gte = options.startDate;
        if (options.endDate) query.timestamp.$lte = options.endDate;
    }

    // IP address filter
    if (options.ipAddress) {
        query.ipAddress = options.ipAddress;
    }

    return this.find(query)
        .sort({ timestamp: -1 })
        .limit(options.limit || 100)
        .skip(options.skip || 0)
        .populate('userId', 'email role')
        .lean();
};

// Static method to get activity statistics
auditLogSchema.statics.getActivityStats = async function (
    options: {
        startDate?: Date;
        endDate?: Date;
        userId?: Types.ObjectId;
    } = {}
) {
    const matchStage: any = {};

    // Date range filter
    if (options.startDate || options.endDate) {
        matchStage.timestamp = {};
        if (options.startDate) matchStage.timestamp.$gte = options.startDate;
        if (options.endDate) matchStage.timestamp.$lte = options.endDate;
    }

    // User filter
    if (options.userId) {
        matchStage.userId = options.userId;
    }

    const pipeline = [
        { $match: matchStage },
        {
            $group: {
                _id: {
                    action: '$action',
                    success: '$success'
                },
                count: { $sum: 1 }
            }
        },
        {
            $group: {
                _id: '$_id.action',
                total: { $sum: '$count' },
                successful: {
                    $sum: {
                        $cond: [{ $eq: ['$_id.success', true] }, '$count', 0]
                    }
                },
                failed: {
                    $sum: {
                        $cond: [{ $eq: ['$_id.success', false] }, '$count', 0]
                    }
                }
            }
        },
        { $sort: { total: -1 as 1 | -1 } }
    ];

    return this.aggregate(pipeline);
};

export const AuditLog = mongoose.model<IAuditLog, IAuditLogModel>('AuditLog', auditLogSchema) as IAuditLogModel;