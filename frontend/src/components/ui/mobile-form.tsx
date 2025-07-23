'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    ChevronDown,
    ChevronUp,
    Check,
    AlertCircle,
    Eye,
    EyeOff
} from 'lucide-react';

interface FormField {
    name: string;
    label: string;
    type: 'text' | 'email' | 'password' | 'number' | 'select' | 'textarea' | 'toggle' | 'multiselect';
    placeholder?: string;
    required?: boolean;
    options?: { value: string; label: string }[];
    validation?: (value: unknown) => string | null;
    description?: string;
    defaultValue?: unknown;
    disabled?: boolean;
}

interface FormSection {
    title: string;
    description?: string;
    fields: FormField[];
    collapsible?: boolean;
    defaultExpanded?: boolean;
}

interface MobileFormProps {
    title: string;
    description?: string;
    sections: FormSection[];
    onSubmit: (data: Record<string, unknown>) => void;
    onCancel?: () => void;
    submitLabel?: string;
    cancelLabel?: string;
    loading?: boolean;
    className?: string;
}

export function MobileForm({
    title,
    description,
    sections,
    onSubmit,
    onCancel,
    submitLabel = 'Save',
    cancelLabel = 'Cancel',
    loading = false,
    className
}: MobileFormProps) {
    const [formData, setFormData] = useState<Record<string, unknown>>(() => {
        const initialData: Record<string, unknown> = {};
        sections.forEach(section => {
            section.fields.forEach(field => {
                initialData[field.name] = field.defaultValue || '';
            });
        });
        return initialData;
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [expandedSections, setExpandedSections] = useState<Set<string>>(
        new Set(sections.filter(s => s.defaultExpanded !== false).map(s => s.title))
    );
    const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

    const toggleSection = (sectionTitle: string) => {
        const newExpanded = new Set(expandedSections);
        if (newExpanded.has(sectionTitle)) {
            newExpanded.delete(sectionTitle);
        } else {
            newExpanded.add(sectionTitle);
        }
        setExpandedSections(newExpanded);
    };

    const updateField = (fieldName: string, value: unknown) => {
        setFormData(prev => ({ ...prev, [fieldName]: value }));

        // Clear error when user starts typing
        if (errors[fieldName]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[fieldName];
                return newErrors;
            });
        }
    };

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        sections.forEach(section => {
            section.fields.forEach(field => {
                const value = formData[field.name];

                // Required field validation
                if (field.required && (!value || value === '')) {
                    newErrors[field.name] = `${field.label} is required`;
                    return;
                }

                // Custom validation
                if (field.validation && value) {
                    const error = field.validation(value);
                    if (error) {
                        newErrors[field.name] = error;
                    }
                }
            });
        });

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (validateForm()) {
            onSubmit(formData);
        }
    };

    const renderField = (field: FormField) => {
        const value = formData[field.name];
        const error = errors[field.name];
        const fieldId = `field-${field.name}`;

        const baseInputClasses = `
            w-full px-4 py-3 text-base border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent
            touch-manipulation transition-colors
            ${error ? 'border-red-300 bg-red-50' : 'border-gray-300'}
            ${field.disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}
        `;

        switch (field.type) {
            case 'select':
                return (
                    <div className="space-y-2">
                        <Label htmlFor={fieldId} className="text-base font-medium">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <div className="relative">
                            <select
                                id={fieldId}
                                value={value as string}
                                onChange={(e) => updateField(field.name, e.target.value)}
                                disabled={field.disabled}
                                className={`${baseInputClasses} appearance-none pr-10`}
                            >
                                <option value="">{field.placeholder || `Select ${field.label}`}</option>
                                {field.options?.map(option => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                        </div>
                        {field.description && (
                            <p className="text-sm text-gray-600">{field.description}</p>
                        )}
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );

            case 'textarea':
                return (
                    <div className="space-y-2">
                        <Label htmlFor={fieldId} className="text-base font-medium">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <textarea
                            id={fieldId}
                            value={value as string}
                            onChange={(e) => updateField(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            disabled={field.disabled}
                            rows={4}
                            className={`${baseInputClasses} resize-none`}
                        />
                        {field.description && (
                            <p className="text-sm text-gray-600">{field.description}</p>
                        )}
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );

            case 'password':
                const showPassword = showPasswords[field.name];
                return (
                    <div className="space-y-2">
                        <Label htmlFor={fieldId} className="text-base font-medium">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <div className="relative">
                            <input
                                id={fieldId}
                                type={showPassword ? 'text' : 'password'}
                                value={value as string}
                                onChange={(e) => updateField(field.name, e.target.value)}
                                placeholder={field.placeholder}
                                disabled={field.disabled}
                                className={`${baseInputClasses} pr-12`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPasswords(prev => ({
                                    ...prev,
                                    [field.name]: !prev[field.name]
                                }))}
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 touch-manipulation"
                            >
                                {showPassword ? (
                                    <EyeOff className="h-5 w-5 text-gray-400" />
                                ) : (
                                    <Eye className="h-5 w-5 text-gray-400" />
                                )}
                            </button>
                        </div>
                        {field.description && (
                            <p className="text-sm text-gray-600">{field.description}</p>
                        )}
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );

            case 'toggle':
                return (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between p-4 border rounded-lg touch-manipulation">
                            <div className="flex-1">
                                <Label htmlFor={fieldId} className="text-base font-medium cursor-pointer">
                                    {field.label}
                                    {field.required && <span className="text-red-500 ml-1">*</span>}
                                </Label>
                                {field.description && (
                                    <p className="text-sm text-gray-600 mt-1">{field.description}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => updateField(field.name, !value)}
                                disabled={field.disabled}
                                className={`
                                    relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                                    focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
                                    ${value ? 'bg-blue-600' : 'bg-gray-200'}
                                    ${field.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                                `}
                            >
                                <span
                                    className={`
                                        inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                                        ${value ? 'translate-x-6' : 'translate-x-1'}
                                    `}
                                />
                            </button>
                        </div>
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );

            case 'multiselect':
                const selectedValues = Array.isArray(value) ? value : [];
                return (
                    <div className="space-y-2">
                        <Label className="text-base font-medium">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <div className="space-y-2">
                            {field.options?.map(option => {
                                const isSelected = selectedValues.includes(option.value);
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => {
                                            const newValues = isSelected
                                                ? selectedValues.filter(v => v !== option.value)
                                                : [...selectedValues, option.value];
                                            updateField(field.name, newValues);
                                        }}
                                        disabled={field.disabled}
                                        className={`
                                            w-full flex items-center justify-between p-3 border rounded-lg touch-manipulation
                                            ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white'}
                                            ${field.disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50'}
                                        `}
                                    >
                                        <span className={isSelected ? 'text-blue-700 font-medium' : 'text-gray-700'}>
                                            {option.label}
                                        </span>
                                        {isSelected && <Check className="h-5 w-5 text-blue-600" />}
                                    </button>
                                );
                            })}
                        </div>
                        {field.description && (
                            <p className="text-sm text-gray-600">{field.description}</p>
                        )}
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );

            default:
                return (
                    <div className="space-y-2">
                        <Label htmlFor={fieldId} className="text-base font-medium">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <input
                            id={fieldId}
                            type={field.type}
                            value={value as string}
                            onChange={(e) => updateField(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            disabled={field.disabled}
                            className={baseInputClasses}
                        />
                        {field.description && (
                            <p className="text-sm text-gray-600">{field.description}</p>
                        )}
                        {error && (
                            <p className="text-sm text-red-600 flex items-center">
                                <AlertCircle className="h-4 w-4 mr-1" />
                                {error}
                            </p>
                        )}
                    </div>
                );
        }
    };

    return (
        <Card className={className}>
            <CardHeader>
                <CardTitle className="text-xl">{title}</CardTitle>
                {description && (
                    <p className="text-gray-600">{description}</p>
                )}
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                    {sections.map((section) => {
                        const isExpanded = expandedSections.has(section.title);

                        return (
                            <div key={section.title} className="border border-gray-200 rounded-lg">
                                {section.collapsible ? (
                                    <button
                                        type="button"
                                        onClick={() => toggleSection(section.title)}
                                        className="w-full flex items-center justify-between p-4 text-left hover:bg-gray-50 touch-manipulation"
                                    >
                                        <div>
                                            <h3 className="text-lg font-medium text-gray-900">
                                                {section.title}
                                            </h3>
                                            {section.description && (
                                                <p className="text-sm text-gray-600 mt-1">
                                                    {section.description}
                                                </p>
                                            )}
                                        </div>
                                        {isExpanded ? (
                                            <ChevronUp className="h-5 w-5 text-gray-400" />
                                        ) : (
                                            <ChevronDown className="h-5 w-5 text-gray-400" />
                                        )}
                                    </button>
                                ) : (
                                    <div className="p-4 border-b border-gray-200">
                                        <h3 className="text-lg font-medium text-gray-900">
                                            {section.title}
                                        </h3>
                                        {section.description && (
                                            <p className="text-sm text-gray-600 mt-1">
                                                {section.description}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {(!section.collapsible || isExpanded) && (
                                    <div className="p-4 space-y-6">
                                        {section.fields.map(field => (
                                            <div key={field.name}>
                                                {renderField(field)}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {/* Form Actions */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-gray-200">
                        <Button
                            type="submit"
                            disabled={loading}
                            className="flex-1 h-12 text-base touch-manipulation"
                        >
                            {loading ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                    Saving...
                                </>
                            ) : (
                                submitLabel
                            )}
                        </Button>
                        {onCancel && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onCancel}
                                disabled={loading}
                                className="flex-1 sm:flex-none h-12 text-base touch-manipulation"
                            >
                                {cancelLabel}
                            </Button>
                        )}
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}