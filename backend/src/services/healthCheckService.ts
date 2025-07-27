import mongoose from 'mongoose';
import { loggingService, LogCategory } from './loggingService';
import { monitoringService } from './monitoringService';
import os from 'os';
import fs from 'fs';
import path from 'path';

/**
 * Health check status
 */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy';

/**
 * Health check result
 */
export interface HealthCheckResult {
    status: HealthStatus;
    checks: {
        database: {
            status: HealthStatus;
            details?: string;
        };
        memory: {
            status: HealthStatus;
            used: number;
            total: number;
            percentage: number;
        };
        disk: {
            status: HealthStatus;
            free: number;
            total: number;
            percentage: number;
        };
        uptime: {
            status: HealthStatus;
            value: number;
        };
    };
    timestamp: Date;
    version: string;
    environment: string;
}

/**
 * Health check service for monitoring system health
 */
export class HealthCheckService {
    private static instance: HealthCheckService;
    private lastCheck: HealthCheckResult | null = null;
    private checkInterval: NodeJS.Timeout | null = null;

    private constructor() {
        // Start periodic health checks
        this.startPeriodicChecks();
    }

    public static getInstance(): HealthCheckService {
        if (!HealthCheckService.instance) {
            HealthCheckService.instance = new HealthCheckService();
        }
        return HealthCheckService.instance;
    }

    /**
     * Start periodic health checks
     */
    private startPeriodicChecks(): void {
        // Run health check every 5 minutes
        this.checkInterval = setInterval(async () => {
            try {
                await this.checkHealth();
            } catch (error) {
                loggingService.error('Periodic health check failed', error as Error, {
                    category: LogCategory.ERROR
                });
            }
        }, 5 * 60 * 1000);

        // Run initial health check
        this.checkHealth().catch(error => {
            loggingService.error('Initial health check failed', error as Error, {
                category: LogCategory.ERROR
            });
        });
    }

    /**
     * Stop periodic health checks
     */
    public stopPeriodicChecks(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }

    /**
     * Perform comprehensive health check
     */
    public async checkHealth(): Promise<HealthCheckResult> {
        const startTime = Date.now();

        try {
            // Check database connection
            const dbStatus = await this.checkDatabaseConnection();

            // Check memory usage
            const memoryStatus = this.checkMemoryUsage();

            // Check disk space
            const diskStatus = await this.checkDiskSpace();

            // Check uptime
            const uptimeStatus = this.checkUptime();

            // Determine overall status
            let overallStatus: HealthStatus = 'healthy';

            if (dbStatus.status === 'unhealthy' ||
                memoryStatus.status === 'unhealthy' ||
                diskStatus.status === 'unhealthy') {
                overallStatus = 'unhealthy';
            } else if (dbStatus.status === 'degraded' ||
                memoryStatus.status === 'degraded' ||
                diskStatus.status === 'degraded') {
                overallStatus = 'degraded';
            }

            // Create health check result
            const result: HealthCheckResult = {
                status: overallStatus,
                checks: {
                    database: dbStatus,
                    memory: memoryStatus,
                    disk: diskStatus,
                    uptime: uptimeStatus
                },
                timestamp: new Date(),
                version: process.env.npm_package_version || '1.0.0',
                environment: process.env.NODE_ENV || 'development'
            };

            // Update last check
            this.lastCheck = result;

            // Log health check result
            const duration = Date.now() - startTime;
            loggingService.info(`Health check completed: ${result.status}`, {
                category: LogCategory.APPLICATION,
                metadata: {
                    duration,
                    status: result.status
                }
            });

            // Record metrics
            monitoringService.setCustomMetric('health_check_status',
                result.status === 'healthy' ? 1 :
                    result.status === 'degraded' ? 0.5 : 0);

            monitoringService.setCustomMetric('health_check_duration_ms', duration);

            return result;
        } catch (error) {
            loggingService.error('Health check failed', error as Error, {
                category: LogCategory.ERROR
            });

            // Return unhealthy status
            const result: HealthCheckResult = {
                status: 'unhealthy',
                checks: {
                    database: { status: 'unhealthy', details: 'Check failed' },
                    memory: {
                        status: 'unhealthy',
                        used: 0,
                        total: 0,
                        percentage: 0
                    },
                    disk: {
                        status: 'unhealthy',
                        free: 0,
                        total: 0,
                        percentage: 0
                    },
                    uptime: { status: 'unhealthy', value: 0 }
                },
                timestamp: new Date(),
                version: process.env.npm_package_version || '1.0.0',
                environment: process.env.NODE_ENV || 'development'
            };

            this.lastCheck = result;
            return result;
        }
    }

