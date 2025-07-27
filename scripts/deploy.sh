#!/bin/bash

# API Subscription Manager - Deployment Script
# This script automates the deployment process for production environments

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="/opt/backups/api-subscription-manager"
LOG_FILE="/var/log/api-subscription-manager-deploy.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
    exit 1
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

# Check if running as root
check_root() {
    if [[ $EUID -eq 0 ]]; then
        error "This script should not be run as root for security reasons"
    fi
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed. Please install Docker first."
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        error "Docker Compose is not installed. Please install Docker Compose first."
    fi
    
    # Check Git
    if ! command -v git &> /dev/null; then
        error "Git is not installed. Please install Git first."
    fi
    
    # Check if user is in docker group
    if ! groups $USER | grep -q docker; then
        error "User $USER is not in the docker group. Please add user to docker group and re-login."
    fi
    
    success "Prerequisites check passed"
}

# Create necessary directories
create_directories() {
    log "Creating necessary directories..."
    
    sudo mkdir -p "$BACKUP_DIR"
    sudo chown $USER:$USER "$BACKUP_DIR"
    
    mkdir -p "$PROJECT_DIR/logs"
    mkdir -p "$PROJECT_DIR/uploads"
    
    success "Directories created"
}

# Backup current deployment
backup_current() {
    log "Creating backup of current deployment..."
    
    if [ -f "$PROJECT_DIR/docker-compose.prod.yml" ]; then
        DATE=$(date +%Y%m%d_%H%M%S)
        BACKUP_FILE="$BACKUP_DIR/deployment_backup_$DATE.tar.gz"
        
        # Stop services before backup
        docker-compose -f "$PROJECT_DIR/docker-compose.prod.yml" down || true
        
        # Create backup
        tar -czf "$BACKUP_FILE" \
            --exclude="node_modules" \
            --exclude="logs" \
            --exclude=".git" \
            -C "$(dirname $PROJECT_DIR)" \
            "$(basename $PROJECT_DIR)"
        
        success "Backup created: $BACKUP_FILE"
    else
        warning "No existing deployment found, skipping backup"
    fi
}

# Update source code
update_source() {
    log "Updating source code..."
    
    cd "$PROJECT_DIR"
    
    # Fetch latest changes
    git fetch origin
    
    # Check if there are updates
    LOCAL=$(git rev-parse HEAD)
    REMOTE=$(git rev-parse origin/main)
    
    if [ "$LOCAL" = "$REMOTE" ]; then
        log "Already up to date"
        return 0
    fi
    
    # Pull latest changes
    git pull origin main
    
    success "Source code updated"
}

# Validate environment configuration
validate_config() {
    log "Validating configuration..."
    
    # Check backend environment file
    if [ ! -f "$PROJECT_DIR/backend/.env" ]; then
        error "Backend environment file not found: $PROJECT_DIR/backend/.env"
    fi
    
    # Check frontend environment file
    if [ ! -f "$PROJECT_DIR/frontend/.env.local" ]; then
        error "Frontend environment file not found: $PROJECT_DIR/frontend/.env.local"
    fi
    
    # Check required environment variables
    source "$PROJECT_DIR/backend/.env"
    
    if [ -z "$MONGODB_URI" ]; then
        error "MONGODB_URI is not set in backend/.env"
    fi
    
    if [ -z "$JWT_SECRET" ]; then
        error "JWT_SECRET is not set in backend/.env"
    fi
    
    if [ -z "$ENCRYPTION_KEY" ]; then
        error "ENCRYPTION_KEY is not set in backend/.env"
    fi
    
    success "Configuration validation passed"
}

# Build and deploy application
deploy_application() {
    log "Building and deploying application..."
    
    cd "$PROJECT_DIR"
    
    # Build and start services
    docker-compose -f docker-compose.prod.yml build --no-cache
    docker-compose -f docker-compose.prod.yml up -d
    
    # Wait for services to start
    log "Waiting for services to start..."
    sleep 30
    
    # Check if services are running
    if ! docker-compose -f docker-compose.prod.yml ps | grep -q "Up"; then
        error "Services failed to start properly"
    fi
    
    success "Application deployed successfully"
}

# Run health checks
health_check() {
    log "Running health checks..."
    
    # Wait for application to be ready
    sleep 10
    
    # Check backend health
    BACKEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:5000/health || echo "000")
    if [ "$BACKEND_HEALTH" != "200" ]; then
        error "Backend health check failed (HTTP $BACKEND_HEALTH)"
    fi
    
    # Check if frontend is accessible (through nginx)
    FRONTEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:80 || echo "000")
    if [ "$FRONTEND_HEALTH" != "200" ] && [ "$FRONTEND_HEALTH" != "301" ] && [ "$FRONTEND_HEALTH" != "302" ]; then
        warning "Frontend health check returned HTTP $FRONTEND_HEALTH"
    fi
    
    success "Health checks passed"
}

