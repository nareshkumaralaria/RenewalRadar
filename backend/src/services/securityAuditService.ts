import { logger } from '../utils/logger';
import { User } from '../models/User';
import { APISubscription } from '../models/APISubscription';
import { AuditLog } from '../models/AuditLog';
import { SecurityEventType } from '../config/security';
import { SecurityMonitoringService } from './securityMonitoringService';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Security audit findings
 */
export interface SecurityAuditFinding {
    id: string;
    category: 'authentication' | 'authorization' | 'data_protection' | 'configuration' | 'monitoring';
    severity: 'low' | 'medium' | 'high' | 'critical';
    title: string;
    description: string;
    recommendation: string;
    affectedResources: string[];
    timestamp: Date;
}

/**
 * Security audit report
 */
export interface SecurityAuditReport {
    id: string;
    timestamp: Date;
    findings: SecurityAuditFinding[];
    summary: {
        total: number;
        critical: number;
        high: number;
        medium: number;
        low: number;
    };
    score: number; // 0-100, higher is better
    recommendations: string[];
}

/**
 * Comprehensive security audit service
 */
export class SecurityAuditService {
    private static instance: SecurityAuditService;
    private securityMonitor = SecurityMonitoringService.getInstance();

    private constructor() {
        // Schedule periodic audits
        this.schedulePeriodicAudits();
    }

    public static getInstance(): SecurityAuditService {
        if (!SecurityAuditService.instance) {
            SecurityAuditService.instance = new SecurityAuditService();
        }
        return SecurityAuditService.instance;
    }

    /**
     * Run comprehensive security audit
     */
    public async runSecurityAudit(): Promise<SecurityAuditReport> {
        logger.info('Starting comprehensive security audit');

        const findings: SecurityAuditFinding[] = [];
        const auditId = crypto.randomUUID();

        try {
            // Run all audit checks
            findings.push(...await this.auditAuthentication());
            findings.push(...await this.auditAuthorization());
            findings.push(...await this.auditDataProtection());
            findings.push(...await this.auditConfiguration());
            findings.push(...await this.auditMonitoring());
            findings.push(...await this.auditPasswordPolicies());
            findings.push(...await this.auditSessionManagement());
            findings.push(...await this.auditEncryption());
            findings.push(...await this.auditLogging());
            findings.push(...await this.auditNetworkSecurity());

            // Generate summary
            const summary = this.generateSummary(findings);
            const score = this.calculateSecurityScore(findings);
            const recommendations = this.generateRecommendations(findings);

            const report: SecurityAuditReport = {
                id: auditId,
                timestamp: new Date(),
                findings,
                summary,
                score,
                recommendations
            };

            // Log audit completion
            await this.securityMonitor.logSecurityEvent({
                type: SecurityEventType.ADMIN_ACTION,
                ip: 'system',
                userAgent: 'security-audit-service',
                timestamp: new Date(),
                details: {
                    action: 'security_audit_completed',
                    auditId,
                    findingsCount: findings.length,
                    score
                },
                severity: 'medium'
            });

            logger.info('Security audit completed', {
                auditId,
                findingsCount: findings.length,
                score
            });

            return report;

        } catch (error) {
            logger.error('Security audit failed:', error);
            throw error;
        }
    }

