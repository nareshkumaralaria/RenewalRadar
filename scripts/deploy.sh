#!/bin/bash

# Deployment Script for API Subscription Manager
# This script handles deployment to different environments

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT=${1:-development}
VERSION=${2:-latest}
COMPOSE_FILE=""

# Function to print status
print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Validate environment
case $ENVIRONMENT in
    development|dev)
        COMPOSE_FILE="docker-compose.yml"
        print_info "Deploying to DEVELOPMENT environment"
        ;;
    production|prod)
        COMPOSE_FILE="docker-compose.prod.yml"
        print_info "Deploying to PRODUCTION environment"
        ;;
    *)
        print_error "Invalid environment: $ENVIRONMENT"
        echo "Usage: $0 [development|production] [version]"
        exit 1
        ;;
esac

echo -e "${BLUE}🚀 Starting deployment...${NC}"
echo -e "${BLUE}Environment: ${ENVIRONMENT}${NC}"
echo -e "${BLUE}Version: ${VERSION}${NC}"
echo -e "${BLUE}Compose file: ${COMPOSE_FILE}${NC}"
echo ""

# Check prerequisites
print_info "Checking prerequisites..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    print_error "docker-compose is not installed. Please install docker-compose and try again."
    exit 1
fi

# Check if compose file exists
if [ ! -f "$COMPOSE_FILE" ]; then
    print_error "Compose file $COMPOSE_FILE not found."
    exit 1
fi

print_status "Prerequisites check passed"

# Load environment variables
if [ -f ".env" ]; then
    print_info "Loading environment variables from .env file"
    export $(cat .env | grep -v '^#' | xargs)
else
    print_warning ".env file not found. Using default values."
fi

# Pre-deployment checks for production
if [ "$ENVIRONMENT" = "production" ] || [ "$ENVIRONMENT" = "prod" ]; then
    print_info "Running production pre-deployment checks..."
    
    # Check critical environment variables
    REQUIRED_VARS=("JWT_SECRET" "ENCRYPTION_KEY" "DATABASE_URL" "EMAIL_PASSWORD")
    for var in "${REQUIRED_VARS[@]}"; do
        if [ -z "${!var}" ]; then
            print_error "Required environment variable $var is not set"
            exit 1
        fi
    done
    
    # Check if SSL certificates exist (if using HTTPS)
    if [ ! -z "$SSL_CERT_PATH" ] && [ ! -f "$SSL_CERT_PATH" ]; then
        print_warning "SSL certificate not found at $SSL_CERT_PATH"
    fi
    
    print_status "Production pre-deployment checks passed"
fi

# Create necessary directories
print_info "Creating necessary directories..."
mkdir -p logs backups uploads

# Pull latest images (if not building locally)
if [ "$BUILD_LOCAL" != "true" ]; then
    print_info "Pulling latest images..."
    docker-compose -f $COMPOSE_FILE pull
fi

# Stop existing containers
print_info "Stopping existing containers..."
docker-compose -f $COMPOSE_FILE down --remove-orphans

# Start services
print_info "Starting services..."
docker-compose -f $COMPOSE_FILE up -d

# Wait for services to be healthy
print_info "Waiting for services to be healthy..."
sleep 30

# Health checks
print_info "Running health checks..."

# Check backend health
BACKEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:5000/health || echo "000")
if [ "$BACKEND_HEALTH" = "200" ]; then
    print_status "Backend is healthy"
else
    print_error "Backend health check failed (HTTP $BACKEND_HEALTH)"
fi

# Check frontend health (through nginx if available, otherwise direct)
FRONTEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" http://localhost/health || curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health || echo "000")
if [ "$FRONTEND_HEALTH" = "200" ]; then
    print_status "Frontend is healthy"
else
    print_error "Frontend health check failed (HTTP $FRONTEND_HEALTH)"
fi

# Check database connectivity
print_info "Checking database connectivity..."
if docker-compose -f $COMPOSE_FILE exec -T mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
    print_status "Database is accessible"
else
    print_warning "Database connectivity check failed"
fi

# Display running services
echo ""
print_info "Running services:"
docker-compose -f $COMPOSE_FILE ps

# Display logs for any failed services
FAILED_SERVICES=$(docker-compose -f $COMPOSE_FILE ps --services --filter "status=exited")
if [ ! -z "$FAILED_SERVICES" ]; then
    print_warning "Some services failed to start:"
    for service in $FAILED_SERVICES; do
        echo -e "${RED}❌ $service${NC}"
        echo "Logs for $service:"
        docker-compose -f $COMPOSE_FILE logs --tail=20 $service
        echo ""
    done
fi

# Final status
echo ""
if [ "$BACKEND_HEALTH" = "200" ] && [ "$FRONTEND_HEALTH" = "200" ]; then
    print_status "Deployment completed successfully!"
    echo ""
    echo -e "${GREEN}🎉 Application is running and healthy!${NC}"
    echo ""
    echo -e "${BLUE}Access URLs:${NC}"
    if [ "$ENVIRONMENT" = "production" ] || [ "$ENVIRONMENT" = "prod" ]; then
        echo "🌐 Application: https://yourdomain.com"
        echo "📊 Monitoring: https://yourdomain.com:3001 (Grafana)"
        echo "📈 Metrics: https://yourdomain.com:9090 (Prometheus)"
    else
        echo "🌐 Application: http://localhost"
        echo "🔧 Backend API: http://localhost:5000"
        echo "💻 Frontend: http://localhost:3000"
        echo "📊 Monitoring: http://localhost:3001 (Grafana)"
        echo "📈 Metrics: http://localhost:9090 (Prometheus)"
    fi
    echo ""
    echo -e "${BLUE}Useful commands:${NC}"
    echo "📋 View logs: docker-compose -f $COMPOSE_FILE logs -f"
    echo "🔄 Restart: docker-compose -f $COMPOSE_FILE restart"
    echo "🛑 Stop: docker-compose -f $COMPOSE_FILE down"
    echo "📊 Status: docker-compose -f $COMPOSE_FILE ps"
else
    print_error "Deployment completed with issues. Please check the logs above."
    exit 1
fi