import { Request, Response, NextFunction } from 'express';
import { register, collectDefaultMetrics, Counter, Histogram, Gauge } from 'prom-client';
import { loggingService, LogCategory } from './loggingService';

/**
 * Health status types
 */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy';

/**
 * Health check result interface
 */
export interface HealthCheckResult {
    status: HealthStatus;
    timestamp: Date;
    uptime: number;
    checks: {
        database?: { status: HealthStatus; details?: string };
        memory?: { status: HealthStatus; percentage: number };
        disk?: { status: HealthStatus; percentage: number };
    };
}

/**
 * Performance summary interface
 */
export interface PerformanceSummary {
    requests: { total: number; avgDuration: number };
    errors: { total: number; rate: number };
    authentication: { attempts: number; failures: number };
    database: { avgQueryTime: number };
    system: { memoryUsage: number; cpuUsage: number };
}

/**
 * Monitoring service for application metrics and health checks
 */
export class MonitoringService {
    private static instance: MonitoringService;
    private registry = register;

    // Prometheus metrics
    private httpRequestsTotal!: Counter<string>;
    private httpRequestDuration!: Histogram<string>;
    private httpRequestsInFlight!: Gauge<string>;
    private errorCounter!: Counter<string>;
    private authAttempts!: Counter<string>;
    private customMetrics: Map<string, Gauge<string>> = new Map();

    // Internal tracking
    private requestCount = 0;
    private errorCount = 0;
    private totalRequestTime = 0;
    private authAttemptCount = 0;
    private authFailureCount = 0;

    private constructor() {
        this.initializeMetrics();
        this.startDefaultMetricsCollection();
    }

    public static getInstance(): MonitoringService {
        if (!MonitoringService.instance) {
            MonitoringService.instance = new MonitoringService();
        }
        return MonitoringService.instance;
    }

    /**
     * Initialize Prometheus metrics
     */
    private initializeMetrics(): void {
        // HTTP request metrics
        this.httpRequestsTotal = new Counter({
            name: 'http_requests_total',
            help: 'Total number of HTTP requests',
            labelNames: ['method', 'route', 'status_code'],
            registers: [this.registry]
        });

        this.httpRequestDuration = new Histogram({
            name: 'http_request_duration_seconds',
            help: 'Duration of HTTP requests in seconds',
            labelNames: ['method', 'route', 'status_code'],
            buckets: [0.1, 0.5, 1, 2, 5, 10],
            registers: [this.registry]
        });

        this.httpRequestsInFlight = new Gauge({
            name: 'http_requests_in_flight',
            help: 'Number of HTTP requests currently being processed',
            registers: [this.registry]
        });

        // Error metrics
        this.errorCounter = new Counter({
            name: 'application_errors_total',
            help: 'Total number of application errors',
            labelNames: ['type', 'route'],
            registers: [this.registry]
        });

        // Authentication metrics
        this.authAttempts = new Counter({
            name: 'auth_attempts_total',
            help: 'Total number of authentication attempts',
            labelNames: ['result'],
            registers: [this.registry]
        });

        loggingService.info('Prometheus metrics initialized', {
            category: LogCategory.APPLICATION
        });
    }

    /**
     * Start collecting default system metrics
     */
    private startDefaultMetricsCollection(): void {
        collectDefaultMetrics({
            register: this.registry,
            prefix: 'api_subscription_manager_'
        });

        loggingService.info('Default metrics collection started', {
            category: LogCategory.APPLICATION
        });
    }

    /**
     * Get Prometheus registry
     */
    public getRegistry() {
        return this.registry;
    }

    /**
     * Get metrics in Prometheus format
     */
    public async getMetrics(): Promise<string> {
        return this.registry.metrics();
    }

    /**
     * HTTP metrics middleware
     */
    public httpMetricsMiddleware() {
        return (req: Request, res: Response, next: NextFunction) => {
            const startTime = Date.now();

            // Increment in-flight requests
            this.httpRequestsInFlight.inc();

            // Override res.end to capture metrics
            const originalEnd = res.end;
            res.end = function (chunk?: any, encoding?: any) {
                const duration = (Date.now() - startTime) / 1000;
                const route = req.route?.path || req.path;

                // Record metrics
                MonitoringService.instance.httpRequestsTotal.inc({
                    method: req.method,
                    route,
                    status_code: res.statusCode.toString()
                });

                MonitoringService.instance.httpRequestDuration.observe(
                    {
                        method: req.method,
                        route,
                        status_code: res.statusCode.toString()
                    },
                    duration
                );

                // Decrement in-flight requests
                MonitoringService.instance.httpRequestsInFlight.dec();

                // Update internal tracking
                MonitoringService.instance.requestCount++;
                MonitoringService.instance.totalRequestTime += duration * 1000; // Convert to ms

                // Track errors
                if (res.statusCode >= 400) {
                    MonitoringService.instance.errorCount++;
                }

                return originalEnd.call(this, chunk, encoding);
            };

            next();
        };
    }

