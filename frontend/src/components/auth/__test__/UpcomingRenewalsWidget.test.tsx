import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UpcomingRenewalsWidget from '../UpcomingRenewalsWidget';

// Mock data
const mockUpcomingRenewals = [
    {
        _id: '1',
        apiName: 'AWS API Gateway',
        provider: 'AWS',
        expiryDate: '2024-07-20',
        daysUntilExpiry: 3,
        monthlyPrice: 99.99,
        autoRenew: true,
        currentStatus: 'expiring_soon',
    },
    {
        _id: '2',
        apiName: 'Google Maps API',
        provider: 'Google',
        expiryDate: '2024-07-25',
        daysUntilExpiry: 8,
        monthlyPrice: 149.99,
        autoRenew: false,
        currentStatus: 'expiring_soon',
    },
    {
        _id: '3',
        apiName: 'Stripe Payment API',
        provider: 'Stripe',
        expiryDate: '2024-08-01',
        daysUntilExpiry: 15,
        monthlyPrice: 79.99,
        autoRenew: true,
        currentStatus: 'active',
    },
    {
        _id: '4',
        apiName: 'SendGrid Email API',
        provider: 'SendGrid',
        expiryDate: '2024-07-18',
        daysUntilExpiry: 1,
        monthlyPrice: 29.99,
        autoRenew: false,
        currentStatus: 'expiring_soon',
    },
];

