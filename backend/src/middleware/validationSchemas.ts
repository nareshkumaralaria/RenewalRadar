import { body, query, param } from 'express-validator';
import { validationRules } from './security';

/**
 * Authentication validation schemas
 */
export const authValidation = {
    register: [
        validationRules.email,
        validationRules.password,
        validationRules.name('firstName'),
        validationRules.name('lastName'),
        body('companyDomain')
            .optional()
            .isLength({ min: 3, max: 100 })
            .withMessage('Company domain must be between 3 and 100 characters')
            .matches(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/)
            .withMessage('Invalid company domain format')
    ],

    login: [
        validationRules.email,
        body('password')
            .notEmpty()
            .withMessage('Password is required')
            .isLength({ max: 128 })
            .withMessage('Password is too long')
    ],

    changePassword: [
        body('currentPassword')
            .notEmpty()
            .withMessage('Current password is required'),
        validationRules.password.withMessage('New password must meet security requirements')
    ],

    resetPassword: [
        validationRules.email,
        body('token')
            .isLength({ min: 32, max: 128 })
            .withMessage('Invalid reset token'),
        validationRules.password
    ]
};

/**
 * User management validation schemas
 */
export const userValidation = {
    createUser: [
        validationRules.email,
        validationRules.name('firstName'),
        validationRules.name('lastName'),
        validationRules.role
    ],

    updateUser: [
        validationRules.objectId('id'),
        validationRules.name('firstName').optional(),
        validationRules.name('lastName').optional(),
        validationRules.role.optional(),
        body('isActive')
            .optional()
            .isBoolean()
            .withMessage('isActive must be a boolean value')
    ],

    inviteUser: [
        validationRules.email,
        validationRules.role,
        body('expiresIn')
            .optional()
            .isInt({ min: 1, max: 30 })
            .withMessage('Expiration must be between 1 and 30 days')
    ],

    getUserById: [
        validationRules.objectId('id')
    ]
};

/**
 * API Subscription validation schemas
 */
