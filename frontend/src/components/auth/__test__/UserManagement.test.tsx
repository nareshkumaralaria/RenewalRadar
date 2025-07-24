import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UserManagement from '../UserManagement';
import { useAuth } from '@/hooks/useAuth';

// Mock dependencies
jest.mock('@/hooks/useAuth');

const mockUsers = [
    {
        _id: '1',
        email: 'admin@company.com',
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        isActive: true,
        emailVerified: true,
        createdAt: '2024-01-01T00:00:00Z',
        lastLogin: '2024-07-15T10:30:00Z',
    },
    {
        _id: '2',
        email: 'developer@company.com',
        firstName: 'Dev',
        lastName: 'User',
        role: 'developer',
        isActive: true,
        emailVerified: true,
        createdAt: '2024-02-01T00:00:00Z',
        lastLogin: '2024-07-16T09:15:00Z',
    },
    {
        _id: '3',
        email: 'inactive@company.com',
        firstName: 'Inactive',
        lastName: 'User',
        role: 'developer',
        isActive: false,
        emailVerified: false,
        createdAt: '2024-03-01T00:00:00Z',
        lastLogin: null,
    },
];

const defaultProps = {
    users: mockUsers,
    loading: false,
    error: null,
    onUpdateUser: jest.fn(),
    onDeleteUser: jest.fn(),
    onInviteUser: jest.fn(),
    onRefresh: jest.fn(),
};

beforeEach(() => {
    (useAuth as jest.Mock).mockReturnValue({
        user: { id: 'super-admin', role: 'super_admin' },
    });

    jest.clearAllMocks();
});

