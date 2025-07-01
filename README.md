# API Subscription Manager

A self-hosted internal web application for managing third-party API subscriptions and avoiding disruptions caused by expired API keys or missed renewal notices.

## Features

- **Role-based Access Control**: Super Admin, Admin, and Developer roles
- **API Subscription Management**: Track API keys, expiry dates, costs, and renewal history
- **Automated Email Reminders**: Configurable notifications for upcoming renewals
- **Cost Analysis & Reporting**: Comprehensive financial tracking and forecasting
- **Security**: Field-level encryption for sensitive data
- **Audit Logging**: Complete activity tracking and version history

## Tech Stack

- **Frontend**: Next.js 15, TypeScript, Tailwind CSS, Shadcn UI
- **Backend**: Node.js, Express.js, TypeScript
- **Database**: MongoDB with field-level encryption
- **Email**: Nodemailer/AWS SES
- **Authentication**: JWT with role-based access control

## Project Structure

```
├── frontend/          # Next.js frontend application
│   ├── src/
│   │   ├── app/       # App router pages
│   │   ├── components/ # Reusable UI components
│   │   └── lib/       # Utilities and API client
├── backend/           # Express.js backend API
│   ├── src/
│   │   ├── config/    # Database and app configuration
│   │   ├── controllers/ # Route handlers
│   │   ├── middleware/ # Authentication and validation
│   │   ├── models/    # Database models
│   │   ├── routes/    # API routes
│   │   ├── services/  # Business logic
│   │   └── utils/     # Helper functions
└── README.md
```

## Development Setup

### Prerequisites

- Node.js 18+ 
- MongoDB 5.0+
- npm or yarn

### Backend Setup

1. Navigate to backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment variables:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your configuration

5. Start development server:
   ```bash
   npm run dev
   ```

### Frontend Setup

1. Navigate to frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment variables:
   ```bash
   cp .env.local.example .env.local
   ```

4. Start development server:
   ```bash
   npm run dev
   ```

## Environment Variables

### Backend (.env)
- `PORT`: Server port (default: 5000)
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: JWT signing secret
- `ENCRYPTION_KEY`: Field-level encryption key
- `EMAIL_*`: Email service configuration
- `COMPANY_DOMAIN`: Allowed email domain for registration

### Frontend (.env.local)
- `NEXT_PUBLIC_API_URL`: Backend API URL
- `NEXT_PUBLIC_APP_NAME`: Application name
- `NEXT_PUBLIC_COMPANY_NAME`: Company name

## Development

The project is set up for development with:
- TypeScript for type safety
- Hot reloading for both frontend and backend
- ESLint for code quality
- Structured logging with Winston
- MongoDB with Mongoose ODM

## Security Features

- Field-level encryption for sensitive API keys
- JWT-based authentication with role-based access control
- Rate limiting and request throttling
- Input validation and sanitization
- Comprehensive audit logging
- Company domain email validation

## License

Private - Internal company use only