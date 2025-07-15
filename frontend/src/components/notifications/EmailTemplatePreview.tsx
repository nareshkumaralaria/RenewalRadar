'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Mail,
    Eye,
    Code,
    Smartphone,
    Monitor,
    RefreshCw,
    AlertTriangle,
    Copy,
    CheckCircle
} from 'lucide-react';
import { api } from '@/lib/api';

interface EmailTemplate {
    subject: string;
    html: string;
    text: string;
}

interface EmailTemplatePreviewProps {
    onClose?: () => void;
}

export function EmailTemplatePreview({ onClose }: EmailTemplatePreviewProps) {
    const [selectedTemplate, setSelectedTemplate] = useState('default');
    const [template, setTemplate] = useState<EmailTemplate | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');
    const [copied, setCopied] = useState<string | null>(null);

    const templateOptions = [
        {
            value: 'default',
            label: 'Default',
            description: 'Standard professional reminder',
            color: 'bg-blue-100 text-blue-800'
        },
        {
            value: 'urgent',
            label: 'Urgent',
            description: 'Critical alert with red styling',
            color: 'bg-red-100 text-red-800'
        },
        {
            value: 'friendly',
            label: 'Friendly',
            description: 'Casual, approachable tone',
            color: 'bg-green-100 text-green-800'
        },
        {
            value: 'formal',
            label: 'Formal',
            description: 'Business-formal template',
            color: 'bg-gray-100 text-gray-800'
        }
    ];

    const loadTemplate = React.useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await api.get(`/notifications/template/preview?templateType=${selectedTemplate}`);
            if (response.data.success) {
                setTemplate(response.data.data.template);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error && 'response' in error
                ? (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to load template preview'
                : 'Failed to load template preview';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    }, [selectedTemplate]);

    useEffect(() => {
        loadTemplate();
    }, [selectedTemplate, loadTemplate]);

    const copyToClipboard = async (content: string, type: string) => {
        try {
            await navigator.clipboard.writeText(content);
            setCopied(type);
            setTimeout(() => setCopied(null), 2000);
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
        }
    };

    const getTemplateInfo = (templateType: string) => {
        return templateOptions.find(t => t.value === templateType) || templateOptions[0];
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold flex items-center">
                        <Mail className="w-6 h-6 mr-2" />
                        Email Template Preview
                    </h2>
                    <p className="text-gray-600">Preview and customize email notification templates</p>
                </div>
                <div className="flex items-center space-x-2">
                    <Button variant="outline" onClick={loadTemplate} disabled={loading}>
                        <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    {onClose && (
                        <Button variant="outline" onClick={onClose}>
                            Close
                        </Button>
                    )}
                </div>
            </div>

            {/* Error Alert */}
            {error && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Template Selection */}
            <Card>
                <CardHeader>
                    <CardTitle>Template Selection</CardTitle>
                    <CardDescription>
                        Choose a template to preview its appearance and content
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {templateOptions.map((option) => (
                            <div
                                key={option.value}
                                className={`p-4 border rounded-lg cursor-pointer transition-all ${selectedTemplate === option.value
                                    ? 'border-blue-500 bg-blue-50 shadow-md'
                                    : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
                                    }`}
                                onClick={() => setSelectedTemplate(option.value)}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="font-medium">{option.label}</h3>
                                    <Badge className={option.color}>
                                        {option.value}
                                    </Badge>
                                </div>
                                <p className="text-sm text-gray-600">{option.description}</p>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Template Preview */}
            {template && (
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle className="flex items-center">
                                    <Eye className="w-5 h-5 mr-2" />
                                    Template Preview: {getTemplateInfo(selectedTemplate).label}
                                </CardTitle>
                                <CardDescription>
                                    Preview how the email will appear to recipients
                                </CardDescription>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Button
                                    variant={viewMode === 'desktop' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setViewMode('desktop')}
                                >
                                    <Monitor className="w-4 h-4 mr-1" />
                                    Desktop
                                </Button>
                                <Button
                                    variant={viewMode === 'mobile' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setViewMode('mobile')}
                                >
                                    <Smartphone className="w-4 h-4 mr-1" />
                                    Mobile
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="preview" className="space-y-4">
                            <TabsList>
                                <TabsTrigger value="preview">Visual Preview</TabsTrigger>
                                <TabsTrigger value="html">HTML Source</TabsTrigger>
                                <TabsTrigger value="text">Plain Text</TabsTrigger>
                            </TabsList>

                            <TabsContent value="preview" className="space-y-4">
                                {/* Subject Line */}
                                <div className="p-4 bg-gray-50 rounded-lg">
                                    <div className="flex items-center justify-between mb-2">
                                        <h4 className="font-medium text-gray-700">Subject Line:</h4>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => copyToClipboard(template.subject, 'subject')}
                                        >
                                            {copied === 'subject' ? (
                                                <CheckCircle className="w-4 h-4 text-green-600" />
                                            ) : (
                                                <Copy className="w-4 h-4" />
                                            )}
                                        </Button>
                                    </div>
                                    <p className="font-medium">{template.subject}</p>
                                </div>

                                {/* Email Preview */}
                                <div className="border rounded-lg overflow-hidden">
                                    <div className="bg-gray-100 px-4 py-2 border-b">
                                        <div className="flex items-center space-x-2 text-sm text-gray-600">
                                            <span>Preview Mode:</span>
                                            <Badge variant="outline">
                                                {viewMode === 'desktop' ? 'Desktop' : 'Mobile'}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div
                                        className={`bg-white ${viewMode === 'mobile' ? 'max-w-sm mx-auto' : ''
                                            }`}
                                        style={{
                                            minHeight: '400px',
                                            maxHeight: '600px',
                                            overflow: 'auto'
                                        }}
                                    >
                                        <iframe
                                            srcDoc={template.html}
                                            className="w-full h-full border-0"
                                            style={{ minHeight: '400px' }}
                                            title="Email Preview"
                                        />
                                    </div>
                                </div>
                            </TabsContent>

                            <TabsContent value="html" className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-medium">HTML Source Code</h4>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => copyToClipboard(template.html, 'html')}
                                    >
                                        {copied === 'html' ? (
                                            <>
                                                <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                                                Copied!
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="w-4 h-4 mr-2" />
                                                Copy HTML
                                            </>
                                        )}
                                    </Button>
                                </div>
                                <div className="relative">
                                    <pre className="bg-gray-50 p-4 rounded-lg overflow-auto text-sm max-h-96">
                                        <code>{template.html}</code>
                                    </pre>
                                </div>
                            </TabsContent>

                            <TabsContent value="text" className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="font-medium">Plain Text Version</h4>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => copyToClipboard(template.text, 'text')}
                                    >
                                        {copied === 'text' ? (
                                            <>
                                                <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                                                Copied!
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="w-4 h-4 mr-2" />
                                                Copy Text
                                            </>
                                        )}
                                    </Button>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <pre className="whitespace-pre-wrap text-sm font-mono">
                                        {template.text}
                                    </pre>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                </Card>
            )}

            {/* Template Information */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center">
                        <Code className="w-5 h-5 mr-2" />
                        Template Information
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <h4 className="font-medium mb-2">Template Features:</h4>
                            <ul className="text-sm text-gray-600 space-y-1">
                                <li>• Responsive HTML design</li>
                                <li>• Plain text fallback included</li>
                                <li>• Dynamic content injection</li>
                                <li>• Cross-client compatibility</li>
                                <li>• Mobile-optimized layout</li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="font-medium mb-2">Available Variables:</h4>
                            <ul className="text-sm text-gray-600 space-y-1">
                                <li>• <code>apiName</code> - API service name</li>
                                <li>• <code>provider</code> - Service provider</li>
                                <li>• <code>subscriptionPlan</code> - Plan type</li>
                                <li>• <code>expiryDate</code> - Expiration date</li>
                                <li>• <code>daysUntilExpiry</code> - Days remaining</li>
                                <li>• <code>customMessage</code> - Custom message</li>
                            </ul>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}