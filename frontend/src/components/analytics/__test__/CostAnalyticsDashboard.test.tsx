import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CostAnalyticsDashboard from '../CostAnalyticsDashboard';

// Mock chart components
jest.mock('../CostChart', () => {
    return function MockCostChart({ data, type }: { data: unknown; type: string }) {
        return <div data-testid={`cost-chart-${type}`}>Chart: {JSON.stringify(data)}</div>;
    };
});

jest.mock('../CostComparison', () => {
    return function MockCostComparison({ data }: { data: unknown }) {
        return <div data-testid="cost-comparison">Comparison: {JSON.stringify(data)}</div>;
    };
});

// Mock data
const mockAnalyticsData = {
    totalCosts: {
        allTime: 25000.00,
        monthly: 2500.00,
        yearly: 20000.00,
        quarterly: 7500.00,
    },
    costTrends: {
        monthly: [
            { month: 'Jan', cost: 2000 },
            { month: 'Feb', cost: 2200 },
            { month: 'Mar', cost: 2400 },
            { month: 'Apr', cost: 2300 },
            { month: 'May', cost: 2500 },
            { month: 'Jun', cost: 2600 },
        ],
        yearly: [
            { year: '2022', cost: 18000 },
            { year: '2023', cost: 22000 },
            { year: '2024', cost: 25000 },
        ],
    },
    costBreakdown: {
        byProvider: [
            { provider: 'AWS', cost: 8000, percentage: 32 },
            { provider: 'Google Cloud', cost: 6000, percentage: 24 },
            { provider: 'Microsoft Azure', cost: 5000, percentage: 20 },
            { provider: 'Stripe', cost: 3000, percentage: 12 },
            { provider: 'Others', cost: 3000, percentage: 12 },
        ],
        bySubscriptionType: [
            { type: 'Premium', cost: 12000, percentage: 48 },
            { type: 'Basic', cost: 8000, percentage: 32 },
            { type: 'Enterprise', cost: 5000, percentage: 20 },
        ],
        byProject: [
            { project: 'Project Alpha', cost: 10000, percentage: 40 },
            { project: 'Project Beta', cost: 8000, percentage: 32 },
            { project: 'Project Gamma', cost: 7000, percentage: 28 },
        ],
    },
    forecast: {
        nextMonth: 2700.00,
        nextQuarter: 8100.00,
        nextYear: 27000.00,
        confidence: 85,
    },
    savingsOpportunities: [
        { type: 'unused_subscriptions', amount: 500, description: '3 unused subscriptions' },
        { type: 'plan_downgrades', amount: 300, description: '2 potential downgrades' },
        { type: 'duplicate_services', amount: 200, description: '1 duplicate service' },
    ],
    growthMetrics: {
        monthOverMonth: 8.5,
        quarterOverQuarter: 12.3,
        yearOverYear: 15.7,
    },
};

