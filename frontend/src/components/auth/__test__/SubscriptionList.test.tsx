import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SubscriptionList from '../SubscriptionList';

// Mock data
const mockSubscriptions = [
    {
        _id: '1',
        apiName: 'Test API 1',
        provider: 'Provider A',
        subscriptionPlan: 'Basic',
        expiryDate: '2024-12-31',
        currentStatus: 'active',
        monthlyPrice: 49.99,
        yearlyPrice: 499.99,
        autoRenew: true,
        linkedProjects: ['Project 1'],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
    },
    {
        _id: '2',
        apiName: 'Test API 2',
        provider: 'Provider B',
        subscriptionPlan: 'Premium',
        expiryDate: '2024-06-15',
        currentStatus: 'expiring_soon',
        monthlyPrice: 99.99,
        yearlyPrice: 999.99,
        autoRenew: false,
        linkedProjects: ['Project 2', 'Project 3'],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
    },
    {
        _id: '3',
        apiName: 'Test API 3',
        provider: 'Provider A',
        subscriptionPlan: 'Enterprise',
        expiryDate: '2024-01-01',
        currentStatus: 'expired',
        monthlyPrice: 199.99,
        yearlyPrice: 1999.99,
        autoRenew: true,
        linkedProjects: [],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
    },
];

