'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';

export interface User {
    id: string;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    isActive: boolean;
    emailVerified: boolean;
    lastLogin?: string;
    createdAt: string;
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (firstName: string, lastName: string, email: string, password: string, role?: 'admin' | 'developer') => Promise<void>;
    logout: () => void;
    refreshToken: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

interface AuthProviderProps {
    children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Check if user is authenticated on app load
    useEffect(() => {
        checkAuth();
    }, []);

    const checkAuth = async () => {
        try {
            const token = localStorage.getItem('auth_token');
            if (!token) {
                setLoading(false);
                return;
            }

            const response = await api.get('/api/auth/verify');
            if (response.data.success) {
                setUser(response.data.data.user);
            } else {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('refresh_token');
            }
        } catch (error) {
            console.error('Auth check failed:', error);
            localStorage.removeItem('auth_token');
            localStorage.removeItem('refresh_token');
        } finally {
            setLoading(false);
        }
    };

    const login = async (email: string, password: string) => {
        try {
            const response = await api.post('/api/auth/login', {
                email,
                password
            });

            if (response.data.success) {
                const { user, accessToken, refreshToken } = response.data.data;

                localStorage.setItem('auth_token', accessToken);
                localStorage.setItem('refresh_token', refreshToken);
                setUser(user);
            } else {
                throw new Error(response.data.message || 'Login failed');
            }
        } catch (error: unknown) {
            const axiosError = error as { response?: { data?: { message?: string } } };
            const message = axiosError?.response?.data?.message || (error as Error)?.message || 'Login failed';
            throw new Error(message);
        }
    };

    const register = async (firstName: string, lastName: string, email: string, password: string, role?: 'admin' | 'developer') => {
        try {
            const response = await api.post('/api/auth/register', {
                firstName,
                lastName,
                email,
                password,
                role: role || 'developer'
            });

            if (response.data.success) {
                const { user, accessToken, refreshToken } = response.data.data;

                localStorage.setItem('auth_token', accessToken);
                localStorage.setItem('refresh_token', refreshToken);
                setUser(user);
            } else {
                throw new Error(response.data.message || 'Registration failed');
            }
        } catch (error: unknown) {
            const axiosError = error as { response?: { data?: { message?: string } } };
            const message = axiosError?.response?.data?.message || (error as Error)?.message || 'Registration failed';
            throw new Error(message);
        }
    };

    const logout = async () => {
        try {
            await api.post('/api/auth/logout');
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('refresh_token');
            setUser(null);
        }
    };

    const refreshToken = async () => {
        try {
            const refreshToken = localStorage.getItem('refresh_token');
            if (!refreshToken) {
                throw new Error('No refresh token available');
            }

            const response = await api.post('/api/auth/refresh', {
                refreshToken
            });

            if (response.data.success) {
                const { accessToken } = response.data.data;
                localStorage.setItem('auth_token', accessToken);
            } else {
                throw new Error('Token refresh failed');
            }
        } catch (error) {
            console.error('Token refresh failed:', error);
            logout();
            throw error;
        }
    };

    const value: AuthContextType = {
        user,
        loading,
        login,
        register,
        logout,
        refreshToken
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};