const defaultProps = {
    data: mockAnalyticsData,
    loading: false,
    error: null,
    onExport: jest.fn(),
    onRefresh: jest.fn(),
    onDateRangeChange: jest.fn(),
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('CostAnalyticsDashboard', () => {
    it('renders cost analytics dashboard with main metrics', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Cost Analytics')).toBeInTheDocument();
        expect(screen.getByText('$25,000.00')).toBeInTheDocument(); // All-time total
        expect(screen.getByText('$2,500.00')).toBeInTheDocument(); // Monthly total
        expect(screen.getByText('$20,000.00')).toBeInTheDocument(); // Yearly total
    });

    it('displays cost breakdown by provider', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Cost by Provider')).toBeInTheDocument();
        expect(screen.getByText('AWS')).toBeInTheDocument();
        expect(screen.getByText('$8,000')).toBeInTheDocument();
        expect(screen.getByText('32%')).toBeInTheDocument();
        expect(screen.getByText('Google Cloud')).toBeInTheDocument();
        expect(screen.getByText('Microsoft Azure')).toBeInTheDocument();
    });

    it('shows cost breakdown by subscription type', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Cost by Subscription Type')).toBeInTheDocument();
        expect(screen.getByText('Premium')).toBeInTheDocument();
        expect(screen.getByText('$12,000')).toBeInTheDocument();
        expect(screen.getByText('48%')).toBeInTheDocument();
        expect(screen.getByText('Basic')).toBeInTheDocument();
        expect(screen.getByText('Enterprise')).toBeInTheDocument();
    });

    it('displays cost trends chart', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByTestId('cost-chart-trend')).toBeInTheDocument();
        expect(screen.getByText('Cost Trends')).toBeInTheDocument();
    });

    it('shows growth metrics with indicators', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Growth Metrics')).toBeInTheDocument();
        expect(screen.getByText('8.5%')).toBeInTheDocument(); // Month over month
        expect(screen.getByText('12.3%')).toBeInTheDocument(); // Quarter over quarter
        expect(screen.getByText('15.7%')).toBeInTheDocument(); // Year over year
    });

    it('displays forecast information', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Cost Forecast')).toBeInTheDocument();
        expect(screen.getByText('$2,700.00')).toBeInTheDocument(); // Next month
        expect(screen.getByText('$8,100.00')).toBeInTheDocument(); // Next quarter
        expect(screen.getByText('$27,000.00')).toBeInTheDocument(); // Next year
        expect(screen.getByText('85% confidence')).toBeInTheDocument();
    });

    it('shows savings opportunities', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Savings Opportunities')).toBeInTheDocument();
        expect(screen.getByText('$500')).toBeInTheDocument();
        expect(screen.getByText('3 unused subscriptions')).toBeInTheDocument();
        expect(screen.getByText('$300')).toBeInTheDocument();
        expect(screen.getByText('2 potential downgrades')).toBeInTheDocument();
    });

    it('handles date range selection', async () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const dateRangeSelect = screen.getByLabelText(/date range/i);
        fireEvent.change(dateRangeSelect, { target: { value: 'last_6_months' } });

        await waitFor(() => {
            expect(defaultProps.onDateRangeChange).toHaveBeenCalledWith('last_6_months');
        });
    });

    it('handles export functionality', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const exportButton = screen.getByRole('button', { name: /export/i });
        fireEvent.click(exportButton);

        expect(screen.getByText(/export options/i)).toBeInTheDocument();

        const csvExportButton = screen.getByRole('button', { name: /export csv/i });
        fireEvent.click(csvExportButton);

        expect(defaultProps.onExport).toHaveBeenCalledWith('csv');
    });

    it('shows loading state', () => {
        render(<CostAnalyticsDashboard {...defaultProps} loading={true} />);

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
        expect(screen.queryByText('Cost Analytics')).not.toBeInTheDocument();
    });

    it('displays error state', () => {
        render(<CostAnalyticsDashboard {...defaultProps} error="Failed to load analytics data" />);

        expect(screen.getByText(/failed to load analytics data/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('handles refresh action', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        fireEvent.click(refreshButton);

        expect(defaultProps.onRefresh).toHaveBeenCalled();
    });

    it('toggles between different chart views', async () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const chartTypeSelect = screen.getByLabelText(/chart type/i);
        fireEvent.change(chartTypeSelect, { target: { value: 'bar' } });

        await waitFor(() => {
            expect(screen.getByTestId('cost-chart-bar')).toBeInTheDocument();
        });

        fireEvent.change(chartTypeSelect, { target: { value: 'pie' } });

        await waitFor(() => {
            expect(screen.getByTestId('cost-chart-pie')).toBeInTheDocument();
        });
    });

    it('shows cost comparison between periods', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByTestId('cost-comparison')).toBeInTheDocument();
        expect(screen.getByText('Period Comparison')).toBeInTheDocument();
    });

    it('handles filter by provider', async () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const providerFilter = screen.getByLabelText(/filter by provider/i);
        fireEvent.change(providerFilter, { target: { value: 'AWS' } });

        await waitFor(() => {
            // Should show filtered data for AWS only
            expect(screen.getByText('Filtered by: AWS')).toBeInTheDocument();
        });
    });

    it('displays cost per subscription metric', () => {
        const dataWithSubscriptionCount = {
            ...mockAnalyticsData,
            subscriptionCount: 50,
        };

        render(<CostAnalyticsDashboard {...defaultProps} data={dataWithSubscriptionCount} />);

        const avgCostPerSubscription = mockAnalyticsData.totalCosts.monthly / 50;
        expect(screen.getByText(`$${avgCostPerSubscription.toFixed(2)}`)).toBeInTheDocument();
        expect(screen.getByText('Avg Cost per Subscription')).toBeInTheDocument();
    });

    it('shows cost efficiency metrics', () => {
        const dataWithEfficiency = {
            ...mockAnalyticsData,
            efficiency: {
                utilizationRate: 78.5,
                costPerUser: 125.50,
                roi: 245.8,
            },
        };

        render(<CostAnalyticsDashboard {...defaultProps} data={dataWithEfficiency} />);

        expect(screen.getByText('Cost Efficiency')).toBeInTheDocument();
        expect(screen.getByText('78.5%')).toBeInTheDocument(); // Utilization rate
        expect(screen.getByText('$125.50')).toBeInTheDocument(); // Cost per user
        expect(screen.getByText('245.8%')).toBeInTheDocument(); // ROI
    });

    it('handles budget comparison', () => {
        const dataWithBudget = {
            ...mockAnalyticsData,
            budget: {
                monthly: 3000.00,
                yearly: 30000.00,
                remaining: 500.00,
                utilizationPercentage: 83.3,
            },
        };

        render(<CostAnalyticsDashboard {...defaultProps} data={dataWithBudget} />);

        expect(screen.getByText('Budget vs Actual')).toBeInTheDocument();
        expect(screen.getByText('$3,000.00')).toBeInTheDocument(); // Monthly budget
        expect(screen.getByText('$500.00')).toBeInTheDocument(); // Remaining
        expect(screen.getByText('83.3%')).toBeInTheDocument(); // Utilization
    });

    it('shows top spending categories', () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        expect(screen.getByText('Top Spending Categories')).toBeInTheDocument();

        // Should show the highest cost provider first
        const providerItems = screen.getAllByTestId(/provider-item-/);
        expect(providerItems[0]).toHaveTextContent('AWS');
        expect(providerItems[0]).toHaveTextContent('$8,000');
    });

    it('handles custom date range selection', async () => {
        render(<CostAnalyticsDashboard {...defaultProps} />);

        const customDateButton = screen.getByRole('button', { name: /custom date range/i });
        fireEvent.click(customDateButton);

        expect(screen.getByText(/select date range/i)).toBeInTheDocument();

        const startDateInput = screen.getByLabelText(/start date/i);
        const endDateInput = screen.getByLabelText(/end date/i);

        fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });
        fireEvent.change(endDateInput, { target: { value: '2024-06-30' } });

        const applyButton = screen.getByRole('button', { name: /apply/i });
        fireEvent.click(applyButton);

        await waitFor(() => {
            expect(defaultProps.onDateRangeChange).toHaveBeenCalledWith({
                start: '2024-01-01',
                end: '2024-06-30',
            });
        });
    });

    it('shows alert for budget overruns', () => {
        const dataWithOverrun = {
            ...mockAnalyticsData,
            budget: {
                monthly: 2000.00,
                yearly: 20000.00,
                remaining: -500.00,
                utilizationPercentage: 125.0,
            },
        };

        render(<CostAnalyticsDashboard {...defaultProps} data={dataWithOverrun} />);

        expect(screen.getByText(/budget exceeded/i)).toBeInTheDocument();
        expect(screen.getByTestId('budget-alert')).toHaveClass('alert-danger');
    });
});