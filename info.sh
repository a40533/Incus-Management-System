#!/bin/bash

# System Information Script for Incus Management System

echo "📋 Incus Management System Information"
echo "======================================"

# Determine which Docker Compose command to use
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo ""
echo "🏗️ System Architecture"
echo "======================"
echo "✅ Self-contained Docker deployment"
echo "✅ Incus pre-installed in backend container"
echo "✅ No host Incus installation required"
echo "✅ Persistent data storage with Docker volumes"
echo "✅ Secure container networking"

echo ""
echo "📦 Container Information"
echo "======================="
if [ -f "docker-compose.yml" ]; then
    $DOCKER_COMPOSE ps
else
    echo "❌ docker-compose.yml not found. Are you in the project directory?"
fi

echo ""
echo "🔗 Service URLs"
echo "==============="
echo "Frontend Application: http://localhost:5173"
echo "Backend API:          http://localhost:8000"
echo "Admin Interface:      http://localhost:8000/admin"
echo "API Documentation:    http://localhost:8000/swagger/"

echo ""
echo "📊 Resource Usage"
echo "================="
if command -v docker &> /dev/null; then
    echo "Docker containers:"
    docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}\t{{.NetIO}}" 2>/dev/null | head -5
else
    echo "❌ Docker not available"
fi

echo ""
echo "💾 Volume Information"
echo "===================="
if command -v docker &> /dev/null; then
    echo "Docker volumes:"
    docker volume ls | grep -E "(incus|p016)" 2>/dev/null || echo "No volumes found yet (run ./setup.sh to create)"
else
    echo "❌ Docker not available"
fi

echo ""
echo "🚀 Available Commands"
echo "===================="
echo "./setup.sh          - Complete initial setup"
echo "./start.sh          - Start the system" 
echo "./stop.sh           - Stop the system"
echo "./troubleshoot.sh   - Diagnose issues"
echo "./info.sh           - Show this information"

echo ""
echo "📚 Quick Commands"
echo "================="
echo "View logs:               $DOCKER_COMPOSE logs -f"
echo "Create admin user:       $DOCKER_COMPOSE exec backend python manage.py createsuperuser"
echo "Django shell:            $DOCKER_COMPOSE exec backend python manage.py shell"
echo "Backend shell:           $DOCKER_COMPOSE exec backend bash"
echo "Reset database:          $DOCKER_COMPOSE exec backend python manage.py flush"
echo "Run migrations:          $DOCKER_COMPOSE exec backend python manage.py migrate"

echo ""
echo "🔧 Maintenance Commands"
echo "======================="
echo "Update containers:       $DOCKER_COMPOSE pull && $DOCKER_COMPOSE up -d"
echo "Rebuild from scratch:    $DOCKER_COMPOSE down -v && $DOCKER_COMPOSE build --no-cache"
echo "Clean Docker system:     docker system prune -f"
echo "Backup data:             docker volume inspect p016-incus-management_incus_data"

echo ""
echo "ℹ️  Need help? Run ./troubleshoot.sh or check the logs!"
