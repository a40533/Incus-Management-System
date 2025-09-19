#!/bin/bash

# Complete Setup Script for Incus Management System
# This script provides a complete setup including initial configuration

set -e

echo "🚀 Complete Setup for Incus Management System"
echo "=============================================="

# Check if Incus is installed and running on the host
if ! command -v incus &> /dev/null; then
    echo "❌ Incus is not installed on the host system. Please install Incus first:"
    echo "   https://linuxcontainers.org/incus/docs/main/installing/"
    exit 1
fi

# Check if Incus daemon is running
if ! incus info &> /dev/null; then
    echo "❌ Incus daemon is not running or not accessible. Please ensure:"
    echo "   1. Incus daemon is running (sudo systemctl start incus)"
    echo "   2. Your user is in the incus group (sudo usermod -aG incus \$USER)"
    echo "   3. Log out and back in to apply group changes"
    exit 1
fi

echo "✅ Incus is installed and accessible"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first:"
    echo "   https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is available
if ! docker compose version &> /dev/null && ! docker-compose --version &> /dev/null; then
    echo "❌ Docker Compose is not available. Please install Docker Compose:"
    echo "   https://docs.docker.com/compose/install/"
    exit 1
fi

# Determine which Docker Compose command to use
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    DOCKER_COMPOSE="docker-compose"
fi

echo "✅ Docker and Docker Compose are available"

# Check if we're in the correct directory
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

# Create environment file if it doesn't exist
if [ ! -f "backend/.env" ]; then
    echo "📝 Creating environment configuration..."
    cat > backend/.env << EOF
# Django Settings
SECRET_KEY=your-secret-key-here-change-in-production
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,0.0.0.0

# Database Settings (using SQLite for simplicity)
DATABASE_URL=sqlite:///db.sqlite3

# CORS Settings
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# Incus Settings
INCUS_SOCKET_PATH=/var/lib/incus/unix.socket
EOF
    echo "✅ Environment file created at backend/.env"
fi

echo "📦 Building and starting containers..."
echo "This may take several minutes on first run as we build containers with Incus..."

# Stop any existing containers
echo "🛑 Stopping any existing containers..."
$DOCKER_COMPOSE down --remove-orphans

# Get the host incus group ID and export for Docker build
echo "🔧 Detecting host Incus group ID..."
INCUS_GID=$(getent group incus | cut -d: -f3)
if [ -z "$INCUS_GID" ]; then
    echo "⚠️  Warning: Could not detect incus group ID, using default 998"
    INCUS_GID=998
else
    echo "   Found incus group with GID: $INCUS_GID"
fi
export INCUS_GID

# Build and start the services
echo "🔨 Building containers (this may take 5-10 minutes)..."
$DOCKER_COMPOSE build --no-cache

echo "🚀 Starting services..."
$DOCKER_COMPOSE up -d

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 15

# Check if backend is responding
echo "🔍 Checking backend health..."
for i in {1..60}; do
    if curl -f http://localhost:8000/admin/ &> /dev/null; then
        echo "✅ Backend is running!"
        break
    fi
    if [ $i -eq 60 ]; then
        echo "❌ Backend failed to start. Checking logs..."
        $DOCKER_COMPOSE logs backend
        exit 1
    fi
    echo "   Attempt $i/60: Backend not ready yet..."
    sleep 5
done

# Run database migrations
echo "🔄 Running database migrations..."
$DOCKER_COMPOSE exec -T backend python3 manage.py migrate

# Check if frontend is responding
echo "🔍 Checking frontend health..."
for i in {1..30}; do
    if curl -f http://localhost:5173/ &> /dev/null; then
        echo "✅ Frontend is running!"
        break
    fi
    if [ $i -eq 30 ]; then
        echo "❌ Frontend failed to start. Check logs with: $DOCKER_COMPOSE logs frontend"
        exit 1
    fi
    sleep 2
done

# Prompt for superuser creation
echo ""
echo "👤 Create Admin User"
echo "==================="
echo "Would you like to create an admin user now? (y/N)"
read -r create_user

if [[ $create_user =~ ^[Yy]$ ]]; then
    echo "Creating superuser..."
    $DOCKER_COMPOSE exec backend python3 manage.py createsuperuser
fi

echo ""
echo "🎉 Incus Management System Setup Complete!"
echo "=========================================="
echo ""
echo "📱 Access the application:"
echo "   Frontend:     http://localhost:5173"
echo "   Backend API:  http://localhost:8000"
echo "   Admin Panel:  http://localhost:8000/admin"
echo ""
echo "📋 Useful commands:"
echo "   View logs:           $DOCKER_COMPOSE logs -f"
echo "   Stop system:         ./stop.sh"
echo "   Restart:             $DOCKER_COMPOSE restart"
echo "   Access backend:      $DOCKER_COMPOSE exec backend bash"
echo "   Database shell:      $DOCKER_COMPOSE exec backend python3 manage.py shell"
echo ""
echo "📚 Next Steps:"
echo "   1. Open http://localhost:5173 in your browser"
echo "   2. Register a new user account or login with admin credentials"
echo "   3. Start managing Incus containers!"
echo ""
echo "✨ Happy container management!"
