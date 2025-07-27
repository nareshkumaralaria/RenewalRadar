#!/bin/bash

# API Subscription Manager - Backup Script
# This script creates comprehensive backups of the application and database

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_BASE_DIR="${BACKUP_DIR:-/opt/backups/api-subscription-manager}"
DATE=$(date +%Y%m%d_%H%M%S)
LOG_FILE="/var/log/api-subscription-manager-backup.log"

# Load environment variables
if [ -f "$PROJECT_DIR/backend/.env" ]; then
    source "$PROJECT_DIR/backend/.env"
fi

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

# Create backup directories
create_backup_dirs() {
    log "Creating backup directories..."
    
    mkdir -p "$BACKUP_BASE_DIR/database"
    mkdir -p "$BACKUP_BASE_DIR/application"
    mkdir -p "$BACKUP_BASE_DIR/logs"
    mkdir -p "$BACKUP_BASE_DIR/uploads"
    
    success "Backup directories created"
}

# Backup database
backup_database() {
    log "Starting database backup..."
    
    if [ -z "$MONGODB_URI" ]; then
        error "MONGODB_URI not found in environment variables"
    fi
    
    DB_BACKUP_DIR="$BACKUP_BASE_DIR/database/db_backup_$DATE"
    
    # Create database backup using mongodump
    if command -v mongodump &> /dev/null; then
        log "Using mongodump for database backup..."
        mongodump --uri="$MONGODB_URI" --out="$DB_BACKUP_DIR"
    elif docker ps | grep -q mongodb; then
        log "Using Docker MongoDB container for backup..."
        docker exec $(docker ps --format "table {{.Names}}" | grep mongodb | head -1) \
            mongodump --uri="$MONGODB_URI" --out="/tmp/backup"
        docker cp $(docker ps --format "table {{.Names}}" | grep mongodb | head -1):/tmp/backup "$DB_BACKUP_DIR"
    else
        error "MongoDB not found. Cannot create database backup."
    fi
    
    # Compress database backup
    if [ -d "$DB_BACKUP_DIR" ]; then
        tar -czf "$BACKUP_BASE_DIR/database/db_backup_$DATE.tar.gz" -C "$BACKUP_BASE_DIR/database" "db_backup_$DATE"
        rm -rf "$DB_BACKUP_DIR"
        success "Database backup created: db_backup_$DATE.tar.gz"
    else
        error "Database backup directory not created"
    fi
}

# Backup application files
backup_application() {
    log "Starting application backup..."
    
    APP_BACKUP_FILE="$BACKUP_BASE_DIR/application/app_backup_$DATE.tar.gz"
    
    # Create application backup excluding unnecessary files
    tar -czf "$APP_BACKUP_FILE" \
        --exclude="node_modules" \
        --exclude="logs" \
        --exclude=".git" \
        --exclude="uploads" \
        --exclude="*.log" \
        --exclude=".env" \
        --exclude=".env.local" \
        -C "$(dirname $PROJECT_DIR)" \
        "$(basename $PROJECT_DIR)"
    
    success "Application backup created: app_backup_$DATE.tar.gz"
}

