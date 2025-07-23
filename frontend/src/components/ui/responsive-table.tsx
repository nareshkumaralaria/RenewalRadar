'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    ChevronDown,
    ChevronUp,
    Search
} from 'lucide-react';

interface Column {
    key: string;
    label: string;
    sortable?: boolean;
    width?: string;
    render?: (value: unknown, row: Record<string, unknown>) => React.ReactNode;
    mobileLabel?: string; // Custom label for mobile view
    hideOnMobile?: boolean; // Hide column on mobile
}

interface Action {
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
    onClick: (row: Record<string, unknown>) => void;
    variant?: 'default' | 'destructive' | 'outline';
    showOnMobile?: boolean;
}

interface ResponsiveTableProps {
    data: Record<string, unknown>[];
    columns: Column[];
    actions?: Action[];
    searchable?: boolean;
    searchPlaceholder?: string;
    title?: string;
    description?: string;
    loading?: boolean;
    emptyMessage?: string;
    onRowClick?: (row: Record<string, unknown>) => void;
    className?: string;
}

export function ResponsiveTable({
    data,
    columns,
    actions = [],
    searchable = false,
    searchPlaceholder = "Search...",
    title,
    description,
    loading = false,
    emptyMessage = "No data available",
    onRowClick,
    className
}: ResponsiveTableProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
    const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

    // Filter data based on search term
    const filteredData = data.filter(row => {
        if (!searchTerm) return true;
        return columns.some(column => {
            const value = row[column.key];
            return value?.toString().toLowerCase().includes(searchTerm.toLowerCase());
        });
    });

    // Sort data
    const sortedData = [...filteredData].sort((a, b) => {
        if (!sortColumn) return 0;

        const aValue = a[sortColumn] as string | number;
        const bValue = b[sortColumn] as string | number;

        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
    });

    const handleSort = (columnKey: string) => {
        if (sortColumn === columnKey) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortColumn(columnKey);
            setSortDirection('asc');
        }
    };

    const toggleRowExpansion = (rowId: string) => {
        const newExpanded = new Set(expandedRows);
        if (newExpanded.has(rowId)) {
            newExpanded.delete(rowId);
        } else {
            newExpanded.add(rowId);
        }
        setExpandedRows(newExpanded);
    };

    const renderCellValue = (column: Column, row: Record<string, unknown>): React.ReactNode => {
        const value = row[column.key];
        if (column.render) {
            return column.render(value, row);
        }
        return value as React.ReactNode;
    };

    const renderDesktopTable = () => (
        <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                    <tr>
                        {columns.map((column) => (
                            <th
                                key={column.key}
                                className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${column.sortable ? 'cursor-pointer hover:bg-gray-100' : ''
                                    }`}
                                style={{ width: column.width }}
                                onClick={() => column.sortable && handleSort(column.key)}
                            >
                                <div className="flex items-center space-x-1">
                                    <span>{column.label}</span>
                                    {column.sortable && sortColumn === column.key && (
                                        sortDirection === 'asc' ?
                                            <ChevronUp className="h-4 w-4" /> :
                                            <ChevronDown className="h-4 w-4" />
                                    )}
                                </div>
                            </th>
                        ))}
                        {actions.length > 0 && (
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Actions
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                    {sortedData.map((row, index) => (
                        <tr
                            key={(row.id as string) || index}
                            className={`hover:bg-gray-50 ${onRowClick ? 'cursor-pointer' : ''}`}
                            onClick={() => onRowClick?.(row)}
                        >
                            {columns.map((column) => (
                                <td key={column.key} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                    {renderCellValue(column, row)}
                                </td>
                            ))}
                            {actions.length > 0 && (
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                    <div className="flex items-center justify-end space-x-2">
                                        {actions.map((action, actionIndex) => (
                                            <Button
                                                key={actionIndex}
                                                variant={action.variant || 'outline'}
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    action.onClick(row);
                                                }}
                                            >
                                                {action.icon && <action.icon className="h-4 w-4 mr-1" />}
                                                {action.label}
                                            </Button>
                                        ))}
                                    </div>
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    const renderMobileCards = () => (
        <div className="md:hidden space-y-4">
            {sortedData.map((row, index) => {
                const rowId = (row.id as string) || index.toString();
                const isExpanded = expandedRows.has(rowId);
                const visibleColumns = columns.filter(col => !col.hideOnMobile);
                const hiddenColumns = columns.filter(col => col.hideOnMobile);

                return (
                    <Card key={rowId} className="touch-manipulation">
                        <CardContent className="p-4">
                            <div className="space-y-3">
                                {/* Always visible columns */}
                                {visibleColumns.slice(0, 2).map((column) => (
                                    <div key={column.key} className="flex justify-between items-start">
                                        <span className="text-sm font-medium text-gray-600">
                                            {column.mobileLabel || column.label}:
                                        </span>
                                        <span className="text-sm text-gray-900 text-right flex-1 ml-2">
                                            {renderCellValue(column, row)}
                                        </span>
                                    </div>
                                ))}

                                {/* Expandable section for additional columns */}
                                {(visibleColumns.length > 2 || hiddenColumns.length > 0) && (
                                    <>
                                        {isExpanded && (
                                            <div className="space-y-3 pt-3 border-t border-gray-200">
                                                {visibleColumns.slice(2).map((column) => (
                                                    <div key={column.key} className="flex justify-between items-start">
                                                        <span className="text-sm font-medium text-gray-600">
                                                            {column.mobileLabel || column.label}:
                                                        </span>
                                                        <span className="text-sm text-gray-900 text-right flex-1 ml-2">
                                                            {renderCellValue(column, row)}
                                                        </span>
                                                    </div>
                                                ))}
                                                {hiddenColumns.map((column) => (
                                                    <div key={column.key} className="flex justify-between items-start">
                                                        <span className="text-sm font-medium text-gray-600">
                                                            {column.mobileLabel || column.label}:
                                                        </span>
                                                        <span className="text-sm text-gray-900 text-right flex-1 ml-2">
                                                            {renderCellValue(column, row)}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => toggleRowExpansion(rowId)}
                                                className="text-blue-600"
                                            >
                                                {isExpanded ? (
                                                    <>
                                                        <ChevronUp className="h-4 w-4 mr-1" />
                                                        Show Less
                                                    </>
                                                ) : (
                                                    <>
                                                        <ChevronDown className="h-4 w-4 mr-1" />
                                                        Show More
                                                    </>
                                                )}
                                            </Button>

                                            {/* Mobile actions */}
                                            {actions.length > 0 && (
                                                <div className="flex items-center space-x-2">
                                                    {actions
                                                        .filter(action => action.showOnMobile !== false)
                                                        .slice(0, 2)
                                                        .map((action, actionIndex) => (
                                                            <Button
                                                                key={actionIndex}
                                                                variant={action.variant || 'outline'}
                                                                size="sm"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    action.onClick(row);
                                                                }}
                                                            >
                                                                {action.icon && <action.icon className="h-4 w-4" />}
                                                            </Button>
                                                        ))}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );

    return (
        <Card className={className}>
            {(title || description || searchable) && (
                <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
                        <div>
                            {title && <CardTitle>{title}</CardTitle>}
                            {description && <p className="text-sm text-gray-600 mt-1">{description}</p>}
                        </div>
                        {searchable && (
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <Input
                                    placeholder={searchPlaceholder}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-10"
                                />
                            </div>
                        )}
                    </div>
                </CardHeader>
            )}

            <CardContent className="p-0">
                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : sortedData.length === 0 ? (
                    <div className="text-center py-12">
                        <p className="text-gray-500">{emptyMessage}</p>
                    </div>
                ) : (
                    <>
                        {renderDesktopTable()}
                        {renderMobileCards()}
                    </>
                )}
            </CardContent>
        </Card>
    );
}