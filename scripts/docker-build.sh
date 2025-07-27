#!/bin/bash

# API Subscription Manager - Docker Build Script
# This script builds Docker images for the application

set -e  # Exit on any error

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
IMAGE_PREFIX="${IMAGE_PREFIX:-api-subscription-manager}"
VERSION="${VERSION:-latest}"
REGISTRY="${REGISTRY:-}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
    exit 1
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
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
    
    # Check if Docker daemon is running
    if ! docker info &> /dev/null; then
        error "Docker daemon is not running. Please start Docker first."
    fi
    
    success "Prerequisites check passed"
}

# Get version information
get_version_info() {
    cd "$PROJECT_DIR"
    
    # Get version from package.json if available
    if [ -f "package.json" ]; then
        PACKAGE_VERSION=$(grep '"version"' package.json | cut -d'"' -f4)
        if [ ! -z "$PACKAGE_VERSION" ] && [ "$VERSION" = "latest" ]; then
            VERSION="$PACKAGE_VERSION"
        fi
    fi
    
    # Get Git commit hash
    if command -v git &> /dev/null && [ -d ".git" ]; then
        GIT_COMMIT=$(git rev-parse --short HEAD)
        GIT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
        BUILD_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    else
        GIT_COMMIT="unknown"
        GIT_BRANCH="unknown"
        BUILD_DATE=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    fi
    
    log "Build Information:"
    log "  Version: $VERSION"
    log "  Git Commit: $GIT_COMMIT"
    log "  Git Branch: $GIT_BRANCH"
    log "  Build Date: $BUILD_DATE"
}

# Build backend image
build_backend() {
    log "Building backend Docker image..."
    
    cd "$PROJECT_DIR/backend"
    
    # Build arguments
    BUILD_ARGS=(
        --build-arg VERSION="$VERSION"
        --build-arg GIT_COMMIT="$GIT_COMMIT"
        --build-arg BUILD_DATE="$BUILD_DATE"
        --tag "${IMAGE_PREFIX}-backend:${VERSION}"
        --tag "${IMAGE_PREFIX}-backend:latest"
    )
    
    # Add registry prefix if specified
    if [ ! -z "$REGISTRY" ]; then
        BUILD_ARGS+=(--tag "${REGISTRY}/${IMAGE_PREFIX}-backend:${VERSION}")
        BUILD_ARGS+=(--tag "${REGISTRY}/${IMAGE_PREFIX}-backend:latest")
    fi
    
    # Build image
    docker build "${BUILD_ARGS[@]}" .
    
    success "Backend image built successfully"
}

# Build frontend image
build_frontend() {
    log "Building frontend Docker image..."
    
    cd "$PROJECT_DIR/frontend"
    
    # Build arguments
    BUILD_ARGS=(
        --build-arg VERSION="$VERSION"
        --build-arg GIT_COMMIT="$GIT_COMMIT"
        --build-arg BUILD_DATE="$BUILD_DATE"
        --tag "${IMAGE_PREFIX}-frontend:${VERSION}"
        --tag "${IMAGE_PREFIX}-frontend:latest"
    )
    
    # Add registry prefix if specified
    if [ ! -z "$REGISTRY" ]; then
        BUILD_ARGS+=(--tag "${REGISTRY}/${IMAGE_PREFIX}-frontend:${VERSION}")
        BUILD_ARGS+=(--tag "${REGISTRY}/${IMAGE_PREFIX}-frontend:latest")
    fi
    
    # Build image
    docker build "${BUILD_ARGS[@]}" .
    
    success "Frontend image built successfully"
}

# Build all images using Docker Compose
build_with_compose() {
    log "Building images with Docker Compose..."
    
    cd "$PROJECT_DIR"
    
    # Set environment variables for build
    export VERSION="$VERSION"
    export GIT_COMMIT="$GIT_COMMIT"
    export BUILD_DATE="$BUILD_DATE"
    
    # Build with Docker Compose
    if [ -f "docker-compose.prod.yml" ]; then
        docker-compose -f docker-compose.prod.yml build --no-cache
    else
        docker-compose build --no-cache
    fi
    
    success "Docker Compose build completed"
}

# Tag images for registry
tag_for_registry() {
    if [ -z "$REGISTRY" ]; then
        log "No registry specified, skipping tagging"
        return
    fi
    
    log "Tagging images for registry: $REGISTRY"
    
    # Tag backend image
    docker tag "${IMAGE_PREFIX}-backend:${VERSION}" "${REGISTRY}/${IMAGE_PREFIX}-backend:${VERSION}"
    docker tag "${IMAGE_PREFIX}-backend:latest" "${REGISTRY}/${IMAGE_PREFIX}-backend:latest"
    
    # Tag frontend image
    docker tag "${IMAGE_PREFIX}-frontend:${VERSION}" "${REGISTRY}/${IMAGE_PREFIX}-frontend:${VERSION}"
    docker tag "${IMAGE_PREFIX}-frontend:latest" "${REGISTRY}/${IMAGE_PREFIX}-frontend:latest"
    
    success "Images tagged for registry"
}