    /**
     * Audit authentication mechanisms
     */
    private async auditAuthentication(): Promise<SecurityAuditFinding[]> {
        const findings: SecurityAuditFinding[] = [];

        try {
            // Check for weak passwords
            const weakPasswordUsers = await User.find({
                isActive: true
            }).select('email createdAt');

            // Check for users with default or weak passwords (this would need password history)
            // For now, we'll check for recently created accounts that might have weak passwords
            const recentUsers = weakPasswordUsers.filter(user => {
                const daysSinceCreation = (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24);
                return daysSinceCreation < 7; // Users created in last 7 days
            });

            if (recentUsers.length > 0) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'authentication',
                    severity: 'medium',
                    title: 'Recently Created Accounts',
                    description: `${recentUsers.length} accounts were created recently and may have weak passwords`,
                    recommendation: 'Enforce strong password policies and require password changes for new accounts',
                    affectedResources: recentUsers.map(u => u.email),
                    timestamp: new Date()
                });
            }

            // Check for accounts without recent login
            const staleAccounts = await User.find({
                isActive: true,
                lastLogin: { $lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } // 90 days ago
            }).select('email lastLogin');

            if (staleAccounts.length > 0) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'authentication',
                    severity: 'medium',
                    title: 'Stale User Accounts',
                    description: `${staleAccounts.length} accounts have not been used in over 90 days`,
                    recommendation: 'Review and deactivate unused accounts',
                    affectedResources: staleAccounts.map(u => u.email),
                    timestamp: new Date()
                });
            }

            // Check for multiple admin accounts
            const adminAccounts = await User.find({
                role: { $in: ['admin', 'super_admin'] },
                isActive: true
            }).select('email role');

            if (adminAccounts.length > 5) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'authentication',
                    severity: 'medium',
                    title: 'Excessive Admin Accounts',
                    description: `${adminAccounts.length} admin accounts found, which may be excessive`,
                    recommendation: 'Review admin account necessity and apply principle of least privilege',
                    affectedResources: adminAccounts.map(u => `${u.email} (${u.role})`),
                    timestamp: new Date()
                });
            }

        } catch (error) {
            logger.error('Authentication audit failed:', error);
        }

        return findings;
    }

    /**
     * Audit authorization controls
     */
    private async auditAuthorization(): Promise<SecurityAuditFinding[]> {
        const findings: SecurityAuditFinding[] = [];

        try {
            // Check for privilege escalation attempts in audit logs
            const privilegeEscalationAttempts = await AuditLog.find({
                action: SecurityEventType.PRIVILEGE_ESCALATION,
                timestamp: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
            }).limit(100);

            if (privilegeEscalationAttempts.length > 0) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'authorization',
                    severity: 'high',
                    title: 'Privilege Escalation Attempts',
                    description: `${privilegeEscalationAttempts.length} privilege escalation attempts detected in the last 30 days`,
                    recommendation: 'Investigate privilege escalation attempts and strengthen access controls',
                    affectedResources: privilegeEscalationAttempts.map(log => log.ipAddress || 'unknown'),
                    timestamp: new Date()
                });
            }

            // Check for unauthorized access attempts
            const unauthorizedAttempts = await AuditLog.find({
                action: SecurityEventType.UNAUTHORIZED_ACCESS,
                timestamp: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
            }).limit(100);

            if (unauthorizedAttempts.length > 10) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'authorization',
                    severity: 'medium',
                    title: 'High Unauthorized Access Attempts',
                    description: `${unauthorizedAttempts.length} unauthorized access attempts in the last 7 days`,
                    recommendation: 'Review access patterns and consider implementing additional security measures',
                    affectedResources: [...new Set(unauthorizedAttempts.map(log => log.ipAddress || 'unknown'))],
                    timestamp: new Date()
                });
            }

        } catch (error) {
            logger.error('Authorization audit failed:', error);
        }

        return findings;
    }

    /**
     * Audit data protection measures
     */
    private async auditDataProtection(): Promise<SecurityAuditFinding[]> {
        const findings: SecurityAuditFinding[] = [];

        try {
            // Check for unencrypted API keys (this would need to check the actual encryption)
            const subscriptions = await APISubscription.find({}).select('apiName provider');

            // In a real implementation, you would check if the API keys are properly encrypted
            // For now, we'll assume they are and check for other data protection issues

            // Check for subscriptions without proper access controls
            const publicSubscriptions = await APISubscription.find({
                // This would check for subscriptions that might be publicly accessible
            }).limit(10);

            // Check for data export activities
            const dataExports = await AuditLog.find({
                action: SecurityEventType.DATA_EXPORT,
                timestamp: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
            });

            if (dataExports.length > 50) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'data_protection',
                    severity: 'medium',
                    title: 'High Data Export Activity',
                    description: `${dataExports.length} data export operations in the last 30 days`,
                    recommendation: 'Review data export patterns and ensure proper authorization',
                    affectedResources: [...new Set(dataExports.map(log => log.userId?.toString() || 'unknown'))],
                    timestamp: new Date()
                });
            }

            // Check for sensitive data in logs (this would scan log files)
            const sensitiveDataInLogs = await this.checkLogsForSensitiveData();
            if (sensitiveDataInLogs.length > 0) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'data_protection',
                    severity: 'high',
                    title: 'Sensitive Data in Logs',
                    description: 'Potential sensitive data found in application logs',
                    recommendation: 'Review logging practices and ensure sensitive data is not logged',
                    affectedResources: sensitiveDataInLogs,
                    timestamp: new Date()
                });
            }

        } catch (error) {
            logger.error('Data protection audit failed:', error);
        }

        return findings;
    }

    /**
     * Audit system configuration
     */
    private async auditConfiguration(): Promise<SecurityAuditFinding[]> {
        const findings: SecurityAuditFinding[] = [];

        try {
            // Check environment variables
            const requiredEnvVars = [
                'JWT_SECRET',
                'ENCRYPTION_KEY',
                'DATABASE_URL',
                'EMAIL_PASSWORD'
            ];

            const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
            if (missingEnvVars.length > 0) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'configuration',
                    severity: 'critical',
                    title: 'Missing Environment Variables',
                    description: `Critical environment variables are missing: ${missingEnvVars.join(', ')}`,
                    recommendation: 'Set all required environment variables with secure values',
                    affectedResources: missingEnvVars,
                    timestamp: new Date()
                });
            }

            // Check for development mode in production
            if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'configuration',
                    severity: 'high',
                    title: 'Development Mode Detected',
                    description: 'Application is not running in production mode',
                    recommendation: 'Set NODE_ENV to production for production deployments',
                    affectedResources: ['NODE_ENV'],
                    timestamp: new Date()
                });
            }

            // Check for weak JWT secret
            const jwtSecret = process.env.JWT_SECRET;
            if (jwtSecret && jwtSecret.length < 32) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'configuration',
                    severity: 'high',
                    title: 'Weak JWT Secret',
                    description: 'JWT secret is too short and may be vulnerable to brute force attacks',
                    recommendation: 'Use a strong, randomly generated JWT secret of at least 32 characters',
                    affectedResources: ['JWT_SECRET'],
                    timestamp: new Date()
                });
            }

        } catch (error) {
            logger.error('Configuration audit failed:', error);
        }

        return findings;
    }

    /**
     * Audit monitoring and logging
     */
    private async auditMonitoring(): Promise<SecurityAuditFinding[]> {
        const findings: SecurityAuditFinding[] = [];

        try {
            // Check for recent security events
            const recentSecurityEvents = await AuditLog.find({
                action: {
                    $in: [
                        SecurityEventType.SUSPICIOUS_ACTIVITY,
                        SecurityEventType.SECURITY_VIOLATION,
                        SecurityEventType.RATE_LIMIT_EXCEEDED
                    ]
                },
                timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
            });

            if (recentSecurityEvents.length > 100) {
                findings.push({
                    id: crypto.randomUUID(),
                    category: 'monitoring',
                    severity: 'high',
                    title: 'High Security Event Volume',
                    description: `${recentSecurityEvents.length} security events in the last 24 hours`,
                    recommendation: 'Investigate high volume of security events and consider additional protections',
                    affectedResources: ['security_monitoring'],
                    timestamp: new Date()
                });
            }

            // Check audit log retention
            const oldestAuditLog = await AuditLog.findOne({}).sort({ timestamp: 1 });
            if (oldestAuditLog) {
                const daysSinceOldest = (Date.now() - oldestAuditLog.timestamp.getTime()) / (1000 * 60 * 60 * 24);
                if (daysSinceOldest > 365) {
                    findings.push({
                        id: crypto.randomUUID(),
                        category: 'monitoring',
                        severity: 'low',
                        title: 'Long Audit Log Retention',
                        description: `Audit logs are being retained for ${Math.floor(daysSinceOldest)} days`,
                        recommendation: 'Consider implementing audit log archival and retention policies',
                        affectedResources: ['audit_logs'],
                        timestamp: new Date()
                    });
                }
            }

        } catch (error) {
            logger.error('Monitoring audit failed:', error);
        }

        return findings;
    }

    /**
     * Additional audit methods for comprehensive coverage
     */
    private async auditPasswordPolicies(): Promise<SecurityAuditFinding[]> {
        // Implementation for password policy audit
        return [];
    }

    private async auditSessionManagement(): Promise<SecurityAuditFinding[]> {
        // Implementation for session management audit
        return [];
    }

    private async auditEncryption(): Promise<SecurityAuditFinding[]> {
        // Implementation for encryption audit
        return [];
    }

    private async auditLogging(): Promise<SecurityAuditFinding[]> {
        // Implementation for logging audit
        return [];
    }

    private async auditNetworkSecurity(): Promise<SecurityAuditFinding[]> {
        // Implementation for network security audit
        return [];
    }

    /**
     * Check logs for sensitive data
     */
    private async checkLogsForSensitiveData(): Promise<string[]> {
        const sensitivePatterns = [
            /password/gi,
            /api[_-]?key/gi,
            /secret/gi,
            /token/gi,
            /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g // Credit card pattern
        ];

        const logFiles: string[] = [];

        try {
            // This would scan actual log files in a real implementation
            // For now, return empty array
            return [];
        } catch (error) {
            logger.error('Log scanning failed:', error);
            return [];
        }
    }

    /**
     * Generate audit summary
     */
    private generateSummary(findings: SecurityAuditFinding[]): SecurityAuditReport['summary'] {
        return {
            total: findings.length,
            critical: findings.filter(f => f.severity === 'critical').length,
            high: findings.filter(f => f.severity === 'high').length,
            medium: findings.filter(f => f.severity === 'medium').length,
            low: findings.filter(f => f.severity === 'low').length
        };
    }

    /**
     * Calculate security score (0-100)
     */
    private calculateSecurityScore(findings: SecurityAuditFinding[]): number {
        let score = 100;

        findings.forEach(finding => {
            switch (finding.severity) {
                case 'critical':
                    score -= 20;
                    break;
                case 'high':
                    score -= 10;
                    break;
                case 'medium':
                    score -= 5;
                    break;
                case 'low':
                    score -= 2;
                    break;
            }
        });

        return Math.max(0, score);
    }

    /**
     * Generate recommendations based on findings
     */
    private generateRecommendations(findings: SecurityAuditFinding[]): string[] {
        const recommendations = new Set<string>();

        findings.forEach(finding => {
            recommendations.add(finding.recommendation);
        });

        return Array.from(recommendations);
    }

    /**
     * Schedule periodic security audits
     */
    private schedulePeriodicAudits(): void {
        // Run daily security audit at 2 AM
        const scheduleAudit = () => {
            const now = new Date();
            const nextAudit = new Date();
            nextAudit.setHours(2, 0, 0, 0);

            if (nextAudit <= now) {
                nextAudit.setDate(nextAudit.getDate() + 1);
            }

            const timeUntilAudit = nextAudit.getTime() - now.getTime();

            setTimeout(async () => {
                try {
                    await this.runSecurityAudit();
                } catch (error) {
                    logger.error('Scheduled security audit failed:', error);
                }

                // Schedule next audit
                scheduleAudit();
            }, timeUntilAudit);
        };

        scheduleAudit();
        logger.info('Periodic security audits scheduled');
    }
}