const defaultProps = {
    subscriptions: mockSubscriptions,
    loading: false,
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    onRefresh: jest.fn(),
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('SubscriptionList', () => {
    it('renders subscription list with all subscriptions', () => {
        render(<SubscriptionList {...defaultProps} />);

        expect(screen.getByText('Test API 1')).toBeInTheDocument();
        expect(screen.getByText('Test API 2')).toBeInTheDocument();
        expect(screen.getByText('Test API 3')).toBeInTheDocument();
        expect(screen.getByText('Provider A')).toBeInTheDocument();
        expect(screen.getByText('Provider B')).toBeInTheDocument();
    });

    it('displays subscription status badges correctly', () => {
        render(<SubscriptionList {...defaultProps} />);

        expect(screen.getByText('Active')).toBeInTheDocument();
        expect(screen.getByText('Expiring Soon')).toBeInTheDocument();
        expect(screen.getByText('Expired')).toBeInTheDocument();
    });

    it('shows loading state', () => {
        render(<SubscriptionList {...defaultProps} loading={true} />);

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    });

    it('shows empty state when no subscriptions', () => {
        render(<SubscriptionList {...defaultProps} subscriptions={[]} />);

        expect(screen.getByText(/no subscriptions found/i)).toBeInTheDocument();
        expect(screen.getByText(/add your first api subscription/i)).toBeInTheDocument();
    });

    it('filters subscriptions by search term', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const searchInput = screen.getByPlaceholderText(/search subscriptions/i);
        fireEvent.change(searchInput, { target: { value: 'Test API 1' } });

        await waitFor(() => {
            expect(screen.getByText('Test API 1')).toBeInTheDocument();
            expect(screen.queryByText('Test API 2')).not.toBeInTheDocument();
            expect(screen.queryByText('Test API 3')).not.toBeInTheDocument();
        });
    });

    it('filters subscriptions by provider', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const providerFilter = screen.getByLabelText(/filter by provider/i);
        fireEvent.change(providerFilter, { target: { value: 'Provider A' } });

        await waitFor(() => {
            expect(screen.getByText('Test API 1')).toBeInTheDocument();
            expect(screen.getByText('Test API 3')).toBeInTheDocument();
            expect(screen.queryByText('Test API 2')).not.toBeInTheDocument();
        });
    });

    it('filters subscriptions by status', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const statusFilter = screen.getByLabelText(/filter by status/i);
        fireEvent.change(statusFilter, { target: { value: 'active' } });

        await waitFor(() => {
            expect(screen.getByText('Test API 1')).toBeInTheDocument();
            expect(screen.queryByText('Test API 2')).not.toBeInTheDocument();
            expect(screen.queryByText('Test API 3')).not.toBeInTheDocument();
        });
    });

    it('sorts subscriptions by name', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const sortSelect = screen.getByLabelText(/sort by/i);
        fireEvent.change(sortSelect, { target: { value: 'name_asc' } });

        await waitFor(() => {
            const subscriptionNames = screen.getAllByTestId('subscription-name');
            expect(subscriptionNames[0]).toHaveTextContent('Test API 1');
            expect(subscriptionNames[1]).toHaveTextContent('Test API 2');
            expect(subscriptionNames[2]).toHaveTextContent('Test API 3');
        });
    });

    it('sorts subscriptions by expiry date', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const sortSelect = screen.getByLabelText(/sort by/i);
        fireEvent.change(sortSelect, { target: { value: 'expiry_asc' } });

        await waitFor(() => {
            const subscriptionNames = screen.getAllByTestId('subscription-name');
            expect(subscriptionNames[0]).toHaveTextContent('Test API 3'); // Expired first
            expect(subscriptionNames[1]).toHaveTextContent('Test API 2'); // Expiring soon
            expect(subscriptionNames[2]).toHaveTextContent('Test API 1'); // Active
        });
    });

    it('calls onEdit when edit button is clicked', () => {
        render(<SubscriptionList {...defaultProps} />);

        const editButtons = screen.getAllByRole('button', { name: /edit/i });
        fireEvent.click(editButtons[0]);

        expect(defaultProps.onEdit).toHaveBeenCalledWith(mockSubscriptions[0]);
    });

    it('calls onDelete when delete button is clicked', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
        fireEvent.click(deleteButtons[0]);

        // Confirm deletion in modal
        const confirmButton = screen.getByRole('button', { name: /confirm delete/i });
        fireEvent.click(confirmButton);

        await waitFor(() => {
            expect(defaultProps.onDelete).toHaveBeenCalledWith(mockSubscriptions[0]._id);
        });
    });

    it('shows delete confirmation modal', () => {
        render(<SubscriptionList {...defaultProps} />);

        const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
        fireEvent.click(deleteButtons[0]);

        expect(screen.getByText(/are you sure you want to delete/i)).toBeInTheDocument();
        expect(screen.getByText('Test API 1')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /confirm delete/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('cancels delete operation', () => {
        render(<SubscriptionList {...defaultProps} />);

        const deleteButtons = screen.getAllByRole('button', { name: /delete/i });
        fireEvent.click(deleteButtons[0]);

        const cancelButton = screen.getByRole('button', { name: /cancel/i });
        fireEvent.click(cancelButton);

        expect(screen.queryByText(/are you sure you want to delete/i)).not.toBeInTheDocument();
        expect(defaultProps.onDelete).not.toHaveBeenCalled();
    });

    it('displays pricing information', () => {
        render(<SubscriptionList {...defaultProps} />);

        expect(screen.getByText('$49.99/month')).toBeInTheDocument();
        expect(screen.getByText('$99.99/month')).toBeInTheDocument();
        expect(screen.getByText('$199.99/month')).toBeInTheDocument();
    });

    it('shows auto-renew status', () => {
        render(<SubscriptionList {...defaultProps} />);

        const autoRenewBadges = screen.getAllByText(/auto renew/i);
        expect(autoRenewBadges).toHaveLength(2); // Two subscriptions have auto-renew enabled
    });

    it('displays linked projects', () => {
        render(<SubscriptionList {...defaultProps} />);

        expect(screen.getByText('Project 1')).toBeInTheDocument();
        expect(screen.getByText('Project 2')).toBeInTheDocument();
        expect(screen.getByText('Project 3')).toBeInTheDocument();
    });

    it('handles refresh action', () => {
        render(<SubscriptionList {...defaultProps} />);

        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        fireEvent.click(refreshButton);

        expect(defaultProps.onRefresh).toHaveBeenCalled();
    });

    it('shows subscription details on row click', () => {
        render(<SubscriptionList {...defaultProps} />);

        const subscriptionRow = screen.getByTestId('subscription-row-1');
        fireEvent.click(subscriptionRow);

        expect(screen.getByText(/subscription details/i)).toBeInTheDocument();
        expect(screen.getByText('Basic')).toBeInTheDocument(); // Subscription plan
    });

    it('handles bulk selection', () => {
        render(<SubscriptionList {...defaultProps} enableBulkActions={true} />);

        const selectAllCheckbox = screen.getByLabelText(/select all/i);
        fireEvent.click(selectAllCheckbox);

        const individualCheckboxes = screen.getAllByRole('checkbox');
        individualCheckboxes.slice(1).forEach(checkbox => {
            expect(checkbox).toBeChecked();
        });
    });

    it('shows bulk actions when items are selected', () => {
        render(<SubscriptionList {...defaultProps} enableBulkActions={true} />);

        const firstCheckbox = screen.getAllByRole('checkbox')[1]; // Skip "select all"
        fireEvent.click(firstCheckbox);

        expect(screen.getByText(/1 item selected/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /bulk delete/i })).toBeInTheDocument();
    });

    it('filters by expiry date range', async () => {
        render(<SubscriptionList {...defaultProps} />);

        const expiryFilter = screen.getByLabelText(/expiry date filter/i);
        fireEvent.change(expiryFilter, { target: { value: 'next_30_days' } });

        await waitFor(() => {
            // Should show subscriptions expiring in the next 30 days
            expect(screen.getByText('Test API 2')).toBeInTheDocument();
            expect(screen.queryByText('Test API 1')).not.toBeInTheDocument();
        });
    });

    it('handles responsive design on mobile', () => {
        // Mock mobile viewport
        Object.defineProperty(window, 'innerWidth', {
            writable: true,
            configurable: true,
            value: 375,
        });

        render(<SubscriptionList {...defaultProps} />);

        expect(screen.getByTestId('mobile-subscription-list')).toBeInTheDocument();
    });

    it('shows pagination when many subscriptions', () => {
        const manySubscriptions = Array.from({ length: 25 }, (_, i) => ({
            ...mockSubscriptions[0],
            _id: `sub-${i}`,
            apiName: `API ${i}`,
        }));

        render(<SubscriptionList {...defaultProps} subscriptions={manySubscriptions} />);

        expect(screen.getByText(/page 1 of/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /next page/i })).toBeInTheDocument();
    });

    it('handles error state', () => {
        render(<SubscriptionList {...defaultProps} error="Failed to load subscriptions" />);

        expect(screen.getByText(/failed to load subscriptions/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});