# Backup configuration files
backup_config() {
    log "Starting configuration backup..."
    
    CONFIG_BACKUP_DIR="$BACKUP_BASE_DIR/config/config_backup_$DATE"
    mkdir -p "$CONFIG_BACKUP_DIR"
    
    # Backup environment files (without sensitive data)
    if [ -f "$PROJECT_DIR/backend/.env" ]; then
        # Create sanitized version of .env file
        grep -v -E "(PASSWORD|SECRET|KEY|TOKEN)" "$PROJECT_DIR/backend/.env" > "$CONFIG_BACKUP_DIR/backend.env.template" || true
        log "Backend configuration template created"
    fi
    
    if [ -f "$PROJECT_DIR/frontend/.env.local" ]; then
        cp "$PROJECT_DIR/frontend/.env.local" "$CONFIG_BACKUP_DIR/frontend.env.local"
        log "Frontend configuration backed up"
    fi
    
    # Backup Docker configurations
    if [ -f "$PROJECT_DIR/docker-compose.yml" ]; then
        cp "$PROJECT_DIR/docker-compose.yml" "$CONFIG_BACKUP_DIR/"
    fi
    
    if [ -f "$PROJECT_DIR/docker-compose.prod.yml" ]; then
        cp "$PROJECT_DIR/docker-compose.prod.yml" "$CONFIG_BACKUP_DIR/"
    fi
    
    # Backup Nginx configuration
    if [ -d "$PROJECT_DIR/nginx" ]; then
        cp -r "$PROJECT_DIR/nginx" "$CONFIG_BACKUP_DIR/"
    fi
    
    # Compress configuration backup
    tar -czf "$BACKUP_BASE_DIR/config/config_backup_$DATE.tar.gz" -C "$BACKUP_BASE_DIR/config" "config_backup_$DATE"
    rm -rf "$CONFIG_BACKUP_DIR"
    
    success "Configuration backup created: config_backup_$DATE.tar.gz"
}

# Backup logs
backup_logs() {
    log "Starting logs backup..."
    
    if [ -d "$PROJECT_DIR/logs" ] && [ "$(ls -A $PROJECT_DIR/logs)" ]; then
        LOGS_BACKUP_FILE="$BACKUP_BASE_DIR/logs/logs_backup_$DATE.tar.gz"
        tar -czf "$LOGS_BACKUP_FILE" -C "$PROJECT_DIR" logs/
        success "Logs backup created: logs_backup_$DATE.tar.gz"
    else
        warning "No logs found to backup"
    fi
}

# Backup uploads
backup_uploads() {
    log "Starting uploads backup..."
    
    if [ -d "$PROJECT_DIR/uploads" ] && [ "$(ls -A $PROJECT_DIR/uploads)" ]; then
        UPLOADS_BACKUP_FILE="$BACKUP_BASE_DIR/uploads/uploads_backup_$DATE.tar.gz"
        tar -czf "$UPLOADS_BACKUP_FILE" -C "$PROJECT_DIR" uploads/
        success "Uploads backup created: uploads_backup_$DATE.tar.gz"
    else
        warning "No uploads found to backup"
    fi
}

# Create full backup archive
create_full_backup() {
    log "Creating full backup archive..."
    
    FULL_BACKUP_FILE="$BACKUP_BASE_DIR/full_backup_$DATE.tar.gz"
    
    tar -czf "$FULL_BACKUP_FILE" -C "$BACKUP_BASE_DIR" \
        database/ application/ config/ logs/ uploads/ 2>/dev/null || true
    
    success "Full backup archive created: full_backup_$DATE.tar.gz"
}

# Cleanup old backups
cleanup_old_backups() {
    log "Cleaning up old backups..."
    
    RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-30}
    
    # Clean up old database backups
    find "$BACKUP_BASE_DIR/database" -name "db_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    # Clean up old application backups
    find "$BACKUP_BASE_DIR/application" -name "app_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    # Clean up old configuration backups
    find "$BACKUP_BASE_DIR/config" -name "config_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    # Clean up old log backups
    find "$BACKUP_BASE_DIR/logs" -name "logs_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    # Clean up old upload backups
    find "$BACKUP_BASE_DIR/uploads" -name "uploads_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    # Clean up old full backups
    find "$BACKUP_BASE_DIR" -name "full_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete 2>/dev/null || true
    
    success "Old backups cleaned up (retention: $RETENTION_DAYS days)"
}