const defaultProps = {
    renewals: mockUpcomingRenewals,
    loading: false,
    error: null,
    onRenew: jest.fn(),
    onViewDetails: jest.fn(),
    onRefresh: jest.fn(),
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('UpcomingRenewalsWidget', () => {
    it('renders upcoming renewals widget with title', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByText('Upcoming Renewals')).toBeInTheDocument();
        expect(screen.getByText('4 subscriptions expiring soon')).toBeInTheDocument();
    });

    it('displays all upcoming renewals', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByText('AWS API Gateway')).toBeInTheDocument();
        expect(screen.getByText('Google Maps API')).toBeInTheDocument();
        expect(screen.getByText('Stripe Payment API')).toBeInTheDocument();
        expect(screen.getByText('SendGrid Email API')).toBeInTheDocument();
    });

    it('shows days until expiry with urgency indicators', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByText('3 days')).toBeInTheDocument();
        expect(screen.getByText('8 days')).toBeInTheDocument();
        expect(screen.getByText('15 days')).toBeInTheDocument();
        expect(screen.getByText('1 day')).toBeInTheDocument();

        // Check urgency indicators
        expect(screen.getByTestId('urgency-critical')).toBeInTheDocument(); // 1 day
        expect(screen.getByTestId('urgency-high')).toBeInTheDocument(); // 3 days
    });

    it('displays auto-renew status', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const autoRenewBadges = screen.getAllByText('Auto Renew');
        expect(autoRenewBadges).toHaveLength(2); // AWS and Stripe have auto-renew

        const manualRenewBadges = screen.getAllByText('Manual');
        expect(manualRenewBadges).toHaveLength(2); // Google and SendGrid are manual
    });

    it('shows monthly pricing', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByText('$99.99/month')).toBeInTheDocument();
        expect(screen.getByText('$149.99/month')).toBeInTheDocument();
        expect(screen.getByText('$79.99/month')).toBeInTheDocument();
        expect(screen.getByText('$29.99/month')).toBeInTheDocument();
    });

    it('handles renew action', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const renewButtons = screen.getAllByRole('button', { name: /renew now/i });
        fireEvent.click(renewButtons[0]);

        expect(defaultProps.onRenew).toHaveBeenCalledWith(mockUpcomingRenewals[0]);
    });

    it('handles view details action', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const viewDetailsButtons = screen.getAllByRole('button', { name: /view details/i });
        fireEvent.click(viewDetailsButtons[0]);

        expect(defaultProps.onViewDetails).toHaveBeenCalledWith(mockUpcomingRenewals[0]);
    });

    it('shows loading state', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} loading={true} />);

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
        expect(screen.queryByText('Upcoming Renewals')).not.toBeInTheDocument();
    });

    it('displays error state', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} error="Failed to load renewals" />);

        expect(screen.getByText(/failed to load renewals/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('shows empty state when no renewals', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} renewals={[]} />);

        expect(screen.getByText(/no upcoming renewals/i)).toBeInTheDocument();
        expect(screen.getByText(/all subscriptions are up to date/i)).toBeInTheDocument();
    });

    it('sorts renewals by urgency (days until expiry)', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const renewalItems = screen.getAllByTestId(/renewal-item-/);
        const firstItem = renewalItems[0];
        const lastItem = renewalItems[renewalItems.length - 1];

        // First item should be the most urgent (1 day)
        expect(firstItem).toHaveTextContent('SendGrid Email API');
        expect(firstItem).toHaveTextContent('1 day');

        // Last item should be the least urgent (15 days)
        expect(lastItem).toHaveTextContent('Stripe Payment API');
        expect(lastItem).toHaveTextContent('15 days');
    });

    it('handles refresh action', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        fireEvent.click(refreshButton);

        expect(defaultProps.onRefresh).toHaveBeenCalled();
    });

    it('shows total renewal cost', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const totalCost = mockUpcomingRenewals.reduce((sum, renewal) => sum + renewal.monthlyPrice, 0);
        expect(screen.getByText(`Total: $${totalCost.toFixed(2)}`)).toBeInTheDocument();
    });

    it('filters renewals by time period', async () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const filterSelect = screen.getByLabelText(/filter by time period/i);
        fireEvent.change(filterSelect, { target: { value: 'next_7_days' } });

        await waitFor(() => {
            // Should only show renewals within 7 days
            expect(screen.getByText('AWS API Gateway')).toBeInTheDocument(); // 3 days
            expect(screen.getByText('SendGrid Email API')).toBeInTheDocument(); // 1 day
            expect(screen.queryByText('Google Maps API')).not.toBeInTheDocument(); // 8 days
            expect(screen.queryByText('Stripe Payment API')).not.toBeInTheDocument(); // 15 days
        });
    });

    it('shows calendar view toggle', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const calendarToggle = screen.getByRole('button', { name: /calendar view/i });
        fireEvent.click(calendarToggle);

        expect(screen.getByTestId('renewal-calendar')).toBeInTheDocument();
    });

    it('highlights critical renewals (expiring within 24 hours)', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const criticalRenewal = screen.getByTestId('renewal-item-4'); // SendGrid - 1 day
        expect(criticalRenewal).toHaveClass('critical-renewal');
    });

    it('shows provider logos', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByAltText('AWS logo')).toBeInTheDocument();
        expect(screen.getByAltText('Google logo')).toBeInTheDocument();
        expect(screen.getByAltText('Stripe logo')).toBeInTheDocument();
        expect(screen.getByAltText('SendGrid logo')).toBeInTheDocument();
    });

    it('handles bulk renewal action', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} enableBulkActions={true} />);

        const selectAllCheckbox = screen.getByLabelText(/select all renewals/i);
        fireEvent.click(selectAllCheckbox);

        const bulkRenewButton = screen.getByRole('button', { name: /renew selected/i });
        fireEvent.click(bulkRenewButton);

        expect(defaultProps.onRenew).toHaveBeenCalledTimes(mockUpcomingRenewals.length);
    });

    it('shows renewal confirmation modal', async () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const renewButtons = screen.getAllByRole('button', { name: /renew now/i });
        fireEvent.click(renewButtons[0]);

        await waitFor(() => {
            expect(screen.getByText(/confirm renewal/i)).toBeInTheDocument();
            expect(screen.getByText('AWS API Gateway')).toBeInTheDocument();
            expect(screen.getByText('$99.99')).toBeInTheDocument();
        });
    });

    it('handles renewal notification settings', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        const notificationButton = screen.getByRole('button', { name: /notification settings/i });
        fireEvent.click(notificationButton);

        expect(screen.getByText(/renewal notifications/i)).toBeInTheDocument();
    });

    it('shows expiry date in readable format', () => {
        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByText('Jul 20, 2024')).toBeInTheDocument();
        expect(screen.getByText('Jul 25, 2024')).toBeInTheDocument();
        expect(screen.getByText('Aug 1, 2024')).toBeInTheDocument();
        expect(screen.getByText('Jul 18, 2024')).toBeInTheDocument();
    });

    it('handles responsive design for mobile', () => {
        // Mock mobile viewport
        Object.defineProperty(window, 'innerWidth', {
            writable: true,
            configurable: true,
            value: 375,
        });

        render(<UpcomingRenewalsWidget {...defaultProps} />);

        expect(screen.getByTestId('mobile-renewal-list')).toBeInTheDocument();
    });
});