describe('UserManagement', () => {
    it('renders user management interface', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText('User Management')).toBeInTheDocument();
        expect(screen.getByText('Manage user accounts and permissions')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /invite user/i })).toBeInTheDocument();
    });

    it('displays all users in the list', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText('admin@company.com')).toBeInTheDocument();
        expect(screen.getByText('developer@company.com')).toBeInTheDocument();
        expect(screen.getByText('inactive@company.com')).toBeInTheDocument();

        expect(screen.getByText('Admin User')).toBeInTheDocument();
        expect(screen.getByText('Dev User')).toBeInTheDocument();
        expect(screen.getByText('Inactive User')).toBeInTheDocument();
    });

    it('shows user roles with badges', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText('Admin')).toBeInTheDocument();
        expect(screen.getAllByText('Developer')).toHaveLength(2);
    });

    it('displays user status indicators', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getAllByText('Active')).toHaveLength(2);
        expect(screen.getByText('Inactive')).toBeInTheDocument();
        expect(screen.getAllByText('Verified')).toHaveLength(2);
        expect(screen.getByText('Unverified')).toBeInTheDocument();
    });

    it('shows last login information', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText(/Jul 15, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/Jul 16, 2024/)).toBeInTheDocument();
        expect(screen.getByText('Never')).toBeInTheDocument();
    });

    it('handles user role update', async () => {
        render(<UserManagement {...defaultProps} />);

        const roleSelects = screen.getAllByLabelText(/change role/i);
        fireEvent.change(roleSelects[1], { target: { value: 'admin' } });

        const confirmButton = screen.getByRole('button', { name: /confirm role change/i });
        fireEvent.click(confirmButton);

        await waitFor(() => {
            expect(defaultProps.onUpdateUser).toHaveBeenCalledWith('2', { role: 'admin' });
        });
    });

    it('shows role change confirmation dialog', () => {
        render(<UserManagement {...defaultProps} />);

        const roleSelects = screen.getAllByLabelText(/change role/i);
        fireEvent.change(roleSelects[1], { target: { value: 'admin' } });

        expect(screen.getByText(/confirm role change/i)).toBeInTheDocument();
        expect(screen.getByText(/change dev user's role to admin/i)).toBeInTheDocument();
    });

    it('handles user activation/deactivation', async () => {
        render(<UserManagement {...defaultProps} />);

        const statusToggles = screen.getAllByLabelText(/toggle user status/i);
        fireEvent.click(statusToggles[2]); // Activate inactive user

        await waitFor(() => {
            expect(defaultProps.onUpdateUser).toHaveBeenCalledWith('3', { isActive: true });
        });
    });

    it('handles user deletion', async () => {
        render(<UserManagement {...defaultProps} />);

        const deleteButtons = screen.getAllByRole('button', { name: /delete user/i });
        fireEvent.click(deleteButtons[2]); // Delete inactive user

        expect(screen.getByText(/are you sure you want to delete/i)).toBeInTheDocument();
        expect(screen.getByText('inactive@company.com')).toBeInTheDocument();

        const confirmDeleteButton = screen.getByRole('button', { name: /confirm delete/i });
        fireEvent.click(confirmDeleteButton);

        await waitFor(() => {
            expect(defaultProps.onDeleteUser).toHaveBeenCalledWith('3');
        });
    });

    it('prevents deletion of active users', () => {
        render(<UserManagement {...defaultProps} />);

        const deleteButtons = screen.getAllByRole('button', { name: /delete user/i });
        fireEvent.click(deleteButtons[0]); // Try to delete active admin

        expect(screen.getByText(/cannot delete active user/i)).toBeInTheDocument();
    });

    it('opens invite user modal', () => {
        render(<UserManagement {...defaultProps} />);

        const inviteButton = screen.getByRole('button', { name: /invite user/i });
        fireEvent.click(inviteButton);

        expect(screen.getByText(/invite new user/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/role/i)).toBeInTheDocument();
    });

    it('handles user invitation', async () => {
        render(<UserManagement {...defaultProps} />);

        const inviteButton = screen.getByRole('button', { name: /invite user/i });
        fireEvent.click(inviteButton);

        const emailInput = screen.getByLabelText(/email address/i);
        const roleSelect = screen.getByLabelText(/role/i);
        const sendInviteButton = screen.getByRole('button', { name: /send invitation/i });

        fireEvent.change(emailInput, { target: { value: 'newuser@company.com' } });
        fireEvent.change(roleSelect, { target: { value: 'developer' } });
        fireEvent.click(sendInviteButton);

        await waitFor(() => {
            expect(defaultProps.onInviteUser).toHaveBeenCalledWith({
                email: 'newuser@company.com',
                role: 'developer',
            });
        });
    });

    it('validates invitation email format', async () => {
        render(<UserManagement {...defaultProps} />);

        const inviteButton = screen.getByRole('button', { name: /invite user/i });
        fireEvent.click(inviteButton);

        const emailInput = screen.getByLabelText(/email address/i);
        const sendInviteButton = screen.getByRole('button', { name: /send invitation/i });

        fireEvent.change(emailInput, { target: { value: 'invalid-email' } });
        fireEvent.click(sendInviteButton);

        await waitFor(() => {
            expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
        });
    });

    it('validates company domain for invitations', async () => {
        render(<UserManagement {...defaultProps} />);

        const inviteButton = screen.getByRole('button', { name: /invite user/i });
        fireEvent.click(inviteButton);

        const emailInput = screen.getByLabelText(/email address/i);
        const sendInviteButton = screen.getByRole('button', { name: /send invitation/i });

        fireEvent.change(emailInput, { target: { value: 'user@external.com' } });
        fireEvent.click(sendInviteButton);

        await waitFor(() => {
            expect(screen.getByText(/email must be from company domain/i)).toBeInTheDocument();
        });
    });

    it('filters users by role', async () => {
        render(<UserManagement {...defaultProps} />);

        const roleFilter = screen.getByLabelText(/filter by role/i);
        fireEvent.change(roleFilter, { target: { value: 'admin' } });

        await waitFor(() => {
            expect(screen.getByText('admin@company.com')).toBeInTheDocument();
            expect(screen.queryByText('developer@company.com')).not.toBeInTheDocument();
        });
    });

    it('filters users by status', async () => {
        render(<UserManagement {...defaultProps} />);

        const statusFilter = screen.getByLabelText(/filter by status/i);
        fireEvent.change(statusFilter, { target: { value: 'inactive' } });

        await waitFor(() => {
            expect(screen.getByText('inactive@company.com')).toBeInTheDocument();
            expect(screen.queryByText('admin@company.com')).not.toBeInTheDocument();
            expect(screen.queryByText('developer@company.com')).not.toBeInTheDocument();
        });
    });

    it('searches users by email or name', async () => {
        render(<UserManagement {...defaultProps} />);

        const searchInput = screen.getByPlaceholderText(/search users/i);
        fireEvent.change(searchInput, { target: { value: 'admin' } });

        await waitFor(() => {
            expect(screen.getByText('admin@company.com')).toBeInTheDocument();
            expect(screen.getByText('Admin User')).toBeInTheDocument();
            expect(screen.queryByText('developer@company.com')).not.toBeInTheDocument();
        });
    });

    it('sorts users by different criteria', async () => {
        render(<UserManagement {...defaultProps} />);

        const sortSelect = screen.getByLabelText(/sort by/i);
        fireEvent.change(sortSelect, { target: { value: 'email_asc' } });

        await waitFor(() => {
            const userEmails = screen.getAllByTestId('user-email');
            expect(userEmails[0]).toHaveTextContent('admin@company.com');
            expect(userEmails[1]).toHaveTextContent('developer@company.com');
            expect(userEmails[2]).toHaveTextContent('inactive@company.com');
        });
    });

    it('shows loading state', () => {
        render(<UserManagement {...defaultProps} loading={true} />);

        expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
        expect(screen.queryByText('User Management')).not.toBeInTheDocument();
    });

    it('displays error state', () => {
        render(<UserManagement {...defaultProps} error="Failed to load users" />);

        expect(screen.getByText(/failed to load users/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    it('handles refresh action', () => {
        render(<UserManagement {...defaultProps} />);

        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        fireEvent.click(refreshButton);

        expect(defaultProps.onRefresh).toHaveBeenCalled();
    });

    it('shows user creation date', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText(/Jan 1, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/Feb 1, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/Mar 1, 2024/)).toBeInTheDocument();
    });

    it('prevents role changes for current user', () => {
        (useAuth as jest.Mock).mockReturnValue({
            user: { id: '1', role: 'super_admin' },
        });

        render(<UserManagement {...defaultProps} />);

        const roleSelects = screen.getAllByLabelText(/change role/i);
        expect(roleSelects[0]).toBeDisabled();
    });

    it('shows bulk actions when users are selected', () => {
        render(<UserManagement {...defaultProps} enableBulkActions={true} />);

        const selectAllCheckbox = screen.getByLabelText(/select all users/i);
        fireEvent.click(selectAllCheckbox);

        expect(screen.getByText(/3 users selected/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /bulk deactivate/i })).toBeInTheDocument();
    });

    it('exports user list', () => {
        render(<UserManagement {...defaultProps} />);

        const exportButton = screen.getByRole('button', { name: /export users/i });
        fireEvent.click(exportButton);

        expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /export pdf/i })).toBeInTheDocument();
    });

    it('shows user activity summary', () => {
        render(<UserManagement {...defaultProps} />);

        expect(screen.getByText(/3 total users/i)).toBeInTheDocument();
        expect(screen.getByText(/2 active users/i)).toBeInTheDocument();
        expect(screen.getByText(/1 inactive user/i)).toBeInTheDocument();
    });

    it('handles responsive design for mobile', () => {
        // Mock mobile viewport
        Object.defineProperty(window, 'innerWidth', {
            writable: true,
            configurable: true,
            value: 375,
        });

        render(<UserManagement {...defaultProps} />);

        expect(screen.getByTestId('mobile-user-list')).toBeInTheDocument();
    });
});