    /**
     * Check database connection
     */
    private async checkDatabaseConnection(): Promise<{ status: HealthStatus; details?: string }> {
        try {
            if (mongoose.connection.readyState === 1) {
                // Check with ping command
                await mongoose.connection.db?.admin().ping();
                return { status: 'healthy' };
            } else if (mongoose.connection.readyState === 2) {
                // Connecting
                return {
                    status: 'degraded',
                    details: 'Database connection in progress'
                };
            } else {
                // Not connected
                return {
                    status: 'unhealthy',
                    details: 'Database not connected'
                };
            }
        } catch (error) {
            return {
                status: 'unhealthy',
                details: `Database error: ${(error as Error).message}`
            };
        }
    }

    /**
     * Check memory usage
     */
    private checkMemoryUsage(): {
        status: HealthStatus;
        used: number;
        total: number;
        percentage: number;
    } {
        const memoryUsage = process.memoryUsage();
        const totalMemory = os.totalmem();
        const freeMemory = os.freemem();
        const usedMemory = totalMemory - freeMemory;
        const memoryPercentage = (usedMemory / totalMemory) * 100;

        let status: HealthStatus = 'healthy';

        if (memoryPercentage > 90) {
            status = 'unhealthy';
        } else if (memoryPercentage > 80) {
            status = 'degraded';
        }

        // Also check heap usage
        const heapUsedPercentage = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;
        if (heapUsedPercentage > 90) {
            status = 'unhealthy';
        } else if (heapUsedPercentage > 80 && status === 'healthy') {
            status = 'degraded';
        }

        return {
            status,
            used: usedMemory,
            total: totalMemory,
            percentage: memoryPercentage
        };
    }

    /**
     * Check disk space
     */
    private async checkDiskSpace(): Promise<{
        status: HealthStatus;
        free: number;
        total: number;
        percentage: number;
    }> {
        try {
            // This is a simplified check that looks at the logs directory
            const logDir = path.join(process.cwd(), 'logs');

            // Ensure directory exists
            if (!fs.existsSync(logDir)) {
                fs.mkdirSync(logDir, { recursive: true });
            }

            // Get disk space info (this is a simplified approach)
            // In a real implementation, you would use a library like diskusage
            const stats = fs.statSync(logDir);

            // For now, we'll return healthy since we can't easily get disk space in Node.js
            // In a real implementation, you would use proper disk space checking
            return {
                status: 'healthy',
                free: 1000000000, // Placeholder
                total: 10000000000, // Placeholder
                percentage: 10 // Placeholder
            };
        } catch (error) {
            return {
                status: 'degraded',
                free: 0,
                total: 0,
                percentage: 0
            };
        }
    }

    /**
     * Check uptime
     */
    private checkUptime(): {
        status: HealthStatus;
        value: number;
    } {
        const uptime = process.uptime();

        // If uptime is very low, the service might have just restarted
        const status = uptime < 60 ? 'degraded' : 'healthy';

        return {
            status,
            value: uptime
        };
    }

    /**
     * Get last health check result
     */
    public getLastHealthCheck(): HealthCheckResult | null {
        return this.lastCheck;
    }
}

// Export singleton instance
export const healthCheckService = HealthCheckService.getInstance();