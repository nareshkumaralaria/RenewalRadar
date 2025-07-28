import { Request } from 'express';

/**
 * Security configuration settings
 */
export const SecurityConfig = {
    // Password policy
    password: {
        minLength: 8,
        maxLength: 128,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: true,
        maxAttempts: 5,
        lockoutDuration: 15 * 60 * 1000, // 15 minutes
        historyCount: 5, // Remember last 5 passwords
        expiryDays: 90 // Password expires after 90 days
    },

    // Session configuration
    session: {
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'strict' as const,
        name: 'sessionId'
    },

    // JWT configuration
    jwt: {
        accessTokenExpiry: '15m',
        refreshTokenExpiry: '7d',
        issuer: 'api-subscription-manager',
        audience: 'api-subscription-manager-users'
    },

    // Rate limiting configuration
    rateLimiting: {
        general: {
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 100 // requests per window
        },
        auth: {
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 5 // login attempts per window
        },
        strict: {
            windowMs: 60 * 60 * 1000, // 1 hour
            max: 3 // sensitive operations per window
        },
        api: {
            windowMs: 60 * 1000, // 1 minute
            max: 60 // API calls per minute
        }
    },

    // File upload limits
    fileUpload: {
        maxSize: 10 * 1024 * 1024, // 10MB
        allowedTypes: ['text/csv', 'application/json', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        maxFiles: 5
    },

    // Request size limits
    requestLimits: {
        json: '10mb',
        urlencoded: '10mb',
        raw: '10mb',
        text: '10mb'
    },

    // CORS configuration
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        credentials: true,
        optionsSuccessStatus: 200,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: [
            'Origin',
            'X-Requested-With',
            'Content-Type',
            'Accept',
            'Authorization',
            'X-CSRF-Token',
            'X-API-Key'
        ]
    },

    // Content Security Policy
    csp: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"]
        }
    },

    // Encryption settings
    encryption: {
        algorithm: 'aes-256-gcm',
        keyLength: 32,
        ivLength: 16,
        tagLength: 16,
        saltLength: 32
    },

    // Audit logging
    audit: {
        logLevel: 'info',
        retentionDays: 365,
        sensitiveFields: ['password', 'apiKey', 'token', 'secret'],
        maxLogSize: 100 * 1024 * 1024, // 100MB
        rotateDaily: true
    },

    // IP whitelist for admin operations (empty means no restriction)
    ipWhitelist: {
        admin: process.env.ADMIN_IP_WHITELIST?.split(',') || [],
        superAdmin: process.env.SUPER_ADMIN_IP_WHITELIST?.split(',') || []
    },

    // Trusted proxies (for proper IP detection behind load balancers)
    trustedProxies: process.env.TRUSTED_PROXIES?.split(',') || [],

    // Security headers
    headers: {
        hsts: {
            maxAge: 31536000, // 1 year
            includeSubDomains: true,
            preload: true
        },
        referrerPolicy: 'same-origin',
        xssProtection: true,
        noSniff: true,
        frameguard: 'deny',
        permittedCrossDomainPolicies: false
    },

    // API versioning
    api: {
        currentVersion: 'v1',
        supportedVersions: ['v1'],
        deprecationWarningDays: 90
    },

    // Monitoring and alerting
    monitoring: {
        enableMetrics: true,
        metricsEndpoint: '/metrics',
        healthCheckEndpoint: '/health',
        alertThresholds: {
            errorRate: 0.05, // 5% error rate
            responseTime: 5000, // 5 seconds
            memoryUsage: 0.85, // 85% memory usage
            cpuUsage: 0.80 // 80% CPU usage
        }
    }
};

/**
 * Environment-specific security overrides
 */
export const getSecurityConfig = () => {
    const config = { ...SecurityConfig };

    // Production-specific settings
    if (process.env.NODE_ENV === 'production') {
        config.session.secure = true;
        config.rateLimiting.general.max = 50; // Stricter in production
        config.rateLimiting.auth.max = 3; // Stricter login attempts
        config.audit.logLevel = 'warn';
    }

    // Development-specific settings
    if (process.env.NODE_ENV === 'development') {
        config.rateLimiting.general.max = 1000; // More lenient for development
        config.rateLimiting.auth.max = 10;
        config.audit.logLevel = 'debug';
    }

    // Test-specific settings
    if (process.env.NODE_ENV === 'test') {
        config.rateLimiting.general.max = 10000; // No limits for testing
        config.rateLimiting.auth.max = 100;
        config.audit.logLevel = 'error';
    }

    return config;
};

/**
 * Security validation helpers
 */
export const SecurityValidators = {
    /**
     * Check if IP is in whitelist
     */
    isIPWhitelisted: (ip: string, whitelist: string[]): boolean => {
        if (whitelist.length === 0) return true;
        return whitelist.includes(ip);
    },

    /**
     * Check if user agent is suspicious
     */
    isSuspiciousUserAgent: (userAgent: string): boolean => {
        // Only flag clearly malicious or automated patterns
        // Allow legitimate tools like PowerShell, Postman, etc.
        const suspiciousPatterns = [
            /malicious/i,
            /attack/i,
            /exploit/i,
            /hack/i,
            /scanner/i,
            /vulnerability/i
        ];

        return suspiciousPatterns.some(pattern => pattern.test(userAgent));
    },

    /**
     * Check if request contains suspicious patterns
     */
    hasSuspiciousContent: (content: string): boolean => {
        const suspiciousPatterns = [
            /<script/i,
            /javascript:/i,
            /vbscript:/i,
            /on\w+=/i,
            /\.\./,
            /union.*select/i,
            /drop.*table/i,
            /exec\(/i,
            /eval\(/i
        ];

        return suspiciousPatterns.some(pattern => pattern.test(content));
    },

    /**
     * Validate file type
     */
    isAllowedFileType: (mimeType: string): boolean => {
        return SecurityConfig.fileUpload.allowedTypes.includes(mimeType);
    },

    /**
     * Check if request size is within limits
     */
    isWithinSizeLimit: (size: number): boolean => {
        return size <= SecurityConfig.fileUpload.maxSize;
    }
};

/**
 * Security event types for logging
 */
export enum SecurityEventType {
    LOGIN_ATTEMPT = 'login_attempt',
    LOGIN_SUCCESS = 'login_success',
    LOGIN_FAILURE = 'login_failure',
    LOGOUT = 'logout',
    PASSWORD_CHANGE = 'password_change',
    ACCOUNT_LOCKED = 'account_locked',
    SUSPICIOUS_ACTIVITY = 'suspicious_activity',
    RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
    UNAUTHORIZED_ACCESS = 'unauthorized_access',
    PRIVILEGE_ESCALATION = 'privilege_escalation',
    DATA_EXPORT = 'data_export',
    ADMIN_ACTION = 'admin_action',
    SECURITY_VIOLATION = 'security_violation'
}

/**
 * Security event logging interface
 */
export interface SecurityEvent {
    type: SecurityEventType;
    userId?: string;
    ip: string;
    userAgent: string;
    timestamp: Date;
    details: Record<string, any>;
    severity: 'low' | 'medium' | 'high' | 'critical';
}