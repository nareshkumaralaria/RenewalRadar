import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

export interface EmailConfig {
    host: string;
    port: number;
    secure: boolean;
    auth: {
        user: string;
        pass: string;
    };
    from: string;
}

export class EmailConfigService {
    private static transporter: nodemailer.Transporter | null = null;

    /**
     * Initialize email transporter with configuration
     */
    static initialize(): void {
        try {
            const config: EmailConfig = {
                host: process.env.SMTP_HOST || 'localhost',
                port: parseInt(process.env.SMTP_PORT || '587'),
                secure: process.env.SMTP_SECURE === 'true',
                auth: {
                    user: process.env.SMTP_USER || '',
                    pass: process.env.SMTP_PASS || ''
                },
                from: process.env.SMTP_FROM || 'noreply@company.com'
            };

            // Create transporter
            this.transporter = nodemailer.createTransport({
                host: config.host,
                port: config.port,
                secure: config.secure,
                auth: config.auth.user ? config.auth : undefined,
                tls: {
                    rejectUnauthorized: false // For development - should be true in production
                }
            });

            logger.info('Email service initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize email service:', error);
            throw error;
        }
    }

    /**
     * Get the configured transporter
     */
    static getTransporter(): nodemailer.Transporter {
        if (!this.transporter) {
            this.initialize();
        }
        return this.transporter!;
    }

    /**
     * Get the configured 'from' address
     */
    static getFromAddress(): string {
        return process.env.SMTP_FROM || 'noreply@company.com';
    }

    /**
     * Test email configuration
     */
    static async testConnection(): Promise<boolean> {
        try {
            const transporter = this.getTransporter();
            await transporter.verify();
            logger.info('Email configuration test successful');
            return true;
        } catch (error) {
            logger.error('Email configuration test failed:', error);
            return false;
        }
    }
}