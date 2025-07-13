import { logger } from '../utils/logger';

export interface EmailTemplateData {
    apiName: string;
    provider: string;
    subscriptionPlan: string;
    expiryDate: string;
    daysUntilExpiry: number;
    recipientName?: string;
    customMessage?: string;
    companyName?: string;
    dashboardUrl?: string;
}

export interface EmailTemplate {
    subject: string;
    html: string;
    text: string;
}

export class EmailTemplateService {
    private static readonly companyName = process.env.COMPANY_NAME || 'Your Company';
    private static readonly dashboardUrl = process.env.DASHBOARD_URL || 'https://your-dashboard.com';

    /**
     * Get email template by type
     */
    static getTemplate(templateType: string, data: EmailTemplateData): EmailTemplate {
        switch (templateType) {
            case 'urgent':
                return this.getUrgentTemplate(data);
            case 'friendly':
                return this.getFriendlyTemplate(data);
            case 'formal':
                return this.getFormalTemplate(data);
            default:
                return this.getDefaultTemplate(data);
        }
    }

    /**
     * Default renewal reminder template
     */
    private static getDefaultTemplate(data: EmailTemplateData): EmailTemplate {
        const subject = `API Subscription Renewal Reminder - ${data.apiName}`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>API Subscription Renewal Reminder</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .content { padding: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 12px; color: #666; }
        .button { display: inline-block; padding: 12px 24px; background-color: #007bff; color: white; text-decoration: none; border-radius: 4px; margin: 10px 0; }
        .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 4px; margin: 15px 0; }
        .details { background-color: #f8f9fa; padding: 15px; border-radius: 4px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>API Subscription Renewal Reminder</h1>
            <p>Your API subscription is expiring soon</p>
        </div>
        
        <div class="content">
            <div class="warning">
                <strong>⚠️ Action Required:</strong> Your API subscription will expire in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.
            </div>
            
            <div class="details">
                <h3>Subscription Details:</h3>
                <ul>
                    <li><strong>API Name:</strong> ${data.apiName}</li>
                    <li><strong>Provider:</strong> ${data.provider}</li>
                    <li><strong>Plan:</strong> ${data.subscriptionPlan}</li>
                    <li><strong>Expiry Date:</strong> ${data.expiryDate}</li>
                </ul>
            </div>
            
            ${data.customMessage ? `<div class="custom-message"><p><strong>Additional Notes:</strong></p><p>${data.customMessage}</p></div>` : ''}
            
            <p>To avoid service interruption, please renew your subscription before the expiry date.</p>
            
            <a href="${this.dashboardUrl}" class="button">Manage Subscription</a>
        </div>
        
        <div class="footer">
            <p>This is an automated reminder from ${this.companyName}. Please do not reply to this email.</p>
            <p>If you have any questions, please contact your system administrator.</p>
        </div>
    </div>
</body>
</html>`;

        const text = `
API Subscription Renewal Reminder

Your API subscription is expiring soon!

⚠️ Action Required: Your API subscription will expire in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.

Subscription Details:
- API Name: ${data.apiName}
- Provider: ${data.provider}
- Plan: ${data.subscriptionPlan}
- Expiry Date: ${data.expiryDate}

${data.customMessage ? `Additional Notes: ${data.customMessage}` : ''}

To avoid service interruption, please renew your subscription before the expiry date.

Manage your subscription: ${this.dashboardUrl}

---
This is an automated reminder from ${this.companyName}.
If you have any questions, please contact your system administrator.
`;

        return { subject, html, text };
    }

    /**
     * Urgent renewal reminder template
     */
    private static getUrgentTemplate(data: EmailTemplateData): EmailTemplate {
        const subject = `🚨 URGENT: API Subscription Expires ${data.daysUntilExpiry <= 1 ? 'TODAY' : `in ${data.daysUntilExpiry} days`} - ${data.apiName}`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>URGENT: API Subscription Renewal</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #dc3545; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; text-align: center; }
        .content { padding: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 12px; color: #666; }
        .button { display: inline-block; padding: 15px 30px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 4px; margin: 15px 0; font-weight: bold; font-size: 16px; }
        .urgent { background-color: #f8d7da; border: 2px solid #dc3545; padding: 20px; border-radius: 4px; margin: 15px 0; }
        .details { background-color: #f8f9fa; padding: 15px; border-radius: 4px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚨 URGENT ACTION REQUIRED</h1>
            <h2>API Subscription Expiring ${data.daysUntilExpiry <= 1 ? 'TODAY' : `in ${data.daysUntilExpiry} days`}</h2>
        </div>
        
        <div class="content">
            <div class="urgent">
                <h3>⚠️ CRITICAL: Service Interruption Imminent</h3>
                <p><strong>Your ${data.apiName} subscription will expire ${data.daysUntilExpiry <= 1 ? 'TODAY' : `in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}`}.</strong></p>
                <p>Immediate action is required to prevent service disruption.</p>
            </div>
            
            <div class="details">
                <h3>Subscription Details:</h3>
                <ul>
                    <li><strong>API Name:</strong> ${data.apiName}</li>
                    <li><strong>Provider:</strong> ${data.provider}</li>
                    <li><strong>Plan:</strong> ${data.subscriptionPlan}</li>
                    <li><strong>Expiry Date:</strong> ${data.expiryDate}</li>
                </ul>
            </div>
            
            ${data.customMessage ? `<div class="custom-message"><p><strong>Additional Notes:</strong></p><p>${data.customMessage}</p></div>` : ''}
            
            <p><strong>What happens if you don't renew:</strong></p>
            <ul>
                <li>API access will be terminated</li>
                <li>Applications depending on this API will fail</li>
                <li>Service restoration may take time after renewal</li>
            </ul>
            
            <div style="text-align: center;">
                <a href="${this.dashboardUrl}" class="button">RENEW NOW</a>
            </div>
        </div>
        
        <div class="footer">
            <p><strong>This is a critical automated alert from ${this.companyName}.</strong></p>
            <p>If you have any questions or need immediate assistance, please contact your system administrator immediately.</p>
        </div>
    </div>
</body>
</html>`;

        const text = `
🚨 URGENT ACTION REQUIRED 🚨
API Subscription Expiring ${data.daysUntilExpiry <= 1 ? 'TODAY' : `in ${data.daysUntilExpiry} days`}

⚠️ CRITICAL: Service Interruption Imminent

Your ${data.apiName} subscription will expire ${data.daysUntilExpiry <= 1 ? 'TODAY' : `in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}`}.

Immediate action is required to prevent service disruption.

Subscription Details:
- API Name: ${data.apiName}
- Provider: ${data.provider}
- Plan: ${data.subscriptionPlan}
- Expiry Date: ${data.expiryDate}

${data.customMessage ? `Additional Notes: ${data.customMessage}` : ''}

What happens if you don't renew:
- API access will be terminated
- Applications depending on this API will fail
- Service restoration may take time after renewal

RENEW NOW: ${this.dashboardUrl}

---
This is a critical automated alert from ${this.companyName}.
If you have any questions or need immediate assistance, please contact your system administrator immediately.
`;

        return { subject, html, text };
    }

