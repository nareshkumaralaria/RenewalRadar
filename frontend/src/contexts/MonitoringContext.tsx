'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

interface MonitoringContextType {
    captureError: (error: Error, context?: Record<string, unknown>) => void;
    captureEvent: (name: string, properties?: Record<string, unknown>) => void;
}

const MonitoringContext = createContext<MonitoringContextType>({
    captureError: () => { },
    captureEvent: () => { },
});

export const useMonitoring = () => useContext(MonitoringContext);

export const MonitoringProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isInitialized, setIsInitialized] = useState(false);

    // Initialize error monitoring
    useEffect(() => {
        if (!isInitialized) {
            // Initialize error monitoring
            setIsInitialized(true);
        }
    }, [isInitialized]);

    // Capture error
    const captureError = (error: Error, context?: Record<string, unknown>) => {
        console.error('Error captured:', error, context);

        // In production, send to backend API
        if (process.env.NODE_ENV === 'production') {
            try {
                fetch('/api/monitoring/errors', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: error.message,
                        stack: error.stack,
                        context: context || {},
                        url: window.location.href,
                        userAgent: navigator.userAgent,
                        timestamp: new Date().toISOString(),
                    }),
                }).catch(console.error); // Catch fetch errors
            } catch (e) {
                // Silently fail if error reporting fails
                console.error('Failed to report error:', e);
            }
        }
    };

    // Capture custom event
    const captureEvent = (name: string, properties?: Record<string, unknown>) => {
        // Skip in development
        if (process.env.NODE_ENV !== 'production') {
            console.log(`Event: ${name}`, properties);
            return;
        }

        // In production, send to backend API
        try {
            fetch('/api/monitoring/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    properties,
                    timestamp: new Date().toISOString(),
                }),
            }).catch(() => { }); // Silently fail
        } catch {
            // Silently fail
        }
    };

    return (
        <MonitoringContext.Provider value={{ captureError, captureEvent }}>
            {children}
        </MonitoringContext.Provider>
    );
};