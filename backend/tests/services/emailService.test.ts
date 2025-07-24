import { EmailService } from '../../src/services/emailService';
import nodemailer from 'nodemailer';

// Mock nodemailer
jest.mock('nodemailer');
const mockedNodemailer = nodemailer as jest.Mocked<typeof nodemailer>;

describe('EmailService', () => {
    let emailService: EmailService;
    let mockTransporter: any;

    beforeEach(() => {
        mockTransporter = {
            sendMail: jest.fn(),
            verify: jest.fn()
        };

        mockedNodemailer.createTransporter = jest.fn().mockReturnValue(mockTransporter);
        emailService = new EmailService();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('sendEmail', () => {
        it('should send email successfully', async () => {
            const emailData = {
                to: 'test@example.com',
                subject: 'Test Subject',
                html: '<p>Test HTML content</p>',
                text: 'Test text content'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'test-message-id',
                response: '250 OK'
            });

            const result = await emailService.sendEmail(emailData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith({
                from: process.env.EMAIL_FROM,
                to: emailData.to,
                subject: emailData.subject,
                html: emailData.html,
                text: emailData.text
            });

            expect(result).toEqual({
                success: true,
                messageId: 'test-message-id'
            });
        });

        it('should handle email sending failure', async () => {
            const emailData = {
                to: 'test@example.com',
                subject: 'Test Subject',
                html: '<p>Test content</p>'
            };

            const error = new Error('SMTP connection failed');
            mockTransporter.sendMail.mockRejectedValue(error);

            const result = await emailService.sendEmail(emailData);

            expect(result).toEqual({
                success: false,
                error: 'SMTP connection failed'
            });
        });

        it('should send email with multiple recipients', async () => {
            const emailData = {
                to: ['user1@example.com', 'user2@example.com'],
                subject: 'Bulk Email',
                html: '<p>Bulk content</p>'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'bulk-message-id'
            });

            const result = await emailService.sendEmail(emailData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith({
                from: process.env.EMAIL_FROM,
                to: emailData.to,
                subject: emailData.subject,
                html: emailData.html
            });

            expect(result.success).toBe(true);
        });

        it('should handle email with attachments', async () => {
            const emailData = {
                to: 'test@example.com',
                subject: 'Email with attachment',
                html: '<p>Content with attachment</p>',
                attachments: [
                    {
                        filename: 'report.pdf',
                        content: Buffer.from('PDF content'),
                        contentType: 'application/pdf'
                    }
                ]
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'attachment-message-id'
            });

            const result = await emailService.sendEmail(emailData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith({
                from: process.env.EMAIL_FROM,
                to: emailData.to,
                subject: emailData.subject,
                html: emailData.html,
                attachments: emailData.attachments
            });

            expect(result.success).toBe(true);
        });

        it('should validate required email fields', async () => {
            const invalidEmailData = {
                to: '',
                subject: '',
                html: ''
            };

            const result = await emailService.sendEmail(invalidEmailData);

            expect(result.success).toBe(false);
            expect(result.error).toContain('required');
            expect(mockTransporter.sendMail).not.toHaveBeenCalled();
        });

        it('should validate email format', async () => {
            const invalidEmailData = {
                to: 'invalid-email-format',
                subject: 'Test',
                html: '<p>Test</p>'
            };

            const result = await emailService.sendEmail(invalidEmailData);

            expect(result.success).toBe(false);
            expect(result.error).toContain('email format');
            expect(mockTransporter.sendMail).not.toHaveBeenCalled();
        });
    });

    describe('sendRenewalReminder', () => {
        it('should send renewal reminder email', async () => {
            const subscriptionData = {
                apiName: 'OpenAI API',
                provider: 'OpenAI',
                renewalDate: '2024-02-15',
                cost: 500.00,
                userEmail: 'user@example.com'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'reminder-message-id'
            });

            const result = await emailService.sendRenewalReminder(subscriptionData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: subscriptionData.userEmail,
                    subject: expect.stringContaining('Renewal Reminder'),
                    html: expect.stringContaining(subscriptionData.apiName)
                })
            );

            expect(result.success).toBe(true);
        });

        it('should handle renewal reminder failure', async () => {
            const subscriptionData = {
                apiName: 'Test API',
                provider: 'Test Provider',
                renewalDate: '2024-02-15',
                cost: 100.00,
                userEmail: 'user@example.com'
            };

            mockTransporter.sendMail.mockRejectedValue(new Error('Network error'));

            const result = await emailService.sendRenewalReminder(subscriptionData);

            expect(result.success).toBe(false);
            expect(result.error).toBe('Network error');
        });
    });

    describe('sendWelcomeEmail', () => {
        it('should send welcome email to new user', async () => {
            const userData = {
                email: 'newuser@example.com',
                name: 'New User',
                role: 'developer'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'welcome-message-id'
            });

            const result = await emailService.sendWelcomeEmail(userData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: userData.email,
                    subject: expect.stringContaining('Welcome'),
                    html: expect.stringContaining(userData.name || userData.email)
                })
            );

            expect(result.success).toBe(true);
        });
    });

    describe('sendPasswordResetEmail', () => {
        it('should send password reset email', async () => {
            const resetData = {
                email: 'user@example.com',
                resetToken: 'reset-token-123',
                resetUrl: 'https://app.example.com/reset-password?token=reset-token-123'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'reset-message-id'
            });

            const result = await emailService.sendPasswordResetEmail(resetData);

            expect(mockTransporter.sendMail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: resetData.email,
                    subject: expect.stringContaining('Password Reset'),
                    html: expect.stringContaining(resetData.resetUrl)
                })
            );

            expect(result.success).toBe(true);
        });

        it('should not include sensitive token in logs', async () => {
            const resetData = {
                email: 'user@example.com',
                resetToken: 'sensitive-reset-token',
                resetUrl: 'https://app.example.com/reset-password?token=sensitive-reset-token'
            };

            const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'reset-message-id'
            });

            await emailService.sendPasswordResetEmail(resetData);

            // Check that sensitive token is not logged
            const logCalls = consoleSpy.mock.calls.flat().join(' ');
            expect(logCalls).not.toContain('sensitive-reset-token');

            consoleSpy.mockRestore();
        });
    });

    describe('verifyConnection', () => {
        it('should verify email connection successfully', async () => {
            mockTransporter.verify.mockResolvedValue(true);

            const result = await emailService.verifyConnection();

            expect(mockTransporter.verify).toHaveBeenCalled();
            expect(result).toBe(true);
        });

        it('should handle connection verification failure', async () => {
            mockTransporter.verify.mockRejectedValue(new Error('Connection failed'));

            const result = await emailService.verifyConnection();

            expect(result).toBe(false);
        });
    });

    describe('Email Templates', () => {
        it('should generate proper HTML templates', async () => {
            const emailData = {
                to: 'test@example.com',
                subject: 'Template Test',
                html: '<div><h1>{{title}}</h1><p>{{content}}</p></div>',
                templateData: {
                    title: 'Test Title',
                    content: 'Test Content'
                }
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'template-message-id'
            });

            await emailService.sendEmail(emailData);

            const sentEmail = mockTransporter.sendMail.mock.calls[0][0];
            expect(sentEmail.html).toContain('Test Title');
            expect(sentEmail.html).toContain('Test Content');
        });

        it('should handle missing template variables gracefully', async () => {
            const emailData = {
                to: 'test@example.com',
                subject: 'Template Test',
                html: '<div><h1>{{missingVar}}</h1></div>'
            };

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'template-message-id'
            });

            const result = await emailService.sendEmail(emailData);

            expect(result.success).toBe(true);
        });
    });

    describe('Rate Limiting and Queue', () => {
        it('should handle multiple concurrent email sends', async () => {
            const emails = Array.from({ length: 10 }, (_, i) => ({
                to: `user${i}@example.com`,
                subject: `Test ${i}`,
                html: `<p>Content ${i}</p>`
            }));

            mockTransporter.sendMail.mockResolvedValue({
                messageId: 'concurrent-message-id'
            });

            const promises = emails.map(email => emailService.sendEmail(email));
            const results = await Promise.all(promises);

            expect(results.every(result => result.success)).toBe(true);
            expect(mockTransporter.sendMail).toHaveBeenCalledTimes(10);
        });

        it('should handle partial failures in batch sending', async () => {
            const emails = [
                { to: 'success@example.com', subject: 'Success', html: '<p>Success</p>' },
                { to: 'fail@example.com', subject: 'Fail', html: '<p>Fail</p>' }
            ];

            mockTransporter.sendMail
                .mockResolvedValueOnce({ messageId: 'success-id' })
                .mockRejectedValueOnce(new Error('Send failed'));

            const results = await Promise.all(
                emails.map(email => emailService.sendEmail(email))
            );

            expect(results[0].success).toBe(true);
            expect(results[1].success).toBe(false);
        });
    });
});