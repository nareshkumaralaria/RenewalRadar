import { Request } from 'express';
import { logger } from '../utils/logger';
import { SecurityEvent, SecurityEventType, SecurityValidators } from '../config/security';
import { AuditLog } from '../models/AuditLog';

/**
 * Security monitoring and threat detection service
 */
export class SecurityMonitoringService {
    private static instance: SecurityMonitoringService;
    private suspiciousIPs: Map<string, number> = new Map();
    private failedAttempts: Map<string, { count: number; lastAttempt: Date }> = new Map();
    private rateLimitViolations: Map<string, number> = new Map();

    private constructor() {
        // Clean up old entries every hour
        setInterval(() => {
            this.cleanupOldEntries();
        }, 60 * 60 * 1000);
    }

    public static getInstance(): SecurityMonitoringService {
        if (!SecurityMonitoringService.instance) {
            SecurityMonitoringService.instance = new SecurityMonitoringService();
        }
        return SecurityMonitoringService.instance;
    }

    /**
     * Log security event
     */
    public async logSecurityEvent(event: SecurityEvent): Promise<void> {
        try {
            // Log to application logger
            logger.warn('Security Event:', {
                type: event.type,
                userId: event.userId,
                ip: event.ip,
                severity: event.severity,
                details: event.details
            });

            // Map security event types to valid audit log actions and resource types
            const auditMapping = this.mapSecurityEventToAuditLog(event);

            // Only create audit log if we have a valid mapping and userId
            if (auditMapping && event.userId) {
                await AuditLog.create({
                    userId: event.userId,
                    action: auditMapping.action,
                    resourceType: auditMapping.resourceType,
                    resourceId: null,
                    changes: event.details || {},
                    timestamp: event.timestamp,
                    ipAddress: event.ip,
                    userAgent: event.userAgent || '',
                    success: auditMapping.success,
                    errorMessage: auditMapping.errorMessage,
                    metadata: {
                        securityEventType: event.type,
                        severity: event.severity
                    }
                });
            }

            // Update threat tracking
            this.updateThreatTracking(event);

            // Check for patterns and escalate if necessary
            await this.analyzeSecurityPatterns(event);

        } catch (error) {
            logger.error('Failed to log security event:', error);
        }
    }

    /**
     * Map security event types to valid audit log actions and resource types
     */
    private mapSecurityEventToAuditLog(event: SecurityEvent): {
        action: string;
        resourceType: string;
        success: boolean;
        errorMessage?: string;
    } | null {
        switch (event.type) {
            case SecurityEventType.LOGIN_FAILURE:
                return {
                    action: 'FAILED_LOGIN',
                    resourceType: 'Authentication',
                    success: false,
                    errorMessage: 'Login attempt failed'
                };

            case SecurityEventType.LOGIN_SUCCESS:
                return {
                    action: 'LOGIN',
                    resourceType: 'Authentication',
                    success: true
                };

            case SecurityEventType.UNAUTHORIZED_ACCESS:
                return {
                    action: 'UNAUTHORIZED_ACCESS',
                    resourceType: 'System',
                    success: false,
                    errorMessage: 'Unauthorized access attempt'
                };



            case SecurityEventType.ADMIN_ACTION:
                return {
                    action: 'SYSTEM_CONFIG_CHANGE',
                    resourceType: 'System',
                    success: true
                };

            case SecurityEventType.DATA_EXPORT:
                return {
                    action: 'EXPORT_DATA',
                    resourceType: 'System',
                    success: true
                };

            case SecurityEventType.LOGIN_ATTEMPT:
                return {
                    action: 'FAILED_LOGIN',
                    resourceType: 'Authentication',
                    success: false,
                    errorMessage: 'Login attempt'
                };

            case SecurityEventType.LOGOUT:
                return {
                    action: 'LOGOUT',
                    resourceType: 'Authentication',
                    success: true
                };

            case SecurityEventType.PASSWORD_CHANGE:
                return {
                    action: 'UPDATE_USER',
                    resourceType: 'User',
                    success: true
                };

            case SecurityEventType.PRIVILEGE_ESCALATION:
                return {
                    action: 'PERMISSION_DENIED',
                    resourceType: 'System',
                    success: false,
                    errorMessage: 'Privilege escalation attempt'
                };

            case SecurityEventType.ACCOUNT_LOCKED:
            case SecurityEventType.SUSPICIOUS_ACTIVITY:
            case SecurityEventType.RATE_LIMIT_EXCEEDED:
            case SecurityEventType.SECURITY_VIOLATION:
                // These don't have direct mappings to audit log actions
                // We'll log them only to the application logger, not audit log
                return null;

            default:
                return null;
        }
    }

