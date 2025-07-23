'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Shield,
    Server,
    Database,
    Wifi,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Clock,
    Activity,
    Zap,
    HardDrive,
    Cpu,
    RefreshCw
} from 'lucide-react';

interface SystemMetric {
    id: string;
    name: string;
    status: 'healthy' | 'warning' | 'critical' | 'offline';
    value: string;
    description: string;
    lastChecked: string;
    trend?: 'up' | 'down' | 'stable';
    details?: {
        current: number;
        threshold: number;
        unit: string;
    };
}

interface ServiceStatus {
    id: string;
    name: string;
    status: 'online' | 'degraded' | 'offline';
    uptime: string;
    responseTime: number;
    lastIncident?: string;
}

interface SystemHealthWidgetProps {
    className?: string;
}

export function SystemHealthWidget({ className }: SystemHealthWidgetProps) {
    const [metrics, setMetrics] = useState<SystemMetric[]>([]);
    const [services, setServices] = useState<ServiceStatus[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

    // Mock data - in real app, this would come from API
    useEffect(() => {
        const mockMetrics: SystemMetric[] = [
            {
                id: '1',
                name: 'API Response Time',
                status: 'healthy',
                value: '145ms',
                description: 'Average response time across all endpoints',
                lastChecked: '2 minutes ago',
                trend: 'stable',
                details: {
                    current: 145,
                    threshold: 500,
                    unit: 'ms'
                }
            },
            {
                id: '2',
                name: 'Database Performance',
                status: 'healthy',
                value: '98.5%',
                description: 'Query success rate',
                lastChecked: '1 minute ago',
                trend: 'up',
                details: {
                    current: 98.5,
                    threshold: 95,
                    unit: '%'
                }
            },
            {
                id: '3',
                name: 'Memory Usage',
                status: 'warning',
                value: '78%',
                description: 'Server memory utilization',
                lastChecked: '30 seconds ago',
                trend: 'up',
                details: {
                    current: 78,
                    threshold: 80,
                    unit: '%'
                }
            },
            {
                id: '4',
                name: 'Disk Space',
                status: 'healthy',
                value: '45%',
                description: 'Storage utilization',
                lastChecked: '5 minutes ago',
                trend: 'stable',
                details: {
                    current: 45,
                    threshold: 85,
                    unit: '%'
                }
            },
            {
                id: '5',
                name: 'Error Rate',
                status: 'healthy',
                value: '0.02%',
                description: 'Application error rate',
                lastChecked: '1 minute ago',
                trend: 'down',
                details: {
                    current: 0.02,
                    threshold: 1,
                    unit: '%'
                }
            }
        ];

        const mockServices: ServiceStatus[] = [
            {
                id: '1',
                name: 'Authentication Service',
                status: 'online',
                uptime: '99.9%',
                responseTime: 120
            },
            {
                id: '2',
                name: 'Subscription API',
                status: 'online',
                uptime: '99.8%',
                responseTime: 180
            },
            {
                id: '3',
                name: 'Notification Service',
                status: 'degraded',
                uptime: '97.2%',
                responseTime: 450,
                lastIncident: '2 hours ago'
            },
            {
                id: '4',
                name: 'Analytics Engine',
                status: 'online',
                uptime: '99.5%',
                responseTime: 200
            }
        ];

        setTimeout(() => {
            setMetrics(mockMetrics);
            setServices(mockServices);
            setLoading(false);
            setLastUpdate(new Date());
        }, 1000);
    }, []);

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'healthy':
            case 'online':
                return <CheckCircle className="h-4 w-4 text-green-500" />;
            case 'warning':
            case 'degraded':
                return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
            case 'critical':
            case 'offline':
                return <XCircle className="h-4 w-4 text-red-500" />;
            default:
                return <Clock className="h-4 w-4 text-gray-500" />;
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'healthy':
            case 'online':
                return <Badge className="bg-green-100 text-green-800">Healthy</Badge>;
            case 'warning':
            case 'degraded':
                return <Badge className="bg-yellow-100 text-yellow-800">Warning</Badge>;
            case 'critical':
            case 'offline':
                return <Badge className="bg-red-100 text-red-800">Critical</Badge>;
            default:
                return <Badge variant="outline">Unknown</Badge>;
        }
    };

    const getMetricIcon = (name: string) => {
        if (name.includes('Response Time') || name.includes('Performance')) {
            return <Zap className="h-4 w-4 text-blue-500" />;
        } else if (name.includes('Memory') || name.includes('CPU')) {
            return <Cpu className="h-4 w-4 text-purple-500" />;
        } else if (name.includes('Disk') || name.includes('Storage')) {
            return <HardDrive className="h-4 w-4 text-orange-500" />;
        } else if (name.includes('Database')) {
            return <Database className="h-4 w-4 text-green-500" />;
        }
        return <Activity className="h-4 w-4 text-gray-500" />;
    };

    const getTrendIndicator = (trend?: string) => {
        if (!trend) return null;

        switch (trend) {
            case 'up':
                return <span className="text-green-600 text-xs">↗</span>;
            case 'down':
                return <span className="text-red-600 text-xs">↘</span>;
            default:
                return <span className="text-gray-600 text-xs">→</span>;
        }
    };

    const refreshData = () => {
        setLoading(true);
        // Simulate API call
        setTimeout(() => {
            setLoading(false);
            setLastUpdate(new Date());
        }, 1000);
    };

    const overallHealth = () => {
        const criticalCount = metrics.filter(m => m.status === 'critical').length;
        const warningCount = metrics.filter(m => m.status === 'warning').length;

        if (criticalCount > 0) return 'critical';
        if (warningCount > 0) return 'warning';
        return 'healthy';
    };

    return (
        <Card className={className}>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center">
                            <Shield className="h-5 w-5 mr-2" />
                            System Health
                        </CardTitle>
                        <CardDescription>
                            Real-time system metrics and service status
                        </CardDescription>
                    </div>
                    <div className="flex items-center space-x-2">
                        {getStatusBadge(overallHealth())}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={refreshData}
                            disabled={loading}
                        >
                            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                    </div>
                ) : (
                    <>
                        {/* System Metrics */}
                        <div>
                            <h3 className="text-sm font-medium text-gray-900 mb-3">System Metrics</h3>
                            <div className="grid grid-cols-1 gap-3">
                                {metrics.map((metric) => (
                                    <div key={metric.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border rounded-lg space-y-2 sm:space-y-0 touch-manipulation">
                                        <div className="flex items-center space-x-3 flex-1 min-w-0">
                                            {getMetricIcon(metric.name)}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center space-x-2">
                                                    <p className="text-sm font-medium text-gray-900 truncate">
                                                        {metric.name}
                                                    </p>
                                                    {getTrendIndicator(metric.trend)}
                                                </div>
                                                <p className="text-xs text-gray-600 line-clamp-2">
                                                    {metric.description}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between sm:justify-end space-x-2 flex-shrink-0">
                                            <span className="text-sm font-semibold text-gray-900">
                                                {metric.value}
                                            </span>
                                            {getStatusIcon(metric.status)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Service Status */}
                        <div>
                            <h3 className="text-sm font-medium text-gray-900 mb-3">Service Status</h3>
                            <div className="space-y-2">
                                {services.map((service) => (
                                    <div key={service.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border rounded-lg space-y-2 sm:space-y-0 touch-manipulation">
                                        <div className="flex items-center space-x-3 flex-1 min-w-0">
                                            <Server className="h-4 w-4 text-gray-500 flex-shrink-0" />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">
                                                    {service.name}
                                                </p>
                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                                                    <span>Uptime: {service.uptime}</span>
                                                    <span>Response: {service.responseTime}ms</span>
                                                    {service.lastIncident && (
                                                        <span className="text-yellow-600">
                                                            Last incident: {service.lastIncident}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between sm:justify-end space-x-2 flex-shrink-0">
                                            {getStatusBadge(service.status)}
                                            {getStatusIcon(service.status)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Quick Stats */}
                        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
                            <div className="text-center">
                                <p className="text-2xl font-bold text-green-600">
                                    {metrics.filter(m => m.status === 'healthy').length}
                                </p>
                                <p className="text-xs text-gray-600">Healthy</p>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-yellow-600">
                                    {metrics.filter(m => m.status === 'warning').length}
                                </p>
                                <p className="text-xs text-gray-600">Warnings</p>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-red-600">
                                    {metrics.filter(m => m.status === 'critical').length}
                                </p>
                                <p className="text-xs text-gray-600">Critical</p>
                            </div>
                        </div>

                        {/* Last Update */}
                        <div className="flex items-center justify-between pt-4 border-t border-gray-200 text-xs text-gray-600">
                            <span>Last updated: {lastUpdate.toLocaleTimeString()}</span>
                            <div className="flex items-center space-x-1">
                                <Wifi className="h-3 w-3" />
                                <span>Auto-refresh enabled</span>
                            </div>
                        </div>
                    </>
                )}
            </CardContent>
        </Card>
    );
}