import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import APISubscriptionForm from '../APISubscriptionForm';

// Mock dependencies
const mockOnSubmit = jest.fn();
const mockOnCancel = jest.fn();

const defaultProps = {
    onSubmit: mockOnSubmit,
    onCancel: mockOnCancel,
    loading: false,
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('APISubscriptionForm', () => {
    it('renders form with all required fields', () => {
        render(<APISubscriptionForm {...defaultProps} />);

        expect(screen.getByLabelText(/api name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/provider/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/api key/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/subscription plan/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/expiry date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/auto renew/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/monthly price/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/yearly price/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /save subscription/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });

    it('validates required fields', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const submitButton = screen.getByRole('button', { name: /save subscription/i });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/api name is required/i)).toBeInTheDocument();
            expect(screen.getByText(/provider is required/i)).toBeInTheDocument();
            expect(screen.getByText(/api key is required/i)).toBeInTheDocument();
            expect(screen.getByText(/expiry date is required/i)).toBeInTheDocument();
        });
    });

    it('validates expiry date is in the future', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const expiryDateInput = screen.getByLabelText(/expiry date/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 1);

        fireEvent.change(expiryDateInput, {
            target: { value: pastDate.toISOString().split('T')[0] }
        });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/expiry date must be in the future/i)).toBeInTheDocument();
        });
    });

    it('validates price fields are positive numbers', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const monthlyPriceInput = screen.getByLabelText(/monthly price/i);
        const yearlyPriceInput = screen.getByLabelText(/yearly price/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        fireEvent.change(monthlyPriceInput, { target: { value: '-10' } });
        fireEvent.change(yearlyPriceInput, { target: { value: '0' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/monthly price must be greater than 0/i)).toBeInTheDocument();
            expect(screen.getByText(/yearly price must be greater than 0/i)).toBeInTheDocument();
        });
    });

    it('submits form with valid data', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const apiNameInput = screen.getByLabelText(/api name/i);
        const providerInput = screen.getByLabelText(/provider/i);
        const apiKeyInput = screen.getByLabelText(/api key/i);
        const subscriptionPlanInput = screen.getByLabelText(/subscription plan/i);
        const expiryDateInput = screen.getByLabelText(/expiry date/i);
        const autoRenewCheckbox = screen.getByLabelText(/auto renew/i);
        const monthlyPriceInput = screen.getByLabelText(/monthly price/i);
        const yearlyPriceInput = screen.getByLabelText(/yearly price/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30);

        fireEvent.change(apiNameInput, { target: { value: 'Test API' } });
        fireEvent.change(providerInput, { target: { value: 'Test Provider' } });
        fireEvent.change(apiKeyInput, { target: { value: 'test-api-key-123' } });
        fireEvent.change(subscriptionPlanInput, { target: { value: 'Premium' } });
        fireEvent.change(expiryDateInput, {
            target: { value: futureDate.toISOString().split('T')[0] }
        });
        fireEvent.click(autoRenewCheckbox);
        fireEvent.change(monthlyPriceInput, { target: { value: '99.99' } });
        fireEvent.change(yearlyPriceInput, { target: { value: '999.99' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(mockOnSubmit).toHaveBeenCalledWith({
                apiName: 'Test API',
                provider: 'Test Provider',
                apiKey: 'test-api-key-123',
                subscriptionPlan: 'Premium',
                expiryDate: futureDate.toISOString().split('T')[0],
                autoRenew: true,
                monthlyPrice: 99.99,
                yearlyPrice: 999.99,
                linkedProjects: [],
            });
        });
    });

    it('populates form with initial data when editing', () => {
        const initialData = {
            apiName: 'Existing API',
            provider: 'Existing Provider',
            apiKey: 'existing-key',
            subscriptionPlan: 'Basic',
            expiryDate: '2024-12-31',
            autoRenew: true,
            monthlyPrice: 49.99,
            yearlyPrice: 499.99,
            linkedProjects: ['project1', 'project2'],
        };

        render(<APISubscriptionForm {...defaultProps} initialData={initialData} />);

        expect(screen.getByDisplayValue('Existing API')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Existing Provider')).toBeInTheDocument();
        expect(screen.getByDisplayValue('existing-key')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Basic')).toBeInTheDocument();
        expect(screen.getByDisplayValue('2024-12-31')).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: /auto renew/i })).toBeChecked();
        expect(screen.getByDisplayValue('49.99')).toBeInTheDocument();
        expect(screen.getByDisplayValue('499.99')).toBeInTheDocument();
    });

    it('shows loading state when submitting', () => {
        render(<APISubscriptionForm {...defaultProps} loading={true} />);

        const submitButton = screen.getByRole('button', { name: /saving/i });
        expect(submitButton).toBeDisabled();
    });

    it('calls onCancel when cancel button is clicked', () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const cancelButton = screen.getByRole('button', { name: /cancel/i });
        fireEvent.click(cancelButton);

        expect(mockOnCancel).toHaveBeenCalled();
    });

    it('toggles API key visibility', () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const apiKeyInput = screen.getByLabelText(/api key/i);
        const toggleButton = screen.getByRole('button', { name: /toggle api key visibility/i });

        expect(apiKeyInput).toHaveAttribute('type', 'password');

        fireEvent.click(toggleButton);
        expect(apiKeyInput).toHaveAttribute('type', 'text');

        fireEvent.click(toggleButton);
        expect(apiKeyInput).toHaveAttribute('type', 'password');
    });

    it('handles linked projects selection', async () => {
        const projects = ['Project A', 'Project B', 'Project C'];

        render(<APISubscriptionForm {...defaultProps} availableProjects={projects} />);

        const projectSelect = screen.getByLabelText(/linked projects/i);
        fireEvent.click(projectSelect);

        const projectOption = screen.getByText('Project A');
        fireEvent.click(projectOption);

        expect(screen.getByText('Project A')).toBeInTheDocument();
    });

    it('validates API key format', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const apiKeyInput = screen.getByLabelText(/api key/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        fireEvent.change(apiKeyInput, { target: { value: '123' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/api key must be at least 8 characters/i)).toBeInTheDocument();
        });
    });

    it('handles form reset', () => {
        const initialData = {
            apiName: 'Test API',
            provider: 'Test Provider',
            apiKey: 'test-key',
            subscriptionPlan: 'Premium',
            expiryDate: '2024-12-31',
            autoRenew: false,
            monthlyPrice: 99.99,
            yearlyPrice: 999.99,
            linkedProjects: [],
        };

        render(<APISubscriptionForm {...defaultProps} initialData={initialData} />);

        const apiNameInput = screen.getByLabelText(/api name/i);
        fireEvent.change(apiNameInput, { target: { value: 'Modified API' } });

        const resetButton = screen.getByRole('button', { name: /reset/i });
        fireEvent.click(resetButton);

        expect(screen.getByDisplayValue('Test API')).toBeInTheDocument();
    });

    it('validates subscription plan selection', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const subscriptionPlanInput = screen.getByLabelText(/subscription plan/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        fireEvent.change(subscriptionPlanInput, { target: { value: '' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/subscription plan is required/i)).toBeInTheDocument();
        });
    });

    it('handles endpoint URL field when provided', () => {
        render(<APISubscriptionForm {...defaultProps} showEndpointField={true} />);

        expect(screen.getByLabelText(/endpoint url/i)).toBeInTheDocument();
    });

    it('validates endpoint URL format', async () => {
        render(<APISubscriptionForm {...defaultProps} showEndpointField={true} />);

        const endpointInput = screen.getByLabelText(/endpoint url/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        fireEvent.change(endpointInput, { target: { value: 'invalid-url' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/please enter a valid url/i)).toBeInTheDocument();
        });
    });

    it('prevents multiple submissions', async () => {
        render(<APISubscriptionForm {...defaultProps} />);

        const apiNameInput = screen.getByLabelText(/api name/i);
        const providerInput = screen.getByLabelText(/provider/i);
        const apiKeyInput = screen.getByLabelText(/api key/i);
        const expiryDateInput = screen.getByLabelText(/expiry date/i);
        const submitButton = screen.getByRole('button', { name: /save subscription/i });

        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30);

        fireEvent.change(apiNameInput, { target: { value: 'Test API' } });
        fireEvent.change(providerInput, { target: { value: 'Test Provider' } });
        fireEvent.change(apiKeyInput, { target: { value: 'test-api-key-123' } });
        fireEvent.change(expiryDateInput, {
            target: { value: futureDate.toISOString().split('T')[0] }
        });

        fireEvent.click(submitButton);
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(mockOnSubmit).toHaveBeenCalledTimes(1);
        });
    });
});