export const subscriptionValidation = {
    createSubscription: [
        body('apiName')
            .trim()
            .isLength({ min: 1, max: 100 })
            .withMessage('API name must be between 1 and 100 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('API name contains invalid characters'),

        body('provider')
            .trim()
            .isLength({ min: 1, max: 50 })
            .withMessage('Provider name must be between 1 and 50 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('Provider name contains invalid characters'),

        validationRules.apiKey,

        body('subscriptionPlan')
            .trim()
            .isLength({ min: 1, max: 50 })
            .withMessage('Subscription plan must be between 1 and 50 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('Subscription plan contains invalid characters'),

        validationRules.date('expiryDate'),

        body('autoRenew')
            .optional()
            .isBoolean()
            .withMessage('Auto renew must be a boolean value'),

        validationRules.price('monthlyPrice'),
        validationRules.price('yearlyPrice'),

        validationRules.url('endpointUrl'),

        body('linkedProjects')
            .optional()
            .isArray({ max: 20 })
            .withMessage('Linked projects must be an array with maximum 20 items'),

        body('linkedProjects.*')
            .optional()
            .trim()
            .isLength({ min: 1, max: 100 })
            .withMessage('Project name must be between 1 and 100 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('Project name contains invalid characters'),

        body('description')
            .optional()
            .trim()
            .isLength({ max: 500 })
            .withMessage('Description must not exceed 500 characters'),

        body('tags')
            .optional()
            .isArray({ max: 10 })
            .withMessage('Tags must be an array with maximum 10 items'),

        body('tags.*')
            .optional()
            .trim()
            .isLength({ min: 1, max: 30 })
            .withMessage('Tag must be between 1 and 30 characters')
            .matches(/^[a-zA-Z0-9\-_]+$/)
            .withMessage('Tag contains invalid characters')
    ],

    updateSubscription: [
        validationRules.objectId('id'),
        // All fields are optional for updates, but same validation rules apply
        body('apiName')
            .optional()
            .trim()
            .isLength({ min: 1, max: 100 })
            .withMessage('API name must be between 1 and 100 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('API name contains invalid characters'),

        body('provider')
            .optional()
            .trim()
            .isLength({ min: 1, max: 50 })
            .withMessage('Provider name must be between 1 and 50 characters')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('Provider name contains invalid characters'),

        body('apiKey')
            .optional()
            .isLength({ min: 8, max: 512 })
            .withMessage('API key must be between 8 and 512 characters')
            .matches(/^[A-Za-z0-9\-_\.]+$/)
            .withMessage('API key contains invalid characters'),

        body('subscriptionPlan')
            .optional()
            .trim()
            .isLength({ min: 1, max: 50 })
            .withMessage('Subscription plan must be between 1 and 50 characters'),

        body('expiryDate')
            .optional()
            .isISO8601()
            .withMessage('Expiry date must be a valid date'),

        body('autoRenew')
            .optional()
            .isBoolean()
            .withMessage('Auto renew must be a boolean value'),

        validationRules.price('monthlyPrice'),
        validationRules.price('yearlyPrice')
    ],

    getSubscription: [
        validationRules.objectId('id')
    ],

    deleteSubscription: [
        validationRules.objectId('id')
    ],

    searchSubscriptions: [
        validationRules.search,
        validationRules.page,
        validationRules.limit,

        query('provider')
            .optional()
            .trim()
            .isLength({ max: 50 })
            .withMessage('Provider filter is too long')
            .matches(/^[a-zA-Z0-9\s\-_.]+$/)
            .withMessage('Provider filter contains invalid characters'),

        query('status')
            .optional()
            .isIn(['active', 'expired', 'expiring_soon'])
            .withMessage('Invalid status filter'),

        query('sortBy')
            .optional()
            .isIn(['apiName', 'provider', 'expiryDate', 'monthlyPrice', 'createdAt'])
            .withMessage('Invalid sort field'),

        query('sortOrder')
            .optional()
            .isIn(['asc', 'desc'])
            .withMessage('Invalid sort order'),

        query('expiryDateFrom')
            .optional()
            .isISO8601()
            .withMessage('Invalid expiry date from format'),

        query('expiryDateTo')
            .optional()
            .isISO8601()
            .withMessage('Invalid expiry date to format')
    ]
};

/**
 * Notification validation schemas
 */
export const notificationValidation = {
    createNotificationSettings: [
        validationRules.objectId('subscriptionId'),

        body('reminderDays')
            .isArray({ min: 1, max: 10 })
            .withMessage('Reminder days must be an array with 1-10 items'),

        body('reminderDays.*')
            .isInt({ min: 1, max: 365 })
            .withMessage('Reminder days must be between 1 and 365'),

        body('recipients')
            .isArray({ min: 1, max: 20 })
            .withMessage('Recipients must be an array with 1-20 items'),

        body('recipients.*')
            .isMongoId()
            .withMessage('Invalid recipient ID'),

        body('isActive')
            .optional()
            .isBoolean()
            .withMessage('isActive must be a boolean value')
    ],

    updateNotificationSettings: [
        validationRules.objectId('id'),

        body('reminderDays')
            .optional()
            .isArray({ min: 1, max: 10 })
            .withMessage('Reminder days must be an array with 1-10 items'),

        body('reminderDays.*')
            .optional()
            .isInt({ min: 1, max: 365 })
            .withMessage('Reminder days must be between 1 and 365'),

        body('recipients')
            .optional()
            .isArray({ min: 1, max: 20 })
            .withMessage('Recipients must be an array with 1-20 items'),

        body('recipients.*')
            .optional()
            .isMongoId()
            .withMessage('Invalid recipient ID')
    ]
};

/**
 * Cost analytics validation schemas
 */
export const analyticsValidation = {
    getCostAnalytics: [
        query('startDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid start date format'),

        query('endDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid end date format'),

        query('groupBy')
            .optional()
            .isIn(['provider', 'subscriptionType', 'project', 'month', 'year'])
            .withMessage('Invalid groupBy parameter'),

        query('providers')
            .optional()
            .custom((value) => {
                if (typeof value === 'string') {
                    const providers = value.split(',');
                    if (providers.length > 20) {
                        throw new Error('Too many providers specified');
                    }
                    return true;
                }
                return true;
            })
    ],

    exportReport: [
        query('format')
            .isIn(['csv', 'pdf', 'xlsx'])
            .withMessage('Invalid export format'),

        query('reportType')
            .isIn(['cost_summary', 'subscription_details', 'renewal_history', 'audit_log'])
            .withMessage('Invalid report type'),

        query('startDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid start date format'),

        query('endDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid end date format')
    ]
};

/**
 * Audit log validation schemas
 */
export const auditValidation = {
    getAuditLogs: [
        validationRules.page,
        validationRules.limit,

        query('userId')
            .optional()
            .isMongoId()
            .withMessage('Invalid user ID'),

        query('action')
            .optional()
            .trim()
            .isLength({ max: 50 })
            .withMessage('Action filter is too long')
            .matches(/^[a-zA-Z0-9_]+$/)
            .withMessage('Action filter contains invalid characters'),

        query('resourceType')
            .optional()
            .isIn(['user', 'subscription', 'notification', 'report'])
            .withMessage('Invalid resource type'),

        query('startDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid start date format'),

        query('endDate')
            .optional()
            .isISO8601()
            .withMessage('Invalid end date format')
    ]
};

/**
 * File upload validation schemas
 */
export const fileValidation = {
    uploadFile: [
        body('fileType')
            .isIn(['csv', 'xlsx', 'json'])
            .withMessage('Invalid file type'),

        body('purpose')
            .isIn(['subscription_import', 'user_import', 'backup'])
            .withMessage('Invalid upload purpose')
    ]
};