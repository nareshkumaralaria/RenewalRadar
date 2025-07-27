import { loggingService, LogCategory } from './loggingService';
import { monitoringService } from './monitoringService';
import { healthCheckService } from './healthCheckService';
import nodemailer from 'nodemailer';

/**
 * Alert severity levels
 */
export enum AlertSeverity {
    LOW = 'low',
    MEDIUM = 'medium',
    HIGH = 'high',
    CRITICAL = 'critical'
}

/**
 * Alert types
 */
export enum AlertType {
    SYSTEM_HEALTH = 'system_health',
    PERFORMANCE = 'performance',
    ERROR_RATE = 'error_rate',
    AUTHENTICATION = 'authentication',
    DATABASE = 'database',
    CUSTOM = 'custom'
}

/**
 * Alert configuration
 */
export interface AlertRule {
    id: string;
    name: string;
    type: AlertType;
    severity: AlertSeverity;
    condition: string;
    threshold: number;
    enabled: boolean;
    recipients: string[];
    cooldownMinutes: number;
    lastTriggered?: Date;
}

/**
 * Alert instance
 */
export interface Alert {
    id: string;
    ruleId: string;
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    message: string;
    timestamp: Date;
    resolved: boolean;
    resolvedAt?: Date;
    metadata?: Record<string, any>;
}

/**
 * Alerting service for monitoring system health and performance
 */
export class AlertingService {
    private static instance: AlertingService;
    private alerts: Alert[] = [];
    private alertRules: AlertRule[] = [];
    private emailTransporter: nodemailer.Transporter | null = null;
    private checkInterval: NodeJS.Timeout | null = null;

    private constructor() {
        this.initializeEmailTransporter();
        this.initializeDefaultRules();
        this.startAlertChecking();
    }

    public static getInstance(): AlertingService {
        if (!AlertingService.instance) {
            AlertingService.instance = new AlertingService();
        }
        return AlertingService.instance;
    }

