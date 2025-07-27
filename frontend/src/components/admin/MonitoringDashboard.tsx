'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useMonitoring } from '@/contexts/MonitoringContext';

interface HealthStatus {
    status: 'healthy' | 'degraded' | 'unhealthy';
    timestamp: string;
    checks: {
        database: { status: string; details?: string };
        memory: { status: string; used: number; total: number; percentage: number };
        disk: { status: string; free: number; total: number; percentage: number };
        uptime: { status: string; value: number };
    };
    version: string;
    environment: string;
}

interface PerformanceMetrics {
    requests: { total: number; avgDuration: number };
    errors: { total: number; rate: number };
    authentication: { attempts: number; failures: number };
    database: { avgQueryTime: number };
    system: { memoryUsage: number; cpuUsage: number };
}

const MonitoringDashboard: React.FC = () => {
    const { user } = useAuth();
    const router = useRouter();
    const { captureError } = useMonitoring();

    const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
    const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshInterval, setRefreshInterval] = useState<number>(30); // seconds

    // Fetch health status
    const fetchHealthStatus = async () => {
        try {
            const response = await fetch('/api/monitoring/health', {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`,
                },
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch health status: ${response.status}`);
            }

            const data = await response.json();
            setHealthStatus(data);
        } catch (error) {
            setError('Failed to fetch health status');
            captureError(error instanceof Error ? error : new Error('Failed to fetch health status'));
        }
    };

    // Fetch performance metrics
    const fetchPerformanceMetrics = async () => {
        try {
            const response = await fetch('/api/monitoring/performance', {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`,
                },
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch performance metrics: ${response.status}`);
            }

            const data = await response.json();
            setPerformanceMetrics(data.data);
        } catch (error) {
            setError('Failed to fetch performance metrics');
            captureError(error instanceof Error ? error : new Error('Failed to fetch performance metrics'));
        } finally {
            setLoading(false);
        }
    };

    // Refresh data
    const refreshData = () => {
        setLoading(true);
        Promise.all([
            fetchHealthStatus(),
            fetchPerformanceMetrics()
        ]).finally(() => {
            setLoading(false);
        });
    };

    // Set up auto-refresh
    useEffect(() => {
        // Initial fetch
        refreshData();

        // Set up interval
        const intervalId = setInterval(() => {
            refreshData();
        }, refreshInterval * 1000);

        // Clean up
        return () => clearInterval(intervalId);
    }, [refreshInterval]);

    // Check if user is admin
    useEffect(() => {
        if (user && user.role !== 'admin' && user.role !== 'super_admin') {
            router.push('/unauthorized');
        }
    }, [user, router]);

    // Format bytes to human-readable format
    const formatBytes = (bytes: number): string => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    // Format seconds to human-readable format
    const formatUptime = (seconds: number): string => {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);

        return `${days}d ${hours}h ${minutes}m ${secs}s`;
    };

    // Get status color
    const getStatusColor = (status: string): string => {
        switch (status) {
            case 'healthy':
                return 'bg-green-500';
            case 'degraded':
                return 'bg-yellow-500';
            case 'unhealthy':
                return 'bg-red-500';
            default:
                return 'bg-gray-500';
        }
    };

    if (!user) {
        return <div className="p-4">Loading...</div>;
    }

    return (
        <div className="p-4">
            <h1 className="text-2xl font-bold mb-4">System Monitoring</h1>

            {/* Controls */}
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center">
                    <label htmlFor="refresh-interval" className="mr-2">Auto-refresh:</label>
                    <select
                        id="refresh-interval"
                        value={refreshInterval}
                        onChange={(e) => setRefreshInterval(Number(e.target.value))}
                        className="border rounded p-1"
                    >
                        <option value="10">10 seconds</option>
                        <option value="30">30 seconds</option>
                        <option value="60">1 minute</option>
                        <option value="300">5 minutes</option>
                    </select>
                </div>

                <button
                    onClick={refreshData}
                    disabled={loading}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-blue-300"
                >
                    {loading ? 'Refreshing...' : 'Refresh Now'}
                </button>
            </div>

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
                    {error}
                </div>
            )}

            {/* Health Status */}
            <div className="mb-8">
                <h2 className="text-xl font-semibold mb-2">System Health</h2>

                {healthStatus ? (
                    <div className="bg-white shadow rounded-lg p-4">
                        <div className="flex items-center mb-4">
                            <div className={`w-4 h-4 rounded-full mr-2 ${getStatusColor(healthStatus.status)}`}></div>
                            <span className="font-semibold capitalize">{healthStatus.status}</span>
                            <span className="ml-auto text-sm text-gray-500">
                                Last updated: {new Date(healthStatus.timestamp).toLocaleString()}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Database */}
                            <div className="border rounded p-3">
                                <div className="flex items-center mb-2">
                                    <div className={`w-3 h-3 rounded-full mr-2 ${getStatusColor(healthStatus.checks.database.status)}`}></div>
                                    <h3 className="font-semibold">Database</h3>
                                </div>
                                <p className="text-sm">
                                    {healthStatus.checks.database.details || 'Connected'}
                                </p>
                            </div>

                            {/* Memory */}
                            <div className="border rounded p-3">
                                <div className="flex items-center mb-2">
                                    <div className={`w-3 h-3 rounded-full mr-2 ${getStatusColor(healthStatus.checks.memory.status)}`}></div>
                                    <h3 className="font-semibold">Memory</h3>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2.5">
                                    <div
                                        className={`h-2.5 rounded-full ${healthStatus.checks.memory.percentage > 80 ? 'bg-red-500' : 'bg-blue-500'}`}
                                        style={{ width: `${healthStatus.checks.memory.percentage}%` }}
                                    ></div>
                                </div>
                                <p className="text-sm mt-1">
                                    {formatBytes(healthStatus.checks.memory.used)} / {formatBytes(healthStatus.checks.memory.total)}
                                    {' '}({healthStatus.checks.memory.percentage.toFixed(1)}%)
                                </p>
                            </div>

                            {/* Disk */}
                            <div className="border rounded p-3">
                                <div className="flex items-center mb-2">
                                    <div className={`w-3 h-3 rounded-full mr-2 ${getStatusColor(healthStatus.checks.disk.status)}`}></div>
                                    <h3 className="font-semibold">Disk</h3>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2.5">
                                    <div
                                        className={`h-2.5 rounded-full ${healthStatus.checks.disk.percentage > 80 ? 'bg-red-500' : 'bg-blue-500'}`}
                                        style={{ width: `${healthStatus.checks.disk.percentage}%` }}
                                    ></div>
                                </div>
                                <p className="text-sm mt-1">
                                    {formatBytes(healthStatus.checks.disk.free)} free / {formatBytes(healthStatus.checks.disk.total)}
                                    {' '}({healthStatus.checks.disk.percentage.toFixed(1)}% used)
                                </p>
                            </div>

                            {/* Uptime */}
                            <div className="border rounded p-3">
                                <div className="flex items-center mb-2">
                                    <div className={`w-3 h-3 rounded-full mr-2 ${getStatusColor(healthStatus.checks.uptime.status)}`}></div>
                                    <h3 className="font-semibold">Uptime</h3>
                                </div>
                                <p className="text-sm">
                                    {formatUptime(healthStatus.checks.uptime.value)}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 text-sm text-gray-500">
                            Version: {healthStatus.version} | Environment: {healthStatus.environment}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white shadow rounded-lg p-4 flex justify-center items-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                )}
            </div>

            {/* Performance Metrics */}
            <div className="mb-8">
                <h2 className="text-xl font-semibold mb-2">Performance Metrics</h2>

                {performanceMetrics ? (
                    <div className="bg-white shadow rounded-lg p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {/* Request Metrics */}
                            <div className="border rounded p-3">
                                <h3 className="font-semibold mb-2">Requests</h3>
                                <div className="flex justify-between">
                                    <span>Total:</span>
                                    <span className="font-medium">{performanceMetrics.requests.total.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Avg Duration:</span>
                                    <span className="font-medium">{performanceMetrics.requests.avgDuration.toFixed(2)} ms</span>
                                </div>
                            </div>

                            {/* Error Metrics */}
                            <div className="border rounded p-3">
                                <h3 className="font-semibold mb-2">Errors</h3>
                                <div className="flex justify-between">
                                    <span>Total:</span>
                                    <span className="font-medium">{performanceMetrics.errors.total.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Error Rate:</span>
                                    <span className={`font-medium ${performanceMetrics.errors.rate > 0.05 ? 'text-red-500' : 'text-green-500'}`}>
                                        {(performanceMetrics.errors.rate * 100).toFixed(2)}%
                                    </span>
                                </div>
                            </div>

                            {/* Authentication Metrics */}
                            <div className="border rounded p-3">
                                <h3 className="font-semibold mb-2">Authentication</h3>
                                <div className="flex justify-between">
                                    <span>Attempts:</span>
                                    <span className="font-medium">{performanceMetrics.authentication.attempts.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Failures:</span>
                                    <span className={`font-medium ${performanceMetrics.authentication.failures > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                        {performanceMetrics.authentication.failures.toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            {/* System Metrics */}
                            <div className="border rounded p-3">
                                <h3 className="font-semibold mb-2">System</h3>
                                <div className="flex justify-between">
                                    <span>Memory Usage:</span>
                                    <span className={`font-medium ${performanceMetrics.system.memoryUsage > 0.8 ? 'text-red-500' : 'text-green-500'}`}>
                                        {(performanceMetrics.system.memoryUsage * 100).toFixed(1)}%
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span>CPU Usage:</span>
                                    <span className={`font-medium ${performanceMetrics.system.cpuUsage > 0.8 ? 'text-red-500' : 'text-green-500'}`}>
                                        {(performanceMetrics.system.cpuUsage * 100).toFixed(1)}%
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-white shadow rounded-lg p-4 flex justify-center items-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2">
                <a
                    href="/api/monitoring/metrics"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
                >
                    View Raw Metrics
                </a>

                <a
                    href="/api/monitoring/logs/stats"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
                >
                    View Log Stats
                </a>
            </div>
        </div>
    );
};

export default MonitoringDashboard;