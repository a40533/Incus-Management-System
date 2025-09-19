#!/bin/bash

# One-click Incus Management System Stop Script

set -e

echo "🛑 Stopping Incus Management System"
echo "==================================="

# Check if we're in the correct directory
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

# Determine which Docker Compose command to use
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo "🔄 Stopping containers..."
$DOCKER_COMPOSE down

echo "🧹 Cleaning up..."
# Remove any dangling containers
docker container prune -f

echo ""
echo "✅ Incus Management System stopped successfully!"
echo ""
echo "📋 To start again, run: ./start.sh"
echo "🗑️  To completely remove (including data): $DOCKER_COMPOSE down -v"
