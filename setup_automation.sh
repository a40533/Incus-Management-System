#!/bin/bash

# Container Automation Setup Script
# This script installs the required dependencies for the new container automation features

echo "🚀 Setting up Container Automation Features..."
echo "================================================="

# Check if we're in the correct directory
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

echo "📦 Installing backend dependencies..."
cd backend

# Activate virtual environment if it exists
if [ -d "env" ]; then
    echo "   Activating virtual environment..."
    source env/bin/activate
fi

# Install new Python packages
echo "   Installing Django Channels and Redis support..."
pip install channels channels-redis

echo "✅ Backend dependencies installed successfully!"

echo ""
echo "🔧 Installing frontend dependencies..."
cd ../frontend

# Check if node_modules exists, if not, install all dependencies
if [ ! -d "node_modules" ]; then
    echo "   Installing all frontend dependencies..."
    npm install
else
    echo "   Frontend dependencies already installed"
fi

echo "✅ Frontend dependencies ready!"

echo ""
echo "🔄 Running database migrations..."
cd ../backend

# Run migrations for any new models
python manage.py makemigrations
python manage.py migrate

echo "✅ Database migrations completed!"

echo ""
echo "🎉 Setup Complete!"
echo "================================================="
echo ""
echo "New Features Available:"
echo "• 📦 Package Installation: Install packages on running containers"
echo "• 💻 Command Execution: Execute commands with full output capture"
echo "• 🖥️  Web Terminal: Interactive terminal access via WebSocket"
echo ""
echo "To start the development servers:"
echo "• Backend: cd backend && python manage.py runserver"
echo "• Frontend: cd frontend && npm run dev"
echo ""
echo "🔍 Testing the Features:"
echo "1. Start a container from the Container Management page"
echo "2. Use the 'Packages' button to install software"
echo "3. Use the 'Command' button to execute system commands"
echo "4. Use the 'Terminal' button for interactive shell access"
echo ""
echo "📊 Monitoring:"
echo "• Check instance events in the API for automation logs"
echo "• Monitor container resource usage during operations"
echo "• Use Django admin panel for advanced instance management"