    /**
     * Analyze request for security threats
     */
    public async analyzeRequest(req: Request): Promise<{
        isThreat: boolean;
        threatLevel: 'low' | 'medium' | 'high' | 'critical';
        reasons: string[];
    }> {
        const reasons: string[] = [];
        let threatLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';

        const ip = req.ip || req.connection.remoteAddress || 'unknown';
        const userAgent = req.headers['user-agent'] || '';
        const requestData = JSON.stringify({
            body: req.body,
            query: req.query,
            params: req.params
        });

        // Check for suspicious user agent
        if (SecurityValidators.isSuspiciousUserAgent(userAgent)) {
            reasons.push('Suspicious user agent detected');
            threatLevel = 'medium';
        }

        // Check for suspicious content
        if (SecurityValidators.hasSuspiciousContent(requestData)) {
            reasons.push('Suspicious content patterns detected');
            threatLevel = 'high';
        }

        // Check IP reputation
        const ipThreatLevel = this.getIPThreatLevel(ip);
        if (ipThreatLevel > 0) {
            reasons.push(`IP has ${ipThreatLevel} previous violations`);
            if (ipThreatLevel > 5) {
                threatLevel = 'high';
            } else if (ipThreatLevel > 2) {
                threatLevel = 'medium';
            }
        }

        // Check for rapid requests (potential DoS)
        if (this.isRapidRequests(ip)) {
            reasons.push('Rapid request pattern detected');
            threatLevel = 'high';
        }

        // Check for SQL injection patterns
        if (this.hasSQLInjectionPatterns(requestData)) {
            reasons.push('SQL injection patterns detected');
            threatLevel = 'critical';
        }

        // Check for XSS patterns
        if (this.hasXSSPatterns(requestData)) {
            reasons.push('XSS patterns detected');
            threatLevel = 'high';
        }

        // Check for directory traversal
        if (this.hasDirectoryTraversalPatterns(requestData)) {
            reasons.push('Directory traversal patterns detected');
            threatLevel = 'high';
        }

        const isThreat = reasons.length > 0;

        if (isThreat) {
            await this.logSecurityEvent({
                type: SecurityEventType.SUSPICIOUS_ACTIVITY,
                ip,
                userAgent,
                timestamp: new Date(),
                details: {
                    url: req.url,
                    method: req.method,
                    reasons,
                    requestData: this.sanitizeForLogging(requestData)
                },
                severity: threatLevel
            });
        }

        return { isThreat, threatLevel, reasons };
    }

    /**
     * Track failed login attempts
     */
    public trackFailedLogin(ip: string, email?: string): void {
        const key = email ? `${ip}:${email}` : ip;
        const current = this.failedAttempts.get(key) || { count: 0, lastAttempt: new Date() };

        current.count++;
        current.lastAttempt = new Date();

        this.failedAttempts.set(key, current);

        // Log if too many attempts
        if (current.count >= 5) {
            this.logSecurityEvent({
                type: SecurityEventType.ACCOUNT_LOCKED,
                ip,
                userAgent: '',
                timestamp: new Date(),
                details: {
                    email,
                    attemptCount: current.count
                },
                severity: 'high'
            });
        }
    }

    /**
     * Check if IP should be blocked
     */
    public shouldBlockIP(ip: string): boolean {
        const violations = this.suspiciousIPs.get(ip) || 0;
        return violations >= 10; // Block after 10 violations
    }

    /**
     * Check if account should be locked
     */
    public shouldLockAccount(ip: string, email?: string): boolean {
        const key = email ? `${ip}:${email}` : ip;
        const attempts = this.failedAttempts.get(key);

        if (!attempts) return false;

        // Lock if more than 5 attempts in last 15 minutes
        const timeDiff = Date.now() - attempts.lastAttempt.getTime();
        return attempts.count >= 5 && timeDiff < 15 * 60 * 1000;
    }

    /**
     * Reset failed attempts for successful login
     */
    public resetFailedAttempts(ip: string, email?: string): void {
        const key = email ? `${ip}:${email}` : ip;
        this.failedAttempts.delete(key);
    }

    /**
     * Get security metrics
     */
    public getSecurityMetrics(): {
        suspiciousIPs: number;
        blockedIPs: number;
        failedAttempts: number;
        rateLimitViolations: number;
    } {
        const blockedIPs = Array.from(this.suspiciousIPs.values()).filter(count => count >= 10).length;

        return {
            suspiciousIPs: this.suspiciousIPs.size,
            blockedIPs,
            failedAttempts: this.failedAttempts.size,
            rateLimitViolations: this.rateLimitViolations.size
        };
    }

