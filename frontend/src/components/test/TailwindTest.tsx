'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ThemeToggle } from '@/components/ui/theme-toggle';

const TailwindTest: React.FC = () => {
    return (
        <div className="p-8 space-y-8 bg-background min-h-screen">
            <div className="max-w-4xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-4xl font-bold text-foreground">
                        Tailwind CSS & Shadcn/UI Test
                    </h1>
                    <ThemeToggle />
                </div>

                {/* Color Palette Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Color Palette</CardTitle>
                        <CardDescription>Testing the color system</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="space-y-2">
                                <div className="w-full h-16 bg-primary rounded-md"></div>
                                <p className="text-sm text-muted-foreground">Primary</p>
                            </div>
                            <div className="space-y-2">
                                <div className="w-full h-16 bg-secondary rounded-md"></div>
                                <p className="text-sm text-muted-foreground">Secondary</p>
                            </div>
                            <div className="space-y-2">
                                <div className="w-full h-16 bg-accent rounded-md"></div>
                                <p className="text-sm text-muted-foreground">Accent</p>
                            </div>
                            <div className="space-y-2">
                                <div className="w-full h-16 bg-muted rounded-md"></div>
                                <p className="text-sm text-muted-foreground">Muted</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Button Variants Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Button Variants</CardTitle>
                        <CardDescription>Testing different button styles</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap gap-4">
                            <Button variant="default">Default</Button>
                            <Button variant="secondary">Secondary</Button>
                            <Button variant="outline">Outline</Button>
                            <Button variant="ghost">Ghost</Button>
                            <Button variant="link">Link</Button>
                            <Button variant="destructive">Destructive</Button>
                        </div>
                        <div className="flex flex-wrap gap-4 mt-4">
                            <Button size="sm">Small</Button>
                            <Button size="default">Default</Button>
                            <Button size="lg">Large</Button>
                            <Button size="icon">🎯</Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Form Elements Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Form Elements</CardTitle>
                        <CardDescription>Testing form components</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="test-input">Test Input</Label>
                                <Input id="test-input" placeholder="Enter some text..." />
                            </div>
                            <div className="flex gap-2">
                                <Badge>Default</Badge>
                                <Badge variant="secondary">Secondary</Badge>
                                <Badge variant="outline">Outline</Badge>
                                <Badge variant="destructive">Destructive</Badge>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Loading States Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Loading States</CardTitle>
                        <CardDescription>Testing skeleton components</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                            <div className="flex items-center space-x-4">
                                <Skeleton className="h-12 w-12 rounded-full" />
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-[250px]" />
                                    <Skeleton className="h-4 w-[200px]" />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Responsive Grid Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Responsive Grid</CardTitle>
                        <CardDescription>Testing responsive layout</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {Array.from({ length: 6 }, (_, i) => (
                                <div key={i} className="p-4 bg-muted rounded-lg">
                                    <h3 className="font-semibold mb-2">Card {i + 1}</h3>
                                    <p className="text-sm text-muted-foreground">
                                        This is a responsive card that adapts to different screen sizes.
                                    </p>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Dark Mode Test */}
                <Card className="mb-8">
                    <CardHeader>
                        <CardTitle>Dark Mode Support</CardTitle>
                        <CardDescription>
                            The theme automatically adapts to system preferences or can be toggled manually
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="p-4 border rounded-lg">
                            <p className="text-foreground">
                                This text should be readable in both light and dark modes.
                            </p>
                            <p className="text-muted-foreground mt-2">
                                This is muted text that maintains proper contrast.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Animation Test */}
                <Card>
                    <CardHeader>
                        <CardTitle>Animations</CardTitle>
                        <CardDescription>Testing CSS animations and transitions</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <Button className="transition-all duration-300 hover:scale-105">
                                Hover to Scale
                            </Button>
                            <div className="w-full bg-muted rounded-full h-2">
                                <div className="bg-primary h-2 rounded-full animate-pulse" style={{ width: '60%' }}></div>
                            </div>
                            <div className="animate-fade-in">
                                <p>This element fades in with custom animation</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default TailwindTest;