    /**
     * Record an error
     */
    public recordError(type: string, route?: string): void {
        this.errorCounter.inc({
            type,
            route: route || 'unknown'
        });

        this.errorCount++;
    }

    /**
     * Record authentication attempt
     */
    public recordAuthAttempt(success: boolean): void {
        this.authAttempts.inc({
            result: success ? 'success' : 'failure'
        });

        this.authAttemptCount++;
        if (!success) {
            this.authFailureCount++;
        }
    }

    /**
     * Set custom metric
     */
    public setCustomMetric(name: string, value: number, labels?: Record<string, string>): void {
        let metric = this.customMetrics.get(name);

        if (!metric) {
            metric = new Gauge({
                name: `custom_${name}`,
                help: `Custom metric: ${name}`,
                labelNames: labels ? Object.keys(labels) : [],
                registers: [this.registry]
            });
            this.customMetrics.set(name, metric);
        }

        if (labels) {
            metric.set(labels, value);
        } else {
            metric.set(value);
        }
    }

    /**
     * Increment counter metric
     */
    public incrementCounter(name: string, labels?: Record<string, string>): void {
        const counterName = `custom_${name}`;
        let counter = this.registry.getSingleMetric(counterName) as Counter<string>;

        if (!counter) {
            counter = new Counter({
                name: counterName,
                help: `Custom counter: ${name}`,
                labelNames: labels ? Object.keys(labels) : [],
                registers: [this.registry]
            });
        }

        if (labels) {
            counter.inc(labels);
        } else {
            counter.inc();
        }
    }

    /**
     * Get basic health status
     */
    public getHealthStatus(): HealthCheckResult {
        const memoryUsage = process.memoryUsage();
        const totalMemory = memoryUsage.heapTotal;
        const usedMemory = memoryUsage.heapUsed;
        const memoryPercentage = (usedMemory / totalMemory) * 100;

        let status: HealthStatus = 'healthy';

        // Simple health check based on memory usage
        if (memoryPercentage > 90) {
            status = 'unhealthy';
        } else if (memoryPercentage > 80) {
            status = 'degraded';
        }

        return {
            status,
            timestamp: new Date(),
            uptime: process.uptime(),
            checks: {
                memory: {
                    status: memoryPercentage > 90 ? 'unhealthy' : memoryPercentage > 80 ? 'degraded' : 'healthy',
                    percentage: memoryPercentage
                }
            }
        };
    }

    /**
     * Get performance summary
     */
    public async getPerformanceSummary(): Promise<PerformanceSummary> {
        const avgRequestDuration = this.requestCount > 0 ? this.totalRequestTime / this.requestCount : 0;
        const errorRate = this.requestCount > 0 ? this.errorCount / this.requestCount : 0;
        const memoryUsage = process.memoryUsage();
        const memoryPercentage = (memoryUsage.heapUsed / memoryUsage.heapTotal);

        return {
            requests: {
                total: this.requestCount,
                avgDuration: avgRequestDuration
            },
            errors: {
                total: this.errorCount,
                rate: errorRate
            },
            authentication: {
                attempts: this.authAttemptCount,
                failures: this.authFailureCount
            },
            database: {
                avgQueryTime: 0 // Placeholder - would need database monitoring
            },
            system: {
                memoryUsage: memoryPercentage,
                cpuUsage: 0 // Placeholder - would need CPU monitoring
            }
        };
    }

    /**
     * Get error rate
     */
    public getErrorRate(): number {
        return this.requestCount > 0 ? this.errorCount / this.requestCount : 0;
    }

    /**
     * Reset metrics (for testing)
     */
    public resetMetrics(): void {
        this.requestCount = 0;
        this.errorCount = 0;
        this.totalRequestTime = 0;
        this.authAttemptCount = 0;
        this.authFailureCount = 0;

        // Clear custom metrics
        this.customMetrics.clear();

        loggingService.info('Metrics reset', {
            category: LogCategory.APPLICATION
        });
    }
}

// Export singleton instance
export const monitoringService = MonitoringService.getInstance();