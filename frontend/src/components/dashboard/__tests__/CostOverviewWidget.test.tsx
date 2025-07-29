import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import CostOverviewWidget from '../CostOverviewWidget';

// Mock data
const mockCostData = {
    totalCosts: {
        allTime: 12500.50,
        monthly: 1250.75,
        yearly: 10500.25,
    },
    costBreakdown: {
        byProvider: [
            { provider: 'AWS', cost: 5000.00 },
            { provider: 'Google Cloud', cost: 3500.25 },
            { provider: 'Microsoft Azure', cost: 2000.50 },
            { provider: 'Others', cost: 1999.75 },
        ],
        bySubscriptionType: [
            { type: 'Premium', cost: 7500.00 },
            { type: 'Basic', cost: 3000.50 },
            { type: 'Enterprise', cost: 2000.00 },
        ],
    },
    trends: {
        monthlyGrowth: 15.5,
        yearlyGrowth: 8.2,
    },
    forecast: {
        nextMonth: 1400.00,
        nextYear: 12000.00,
    },
};

const defaultProps = {
    costData: mockCostData,
    loading: false,
    error: null,
    onRefresh: jest.fn(),
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('CostOverviewWidget', () => {
    it('renders cost overview with all metrics', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        expect(screen.getByText('Cost Overview')).toBeInTheDocument();
        expect(screen.getByText('$12,500.50')).toBeInTheDocument(); // All-time total
        expect(screen.getByText('$1,250.75')).toBeInTheDocument(); // Monthly total
        expect(screen.getByText('$10,500.25')).toBeInTheDocument(); // Yearly total
    });

    it('displays cost breakdown by provider', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        expect(screen.getByText('AWS')).toBeInTheDocument();
        expect(screen.getByText('$5,000.00')).toBeInTheDocument();
        expect(screen.getByText('Google Cloud')).toBeInTheDocument();
        expect(screen.getByText('$3,500.25')).toBeInTheDocument();
        expect(screen.getByText('Microsoft Azure')).toBeInTheDocument();
        expect(screen.getByText('$2,000.50')).toBeInTheDocument();
    });

    it('shows cost trends with growth indicators', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        expect(screen.getByText('15.5%')).toBeInTheDocument(); // Monthly growth
        expect(screen.getByText('8.2%')).toBeInTheDocument(); // Yearly growth
        expect(screen.getByTestId('growth-indicator-up')).toBeInTheDocument();
    });

    it('displays cost forecast', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        expect(screen.getByText('Next Month Forecast')).toBeInTheDocument();
        expect(screen.getByText('$1,400.00')).toBeInTheDocument();
        expect(screen.getByText('Next Year Forecast')).toBeInTheDocument();
        expect(screen.getByText('$12,000.00')).toBeInTheDocument();
    });

    it('shows loading state', () => {
        render(<CostOverviewWidget {...defaultProps} loading={true} />);

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
        expect(screen.queryByText('Cost Overview')).not.toBeInTheDocument();
    });

    it('displays error state', () => {
        render(<CostOverviewWidget {...defaultProps} error="Failed to load cost data" />);

        expect(screen.getByText(/failed to load cost data/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('handles refresh action', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        refreshButton.click();

        expect(defaultProps.onRefresh).toHaveBeenCalled();
    });

    it('shows negative growth with down indicator', () => {
        const negativeGrowthData = {
            ...mockCostData,
            trends: {
                monthlyGrowth: -5.2,
                yearlyGrowth: -2.1,
            },
        };

        render(<CostOverviewWidget {...defaultProps} costData={negativeGrowthData} />);

        expect(screen.getByText('-5.2%')).toBeInTheDocument();
        expect(screen.getByText('-2.1%')).toBeInTheDocument();
        expect(screen.getByTestId('growth-indicator-down')).toBeInTheDocument();
    });

    it('handles zero costs gracefully', () => {
        const zeroCostData = {
            totalCosts: {
                allTime: 0,
                monthly: 0,
                yearly: 0,
            },
            costBreakdown: {
                byProvider: [],
                bySubscriptionType: [],
            },
            trends: {
                monthlyGrowth: 0,
                yearlyGrowth: 0,
            },
            forecast: {
                nextMonth: 0,
                nextYear: 0,
            },
        };

        render(<CostOverviewWidget {...defaultProps} costData={zeroCostData} />);

        expect(screen.getByText('$0.00')).toBeInTheDocument();
        expect(screen.getByText(/no cost data available/i)).toBeInTheDocument();
    });

    it('formats large numbers correctly', () => {
        const largeCostData = {
            ...mockCostData,
            totalCosts: {
                allTime: 1234567.89,
                monthly: 123456.78,
                yearly: 987654.32,
            },
        };

        render(<CostOverviewWidget {...defaultProps} costData={largeCostData} />);

        expect(screen.getByText('$1,234,567.89')).toBeInTheDocument();
        expect(screen.getByText('$123,456.78')).toBeInTheDocument();
        expect(screen.getByText('$987,654.32')).toBeInTheDocument();
    });

    it('shows cost breakdown chart', () => {
        render(<CostOverviewWidget {...defaultProps} showChart={true} />);

        expect(screen.getByTestId('cost-breakdown-chart')).toBeInTheDocument();
    });

    it('toggles between different time periods', async () => {
        render(<CostOverviewWidget {...defaultProps} />);

        const monthlyTab = screen.getByRole('tab', { name: /monthly/i });
        monthlyTab.click();

        await waitFor(() => {
            expect(screen.getByText('Monthly Overview')).toBeInTheDocument();
        });

        const yearlyTab = screen.getByRole('tab', { name: /yearly/i });
        yearlyTab.click();

        await waitFor(() => {
            expect(screen.getByText('Yearly Overview')).toBeInTheDocument();
        });
    });

    it('shows cost per subscription metric', () => {
        const costDataWithSubscriptionCount = {
            ...mockCostData,
            subscriptionCount: 25,
        };

        render(<CostOverviewWidget {...defaultProps} costData={costDataWithSubscriptionCount} />);

        const avgCostPerSubscription = mockCostData.totalCosts.monthly / 25;
        expect(screen.getByText(`$${avgCostPerSubscription.toFixed(2)}`)).toBeInTheDocument();
        expect(screen.getByText('Avg Cost per Subscription')).toBeInTheDocument();
    });

    it('highlights highest cost provider', () => {
        render(<CostOverviewWidget {...defaultProps} />);

        const awsProvider = screen.getByTestId('provider-aws');
        expect(awsProvider).toHaveClass('highest-cost');
    });

    it('shows cost savings opportunities', () => {
        const costDataWithSavings = {
            ...mockCostData,
            savingsOpportunities: [
                { type: 'unused_subscriptions', potential: 500.00 },
                { type: 'plan_downgrades', potential: 300.00 },
            ],
        };

        render(<CostOverviewWidget {...defaultProps} costData={costDataWithSavings} />);

        expect(screen.getByText('Potential Savings')).toBeInTheDocument();
        expect(screen.getByText('$800.00')).toBeInTheDocument();
    });

    it('handles missing cost data gracefully', () => {
        render(<CostOverviewWidget {...defaultProps} costData={null} />);

        expect(screen.getByText(/no cost data available/i)).toBeInTheDocument();
    });

    it('shows export options', () => {
        render(<CostOverviewWidget {...defaultProps} showExportOptions={true} />);

        expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /export pdf/i })).toBeInTheDocument();
    });

    it('updates data automatically', async () => {
        const { rerender } = render(<CostOverviewWidget {...defaultProps} />);

        const updatedCostData = {
            ...mockCostData,
            totalCosts: {
                ...mockCostData.totalCosts,
                monthly: 1500.00,
            },
        };

        rerender(<CostOverviewWidget {...defaultProps} costData={updatedCostData} />);

        await waitFor(() => {
            expect(screen.getByText('$1,500.00')).toBeInTheDocument();
        });
    });
});