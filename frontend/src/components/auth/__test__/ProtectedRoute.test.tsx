import React from 'react';
import { render, screen } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '../ProtectedRoute';
import { useAuth } from '@/hooks/useAuth';

// Mock dependencies
jest.mock('next/navigation');
jest.mock('@/hooks/useAuth');

const mockPush = jest.fn();
const TestComponent = () => <div>Protected Content</div>;

beforeEach(() => {
    (useRouter as jest.Mock).mockReturnValue({
        push: mockPush,
    });

    jest.clearAllMocks();
});

describe('ProtectedRoute', () => {
    it('renders children when user is authenticated', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer' },
            loading: false,
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('shows loading spinner when auth is loading', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: null,
            loading: true,
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('redirects to login when user is not authenticated', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: null,
            loading: false,
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/login');
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('allows access when user has required role', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'admin@company.com', role: 'admin' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole="admin">
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('redirects to unauthorized when user lacks required role', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole="admin">
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/unauthorized');
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('allows super_admin to access admin routes', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'superadmin@company.com', role: 'super_admin' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole="admin">
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('allows admin to access developer routes', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'admin@company.com', role: 'admin' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole="developer">
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('handles multiple required roles', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'admin@company.com', role: 'admin' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole={['admin', 'super_admin']}>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('denies access when user role not in required roles array', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer' },
            loading: false,
        });

        render(
            <ProtectedRoute requiredRole={['admin', 'super_admin']}>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/unauthorized');
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('handles custom redirect path', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: null,
            loading: false,
        });

        render(
            <ProtectedRoute redirectTo="/custom-login">
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/custom-login');
    });

    it('handles inactive users', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer', isActive: false },
            loading: false,
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/unauthorized');
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('allows access for active users', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer', isActive: true },
            loading: false,
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('shows custom loading component when provided', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: null,
            loading: true,
        });

        const CustomLoader = () => <div>Custom Loading...</div>;

        render(
            <ProtectedRoute loadingComponent={<CustomLoader />}>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Custom Loading...')).toBeInTheDocument();
        expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument();
    });

    it('handles email verification requirement', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer', emailVerified: false },
            loading: false,
        });

        render(
            <ProtectedRoute requireEmailVerification>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/verify-email');
        expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('allows access for verified users when email verification required', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', email: 'user@company.com', role: 'developer', emailVerified: true },
            loading: false,
        });

        render(
            <ProtectedRoute requireEmailVerification>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('handles auth context errors gracefully', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: null,
            loading: false,
            error: 'Authentication error',
        });

        render(
            <ProtectedRoute>
                <TestComponent />
            </ProtectedRoute>
        );

        expect(mockPush).toHaveBeenCalledWith('/login');
    });
});