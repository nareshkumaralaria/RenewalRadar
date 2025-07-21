'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    FileText,
    Download,
    Calendar,
    Settings,
    AlertTriangle,
    CheckCircle,
    Clock,
    FileSpreadsheet,
    FileImage,
    Send,
    History
} from 'lucide-react';
import { api } from '@/lib/api';

interface ReportTemplate {
    id: string;
    name: string;
    description: string;
    type: string;
}

interface GeneratedReport {
    id: string;
    format: string;
    title: string;
    fileSize: number;
    generatedAt: string;
    expiresAt: string;
}

interface ReportGeneratorProps {
    userRole: 'super_admin' | 'admin' | 'developer';
}

export function ReportGenerator({ userRole }: ReportGeneratorProps) {
    const [templates, setTemplates] = useState<ReportTemplate[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Form state
    const [selectedTemplate, setSelectedTemplate] = useState<string>('');
    const [reportFormat, setReportFormat] = useState<'csv' | 'pdf'>('csv');
    const [customTitle, setCustomTitle] = useState('');
    const [includeCharts, setIncludeCharts] = useState(false);

    // Filters
    const [dateRange, setDateRange] = useState('last-12-months');
    const [selectedProviders] = useState<string[]>([]);
    const [selectedStatus] = useState<string[]>(['active']);

    // Scheduling
    const [scheduleFrequency, setScheduleFrequency] = useState('monthly');
    const [scheduleRecipients, setScheduleRecipients] = useState<string>('');

    // Generated reports
    const [generatedReports, setGeneratedReports] = useState<GeneratedReport[]>([]);

    const canGenerateReports = ['super_admin', 'admin'].includes(userRole);

    useEffect(() => {
        if (canGenerateReports) {
            loadTemplates();
            loadReportHistory();
        }
    }, [canGenerateReports]);

    const loadTemplates = async () => {
        try {
            const response = await api.get('/reports/templates');
            if (response.data.success) {
                setTemplates(response.data.data.templates);
            }
        } catch (error) {
            console.error('Failed to load templates:', error);
        }
    };

    const loadReportHistory = async () => {
        try {
            const response = await api.get('/reports/history?limit=5');
            if (response.data.success) {
                setGeneratedReports(response.data.data.reports);
            }
        } catch (error) {
            console.error('Failed to load report history:', error);
        }
    };

    const generateReport = async () => {
        try {
            setLoading(true);
            setError(null);
            setSuccess(null);

            const filters: Record<string, string | Date | string[]> = {};

            // Apply date range filter
            const now = new Date();
            let startDate: Date | undefined;
            let endDate: Date | undefined;

            switch (dateRange) {
                case 'last-30-days':
                    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-90-days':
                    startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
                    endDate = now;
                    break;
                case 'last-12-months':
                    startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1);
                    endDate = now;
                    break;
                case 'current-year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    endDate = now;
                    break;
            }

            if (startDate) filters.startDate = startDate.toISOString();
            if (endDate) filters.endDate = endDate.toISOString();
            if (selectedProviders.length > 0) filters.providers = selectedProviders;
            if (selectedStatus.length > 0) filters.status = selectedStatus;

            const payload = {
                templateId: selectedTemplate || undefined,
                format: reportFormat,
                filters,
                customTitle: customTitle || undefined,
                includeCharts
            };

            const response = await api.post('/reports/generate', payload);

            if (response.data.success) {
                const report = response.data.data.report;
                setSuccess(`Report generated successfully! File size: ${(report.fileSize / 1024).toFixed(1)} KB`);

                // Add to generated reports list
                setGeneratedReports(prev => [report, ...prev.slice(0, 4)]);

                // Auto-download the report
                setTimeout(() => {
                    downloadReport(report.id);
                }, 1000);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to generate report'
                : 'Failed to generate report';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const downloadReport = async (reportId: string) => {
        try {
            const response = await api.get(`/reports/download/${reportId}`, {
                responseType: 'blob'
            });

            // Create download link
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;

            // Get filename from response headers or use default
            const contentDisposition = response.headers['content-disposition'];
            let filename = 'report.csv';
            if (contentDisposition) {
                const filenameMatch = contentDisposition.match(/filename="(.+)"/);
                if (filenameMatch) {
                    filename = filenameMatch[1];
                }
            }

            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Failed to download report:', error);
            setError('Failed to download report');
        }
    };

    const scheduleReport = async () => {
        try {
            setLoading(true);
            setError(null);

            const recipients = scheduleRecipients.split(',').map(email => email.trim()).filter(email => email);

            const payload = {
                templateId: selectedTemplate,
                format: reportFormat,
                schedule: scheduleFrequency,
                recipients,
                filters: {
                    // Use current filter settings for scheduled reports
                    status: selectedStatus,
                    providers: selectedProviders
                }
            };

            const response = await api.post('/reports/schedule', payload);

            if (response.data.success) {
                setSuccess('Report scheduled successfully!');
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to schedule report'
                : 'Failed to schedule report';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const formatFileSize = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const shareReport = async (reportId: string) => {
        try {
            // Simple implementation - in a full app, you'd show a modal to collect recipients
            const recipients = prompt('Enter email addresses (comma-separated):');
            if (!recipients) return;

            const emailList = recipients.split(',').map(email => email.trim()).filter(email => email);
            if (emailList.length === 0) {
                setError('Please enter valid email addresses');
                return;
            }

            const response = await api.post(`/reports/share/${reportId}`, {
                recipients: emailList,
                message: 'Please find the attached cost analytics report.'
            });

            if (response.data.success) {
                setSuccess(`Report shared with ${emailList.length} recipient(s)`);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to share report'
                : 'Failed to share report';
            setError(errorMessage);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString();
    };

    if (!canGenerateReports) {
        return (
            <div className="space-y-6">
                <Card>
                    <CardContent className="pt-6">
                        <div className="text-center py-8">
                            <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Access Restricted</h3>
                            <p className="text-gray-600">
                                You need admin privileges to generate reports.
                            </p>
                            <Badge variant="outline" className="mt-2">
                                Role: {userRole}
                            </Badge>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center">
                        <FileText className="w-6 h-6 mr-2" />
                        Report Generator
                    </h1>
                    <p className="text-gray-600">Generate and export cost analytics reports</p>
                </div>
            </div>

            {/* Messages */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {success && (
                <Alert className="border-green-200 bg-green-50">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">{success}</AlertDescription>
                </Alert>
            )}

            <Tabs defaultValue="generate" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="generate">Generate Report</TabsTrigger>
                    <TabsTrigger value="schedule">Schedule Reports</TabsTrigger>
                    <TabsTrigger value="history">Report History</TabsTrigger>
                </TabsList>

                <TabsContent value="generate" className="space-y-6">
                    {/* Report Configuration */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Settings className="w-5 h-5 mr-2" />
                                Report Configuration
                            </CardTitle>
                            <CardDescription>
                                Configure your report settings and filters
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <Label htmlFor="template">Report Template</Label>
                                    <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a template" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="">Custom Report</SelectItem>
                                            {templates.map((template) => (
                                                <SelectItem key={template.id} value={template.id}>
                                                    {template.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="format">Export Format</Label>
                                    <Select value={reportFormat} onValueChange={(value: 'csv' | 'pdf') => setReportFormat(value)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="csv">
                                                <div className="flex items-center">
                                                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                                                    CSV (Excel Compatible)
                                                </div>
                                            </SelectItem>
                                            <SelectItem value="pdf">
                                                <div className="flex items-center">
                                                    <FileImage className="w-4 h-4 mr-2" />
                                                    PDF (Formatted Report)
                                                </div>
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="customTitle">Custom Title (Optional)</Label>
                                    <Input
                                        id="customTitle"
                                        value={customTitle}
                                        onChange={(e) => setCustomTitle(e.target.value)}
                                        placeholder="Enter custom report title"
                                    />
                                </div>

                                <div>
                                    <Label htmlFor="dateRange">Date Range</Label>
                                    <Select value={dateRange} onValueChange={setDateRange}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="last-30-days">Last 30 Days</SelectItem>
                                            <SelectItem value="last-90-days">Last 90 Days</SelectItem>
                                            <SelectItem value="last-12-months">Last 12 Months</SelectItem>
                                            <SelectItem value="current-year">Current Year</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="flex items-center space-x-2">
                                <input
                                    id="includeCharts"
                                    type="checkbox"
                                    checked={includeCharts}
                                    onChange={(e) => setIncludeCharts(e.target.checked)}
                                    className="rounded border-gray-300"
                                />
                                <Label htmlFor="includeCharts">Include charts and visualizations (PDF only)</Label>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Generate Button */}
                    <Card>
                        <CardContent className="pt-6">
                            <Button
                                onClick={generateReport}
                                disabled={loading}
                                className="w-full"
                                size="lg"
                            >
                                {loading ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                        Generating Report...
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-4 h-4 mr-2" />
                                        Generate & Download Report
                                    </>
                                )}
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="schedule" className="space-y-6">
                    {/* Schedule Configuration */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <Calendar className="w-5 h-5 mr-2" />
                                Schedule Automated Reports
                            </CardTitle>
                            <CardDescription>
                                Set up automatic report generation and delivery
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <Label htmlFor="scheduleTemplate">Report Template</Label>
                                    <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select a template" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {templates.map((template) => (
                                                <SelectItem key={template.id} value={template.id}>
                                                    {template.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label htmlFor="scheduleFrequency">Frequency</Label>
                                    <Select value={scheduleFrequency} onValueChange={setScheduleFrequency}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="daily">Daily</SelectItem>
                                            <SelectItem value="weekly">Weekly</SelectItem>
                                            <SelectItem value="monthly">Monthly</SelectItem>
                                            <SelectItem value="quarterly">Quarterly</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="scheduleRecipients">Email Recipients</Label>
                                <Textarea
                                    id="scheduleRecipients"
                                    value={scheduleRecipients}
                                    onChange={(e) => setScheduleRecipients(e.target.value)}
                                    placeholder="Enter email addresses separated by commas"
                                    rows={3}
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Separate multiple email addresses with commas
                                </p>
                            </div>

                            <Button
                                onClick={scheduleReport}
                                disabled={loading || !selectedTemplate || !scheduleRecipients}
                                className="w-full"
                            >
                                {loading ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                        Scheduling...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4 mr-2" />
                                        Schedule Report
                                    </>
                                )}
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="history" className="space-y-6">
                    {/* Recent Reports */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center">
                                <History className="w-5 h-5 mr-2" />
                                Recent Reports
                            </CardTitle>
                            <CardDescription>
                                Download or manage previously generated reports
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {generatedReports.length === 0 ? (
                                <div className="text-center py-8">
                                    <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No reports generated yet</h3>
                                    <p className="text-gray-600">
                                        Generate your first report to see it here
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {generatedReports.map((report) => (
                                        <div key={report.id} className="flex items-center justify-between p-4 border rounded-lg">
                                            <div className="flex items-center space-x-4">
                                                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                                    {report.format === 'csv' ? (
                                                        <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                                                    ) : (
                                                        <FileImage className="w-5 h-5 text-blue-600" />
                                                    )}
                                                </div>
                                                <div>
                                                    <h4 className="font-medium">{report.title}</h4>
                                                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                                                        <span className="flex items-center">
                                                            <Clock className="w-3 h-3 mr-1" />
                                                            {formatDate(report.generatedAt)}
                                                        </span>
                                                        <span>{formatFileSize(report.fileSize)}</span>
                                                        <Badge variant="outline" className="text-xs">
                                                            {report.format.toUpperCase()}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex space-x-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => downloadReport(report.id)}
                                                >
                                                    <Download className="w-4 h-4 mr-2" />
                                                    Download
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => shareReport(report.id)}
                                                >
                                                    <Send className="w-4 h-4 mr-2" />
                                                    Share
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}