    /**
     * Private helper methods
     */
    private updateThreatTracking(event: SecurityEvent): void {
        const current = this.suspiciousIPs.get(event.ip) || 0;
        this.suspiciousIPs.set(event.ip, current + 1);
    }

    private async analyzeSecurityPatterns(event: SecurityEvent): Promise<void> {
        // Check for coordinated attacks
        if (this.isCoordinatedAttack(event.ip)) {
            await this.logSecurityEvent({
                type: SecurityEventType.SECURITY_VIOLATION,
                ip: event.ip,
                userAgent: event.userAgent,
                timestamp: new Date(),
                details: {
                    pattern: 'coordinated_attack',
                    originalEvent: event.type
                },
                severity: 'critical'
            });
        }

        // Check for privilege escalation attempts
        if (event.type === SecurityEventType.UNAUTHORIZED_ACCESS) {
            await this.checkPrivilegeEscalation(event);
        }
    }

    private getIPThreatLevel(ip: string): number {
        return this.suspiciousIPs.get(ip) || 0;
    }

    private isRapidRequests(ip: string): boolean {
        // This would typically integrate with rate limiting middleware
        // For now, check our rate limit violations map
        const violations = this.rateLimitViolations.get(ip) || 0;
        return violations > 3;
    }

    private hasSQLInjectionPatterns(content: string): boolean {
        const sqlPatterns = [
            /union.*select/i,
            /drop.*table/i,
            /insert.*into/i,
            /delete.*from/i,
            /update.*set/i,
            /exec\(/i,
            /sp_/i,
            /xp_/i,
            /--/,
            /\/\*/,
            /\*\//
        ];

        return sqlPatterns.some(pattern => pattern.test(content));
    }

    private hasXSSPatterns(content: string): boolean {
        const xssPatterns = [
            /<script/i,
            /javascript:/i,
            /vbscript:/i,
            /on\w+=/i,
            /<iframe/i,
            /<object/i,
            /<embed/i,
            /<link/i,
            /<meta/i,
            /eval\(/i,
            /expression\(/i
        ];

        return xssPatterns.some(pattern => pattern.test(content));
    }

    private hasDirectoryTraversalPatterns(content: string): boolean {
        const traversalPatterns = [
            /\.\./,
            /\.\.\//,
            /\.\.\\/,
            /%2e%2e/i,
            /%252e%252e/i,
            /\.\.\%2f/i,
            /\.\.\%5c/i
        ];

        return traversalPatterns.some(pattern => pattern.test(content));
    }

    private isCoordinatedAttack(ip: string): boolean {
        const violations = this.suspiciousIPs.get(ip) || 0;
        return violations > 20; // High number of violations suggests coordinated attack
    }

    private async checkPrivilegeEscalation(event: SecurityEvent): Promise<void> {
        // Check if user is trying to access resources above their privilege level
        if (event.details.attemptedRole && event.details.userRole) {
            const roleHierarchy = ['developer', 'admin', 'super_admin'];
            const userRoleIndex = roleHierarchy.indexOf(event.details.userRole);
            const attemptedRoleIndex = roleHierarchy.indexOf(event.details.attemptedRole);

            if (attemptedRoleIndex > userRoleIndex) {
                await this.logSecurityEvent({
                    type: SecurityEventType.PRIVILEGE_ESCALATION,
                    userId: event.userId,
                    ip: event.ip,
                    userAgent: event.userAgent,
                    timestamp: new Date(),
                    details: {
                        userRole: event.details.userRole,
                        attemptedRole: event.details.attemptedRole
                    },
                    severity: 'critical'
                });
            }
        }
    }

    private sanitizeForLogging(data: string): string {
        // Remove sensitive data from logs
        const sensitivePatterns = [
            /password['":\s]*['"]\w+['"]/gi,
            /token['":\s]*['"]\w+['"]/gi,
            /key['":\s]*['"]\w+['"]/gi,
            /secret['":\s]*['"]\w+['"]/gi
        ];

        let sanitized = data;
        sensitivePatterns.forEach(pattern => {
            sanitized = sanitized.replace(pattern, '[REDACTED]');
        });

        return sanitized.substring(0, 1000); // Limit log size
    }

    private cleanupOldEntries(): void {
        const oneHourAgo = Date.now() - 60 * 60 * 1000;

        // Clean up failed attempts older than 1 hour
        for (const [key, value] of this.failedAttempts.entries()) {
            if (value.lastAttempt.getTime() < oneHourAgo) {
                this.failedAttempts.delete(key);
            }
        }

        // Reset suspicious IP counts daily
        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
        if (Date.now() % (24 * 60 * 60 * 1000) < 60 * 60 * 1000) {
            this.suspiciousIPs.clear();
            this.rateLimitViolations.clear();
        }
    }
}