    /**
     * Friendly renewal reminder template
     */
    private static getFriendlyTemplate(data: EmailTemplateData): EmailTemplate {
        const subject = `Friendly Reminder: ${data.apiName} subscription renewal coming up`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Friendly Renewal Reminder</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #28a745; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; text-align: center; }
        .content { padding: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 12px; color: #666; }
        .button { display: inline-block; padding: 12px 24px; background-color: #28a745; color: white; text-decoration: none; border-radius: 4px; margin: 10px 0; }
        .reminder { background-color: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 4px; margin: 15px 0; }
        .details { background-color: #f8f9fa; padding: 15px; border-radius: 4px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>👋 Friendly Reminder</h1>
            <p>Your API subscription needs some attention</p>
        </div>
        
        <div class="content">
            <p>Hi there! 😊</p>
            
            <div class="reminder">
                <p>Just a friendly heads-up that your <strong>${data.apiName}</strong> subscription is coming up for renewal in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.</p>
            </div>
            
            <p>We wanted to give you plenty of time to take care of this, so you don't have to worry about any service interruptions.</p>
            
            <div class="details">
                <h3>📋 Quick Details:</h3>
                <ul>
                    <li><strong>API:</strong> ${data.apiName}</li>
                    <li><strong>Provider:</strong> ${data.provider}</li>
                    <li><strong>Plan:</strong> ${data.subscriptionPlan}</li>
                    <li><strong>Renewal Date:</strong> ${data.expiryDate}</li>
                </ul>
            </div>
            
            ${data.customMessage ? `<div class="custom-message"><p><strong>📝 Note from your team:</strong></p><p>${data.customMessage}</p></div>` : ''}
            
            <p>Renewing is quick and easy - just click the button below to manage your subscription.</p>
            
            <div style="text-align: center;">
                <a href="${this.dashboardUrl}" class="button">Manage Subscription</a>
            </div>
            
            <p>Thanks for staying on top of things! 🙌</p>
        </div>
        
        <div class="footer">
            <p>This friendly reminder was sent by ${this.companyName}.</p>
            <p>Questions? Just reach out to your system administrator - we're here to help!</p>
        </div>
    </div>
</body>
</html>`;

        const text = `
👋 Friendly Reminder: API Subscription Renewal

Hi there! 😊

Just a friendly heads-up that your ${data.apiName} subscription is coming up for renewal in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.

We wanted to give you plenty of time to take care of this, so you don't have to worry about any service interruptions.

📋 Quick Details:
- API: ${data.apiName}
- Provider: ${data.provider}
- Plan: ${data.subscriptionPlan}
- Renewal Date: ${data.expiryDate}

${data.customMessage ? `📝 Note from your team: ${data.customMessage}` : ''}

Renewing is quick and easy - just visit: ${this.dashboardUrl}

Thanks for staying on top of things! 🙌

---
This friendly reminder was sent by ${this.companyName}.
Questions? Just reach out to your system administrator - we're here to help!
`;

        return { subject, html, text };
    }

    /**
     * Formal renewal reminder template
     */
    private static getFormalTemplate(data: EmailTemplateData): EmailTemplate {
        const subject = `API Subscription Renewal Notice - ${data.apiName} (Expires: ${data.expiryDate})`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>API Subscription Renewal Notice</title>
    <style>
        body { font-family: 'Times New Roman', serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
        .content { padding: 20px 0; }
        .footer { border-top: 1px solid #ccc; padding-top: 15px; margin-top: 30px; font-size: 12px; color: #666; }
        .button { display: inline-block; padding: 12px 24px; background-color: #333; color: white; text-decoration: none; border-radius: 2px; margin: 15px 0; }
        .notice { border: 1px solid #333; padding: 20px; margin: 20px 0; }
        .details { background-color: #f9f9f9; padding: 20px; border-left: 4px solid #333; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${this.companyName}</h1>
            <h2>API Subscription Renewal Notice</h2>
            <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
        </div>
        
        <div class="content">
            <div class="notice">
                <h3>NOTICE OF SUBSCRIPTION EXPIRATION</h3>
                <p>This notice serves to inform you that the following API subscription is scheduled to expire in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.</p>
            </div>
            
            <div class="details">
                <h3>Subscription Information:</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 8px; border-bottom: 1px solid #ddd;"><strong>API Service:</strong></td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.apiName}</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #ddd;"><strong>Service Provider:</strong></td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.provider}</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #ddd;"><strong>Subscription Plan:</strong></td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.subscriptionPlan}</td></tr>
                    <tr><td style="padding: 8px; border-bottom: 1px solid #ddd;"><strong>Expiration Date:</strong></td><td style="padding: 8px; border-bottom: 1px solid #ddd;">${data.expiryDate}</td></tr>
                </table>
            </div>
            
            ${data.customMessage ? `<div style="margin: 20px 0; padding: 15px; background-color: #f0f0f0;"><p><strong>Additional Information:</strong></p><p>${data.customMessage}</p></div>` : ''}
            
            <p><strong>Action Required:</strong> To ensure uninterrupted service, please renew your subscription prior to the expiration date listed above.</p>
            
            <p><strong>Consequences of Non-Renewal:</strong></p>
            <ul>
                <li>API access will be suspended upon expiration</li>
                <li>Dependent applications and services may experience failures</li>
                <li>Service restoration requires active subscription renewal</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
                <a href="${this.dashboardUrl}" class="button">Access Subscription Management Portal</a>
            </div>
            
            <p>Should you require assistance with the renewal process, please contact your designated system administrator.</p>
        </div>
        
        <div class="footer">
            <p><strong>${this.companyName} - IT Services Department</strong></p>
            <p>This is an automated system notification. Please do not reply directly to this email.</p>
            <p>For technical support or inquiries, please contact your system administrator through the appropriate channels.</p>
        </div>
    </div>
</body>
</html>`;

        const text = `
${this.companyName}
API SUBSCRIPTION RENEWAL NOTICE

Date: ${new Date().toLocaleDateString()}

NOTICE OF SUBSCRIPTION EXPIRATION

This notice serves to inform you that the following API subscription is scheduled to expire in ${data.daysUntilExpiry} day${data.daysUntilExpiry !== 1 ? 's' : ''}.

SUBSCRIPTION INFORMATION:
- API Service: ${data.apiName}
- Service Provider: ${data.provider}
- Subscription Plan: ${data.subscriptionPlan}
- Expiration Date: ${data.expiryDate}

${data.customMessage ? `ADDITIONAL INFORMATION: ${data.customMessage}` : ''}

ACTION REQUIRED: To ensure uninterrupted service, please renew your subscription prior to the expiration date listed above.

CONSEQUENCES OF NON-RENEWAL:
- API access will be suspended upon expiration
- Dependent applications and services may experience failures
- Service restoration requires active subscription renewal

Access Subscription Management Portal: ${this.dashboardUrl}

Should you require assistance with the renewal process, please contact your designated system administrator.

---
${this.companyName} - IT Services Department
This is an automated system notification. Please do not reply directly to this email.
For technical support or inquiries, please contact your system administrator through the appropriate channels.
`;

        return { subject, html, text };
    }

    /**
     * Generate test email for template preview
     */
    static generateTestEmail(templateType: string): EmailTemplate {
        const testData: EmailTemplateData = {
            apiName: 'OpenAI GPT-4 API',
            provider: 'OpenAI',
            subscriptionPlan: 'Pro Plan',
            expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString(),
            daysUntilExpiry: 7,
            recipientName: 'John Doe',
            customMessage: 'This is a test message to demonstrate the email template.',
            companyName: this.companyName,
            dashboardUrl: this.dashboardUrl
        };

        return this.getTemplate(templateType, testData);
    }
}