#!/bin/bash

# Docker Build Script for API Subscription Manager
# This script builds Docker images for both frontend and backend

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
IMAGE_PREFIX="api-subscription-manager"
VERSION=${1:-latest}
BUILD_TARGET=${2:-production}

echo -e "${BLUE}🐳 Building Docker images for API Subscription Manager${NC}"
echo -e "${BLUE}Version: ${VERSION}${NC}"
echo -e "${BLUE}Target: ${BUILD_TARGET}${NC}"
echo ""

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

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

print_status "Docker is running"

# Create build directory if it doesn't exist
mkdir -p build-logs

# Build backend image
echo -e "${BLUE}🔨 Building backend image...${NC}"
if docker build \
    --target ${BUILD_TARGET} \
    --tag ${IMAGE_PREFIX}-backend:${VERSION} \
    --tag ${IMAGE_PREFIX}-backend:latest \
    --file backend/Dockerfile \
    backend/ > build-logs/backend-build.log 2>&1; then
    print_status "Backend image built successfully"
else
    print_error "Backend build failed. Check build-logs/backend-build.log for details."
    exit 1
fi

# Build frontend image
echo -e "${BLUE}🔨 Building frontend image...${NC}"
if docker build \
    --target ${BUILD_TARGET} \
    --tag ${IMAGE_PREFIX}-frontend:${VERSION} \
    --tag ${IMAGE_PREFIX}-frontend:latest \
    --build-arg NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://localhost:5000} \
    --file frontend/Dockerfile \
    frontend/ > build-logs/frontend-build.log 2>&1; then
    print_status "Frontend image built successfully"
else
    print_error "Frontend build failed. Check build-logs/frontend-build.log for details."
    exit 1
fi

# Display image information
echo ""
echo -e "${BLUE}📊 Built Images:${NC}"
docker images | grep ${IMAGE_PREFIX} | head -4

# Calculate total size
TOTAL_SIZE=$(docker images --format "table {{.Repository}}\t{{.Size}}" | grep ${IMAGE_PREFIX} | awk '{sum += $2} END {print sum}')

echo ""
print_status "Build completed successfully!"
echo -e "${GREEN}📦 Images tagged with version: ${VERSION}${NC}"
echo -e "${GREEN}🏷️  Images also tagged as: latest${NC}"

# Optional: Run security scan if trivy is available
if command -v trivy &> /dev/null; then
    echo ""
    echo -e "${BLUE}🔍 Running security scan...${NC}"
    
    echo "Scanning backend image..."
    trivy image --exit-code 0 --severity HIGH,CRITICAL ${IMAGE_PREFIX}-backend:${VERSION}
    
    echo "Scanning frontend image..."
    trivy image --exit-code 0 --severity HIGH,CRITICAL ${IMAGE_PREFIX}-frontend:${VERSION}
    
    print_status "Security scan completed"
else
    print_warning "Trivy not found. Skipping security scan. Install trivy for security scanning."
fi

# Optional: Push to registry if DOCKER_REGISTRY is set
if [ ! -z "$DOCKER_REGISTRY" ]; then
    echo ""
    echo -e "${BLUE}📤 Pushing images to registry: ${DOCKER_REGISTRY}${NC}"
    
    # Tag for registry
    docker tag ${IMAGE_PREFIX}-backend:${VERSION} ${DOCKER_REGISTRY}/${IMAGE_PREFIX}-backend:${VERSION}
    docker tag ${IMAGE_PREFIX}-frontend:${VERSION} ${DOCKER_REGISTRY}/${IMAGE_PREFIX}-frontend:${VERSION}
    
    # Push images
    docker push ${DOCKER_REGISTRY}/${IMAGE_PREFIX}-backend:${VERSION}
    docker push ${DOCKER_REGISTRY}/${IMAGE_PREFIX}-frontend:${VERSION}
    
    print_status "Images pushed to registry"
fi

echo ""
echo -e "${GREEN}🎉 Build process completed successfully!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. Run 'docker-compose up' for development"
echo "2. Run 'docker-compose -f docker-compose.prod.yml up' for production"
echo "3. Check application health at http://localhost/health"
echo ""