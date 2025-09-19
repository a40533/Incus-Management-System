#!/bin/bash

# Troubleshooting Script for Incus Management System

echo "🔧 Incus Management System Troubleshooting"
echo "==========================================="

# Determine which Docker Compose command to use
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo ""
echo "📊 System Status"
echo "================"

# Check Docker
if command -v docker &> /dev/null; then
    echo "✅ Docker: $(docker --version)"
else
    echo "❌ Docker: Not installed"
fi

# Check Docker Compose
if $DOCKER_COMPOSE version &> /dev/null; then
    echo "✅ Docker Compose: Available"
else
    echo "❌ Docker Compose: Not available"
fi

echo ""
echo "📦 Container Status"
echo "=================="
$DOCKER_COMPOSE ps

echo ""
echo "🔍 Container Health Checks"
echo "=========================="

# Check backend
echo "Backend (port 8000):"
if curl -f http://localhost:8000/admin/ &> /dev/null; then
    echo "✅ Backend is responding"
else
    echo "❌ Backend is not responding"
fi

# Check frontend
echo "Frontend (port 5173):"
if curl -f http://localhost:5173/ &> /dev/null; then
    echo "✅ Frontend is responding"
else
    echo "❌ Frontend is not responding"
fi

echo ""
echo "📋 Recent Logs (last 20 lines)"
echo "==============================="
echo "Backend logs:"
$DOCKER_COMPOSE logs --tail=20 backend

echo ""
echo "Frontend logs:"
$DOCKER_COMPOSE logs --tail=20 frontend

echo ""
echo "🛠️ Common Solutions"
echo "==================="
echo "1. Restart containers:     $DOCKER_COMPOSE restart"
echo "2. Rebuild containers:     $DOCKER_COMPOSE build --no-cache"
echo "3. Reset everything:       $DOCKER_COMPOSE down -v && ./setup.sh"
echo "4. View full logs:         $DOCKER_COMPOSE logs -f"
echo "5. Access backend shell:   $DOCKER_COMPOSE exec backend bash"
echo ""
echo "💡 If Incus is not working inside the container:"
echo "   - Ensure you're running on Linux or WSL2"
echo "   - Check that Docker has privileged access"
echo "   - Try: docker system prune -f && ./setup.sh"
