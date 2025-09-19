#!/bin/bash

# Verification Script for Host Incus Integration
# This script verifies that the system is properly configured to work with host Incus

set -e

echo "🔍 Verifying Incus Management System Host Integration"
echo "==================================================="

ERROR_COUNT=0

# Function to report errors
report_error() {
    echo "❌ $1"
    ERROR_COUNT=$((ERROR_COUNT + 1))
}

report_success() {
    echo "✅ $1"
}

report_warning() {
    echo "⚠️  $1"
}

# Check if Incus is installed
echo ""
echo "1. Checking Incus Installation..."
if command -v incus &> /dev/null; then
    INCUS_VERSION=$(incus version 2>/dev/null | head -1 || echo "unknown")
    report_success "Incus is installed (version: $INCUS_VERSION)"
else
    report_error "Incus is not installed"
fi

# Check if Incus daemon is running
echo ""
echo "2. Checking Incus Daemon Status..."
if systemctl is-active incus >/dev/null 2>&1; then
    report_success "Incus daemon is running"
else
    if systemctl is-enabled incus >/dev/null 2>&1; then
        report_warning "Incus daemon is installed but not running"
        echo "   Run: sudo systemctl start incus"
    else
        report_error "Incus daemon is not installed or enabled"
    fi
fi

# Check if user can connect to Incus
echo ""
echo "3. Checking Incus Connectivity..."
if incus info >/dev/null 2>&1; then
    report_success "Can connect to Incus daemon"
    
    # Show brief Incus info
    echo "   Incus Server Info:"
    incus info | head -5 | sed 's/^/   /'
else
    report_error "Cannot connect to Incus daemon"
    echo "   Possible solutions:"
    echo "   - Add user to incus group: sudo usermod -aG incus \$USER"
    echo "   - Log out and back in, or run: newgrp incus"
    echo "   - Initialize Incus: incus admin init --minimal"
fi

# Check if user is in incus group
echo ""
echo "4. Checking User Permissions..."
if groups "$USER" | grep -q incus; then
    report_success "User $USER is in incus group"
else
    report_error "User $USER is not in incus group"
    echo "   Run: sudo usermod -aG incus \$USER"
    echo "   Then log out and back in"
fi

# Check if Incus socket exists and is accessible
echo ""
echo "5. Checking Incus Socket..."
if [ -S "/var/lib/incus/unix.socket" ]; then
    report_success "Incus socket exists at /var/lib/incus/unix.socket"
    
    # Check socket permissions
    SOCKET_PERMS=$(ls -la /var/lib/incus/unix.socket 2>/dev/null | awk '{print $1}')
    echo "   Socket permissions: $SOCKET_PERMS"
else
    report_error "Incus socket not found at /var/lib/incus/unix.socket"
fi

# Check Docker
echo ""
echo "6. Checking Docker..."
if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version 2>/dev/null || echo "unknown")
    report_success "Docker is installed ($DOCKER_VERSION)"
    
    # Check if Docker is running
    if docker info >/dev/null 2>&1; then
        report_success "Docker daemon is running"
    else
        report_error "Docker daemon is not running"
    fi
else
    report_error "Docker is not installed"
fi

# Check Docker Compose
echo ""
echo "7. Checking Docker Compose..."
if docker compose version >/dev/null 2>&1; then
    COMPOSE_VERSION=$(docker compose version --short 2>/dev/null || echo "unknown")
    report_success "Docker Compose is available (version: $COMPOSE_VERSION)"
elif docker-compose --version >/dev/null 2>&1; then
    COMPOSE_VERSION=$(docker-compose --version 2>/dev/null | cut -d' ' -f3 | cut -d',' -f1 || echo "unknown")
    report_success "Docker Compose is available (legacy version: $COMPOSE_VERSION)"
else
    report_error "Docker Compose is not available"
fi

# Check if project files exist
echo ""
echo "8. Checking Project Files..."
if [ -f "docker-compose.yml" ]; then
    report_success "docker-compose.yml found"
else
    report_error "docker-compose.yml not found - run from project root"
fi

if [ -f "backend/dockerfile" ]; then
    report_success "Backend Dockerfile found"
else
    report_error "Backend Dockerfile not found"
fi

if [ -f "frontend/dockerfile" ]; then
    report_success "Frontend Dockerfile found"
else
    report_error "Frontend Dockerfile not found"
fi

# Test Incus operations if possible
echo ""
echo "9. Testing Basic Incus Operations..."
if incus info >/dev/null 2>&1; then
    # Test listing
    if incus list >/dev/null 2>&1; then
        INSTANCE_COUNT=$(incus list --format=csv | wc -l)
        report_success "Can list instances ($INSTANCE_COUNT instances found)"
    else
        report_warning "Can connect but cannot list instances"
    fi
    
    # Test storage pools
    if incus storage list >/dev/null 2>&1; then
        POOL_COUNT=$(incus storage list --format=csv | wc -l)
        report_success "Can list storage pools ($POOL_COUNT pools found)"
    else
        report_warning "Can connect but cannot list storage pools"
    fi
    
    # Test networks
    if incus network list >/dev/null 2>&1; then
        NETWORK_COUNT=$(incus network list --format=csv | wc -l)
        report_success "Can list networks ($NETWORK_COUNT networks found)"
    else
        report_warning "Can connect but cannot list networks"
    fi
else
    report_error "Cannot test Incus operations - connection failed"
fi

# Summary
echo ""
echo "📊 Verification Summary"
echo "======================"
if [ $ERROR_COUNT -eq 0 ]; then
    echo "🎉 All checks passed! The system is ready to use."
    echo ""
    echo "Next steps:"
    echo "1. Run: ./start.sh"
    echo "2. Access frontend: http://localhost:5173"
    echo "3. Access backend API: http://localhost:8000"
else
    echo "❌ Found $ERROR_COUNT error(s). Please fix the issues above before proceeding."
    echo ""
    echo "Common solutions:"
    echo "1. Install Incus: ./setup_host_incus.sh"
    echo "2. Add user to group: sudo usermod -aG incus \$USER && newgrp incus"
    echo "3. Start Incus: sudo systemctl start incus"
    echo "4. Initialize Incus: incus admin init --minimal"
    
    exit 1
fi