# Setup monitoring and alerts
setup_monitoring() {
    log "Setting up monitoring and alerts..."
    
    # Create monitoring script
    cat > "$PROJECT_DIR/scripts/health-monitor.sh" << 'EOF'
#!/bin/bash

HEALTH_URL="http://localhost:5000/health"
LOG_FILE="/var/log/api-subscription-manager-monitor.log"

check_health() {
    RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL 2>/dev/null || echo "000")
    
    if [ "$RESPONSE" != "200" ]; then
        echo "[$(date)] Health check failed - HTTP $RESPONSE" >> $LOG_FILE
        
        # Try to restart services
        cd /opt/api-subscription-manager
        docker-compose -f docker-compose.prod.yml restart
        
        # Send alert if configured
        if [ ! -z "$ALERT_EMAIL" ]; then
            echo "API Subscription Manager health check failed. HTTP status: $RESPONSE. Services restarted." | \
            mail -s "API Subscription Manager Alert" $ALERT_EMAIL
        fi
    else
        echo "[$(date)] Health check passed" >> $LOG_FILE
    fi
}

check_health
EOF
    
    chmod +x "$PROJECT_DIR/scripts/health-monitor.sh"
    
    # Setup cron job for monitoring (if not already exists)
    if ! crontab -l 2>/dev/null | grep -q "health-monitor.sh"; then
        (crontab -l 2>/dev/null; echo "*/5 * * * * $PROJECT_DIR/scripts/health-monitor.sh") | crontab -
        success "Health monitoring cron job added"
    else
        log "Health monitoring cron job already exists"
    fi
}

# Setup log rotation
setup_log_rotation() {
    log "Setting up log rotation..."
    
    sudo tee /etc/logrotate.d/api-subscription-manager > /dev/null << EOF
$PROJECT_DIR/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 $USER $USER
    postrotate
        docker-compose -f $PROJECT_DIR/docker-compose.prod.yml restart backend
    endscript
}

/var/log/api-subscription-manager*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 644 root root
}
EOF
    
    success "Log rotation configured"
}

# Cleanup old Docker images and containers
cleanup_docker() {
    log "Cleaning up old Docker images and containers..."
    
    # Remove unused containers
    docker container prune -f
    
    # Remove unused images
    docker image prune -f
    
    # Remove unused volumes (be careful with this)
    docker volume prune -f
    
    success "Docker cleanup completed"
}

# Display deployment summary
deployment_summary() {
    log "Deployment Summary:"
    echo "===================="
    
    # Show running containers
    echo "Running containers:"
    docker-compose -f "$PROJECT_DIR/docker-compose.prod.yml" ps
    
    echo ""
    
    # Show application version
    if [ -f "$PROJECT_DIR/package.json" ]; then
        VERSION=$(grep '"version"' "$PROJECT_DIR/package.json" | cut -d'"' -f4)
        echo "Application version: $VERSION"
    fi
    
    # Show Git commit
    cd "$PROJECT_DIR"
    COMMIT=$(git rev-parse --short HEAD)
    echo "Git commit: $COMMIT"
    
    echo ""
    echo "Deployment completed successfully!"
    echo "Application is available at: http://localhost"
    echo "API health check: http://localhost:5000/health"
    echo ""
    echo "Logs location: $PROJECT_DIR/logs/"
    echo "Backup location: $BACKUP_DIR"
}

# Main deployment function
main() {
    log "Starting deployment process..."
    
    check_root
    check_prerequisites
    create_directories
    backup_current
    update_source
    validate_config
    deploy_application
    health_check
    setup_monitoring
    setup_log_rotation
    cleanup_docker
    deployment_summary
    
    success "Deployment completed successfully!"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "API Subscription Manager Deployment Script"
        echo ""
        echo "Usage: $0 [OPTIONS]"
        echo ""
        echo "Options:"
        echo "  --help, -h     Show this help message"
        echo "  --backup-only  Only create backup, don't deploy"
        echo "  --no-backup    Skip backup creation"
        echo "  --health-only  Only run health checks"
        echo ""
        echo "Environment variables:"
        echo "  ALERT_EMAIL    Email address for alerts"
        echo ""
        exit 0
        ;;
    --backup-only)
        log "Running backup only..."
        check_prerequisites
        create_directories
        backup_current
        success "Backup completed"
        exit 0
        ;;
    --health-only)
        log "Running health checks only..."
        health_check
        exit 0
        ;;
    --no-backup)
        log "Skipping backup as requested..."
        check_root
        check_prerequisites
        create_directories
        update_source
        validate_config
        deploy_application
        health_check
        setup_monitoring
        setup_log_rotation
        cleanup_docker
        deployment_summary
        success "Deployment completed successfully!"
        exit 0
        ;;
    "")
        # No arguments, run full deployment
        main
        ;;
    *)
        error "Unknown option: $1. Use --help for usage information."
        ;;
esac