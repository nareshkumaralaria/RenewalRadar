# Docker Deployment Guide

## Overview

This guide covers the Docker containerization setup for the API Subscription Manager, including development and production configurations.

## Architecture

The application uses a multi-container architecture with the following services:

- **Frontend**: Next.js application (Port 3000)
- **Backend**: Node.js/Express API (Port 5000)
- **Database**: MongoDB with replica set (Port 27017)
- **Cache**: Redis for session storage (Port 6379)
- **Proxy**: Nginx reverse proxy (Ports 80/443)
- **Monitoring**: Prometheus + Grafana (Ports 9090/3001)

## Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- At least 4GB RAM available for containers
- 10GB free disk space

## Quick Start

### Development Environment

1. **Clone the repository and navigate to the project root**

2. **Copy environment configuration**
   ```bash
   cp .env.example .env
   ```

3. **Update environment variables in `.env`**
   ```bash
   # Minimum required changes for development
   JWT_SECRET=your-development-jwt-secret-min-32-characters
   ENCRYPTION_KEY=your-32-character-encryption-key
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASSWORD=your-app-password
   ```

4. **Build and start services**
   ```bash
   # Build images
   ./scripts/docker-build.sh

   # Start development environment
   docker-compose up -d
   ```

5. **Verify deployment**
   ```bash
   # Check service status
   docker-compose ps

   # Check application health
   curl http://localhost/health
   ```

### Production Environment

1. **Prepare production environment file**
   ```bash
   cp .env.example .env.production
   ```

2. **Update production environment variables**
   ```bash
   # Critical production settings
   NODE_ENV=production
   JWT_SECRET=your-super-secure-production-jwt-secret
   ENCRYPTION_KEY=your-production-encryption-key-32ch
   DATABASE_URL=mongodb://username:password@mongodb:27017/api_subscription_manager
   FRONTEND_URL=https://yourdomain.com
   CORS_ORIGIN=https://yourdomain.com
   NEXT_PUBLIC_API_URL=https://yourdomain.com
   ```

3. **Deploy to production**
   ```bash
   # Build production images
   ./scripts/docker-build.sh latest production

   # Deploy to production
   ./scripts/deploy.sh production
   ```

## Container Details

### Frontend Container

**Base Image**: `node:18-alpine`
**Build Stages**: 
- `development`: Hot reload enabled
- `production`: Optimized build with standalone output

**Key Features**:
- Multi-stage build for optimization
- Non-root user for security
- Health checks included
- Static file optimization

**Environment Variables**:
```bash
NODE_ENV=production
PORT=3000
NEXT_PUBLIC_API_URL=https://yourdomain.com
```

### Backend Container

**Base Image**: `node:18-alpine`
**Build Stages**:
- `development`: Development dependencies included
- `production`: Production-only dependencies

**Key Features**:
- Security hardening with non-root user
- Health check endpoint
- Proper signal handling with dumb-init
- Optimized for production

**Environment Variables**:
```bash
NODE_ENV=production
PORT=5000
DATABASE_URL=mongodb://mongodb:27017/api_subscription_manager
JWT_SECRET=your-jwt-secret
ENCRYPTION_KEY=your-encryption-key
```

### Database Container

**Base Image**: `mongo:7.0`
**Features**:
- Replica set configuration for production
- Automatic initialization script
- Data persistence with volumes
- Health checks

**Volumes**:
- `mongodb_data:/data/db` - Database files
- `mongodb_config:/data/configdb` - Configuration
- `./backups:/backups` - Backup storage

### Redis Container

**Base Image**: `redis:7.2-alpine`
**Features**:
- Custom configuration for production
- Data persistence
- Memory optimization
- Security configurations

### Nginx Container

**Base Image**: `nginx:alpine`
**Features**:
- SSL/TLS termination
- Rate limiting
- Static file serving
- Load balancing
- Security headers

## Configuration Files

### Docker Compose Files

#### `docker-compose.yml` (Development)
- Hot reload enabled
- Volume mounts for development
- Debug logging
- Exposed ports for direct access

#### `docker-compose.prod.yml` (Production)
- Optimized for production
- Resource limits
- Health checks
- Monitoring services
- SSL configuration

### Nginx Configuration

#### `nginx/dev.conf`
- Development-friendly settings
- Relaxed rate limiting
- Debug headers

#### `nginx/prod.conf`
- Production security headers
- Strict rate limiting
- SSL/TLS configuration
- Performance optimizations

## Environment Variables

### Required Variables