# Generate backup report
generate_report() {
    log "Generating backup report..."
    
    REPORT_FILE="$BACKUP_BASE_DIR/backup_report_$DATE.txt"
    
    cat > "$REPORT_FILE" << EOF
API Subscription Manager Backup Report
======================================

Backup Date: $(date)
Backup ID: $DATE

Backup Contents:
EOF
    
    # List backup files with sizes
    if [ -f "$BACKUP_BASE_DIR/database/db_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/database/db_backup_$DATE.tar.gz" | cut -f1)
        echo "- Database backup: db_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    if [ -f "$BACKUP_BASE_DIR/application/app_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/application/app_backup_$DATE.tar.gz" | cut -f1)
        echo "- Application backup: app_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    if [ -f "$BACKUP_BASE_DIR/config/config_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/config/config_backup_$DATE.tar.gz" | cut -f1)
        echo "- Configuration backup: config_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    if [ -f "$BACKUP_BASE_DIR/logs/logs_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/logs/logs_backup_$DATE.tar.gz" | cut -f1)
        echo "- Logs backup: logs_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    if [ -f "$BACKUP_BASE_DIR/uploads/uploads_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/uploads/uploads_backup_$DATE.tar.gz" | cut -f1)
        echo "- Uploads backup: uploads_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    if [ -f "$BACKUP_BASE_DIR/full_backup_$DATE.tar.gz" ]; then
        SIZE=$(du -h "$BACKUP_BASE_DIR/full_backup_$DATE.tar.gz" | cut -f1)
        echo "- Full backup archive: full_backup_$DATE.tar.gz ($SIZE)" >> "$REPORT_FILE"
    fi
    
    cat >> "$REPORT_FILE" << EOF

Backup Location: $BACKUP_BASE_DIR
Total Backup Size: $(du -sh "$BACKUP_BASE_DIR" | cut -f1)

Backup Status: SUCCESS
EOF
    
    success "Backup report generated: backup_report_$DATE.txt"
}

# Send backup notification
send_notification() {
    if [ ! -z "$BACKUP_NOTIFICATION_EMAIL" ]; then
        log "Sending backup notification..."
        
        SUBJECT="API Subscription Manager - Backup Completed ($DATE)"
        BODY="Backup completed successfully on $(date).

Backup ID: $DATE
Backup Location: $BACKUP_BASE_DIR

Please check the backup report for details."
        
        echo "$BODY" | mail -s "$SUBJECT" "$BACKUP_NOTIFICATION_EMAIL" 2>/dev/null || \
            warning "Failed to send email notification"
    fi
}

# Main backup function
main() {
    log "Starting backup process..."
    
    create_backup_dirs
    
    case "${1:-full}" in
        database|db)
            backup_database
            ;;
        application|app)
            backup_application
            ;;
        config)
            backup_config
            ;;
        logs)
            backup_logs
            ;;
        uploads)
            backup_uploads
            ;;
        full|*)
            backup_database
            backup_application
            backup_config
            backup_logs
            backup_uploads
            create_full_backup
            ;;
    esac
    
    cleanup_old_backups
    generate_report
    send_notification
    
    success "Backup process completed successfully!"
}

# Handle script arguments
case "${1:-}" in
    --help|-h)
        echo "API Subscription Manager Backup Script"
        echo ""
        echo "Usage: $0 [TYPE] [OPTIONS]"
        echo ""
        echo "Backup Types:"
        echo "  full         Create full backup (default)"
        echo "  database     Backup database only"
        echo "  application  Backup application files only"
        echo "  config       Backup configuration files only"
        echo "  logs         Backup log files only"
        echo "  uploads      Backup uploaded files only"
        echo ""
        echo "Options:"
        echo "  --help, -h   Show this help message"
        echo ""
        echo "Environment Variables:"
        echo "  BACKUP_DIR                  Base backup directory (default: /opt/backups/api-subscription-manager)"
        echo "  BACKUP_RETENTION_DAYS       Days to keep backups (default: 30)"
        echo "  BACKUP_NOTIFICATION_EMAIL   Email for backup notifications"
        echo ""
        exit 0
        ;;
    database|db|application|app|config|logs|uploads|full)
        main "$1"
        ;;
    "")
        main "full"
        ;;
    *)
        error "Unknown backup type: $1. Use --help for usage information."
        ;;
esac