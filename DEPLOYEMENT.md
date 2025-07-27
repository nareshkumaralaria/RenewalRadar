# API Subscription Manager - Deployment Guide

This guide provides comprehensive instructions for deploying the API Subscription Manager in various environments.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Database Setup](#database-setup)
4. [Application Configuration](#application-configuration)
5. [Docker Deployment](#docker-deployment)
6. [Production Deployment](#production-deployment)
7. [SSL/TLS Configuration](#ssltls-configuration)
8. [Monitoring and Logging](#monitoring-and-logging)
9. [Backup and Recovery](#backup-and-recovery)
10. [Troubleshooting](#troubleshooting)
11. [Maintenance](#maintenance)

## Prerequisites

### System Requirements

- **Operating System**: Linux (Ubuntu 20.04+ recommended), macOS, or Windows
- **CPU**: 2+ cores recommended
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 20GB minimum, SSD recommended
- **Network**: Internet access for package downloads

### Software Requirements

- **Docker**: 20.10+ and Docker Compose 2.0+
- **Node.js**: 18+ (if running without Docker)
- **MongoDB**: 5.0+ (if running without Docker)
- **Nginx**: 1.18+ (for reverse proxy)
- **Git**: For cloning the repository

## Environment Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd api-subscription-manager
```

### 2. Environment Variables

Create environment files for different environments:

#### Backend Environment (.env)

```bash
# Copy the example file
cp backend/.env.example backend/.env
```

Edit `backend/.env` with your configuration:

```env
# Application
NODE_ENV=production
PORT=5000
APP_NAME=API Subscription Manager
APP_VERSION=1.0.0

# Database
MONGODB_URI=mongodb://localhost:27017/api-subscription-manager
MONGODB_DB_NAME=api-subscription-manager

# JWT Configuration
JWT_SECRET=your-super-secure-jwt-secret-key-here
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# Encryption
ENCRYPTION_KEY=your-32-character-encryption-key-here
ENCRYPTION_ALGORITHM=aes-256-gcm

# Email Configuration (Choose one)
# SMTP Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@yourcompany.com

# OR AWS SES Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
SES_FROM_EMAIL=noreply@yourcompany.com

# Company Configuration
COMPANY_DOMAIN=yourcompany.com
COMPANY_NAME=Your Company Name

# Security
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Monitoring and Alerting
LOG_LEVEL=info
ALERT_RECIPIENTS=admin@yourcompany.com,ops@yourcompany.com

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Redis (Optional - for session storage)
REDIS_URL=redis://localhost:6379
```

#### Frontend Environment (.env.local)

```bash
# Copy the example file
cp frontend/.env.local.example frontend/.env.local
```

Edit `frontend/.env.local`:

```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_APP_NAME=API Subscription Manager
NEXT_PUBLIC_APP_VERSION=1.0.0

# Environment
NEXT_PUBLIC_ENVIRONMENT=production

# Features
NEXT_PUBLIC_ENABLE_ANALYTICS=true
NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true
```

## Database Setup

### MongoDB Setup

#### Option 1: Using Docker (Recommended)

MongoDB will be automatically set up when using Docker Compose.

#### Option 2: Manual Installation

1. **Install MongoDB**:

```bash
# Ubuntu/Debian
wget -qO - https://www.mongodb.org/static/pgp/server-5.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/5.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-5.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod
```

2. **Create Database and User**:

```bash
mongosh
```

```javascript
use api-subscription-manager

// Create admin user
db.createUser({
  user: "apisubadmin",
  pwd: "secure-password-here",
  roles: [
    { role: "readWrite", db: "api-subscription-manager" },
    { role: "dbAdmin", db: "api-subscription-manager" }
  ]
})

// Create indexes for performance
db.users.createIndex({ email: 1 }, { unique: true })
db.apisubscriptions.createIndex({ provider: 1 })
db.apisubscriptions.createIndex({ expiryDate: 1 })
db.apisubscriptions.createIndex({ createdBy: 1 })
db.auditlogs.createIndex({ timestamp: -1 })
db.auditlogs.createIndex({ userId: 1 })
```

## Application Configuration

### 1. Install Dependencies

#### Backend

```bash
cd backend
npm install --production
```

#### Frontend

```bash
cd frontend
npm install --production
npm run build
```

### 2. Database Migration

Run the database initialization script:

```bash
cd backend
npm run migrate
```

### 3. Create Initial Admin User

```bash
cd backend
npm run create-admin
```

Follow the prompts to create your first admin user.

## Docker Deployment

### Development Environment

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Production Environment

```bash
# Build and start production services
docker-compose -f docker-compose.prod.yml up -d

# Scale services if needed
docker-compose -f docker-compose.prod.yml up -d --scale backend=2
```

## Production Deployment

### 1. Server Setup

#### Install Docker and Docker Compose

```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.12.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

#### Setup Application Directory

```bash
sudo mkdir -p /opt/api-subscription-manager
sudo chown $USER:$USER /opt/api-subscription-manager
cd /opt/api-subscription-manager

# Clone repository
git clone <repository-url> .
```

### 2. Configure Environment

```bash
# Copy and configure environment files
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local

# Edit configuration files
nano backend/.env
nano frontend/.env.local
```

### 3. Setup SSL Certificates

#### Using Let's Encrypt (Recommended)

```bash
# Install Certbot
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx

# Generate certificates
sudo certbot certonly --standalone -d yourdomain.com -d api.yourdomain.com

# Certificates will be saved to:
# /etc/letsencrypt/live/yourdomain.com/fullchain.pem
# /etc/letsencrypt/live/yourdomain.com/privkey.pem
```

#### Using Self-Signed Certificates (Development)

```bash
# Create certificates directory
mkdir -p nginx/ssl

# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/private.key \
  -out nginx/ssl/certificate.crt \
  -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"
```

### 4. Configure Nginx

Update `nginx/prod.conf` with your domain:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Frontend
    location / {
        proxy_pass http://frontend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api {
        proxy_pass http://backend:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Increase timeout for long-running requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check
    location /health {
        proxy_pass http://backend:5000/health;
        access_log off;
    }
}
```

### 5. Deploy Application

```bash
# Build and start services
docker-compose -f docker-compose.prod.yml up -d --build

# Check status
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f
```

### 6. Setup Systemd Service (Optional)

Create `/etc/systemd/system/api-subscription-manager.service`:

```ini
[Unit]
Description=API Subscription Manager
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/api-subscription-manager
ExecStart=/usr/local/bin/docker-compose -f docker-compose.prod.yml up -d
ExecStop=/usr/local/bin/docker-compose -f docker-compose.prod.yml down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
sudo systemctl enable api-subscription-manager
sudo systemctl start api-subscription-manager
```

## SSL/TLS Configuration

### Automatic Certificate Renewal

Setup automatic renewal for Let's Encrypt certificates:

```bash
# Add to crontab
sudo crontab -e

# Add this line to renew certificates twice daily
0 12 * * * /usr/bin/certbot renew --quiet --deploy-hook "docker-compose -f /opt/api-subscription-manager/docker-compose.prod.yml restart nginx"
```

### Security Best Practices

1. **Use Strong SSL Configuration**:
   - TLS 1.2+ only
   - Strong cipher suites
   - HSTS headers

2. **Regular Certificate Monitoring**:
   - Monitor certificate expiration
   - Set up alerts for renewal failures

3. **Security Headers**:
   - Content Security Policy
   - X-Frame-Options
   - X-Content-Type-Options

## Monitoring and Logging

### 1. Application Monitoring

The application includes built-in monitoring endpoints:

- Health check: `https://yourdomain.com/health`
- Metrics: `https://yourdomain.com/api/monitoring/metrics`
- Performance: `https://yourdomain.com/api/monitoring/performance`

### 2. Log Management

Logs are stored in the `logs/` directory:

```bash
# View application logs
docker-compose -f docker-compose.prod.yml logs -f backend

# View specific log files
tail -f logs/application.log
tail -f logs/error.log
tail -f logs/audit.log
```

### 3. Log Rotation

Setup log rotation to prevent disk space issues:

```bash
# Create logrotate configuration
sudo nano /etc/logrotate.d/api-subscription-manager
```

```
/opt/api-subscription-manager/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 root root
    postrotate
        docker-compose -f /opt/api-subscription-manager/docker-compose.prod.yml restart backend
    endscript
}
```

## Backup and Recovery

### 1. Database Backup

#### Automated Backup Script

Create `scripts/backup-database.sh`:

```bash
#!/bin/bash

# Configuration
BACKUP_DIR="/opt/backups/api-subscription-manager"
DATE=$(date +%Y%m%d_%H%M%S)
MONGODB_URI="mongodb://localhost:27017"
DATABASE_NAME="api-subscription-manager"

# Create backup directory
mkdir -p $BACKUP_DIR

# Create database backup
mongodump --uri="$MONGODB_URI" --db="$DATABASE_NAME" --out="$BACKUP_DIR/db_backup_$DATE"

# Compress backup
tar -czf "$BACKUP_DIR/db_backup_$DATE.tar.gz" -C "$BACKUP_DIR" "db_backup_$DATE"
rm -rf "$BACKUP_DIR/db_backup_$DATE"

# Keep only last 7 days of backups
find $BACKUP_DIR -name "db_backup_*.tar.gz" -mtime +7 -delete

echo "Database backup completed: db_backup_$DATE.tar.gz"
```

#### Setup Automated Backups

```bash
# Make script executable
chmod +x scripts/backup-database.sh

# Add to crontab for daily backups at 2 AM
crontab -e
0 2 * * * /opt/api-subscription-manager/scripts/backup-database.sh
```

### 2. Application Backup

#### Full Application Backup

```bash
#!/bin/bash
# scripts/backup-application.sh

BACKUP_DIR="/opt/backups/api-subscription-manager"
DATE=$(date +%Y%m%d_%H%M%S)
APP_DIR="/opt/api-subscription-manager"

mkdir -p $BACKUP_DIR

# Backup application files (excluding node_modules and logs)
tar -czf "$BACKUP_DIR/app_backup_$DATE.tar.gz" \
    --exclude="node_modules" \
    --exclude="logs" \
    --exclude=".git" \
    -C "$(dirname $APP_DIR)" \
    "$(basename $APP_DIR)"

echo "Application backup completed: app_backup_$DATE.tar.gz"
```

### 3. Recovery Procedures

#### Database Recovery

```bash
# Extract backup
tar -xzf db_backup_YYYYMMDD_HHMMSS.tar.gz

# Restore database
mongorestore --uri="mongodb://localhost:27017" --db="api-subscription-manager" db_backup_YYYYMMDD_HHMMSS/api-subscription-manager/
```

#### Application Recovery

```bash
# Stop services
docker-compose -f docker-compose.prod.yml down

# Extract application backup
tar -xzf app_backup_YYYYMMDD_HHMMSS.tar.gz

# Restore configuration
cp backup/backend/.env backend/.env
cp backup/frontend/.env.local frontend/.env.local

# Restart services
docker-compose -f docker-compose.prod.yml up -d --build
```

## Troubleshooting

### Common Issues

#### 1. Application Won't Start

**Check logs**:
```bash
docker-compose -f docker-compose.prod.yml logs backend
docker-compose -f docker-compose.prod.yml logs frontend
```

**Common causes**:
- Missing environment variables
- Database connection issues
- Port conflicts
- SSL certificate problems

#### 2. Database Connection Issues

**Check MongoDB status**:
```bash
docker-compose -f docker-compose.prod.yml exec mongodb mongosh --eval "db.adminCommand('ismaster')"
```

**Check network connectivity**:
```bash
docker-compose -f docker-compose.prod.yml exec backend ping mongodb
```

#### 3. SSL Certificate Issues

**Check certificate validity**:
```bash
openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -text -noout
```

**Test SSL configuration**:
```bash
curl -I https://yourdomain.com
```

#### 4. Performance Issues

**Check resource usage**:
```bash
docker stats
```

**Check application metrics**:
```bash
curl https://yourdomain.com/api/monitoring/performance
```

### Debug Mode

Enable debug mode for troubleshooting:

```bash
# Set debug environment variables
export DEBUG=*
export LOG_LEVEL=debug

# Restart with debug logging
docker-compose -f docker-compose.prod.yml up -d
```

## Maintenance

### Regular Maintenance Tasks

#### Daily
- Monitor application health
- Check error logs
- Verify backup completion

#### Weekly
- Review performance metrics
- Update security patches
- Clean old log files

#### Monthly
- Review and rotate SSL certificates
- Update dependencies
- Performance optimization review

### Update Procedures

#### Application Updates

```bash
# Backup current version
./scripts/backup-application.sh

# Pull latest changes
git pull origin main

# Rebuild and restart services
docker-compose -f docker-compose.prod.yml up -d --build

# Verify deployment
curl https://yourdomain.com/health
```

#### Security Updates

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Docker images
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d

# Update Node.js dependencies
cd backend && npm audit fix
cd frontend && npm audit fix
```

### Monitoring and Alerts

#### Setup Monitoring Alerts

Create monitoring script `scripts/health-check.sh`:

```bash
#!/bin/bash

HEALTH_URL="https://yourdomain.com/health"
ALERT_EMAIL="admin@yourcompany.com"

# Check application health
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $RESPONSE -ne 200 ]; then
    echo "Application health check failed. HTTP status: $RESPONSE" | \
    mail -s "API Subscription Manager - Health Check Failed" $ALERT_EMAIL
fi
```

#### Setup Cron Job for Monitoring

```bash
# Add to crontab - check every 5 minutes
*/5 * * * * /opt/api-subscription-manager/scripts/health-check.sh
```

## Support and Documentation

### Getting Help

1. **Check logs first**: Most issues can be diagnosed from application logs
2. **Review this documentation**: Common issues and solutions are documented here
3. **Check system resources**: Ensure adequate CPU, memory, and disk space
4. **Verify configuration**: Double-check environment variables and settings

### Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [MongoDB Documentation](https://docs.mongodb.com/)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)

---

This deployment guide provides comprehensive instructions for setting up and maintaining the API Subscription Manager in production environments. Follow the security best practices and monitoring recommendations to ensure a stable and secure deployment.