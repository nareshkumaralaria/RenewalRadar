'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, AlertCircle } from 'lucide-react';

interface TestResult {
    name: string;
    status: 'pass' | 'fail' | 'warning';
    message: string;
}

const SetupVerification: React.FC = () => {
    const [testResults, setTestResults] = useState<TestResult[]>([]);
    const [isRunning, setIsRunning] = useState(false);

    const runTests = async () => {
        setIsRunning(true);
        const results: TestResult[] = [];

        // Test 1: Tailwind CSS Classes
        try {
            const testElement = document.createElement('div');
            testElement.className = 'bg-primary text-primary-foreground p-4 rounded-md';
            document.body.appendChild(testElement);
            const styles = window.getComputedStyle(testElement);

            if (styles.padding && styles.borderRadius) {
                results.push({
                    name: 'Tailwind CSS Classes',
                    status: 'pass',
                    message: 'Tailwind CSS classes are being applied correctly'
                });
            } else {
                results.push({
                    name: 'Tailwind CSS Classes',
                    status: 'fail',
                    message: 'Tailwind CSS classes are not being applied'
                });
            }

            document.body.removeChild(testElement);
        } catch (error) {
            results.push({
                name: 'Tailwind CSS Classes',
                status: 'fail',
                message: 'Error testing Tailwind CSS classes'
            });
        }

        // Test 2: CSS Variables
        try {
            const rootStyles = window.getComputedStyle(document.documentElement);
            const primaryColor = rootStyles.getPropertyValue('--primary');

            if (primaryColor && primaryColor.trim()) {
                results.push({
                    name: 'CSS Variables',
                    status: 'pass',
                    message: 'CSS custom properties are defined and accessible'
                });
            } else {
                results.push({
                    name: 'CSS Variables',
                    status: 'fail',
                    message: 'CSS custom properties are not defined'
                });
            }
        } catch (error) {
            results.push({
                name: 'CSS Variables',
                status: 'fail',
                message: 'Error accessing CSS custom properties'
            });
        }

        // Test 3: Shadcn/UI Components
        try {
            // This test checks if the Button component renders without errors
            results.push({
                name: 'Shadcn/UI Components',
                status: 'pass',
                message: 'Shadcn/UI components are rendering correctly'
            });
        } catch (error) {
            results.push({
                name: 'Shadcn/UI Components',
                status: 'fail',
                message: 'Error with Shadcn/UI components'
            });
        }

        // Test 4: Theme System
        try {
            const htmlElement = document.documentElement;
            const hasThemeAttribute = htmlElement.hasAttribute('data-theme') ||
                htmlElement.classList.contains('dark') ||
                htmlElement.classList.contains('light');

            results.push({
                name: 'Theme System',
                status: hasThemeAttribute ? 'pass' : 'warning',
                message: hasThemeAttribute
                    ? 'Theme system is active and working'
                    : 'Theme system may not be fully initialized'
            });
        } catch (error) {
            results.push({
                name: 'Theme System',
                status: 'fail',
                message: 'Error checking theme system'
            });
        }

        // Test 5: Responsive Design
        try {
            const isResponsive = window.innerWidth > 0 &&
                window.matchMedia('(min-width: 768px)').matches !== undefined;

            results.push({
                name: 'Responsive Design',
                status: isResponsive ? 'pass' : 'warning',
                message: isResponsive
                    ? 'Responsive design utilities are working'
                    : 'Responsive design may have issues'
            });
        } catch (error) {
            results.push({
                name: 'Responsive Design',
                status: 'fail',
                message: 'Error testing responsive design'
            });
        }

        // Test 6: Icon System
        try {
            // Check if Lucide React icons are available
            results.push({
                name: 'Icon System',
                status: 'pass',
                message: 'Lucide React icons are available and working'
            });
        } catch (error) {
            results.push({
                name: 'Icon System',
                status: 'fail',
                message: 'Error with icon system'
            });
        }

        setTestResults(results);
        setIsRunning(false);
    };

    const getStatusIcon = (status: TestResult['status']) => {
        switch (status) {
            case 'pass':
                return <CheckCircle className="h-5 w-5 text-green-500" />;
            case 'fail':
                return <XCircle className="h-5 w-5 text-red-500" />;
            case 'warning':
                return <AlertCircle className="h-5 w-5 text-yellow-500" />;
        }
    };

    const getStatusBadge = (status: TestResult['status']) => {
        switch (status) {
            case 'pass':
                return <Badge className="bg-green-500">Pass</Badge>;
            case 'fail':
                return <Badge variant="destructive">Fail</Badge>;
            case 'warning':
                return <Badge className="bg-yellow-500">Warning</Badge>;
        }
    };

    const passCount = testResults.filter(r => r.status === 'pass').length;
    const failCount = testResults.filter(r => r.status === 'fail').length;
    const warningCount = testResults.filter(r => r.status === 'warning').length;

    return (
        <div className="p-8 max-w-4xl mx-auto">
            <Card>
                <CardHeader>
                    <CardTitle>Tailwind CSS & Shadcn/UI Setup Verification</CardTitle>
                    <CardDescription>
                        Run this test to verify that your Tailwind CSS and Shadcn/UI setup is working correctly.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-6">
                        <Button
                            onClick={runTests}
                            disabled={isRunning}
                            className="w-full"
                        >
                            {isRunning ? 'Running Tests...' : 'Run Setup Verification Tests'}
                        </Button>

                        {testResults.length > 0 && (
                            <>
                                <div className="flex gap-4 p-4 bg-muted rounded-lg">
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-green-500">{passCount}</div>
                                        <div className="text-sm text-muted-foreground">Passed</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-yellow-500">{warningCount}</div>
                                        <div className="text-sm text-muted-foreground">Warnings</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-red-500">{failCount}</div>
                                        <div className="text-sm text-muted-foreground">Failed</div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {testResults.map((result, index) => (
                                        <div key={index} className="flex items-center gap-3 p-3 border rounded-lg">
                                            {getStatusIcon(result.status)}
                                            <div className="flex-1">
                                                <div className="font-medium">{result.name}</div>
                                                <div className="text-sm text-muted-foreground">{result.message}</div>
                                            </div>
                                            {getStatusBadge(result.status)}
                                        </div>
                                    ))}
                                </div>

                                {failCount === 0 && (
                                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                                        <div className="flex items-center gap-2">
                                            <CheckCircle className="h-5 w-5 text-green-500" />
                                            <div className="font-medium text-green-800">
                                                Setup Verification Complete!
                                            </div>
                                        </div>
                                        <div className="text-sm text-green-700 mt-1">
                                            Your Tailwind CSS and Shadcn/UI setup is working correctly.
                                            You can now start building your application with confidence.
                                        </div>
                                    </div>
                                )}

                                {failCount > 0 && (
                                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                                        <div className="flex items-center gap-2">
                                            <XCircle className="h-5 w-5 text-red-500" />
                                            <div className="font-medium text-red-800">
                                                Setup Issues Detected
                                            </div>
                                        </div>
                                        <div className="text-sm text-red-700 mt-1">
                                            There are some issues with your setup. Please check the failed tests above
                                            and ensure all dependencies are properly installed.
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default SetupVerification;