    /**
     * Initialize email transporter
     */
    private initializeEmailTransporter(): void {
        try {
            if (process.env.SMTP_HOST && process.env.SMTP_PORT) {
                this.emailTransporter = nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: parseInt(process.env.SMTP_PORT),
                    secure: process.env.SMTP_SECURE === 'true',
                    auth: {
                        user: process.env.SMTP_USER,
                        pass: process.env.SMTP_PASS,
                    },
                });

                loggingService.info('Email transporter initialized for alerting', {
                    category: LogCategory.APPLICATION
                });
            } else {
                loggingService.warn('SMTP configuration not found, email alerts disabled', {
                    category: LogCategory.APPLICATION
                });
            }
        } catch (error) {
            loggingService.error('Failed to initialize email transporter', error as Error, {
                category: LogCategory.ERROR
            });
        }
    }

    /**
     * Initialize default alert rules
     */
    private initializeDefaultRules(): void {
        this.alertRules = [
            {
                id: 'system_health_critical',
                name: 'System Health Critical',
                type: AlertType.SYSTEM_HEALTH,
                severity: AlertSeverity.CRITICAL,
                condition: 'health_status_unhealthy',
                threshold: 1,
                enabled: true,
                recipients: process.env.ALERT_RECIPIENTS?.split(',') || [],
                cooldownMinutes: 15
            },
            {
                id: 'high_error_rate',
                name: 'High Error Rate',
                type: AlertType.ERROR_RATE,
                severity: AlertSeverity.HIGH,
                condition: 'error_rate_above_threshold',
                threshold: 0.05, // 5%
                enabled: true,
                recipients: process.env.ALERT_RECIPIENTS?.split(',') || [],
                cooldownMinutes: 10
            },
            {
                id: 'memory_usage_high',
                name: 'High Memory Usage',
                type: AlertType.PERFORMANCE,
                severity: AlertSeverity.MEDIUM,
                condition: 'memory_usage_above_threshold',
                threshold: 0.85, // 85%
                enabled: true,
                recipients: process.env.ALERT_RECIPIENTS?.split(',') || [],
                cooldownMinutes: 30
            },
            {
                id: 'database_connection_failed',
                name: 'Database Connection Failed',
                type: AlertType.DATABASE,
                severity: AlertSeverity.CRITICAL,
                condition: 'database_unhealthy',
                threshold: 1,
                enabled: true,
                recipients: process.env.ALERT_RECIPIENTS?.split(',') || [],
                cooldownMinutes: 5
            },
            {
                id: 'authentication_failures',
                name: 'High Authentication Failures',
                type: AlertType.AUTHENTICATION,
                severity: AlertSeverity.MEDIUM,
                condition: 'auth_failure_rate_high',
                threshold: 10, // 10 failures per minute
                enabled: true,
                recipients: process.env.ALERT_RECIPIENTS?.split(',') || [],
                cooldownMinutes: 15
            }
        ];

        loggingService.info(`Initialized ${this.alertRules.length} default alert rules`, {
            category: LogCategory.APPLICATION
        });
    }

    /**
     * Start periodic alert checking
     */
    private startAlertChecking(): void {
        // Check alerts every minute
        this.checkInterval = setInterval(async () => {
            try {
                await this.checkAlerts();
            } catch (error) {
                loggingService.error('Alert checking failed', error as Error, {
                    category: LogCategory.ERROR
                });
            }
        }, 60 * 1000);

        loggingService.info('Alert checking started', {
            category: LogCategory.APPLICATION
        });
    }

    /**
     * Stop alert checking
     */
    public stopAlertChecking(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            loggingService.info('Alert checking stopped', {
                category: LogCategory.APPLICATION
            });
        }
    }

    /**
     * Check all alert rules
     */
    private async checkAlerts(): Promise<void> {
        for (const rule of this.alertRules) {
            if (!rule.enabled) continue;

            // Check cooldown period
            if (rule.lastTriggered) {
                const cooldownMs = rule.cooldownMinutes * 60 * 1000;
                if (Date.now() - rule.lastTriggered.getTime() < cooldownMs) {
                    continue;
                }
            }

            try {
                const shouldTrigger = await this.evaluateAlertRule(rule);
                if (shouldTrigger) {
                    await this.triggerAlert(rule);
                }
            } catch (error) {
                loggingService.error(`Failed to evaluate alert rule: ${rule.name}`, error as Error, {
                    category: LogCategory.ERROR,
                    metadata: { ruleId: rule.id }
                });
            }
        }
    }

    /**
     * Evaluate if an alert rule should trigger
     */
    private async evaluateAlertRule(rule: AlertRule): Promise<boolean> {
        switch (rule.condition) {
            case 'health_status_unhealthy':
                const health = await healthCheckService.checkHealth();
                return health.status === 'unhealthy';

            case 'error_rate_above_threshold':
                const errorRate = monitoringService.getErrorRate();
                return errorRate > rule.threshold;

            case 'memory_usage_above_threshold':
                const health2 = await healthCheckService.checkHealth();
                return health2.checks.memory.percentage / 100 > rule.threshold;

            case 'database_unhealthy':
                const health3 = await healthCheckService.checkHealth();
                return health3.checks.database.status === 'unhealthy';

            case 'auth_failure_rate_high':
                // This would need to be implemented based on your authentication metrics
                return false; // Placeholder

            default:
                return false;
        }
    }

    /**
     * Trigger an alert
     */
    private async triggerAlert(rule: AlertRule): Promise<void> {
        const alert: Alert = {
            id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            ruleId: rule.id,
            type: rule.type,
            severity: rule.severity,
            title: rule.name,
            message: await this.generateAlertMessage(rule),
            timestamp: new Date(),
            resolved: false
        };

        // Add to alerts list
        this.alerts.unshift(alert);

        // Keep only last 1000 alerts
        if (this.alerts.length > 1000) {
            this.alerts = this.alerts.slice(0, 1000);
        }

        // Update rule last triggered time
        rule.lastTriggered = new Date();

        // Log the alert
        loggingService.warn(`Alert triggered: ${alert.title}`, {
            category: LogCategory.ALERT,
            metadata: {
                alertId: alert.id,
                ruleId: rule.id,
                severity: alert.severity,
                type: alert.type
            }
        });

        // Send email notification
        if (this.emailTransporter && rule.recipients.length > 0) {
            await this.sendEmailAlert(alert, rule);
        }

        // Record alert metric
        monitoringService.incrementCounter('alerts_triggered_total', {
            type: alert.type,
            severity: alert.severity
        });
    }

    /**
     * Generate alert message
     */
    private async generateAlertMessage(rule: AlertRule): Promise<string> {
        switch (rule.condition) {
            case 'health_status_unhealthy':
                const health = await healthCheckService.checkHealth();
                return `System health is unhealthy. Database: ${health.checks.database.status}, Memory: ${health.checks.memory.percentage.toFixed(1)}%`;

            case 'error_rate_above_threshold':
                const errorRate = monitoringService.getErrorRate();
                return `Error rate is ${(errorRate * 100).toFixed(2)}%, which exceeds the threshold of ${(rule.threshold * 100).toFixed(2)}%`;

            case 'memory_usage_above_threshold':
                const health2 = await healthCheckService.checkHealth();
                return `Memory usage is ${health2.checks.memory.percentage.toFixed(1)}%, which exceeds the threshold of ${(rule.threshold * 100).toFixed(1)}%`;

            case 'database_unhealthy':
                return 'Database connection is unhealthy or unavailable';

            default:
                return `Alert condition "${rule.condition}" has been triggered`;
        }
    }

    /**
     * Send email alert
     */
    private async sendEmailAlert(alert: Alert, rule: AlertRule): Promise<void> {
        if (!this.emailTransporter) return;

        try {
            const mailOptions = {
                from: process.env.SMTP_FROM || 'alerts@company.com',
                to: rule.recipients.join(','),
                subject: `[${alert.severity.toUpperCase()}] ${alert.title}`,
                html: `
          <h2>System Alert</h2>
          <p><strong>Alert:</strong> ${alert.title}</p>
          <p><strong>Severity:</strong> ${alert.severity.toUpperCase()}</p>
          <p><strong>Type:</strong> ${alert.type}</p>
          <p><strong>Time:</strong> ${alert.timestamp.toISOString()}</p>
          <p><strong>Message:</strong> ${alert.message}</p>
          <hr>
          <p><em>This is an automated alert from the API Subscription Manager monitoring system.</em></p>
        `
            };

            await this.emailTransporter.sendMail(mailOptions);

            loggingService.info(`Alert email sent successfully`, {
                category: LogCategory.APPLICATION,
                metadata: {
                    alertId: alert.id,
                    recipients: rule.recipients.length
                }
            });
        } catch (error) {
            loggingService.error('Failed to send alert email', error as Error, {
                category: LogCategory.ERROR,
                metadata: {
                    alertId: alert.id,
                    recipients: rule.recipients
                }
            });
        }
    }

    /**
     * Get all alerts
     */
    public getAlerts(limit = 100): Alert[] {
        return this.alerts.slice(0, limit);
    }

    /**
     * Get unresolved alerts
     */
    public getUnresolvedAlerts(): Alert[] {
        return this.alerts.filter(alert => !alert.resolved);
    }

    /**
     * Resolve an alert
     */
    public resolveAlert(alertId: string): boolean {
        const alert = this.alerts.find(a => a.id === alertId);
        if (alert && !alert.resolved) {
            alert.resolved = true;
            alert.resolvedAt = new Date();

            loggingService.info(`Alert resolved: ${alert.title}`, {
                category: LogCategory.APPLICATION,
                metadata: { alertId }
            });

            return true;
        }
        return false;
    }

    /**
     * Add custom alert rule
     */
    public addAlertRule(rule: Omit<AlertRule, 'id'>): string {
        const id = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const newRule: AlertRule = { ...rule, id };

        this.alertRules.push(newRule);

        loggingService.info(`Custom alert rule added: ${rule.name}`, {
            category: LogCategory.APPLICATION,
            metadata: { ruleId: id }
        });

        return id;
    }

    /**
     * Get alert rules
     */
    public getAlertRules(): AlertRule[] {
        return [...this.alertRules];
    }

    /**
     * Update alert rule
     */
    public updateAlertRule(ruleId: string, updates: Partial<AlertRule>): boolean {
        const ruleIndex = this.alertRules.findIndex(r => r.id === ruleId);
        if (ruleIndex !== -1) {
            this.alertRules[ruleIndex] = { ...this.alertRules[ruleIndex], ...updates };

            loggingService.info(`Alert rule updated: ${ruleId}`, {
                category: LogCategory.APPLICATION,
                metadata: { ruleId, updates }
            });

            return true;
        }
        return false;
    }

    /**
     * Delete alert rule
     */
    public deleteAlertRule(ruleId: string): boolean {
        const ruleIndex = this.alertRules.findIndex(r => r.id === ruleId);
        if (ruleIndex !== -1) {
            const rule = this.alertRules[ruleIndex];
            this.alertRules.splice(ruleIndex, 1);

            loggingService.info(`Alert rule deleted: ${rule.name}`, {
                category: LogCategory.APPLICATION,
                metadata: { ruleId }
            });

            return true;
        }
        return false;
    }

    /**
     * Trigger custom alert
     */
    public async triggerCustomAlert(
        title: string,
        message: string,
        severity: AlertSeverity = AlertSeverity.MEDIUM,
        type: AlertType = AlertType.CUSTOM,
        metadata?: Record<string, any>
    ): Promise<string> {
        const alert: Alert = {
            id: `custom_alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            ruleId: 'custom',
            type,
            severity,
            title,
            message,
            timestamp: new Date(),
            resolved: false,
            metadata
        };

        this.alerts.unshift(alert);

        loggingService.warn(`Custom alert triggered: ${title}`, {
            category: LogCategory.ALERT,
            metadata: {
                alertId: alert.id,
                severity,
                type,
                customMetadata: metadata
            }
        });

        return alert.id;
    }
}

// Export singleton instance
export const alertingService = AlertingService.getInstance();