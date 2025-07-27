# API Subscription Manager - System Administration Guide

This guide provides comprehensive information for system administrators managing the API Subscription Manager in production environments.

## Table of Contents

1. [Daily Operations](#daily-operations)
2. [Monitoring and Alerting](#monitoring-and-alerting)
3. [Performance Tuning](#performance-tuning)
4. [Security Management](#security-management)
5. [Backup and Recovery](#backup-and-recovery)
6. [Troubleshooting](#troubleshooting)
7. [Maintenance Procedures](#maintenance-procedures)
8. [Scaling and Load Balancing](#scaling-and-load-balancing)
9. [Log Management](#log-management)
10. [Emergency Procedures](#emergency-procedures)

## Daily Operations

### Health Check Routine

Perform these checks daily to ensure system health:

```bash
# Check application health
curl -s https://yourdomain.com/health | jq '.'

# Check Docker container status
docker-compose -f docker-compose.prod.yml ps

# Check system resources
df -h
free -h
top -n 1 -b | head -20

# Check recent errors
tail -50 /opt/api-subscription-manager/logs/error.log
```

### Daily Monitoring Dashboard

Access the monitoring dashboard at: `https://yourdomain.com/admin/monitoring`

Key metrics to monitor:
- System health status
- Memory and CPU usage
- Database connection status
- Error rates
- Response times
- Active user sessions

### Log Review

Check these log files daily:

```bash
# Application logs
tail -100 /opt/api-subscription-manager/logs/application.log

# Error logs
tail -50 /opt/api-subscription-manager/logs/error.log

# Audit logs
tail -50 /opt/api-subscription-manager/logs/audit.log

# Access logs
tail -100 /opt/api-subscription-manager/logs/access.log
```

## Monitoring and Alerting

### Built-in Monitoring

The application includes comprehensive monitoring:

#### Health Check Endpoints

- **Application Health**: `GET /health`
- **API Health**: `GET /api/monitoring/health`
- **Performance Metrics**: `GET /api/monitoring/performance`
- **Prometheus Metrics**: `GET /api/monitoring/metrics`

#### Monitoring Dashboard

Access at: `https://yourdomain.com/admin/monitoring`

Features:
- Real-time system health
- Performance metrics
- Error tracking
- Resource utilization
- Alert management

### External Monitoring Setup

#### Prometheus Configuration

Create `prometheus.yml`:

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'api-subscription-manager'
    static_configs:
      - targets: ['localhost:5000']
    metrics_path: '/api/monitoring/metrics'
    scrape_interval: 30s
```

#### Grafana Dashboard

Import the provided Grafana dashboard configuration:

```bash
# Import dashboard
curl -X POST \
  http://grafana:3000/api/dashboards/db \
  -H 'Content-Type: application/json' \
  -d @monitoring/grafana-dashboard.json
```

### Alert Configuration

#### Email Alerts

Configure email alerts in `backend/.env`:

```env
ALERT_RECIPIENTS=admin@company.com,ops@company.com
SMTP_HOST=smtp.company.com
SMTP_PORT=587
SMTP_USER=alerts@company.com
SMTP_PASS=your-password
```

#### Alert Rules

The system includes default alert rules:
- System health critical
- High error rate (>5%)
- High memory usage (>85%)
- Database connection failed
- High authentication failures

#### Custom Alerts

Add custom alert rules via API:

```bash
curl -X POST https://yourdomain.com/api/monitoring/alert-rules \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "High Disk Usage",
    "type": "performance",
    "severity": "medium",
    "condition": "disk_usage_above_threshold",
    "threshold": 0.9,
    "recipients": ["admin@company.com"],
    "cooldownMinutes": 30
  }'
```

## Performance Tuning

### Database Optimization

#### MongoDB Performance

```bash
# Check database performance
mongosh --eval "db.runCommand({serverStatus: 1}).metrics"

# Analyze slow queries
mongosh --eval "db.setProfilingLevel(2, {slowms: 100})"
mongosh --eval "db.system.profile.find().sort({ts: -1}).limit(5)"

# Check index usage
mongosh --eval "db.apisubscriptions.getIndexes()"
```

#### Index Optimization

```javascript
// Create performance indexes
db.apisubscriptions.createIndex({expiryDate: 1, currentStatus: 1})
db.apisubscriptions.createIndex({provider: 1, createdAt: -1})
db.auditlogs.createIndex({timestamp: -1, userId: 1})
```

### Application Performance

#### Node.js Optimization

Update `backend/.env`:

```env
# Node.js performance settings
NODE_OPTIONS=--max-old-space-size=2048
UV_THREADPOOL_SIZE=16
```

#### Docker Resource Limits

Update `docker-compose.prod.yml`:

```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          memory: 1G
          cpus: '1.0'
        reservations:
          memory: 512M
          cpus: '0.5'
```

### Nginx Optimization

Update `nginx/prod.conf`:

```nginx
# Performance optimizations
worker_processes auto;
worker_connections 1024;

# Gzip compression
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css application/json application/javascript;

# Caching
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}

# Connection keep-alive
keepalive_timeout 65;
keepalive_requests 100;
```

## Security Management

### SSL/TLS Management

#### Certificate Renewal

```bash
# Check certificate expiration
openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -noout -dates

# Renew certificates
sudo certbot renew --dry-run
sudo certbot renew

# Restart services after renewal
docker-compose -f /opt/api-subscription-manager/docker-compose.prod.yml restart nginx
```

#### Security Headers

Verify security headers:

```bash
curl -I https://yourdomain.com | grep -E "(Strict-Transport-Security|X-Frame-Options|X-Content-Type-Options)"
```

### Access Control

#### User Management

```bash
# List users
curl -X GET https://yourdomain.com/api/users \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Deactivate user
curl -X PUT https://yourdomain.com/api/users/$USER_ID \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isActive": false}'
```

#### Audit Log Review

```bash
# Review recent audit logs
curl -X GET https://yourdomain.com/api/audit/logs?limit=100 \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Export audit logs
curl -X POST https://yourdomain.com/api/audit/export \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"startDate": "2024-01-01", "endDate": "2024-01-31"}'
```

### Security Scanning

#### Vulnerability Assessment

```bash
# Scan Docker images
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy image api-subscription-manager-backend:latest

# Check for outdated packages
cd backend && npm audit
cd frontend && npm audit
```

#### Security Updates

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Docker images
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d

# Update Node.js dependencies
cd backend && npm update
cd frontend && npm update
```

## Backup and Recovery

### Automated Backup

The backup script runs automatically via cron:

```bash
# Check backup cron job
crontab -l | grep backup

# Manual backup
/opt/api-subscription-manager/scripts/backup.sh

# Verify backup
ls -la /opt/backups/api-subscription-manager/
```

### Backup Verification

```bash
# Test database backup
tar -tzf /opt/backups/api-subscription-manager/database/db_backup_latest.tar.gz

# Verify backup integrity
mongorestore --dry-run --uri="mongodb://localhost:27017" \
  /opt/backups/api-subscription-manager/database/latest/
```

### Recovery Procedures

#### Database Recovery

```bash
# Stop application
docker-compose -f docker-compose.prod.yml down

# Restore database
tar -xzf /opt/backups/api-subscription-manager/database/db_backup_YYYYMMDD.tar.gz
mongorestore --uri="mongodb://localhost:27017" --drop db_backup_YYYYMMDD/

# Start application
docker-compose -f docker-compose.prod.yml up -d
```

#### Application Recovery

```bash
# Restore application files
tar -xzf /opt/backups/api-subscription-manager/application/app_backup_YYYYMMDD.tar.gz

# Restore configuration
cp backup/backend/.env backend/.env
cp backup/frontend/.env.local frontend/.env.local

# Rebuild and restart
docker-compose -f docker-compose.prod.yml up -d --build
```

## Troubleshooting

### Common Issues

#### High Memory Usage

```bash
# Check memory usage
free -h
docker stats

# Restart services if needed
docker-compose -f docker-compose.prod.yml restart
```

#### Database Connection Issues

```bash
# Check MongoDB status
docker-compose -f docker-compose.prod.yml exec mongodb mongosh --eval "db.adminCommand('ismaster')"

# Check network connectivity
docker-compose -f docker-compose.prod.yml exec backend ping mongodb

# Restart MongoDB
docker-compose -f docker-compose.prod.yml restart mongodb
```

#### SSL Certificate Issues

```bash
# Check certificate validity
openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -text -noout

# Test SSL configuration
curl -I https://yourdomain.com
openssl s_client -connect yourdomain.com:443 -servername yourdomain.com
```

### Performance Issues

#### Slow Response Times

```bash
# Check application metrics
curl https://yourdomain.com/api/monitoring/performance

# Check database performance
mongosh --eval "db.runCommand({serverStatus: 1}).connections"

# Check system resources
iostat -x 1 5
```

#### High Error Rates

```bash
# Check error logs
tail -100 /opt/api-subscription-manager/logs/error.log

# Check application health
curl https://yourdomain.com/health

# Review recent alerts
curl https://yourdomain.com/api/monitoring/alerts
```

## Maintenance Procedures

### Regular Maintenance

#### Weekly Tasks

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Clean Docker resources
docker system prune -f

# Rotate logs
sudo logrotate -f /etc/logrotate.d/api-subscription-manager

# Check disk space
df -h
```

#### Monthly Tasks

```bash
# Review performance metrics
# Access monitoring dashboard

# Update SSL certificates if needed
sudo certbot renew

# Review and update dependencies
cd backend && npm audit fix
cd frontend && npm audit fix

# Performance optimization review
# Check slow queries and optimize indexes
```

### Application Updates

#### Update Process

```bash
# Create backup
/opt/api-subscription-manager/scripts/backup.sh

# Pull latest changes
cd /opt/api-subscription-manager
git pull origin main

# Update dependencies
cd backend && npm install --production
cd frontend && npm install --production && npm run build

# Restart services
docker-compose -f docker-compose.prod.yml up -d --build

# Verify deployment
curl https://yourdomain.com/health
```

#### Rollback Process

```bash
# Stop services
docker-compose -f docker-compose.prod.yml down

# Restore from backup
tar -xzf /opt/backups/api-subscription-manager/application/app_backup_YYYYMMDD.tar.gz

# Restore database if needed
mongorestore --uri="mongodb://localhost:27017" --drop db_backup_YYYYMMDD/

# Start services
docker-compose -f docker-compose.prod.yml up -d
```

## Scaling and Load Balancing

### Horizontal Scaling

#### Multiple Backend Instances

Update `docker-compose.prod.yml`:

```yaml
services:
  backend:
    deploy:
      replicas: 3
    environment:
      - NODE_ENV=production
```

#### Load Balancer Configuration

Update `nginx/prod.conf`:

```nginx
upstream backend {
    server backend_1:5000;
    server backend_2:5000;
    server backend_3:5000;
}

location /api {
    proxy_pass http://backend;
}
```

### Database Scaling

#### MongoDB Replica Set

```javascript
// Initialize replica set
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "mongodb1:27017" },
    { _id: 1, host: "mongodb2:27017" },
    { _id: 2, host: "mongodb3:27017" }
  ]
})
```

## Log Management

### Log Rotation

Configuration in `/etc/logrotate.d/api-subscription-manager`:

```
/opt/api-subscription-manager/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 user user
    postrotate
        docker-compose -f /opt/api-subscription-manager/docker-compose.prod.yml restart backend
    endscript
}
```

### Log Analysis

#### Common Log Queries

```bash
# Find errors in last hour
grep "$(date -d '1 hour ago' '+%Y-%m-%d %H')" /opt/api-subscription-manager/logs/error.log

# Count requests by endpoint
grep "GET\|POST\|PUT\|DELETE" /opt/api-subscription-manager/logs/access.log | \
  awk '{print $7}' | sort | uniq -c | sort -nr

# Find slow requests (>1000ms)
grep -E "([0-9]{4,}ms|[0-9]+[0-9]{3}ms)" /opt/api-subscription-manager/logs/access.log
```

### Centralized Logging

#### ELK Stack Integration

```yaml
# docker-compose.logging.yml
version: '3.8'
services:
  filebeat:
    image: docker.elastic.co/beats/filebeat:7.15.0
    volumes:
      - ./logs:/var/log/app:ro
      - ./filebeat.yml:/usr/share/filebeat/filebeat.yml:ro
```

## Emergency Procedures

### Service Outage

#### Immediate Response

1. **Check system status**:
   ```bash
   docker-compose -f docker-compose.prod.yml ps
   curl https://yourdomain.com/health
   ```

2. **Check logs for errors**:
   ```bash
   tail -100 /opt/api-subscription-manager/logs/error.log
   ```

3. **Restart services if needed**:
   ```bash
   docker-compose -f docker-compose.prod.yml restart
   ```

4. **Notify stakeholders** if issue persists

#### Database Corruption

1. **Stop application**:
   ```bash
   docker-compose -f docker-compose.prod.yml down
   ```

2. **Restore from backup**:
   ```bash
   mongorestore --uri="mongodb://localhost:27017" --drop \
     /opt/backups/api-subscription-manager/database/latest/
   ```

3. **Start application**:
   ```bash
   docker-compose -f docker-compose.prod.yml up -d
   ```

### Security Incident

#### Immediate Response

1. **Isolate affected systems**
2. **Review audit logs**:
   ```bash
   tail -500 /opt/api-subscription-manager/logs/audit.log
   ```
3. **Check for unauthorized access**
4. **Reset compromised credentials**
5. **Document incident**

#### Recovery Steps

1. **Patch vulnerabilities**
2. **Update all passwords and API keys**
3. **Review and update security policies**
4. **Conduct security audit**

## Contact and Support

### Emergency Contacts

- **System Administrator**: admin@company.com
- **DevOps Team**: devops@company.com
- **Security Team**: security@company.com

### Documentation

- **Application Documentation**: `/opt/api-subscription-manager/README.md`
- **API Documentation**: `https://yourdomain.com/api/docs`
- **Deployment Guide**: `/opt/api-subscription-manager/DEPLOYMENT.md`

### Support Resources

- **Application Logs**: `/opt/api-subscription-manager/logs/`
- **Monitoring Dashboard**: `https://yourdomain.com/admin/monitoring`
- **Health Check**: `https://yourdomain.com/health`

---

This system administration guide provides comprehensive procedures for managing the API Subscription Manager in production. Regular review and updates of these procedures ensure optimal system performance and security.