```bash
# Authentication
JWT_SECRET=your-jwt-secret-min-32-chars
ENCRYPTION_KEY=your-32-character-key

# Database
DATABASE_URL=mongodb://user:pass@host:port/db
MONGO_ROOT_USERNAME=admin
MONGO_ROOT_PASSWORD=secure-password

# Email
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=noreply@yourcompany.com
```

### Optional Variables

```bash
# Redis
REDIS_URL=redis://redis:6379

# Security
RATE_LIMIT_MAX_REQUESTS=100
TRUSTED_PROXIES=172.20.0.0/16

# Monitoring
GRAFANA_PASSWORD=admin123
PROMETHEUS_RETENTION_TIME=200h
```

## Build Process

### Multi-Stage Builds

Both frontend and backend use multi-stage Docker builds:

1. **Base Stage**: Common setup and security
2. **Development Stage**: Development dependencies
3. **Build Stage**: Application compilation
4. **Production Stage**: Optimized runtime

### Build Script

```bash
# Build with default settings
./scripts/docker-build.sh

# Build specific version and target
./scripts/docker-build.sh v1.0.0 production

# Build with registry push
DOCKER_REGISTRY=your-registry.com ./scripts/docker-build.sh
```

## Deployment

### Development Deployment

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Production Deployment

```bash
# Deploy to production
./scripts/deploy.sh production

# Check deployment status
docker-compose -f docker-compose.prod.yml ps

# View production logs
docker-compose -f docker-compose.prod.yml logs -f
```

## Monitoring and Logging

### Health Checks

All services include health checks:

```bash
# Check all service health
docker-compose ps

# Manual health check
curl http://localhost/health
curl http://localhost:5000/health
```

### Logging

Structured logging with rotation:

```bash
# View application logs
docker-compose logs -f backend frontend

# View nginx logs
docker-compose logs -f nginx

# View database logs
docker-compose logs -f mongodb
```

### Monitoring Stack

Production includes Prometheus and Grafana:

- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001
  - Username: admin
  - Password: Set via `GRAFANA_PASSWORD`

## Security

### Container Security

- Non-root users in all containers
- Minimal base images (Alpine Linux)
- Security scanning with Trivy
- Read-only root filesystems where possible

### Network Security

- Internal Docker network isolation
- Rate limiting at proxy level
- SSL/TLS termination
- Security headers

### Data Security

- Encrypted data at rest
- Secure environment variable handling
- Regular security updates

## Backup and Recovery

### Database Backup

```bash
# Manual backup
docker-compose exec mongodb mongodump --out /backups/$(date +%Y%m%d_%H%M%S)

# Restore from backup
docker-compose exec mongodb mongorestore /backups/backup_directory
```

### Volume Backup

```bash
# Backup all volumes
docker run --rm -v api-subscription-manager_mongodb_data:/data -v $(pwd)/backups:/backup alpine tar czf /backup/mongodb_backup.tar.gz -C /data .
```

## Troubleshooting

### Common Issues

#### Services Won't Start

```bash
# Check service logs
docker-compose logs service-name

# Check resource usage
docker stats

# Restart specific service
docker-compose restart service-name
```

#### Database Connection Issues

```bash
# Check MongoDB status
docker-compose exec mongodb mongosh --eval "db.adminCommand('ping')"

# Check network connectivity
docker-compose exec backend ping mongodb
```

#### Performance Issues

```bash
# Monitor resource usage
docker stats

# Check container limits
docker-compose config

# Scale services if needed
docker-compose up -d --scale backend=2
```

### Debug Mode

Enable debug logging:

```bash
# Set debug environment
DEBUG=true docker-compose up

# View detailed logs
docker-compose logs -f --tail=100
```

## Maintenance

### Updates

```bash
# Pull latest images
docker-compose pull

# Rebuild with updates
./scripts/docker-build.sh

# Rolling update
docker-compose up -d --no-deps service-name
```

### Cleanup

```bash
# Remove unused containers and images
docker system prune -a

# Remove specific volumes (CAUTION: Data loss)
docker volume rm volume-name
```

## Production Checklist

Before deploying to production:

- [ ] Update all environment variables
- [ ] Configure SSL certificates
- [ ] Set up monitoring and alerting
- [ ] Configure backup procedures
- [ ] Test disaster recovery
- [ ] Security scan all images
- [ ] Load test the application
- [ ] Set up log aggregation
- [ ] Configure firewall rules
- [ ] Document runbook procedures

## Support

For deployment issues:

1. Check the logs: `docker-compose logs -f`
2. Verify environment variables
3. Check resource availability
4. Review network connectivity
5. Consult the troubleshooting section

For additional help, refer to the main documentation or create an issue in the project repository.