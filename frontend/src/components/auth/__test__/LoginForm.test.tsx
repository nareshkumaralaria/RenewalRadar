import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import LoginForm from '../LoginForm';
import { useAuth } from '@/hooks/useAuth';

// Mock dependencies
jest.mock('next/navigation');
jest.mock('@/hooks/useAuth');

const mockPush = jest.fn();
const mockLogin = jest.fn();

beforeEach(() => {
    (useRouter as jest.Mock).mockReturnValue({
        push: mockPush,
    });

    (useAuth as jest.Mock).mockReturnValue({
        login: mockLogin,
        loading: false,
        error: null,
    });

    jest.clearAllMocks();
});

describe('LoginForm', () => {
    it('renders login form with all required fields', () => {
        render(<LoginForm />);

        expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('validates email format', async () => {
        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
        });
    });

    it('validates company domain email', async () => {
        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@external.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password123' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/email must be from company domain/i)).toBeInTheDocument();
        });
    });

    it('requires password field', async () => {
        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(/password is required/i)).toBeInTheDocument();
        });
    });

    it('submits form with valid credentials', async () => {
        mockLogin.mockResolvedValue({ success: true });

        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password123' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(mockLogin).toHaveBeenCalledWith({
                email: 'user@company.com',
                password: 'password123',
            });
        });
    });

    it('redirects to dashboard on successful login', async () => {
        mockLogin.mockResolvedValue({ success: true });

        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password123' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(mockPush).toHaveBeenCalledWith('/dashboard');
        });
    });

    it('displays error message on login failure', async () => {
        const errorMessage = 'Invalid credentials';
        mockLogin.mockRejectedValue(new Error(errorMessage));

        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
        fireEvent.change(passwordInput, { target: { value: 'wrongpassword' } });
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(screen.getByText(errorMessage)).toBeInTheDocument();
        });
    });

    it('shows loading state during login', () => {
        (useAuth as jest.Mock).mockReturnValue({
            login: mockLogin,
            loading: true,
            error: null,
        });

        render(<LoginForm />);

        const submitButton = screen.getByRole('button', { name: /signing in/i });
        expect(submitButton).toBeDisabled();
    });

    it('displays auth error from context', () => {
        const errorMessage = 'Authentication failed';
        (useAuth as jest.Mock).mockReturnValue({
            login: mockLogin,
            loading: false,
            error: errorMessage,
        });

        render(<LoginForm />);

        expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });

    it('toggles password visibility', () => {
        render(<LoginForm />);

        const passwordInput = screen.getByLabelText(/password/i);
        const toggleButton = screen.getByRole('button', { name: /toggle password visibility/i });

        expect(passwordInput).toHaveAttribute('type', 'password');

        fireEvent.click(toggleButton);
        expect(passwordInput).toHaveAttribute('type', 'text');

        fireEvent.click(toggleButton);
        expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('handles keyboard navigation', () => {
        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        emailInput.focus();
        expect(emailInput).toHaveFocus();

        fireEvent.keyDown(emailInput, { key: 'Tab' });
        expect(passwordInput).toHaveFocus();

        fireEvent.keyDown(passwordInput, { key: 'Tab' });
        expect(submitButton).toHaveFocus();
    });

    it('prevents multiple submissions', async () => {
        mockLogin.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

        render(<LoginForm />);

        const emailInput = screen.getByLabelText(/email/i);
        const passwordInput = screen.getByLabelText(/password/i);
        const submitButton = screen.getByRole('button', { name: /sign in/i });

        fireEvent.change(emailInput, { target: { value: 'user@company.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password123' } });

        fireEvent.click(submitButton);
        fireEvent.click(submitButton);

        await waitFor(() => {
            expect(mockLogin).toHaveBeenCalledTimes(1);
        });
    });
});