# Push images to registry
push_to_registry() {
    if [ -z "$REGISTRY" ]; then
        log "No registry specified, skipping push"
        return
    fi
    
    log "Pushing images to registry: $REGISTRY"
    
    # Push backend images
    docker push "${REGISTRY}/${IMAGE_PREFIX}-backend:${VERSION}"
    docker push "${REGISTRY}/${IMAGE_PREFIX}-backend:latest"
    
    # Push frontend images
    docker push "${REGISTRY}/${IMAGE_PREFIX}-frontend:${VERSION}"
    docker push "${REGISTRY}/${IMAGE_PREFIX}-frontend:latest"
    
    success "Images pushed to registry"
}

# Clean up old images
cleanup_images() {
    log "Cleaning up old Docker images..."
    
    # Remove dangling images
    docker image prune -f
    
    # Remove old versions (keep last 3 versions)
    OLD_BACKEND_IMAGES=$(docker images "${IMAGE_PREFIX}-backend" --format "table {{.Repository}}:{{.Tag}}" | grep -v "latest" | tail -n +4)
    OLD_FRONTEND_IMAGES=$(docker images "${IMAGE_PREFIX}-frontend" --format "table {{.Repository}}:{{.Tag}}" | grep -v "latest" | tail -n +4)
    
    if [ ! -z "$OLD_BACKEND_IMAGES" ]; then
        echo "$OLD_BACKEND_IMAGES" | xargs -r docker rmi
    fi
    
    if [ ! -z "$OLD_FRONTEND_IMAGES" ]; then
        echo "$OLD_FRONTEND_IMAGES" | xargs -r docker rmi
    fi
    
    success "Image cleanup completed"
}

# Test built images
test_images() {
    log "Testing built images..."
    
    # Test backend image
    log "Testing backend image..."
    BACKEND_TEST=$(docker run --rm "${IMAGE_PREFIX}-backend:${VERSION}" node --version)
    if [ $? -eq 0 ]; then
        success "Backend image test passed (Node.js: $BACKEND_TEST)"
    else
        error "Backend image test failed"
    fi
    
    # Test frontend image
    log "Testing frontend image..."
    FRONTEND_TEST=$(docker run --rm "${IMAGE_PREFIX}-frontend:${VERSION}" node --version)
    if [ $? -eq 0 ]; then
        success "Frontend image test passed (Node.js: $FRONTEND_TEST)"
    else
        error "Frontend image test failed"
    fi
}

# Display build summary
build_summary() {
    log "Build Summary:"
    echo "=============="
    
    # Show built images
    echo "Built images:"
    docker images | grep "$IMAGE_PREFIX" | head -10
    
    echo ""
    echo "Build information:"
    echo "  Version: $VERSION"
    echo "  Git Commit: $GIT_COMMIT"
    echo "  Git Branch: $GIT_BRANCH"
    echo "  Build Date: $BUILD_DATE"
    
    if [ ! -z "$REGISTRY" ]; then
        echo "  Registry: $REGISTRY"
    fi
    
    echo ""
    echo "Image sizes:"
    docker images --format "table {{.Repository}}:{{.Tag}}\t{{.Size}}" | grep "$IMAGE_PREFIX"
}

# Main build function
main() {
    log "Starting Docker build process..."
    
    check_prerequisites
    get_version_info
    
    case "${BUILD_TYPE:-all}" in
        backend)
            build_backend
            ;;
        frontend)
            build_frontend
            ;;
        compose)
            build_with_compose
            ;;
        all|*)
            build_backend
            build_frontend
            ;;
    esac
    
    if [ "$SKIP_TESTS" != "true" ]; then
        test_images
    fi
    
    if [ "$PUSH" = "true" ]; then
        tag_for_registry
        push_to_registry
    fi
    
    if [ "$CLEANUP" = "true" ]; then
        cleanup_images
    fi
    
    build_summary
    
    success "Docker build process completed successfully!"
}

# Handle script arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --help|-h)
            echo "API Subscription Manager Docker Build Script"
            echo ""
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --help, -h          Show this help message"
            echo "  --backend           Build backend image only"
            echo "  --frontend          Build frontend image only"
            echo "  --compose           Build using Docker Compose"
            echo "  --version VERSION   Set image version (default: latest)"
            echo "  --registry URL      Docker registry URL"
            echo "  --push              Push images to registry"
            echo "  --cleanup           Clean up old images"
            echo "  --skip-tests        Skip image testing"
            echo ""
            echo "Environment Variables:"
            echo "  IMAGE_PREFIX        Image name prefix (default: api-subscription-manager)"
            echo "  VERSION             Image version (default: latest)"
            echo "  REGISTRY            Docker registry URL"
            echo ""
            echo "Examples:"
            echo "  $0                                    # Build all images"
            echo "  $0 --backend                          # Build backend only"
            echo "  $0 --version 1.0.0 --push            # Build and push version 1.0.0"
            echo "  $0 --registry registry.example.com    # Build and tag for registry"
            echo ""
            exit 0
            ;;
        --backend)
            BUILD_TYPE="backend"
            shift
            ;;
        --frontend)
            BUILD_TYPE="frontend"
            shift
            ;;
        --compose)
            BUILD_TYPE="compose"
            shift
            ;;
        --version)
            VERSION="$2"
            shift 2
            ;;
        --registry)
            REGISTRY="$2"
            shift 2
            ;;
        --push)
            PUSH="true"
            shift
            ;;
        --cleanup)
            CLEANUP="true"
            shift
            ;;
        --skip-tests)
            SKIP_TESTS="true"
            shift
            ;;
        *)
            error "Unknown option: $1. Use --help for usage information."
            ;;
    esac
done

# Run main function
main