'use client';

import { useState, useEffect } from 'react';

interface User {
    _id: string;
    email: string;
    role: 'super_admin' | 'admin' | 'developer';
    companyDomain: string;
}

interface AuthState {
    user: User | null;
    loading: boolean;
    error: string | null;
}

export function useAuth(): AuthState {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token) {
                    setLoading(false);
                    return;
                }

                // In a real implementation, you would validate the token with the backend
                // For now, we'll create a mock user based on the token
                const mockUser: User = {
                    _id: '1',
                    email: 'admin@example.com',
                    role: 'admin',
                    companyDomain: 'example.com'
                };

                setUser(mockUser);
            } catch (error) {
                console.error('Authentication error:', error);
                setError('Authentication failed');
                localStorage.removeItem('token');
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    return { user, loading, error };
}