# P016 Incus Management System

A comprehensive container and virtual machine management platform built with Django REST Framework and React.js, designed to provide enterprise-grade Incus/LXD instance management with advanced automation features, real-time monitoring, and comprehensive user management.

## 🚀 Features

### Core Functionality
- **Multi-User Platform**: Secure user authentication with JWT tokens and role-based access control
- **Instance Management**: Complete lifecycle management for Incus/LXD containers and virtual machines
- **User Isolation**: Each user can only access and manage their own instances
- **Real-time Monitoring**: Live resource tracking with CPU, memory, disk, and network metrics
- **Event Logging**: Complete audit trail of all instance operations and user activities
- **Admin Dashboard**: Comprehensive Django admin interface with system analytics

### Advanced Container Management
- **Container & VM Support**: Full support for both containers and virtual machines
- **Resource Management**: Dynamic CPU, memory, and disk allocation with real-time monitoring
- **Network Configuration**: Advanced networking with IPv4/IPv6 support, MAC address tracking
- **Image Management**: Comprehensive image handling with fingerprint tracking and distribution support
- **Status Monitoring**: Real-time instance status with automated health checks
- **Backup & Snapshots**: Automated backup management and snapshot tracking

### 🔧 Container Automation Features
- **Package Installation**: Automated package management across multiple Linux distributions
  - Support for apt, yum, dnf, apk, pacman, zypper
  - Bulk package installation with progress tracking
  - Real-time installation logs and error reporting
- **Command Execution**: Secure remote command execution with full output capture
  - Custom command execution with environment variable support
  - Working directory specification and timeout configuration
  - Command history and preset management
- **File Management**: Advanced file operations within containers
- **Configuration Management**: Automated configuration deployment and management

### 📊 Monitoring & Alerts
- **Real-time Notifications**: WebSocket-based notification system
- **Custom Alert Rules**: Configurable alerting with multiple notification channels
- **Resource Alerts**: CPU, memory, and disk usage thresholds
- **System Monitoring**: Comprehensive system health monitoring
- **Multi-channel Delivery**: Browser notifications, email alerts, and webhook integrations

## 🏗️ Architecture & Technology Stack

### 🐳 Containerized Architecture
- **Deployment**: Fully containerized with Docker and Docker Compose
- **Self-Contained**: Incus pre-installed in containers - no host dependencies
- **One-Click Setup**: Complete system deployment with single command
- **Persistent Storage**: Docker volumes for data persistence
- **Network Isolation**: Secure container networking with proper port mapping

### Backend (Django REST Framework)
- **Framework**: Django 4.x with Django REST Framework
- **Database**: SQLite (development) with PostgreSQL support
- **Authentication**: JWT tokens with django-rest-framework-simplejwt
- **API Documentation**: Swagger/OpenAPI with drf-yasg
- **Incus Integration**: pylxd for direct Incus/LXD API communication
- **Real-time Features**: Django Channels with WebSocket support
- **Logging**: Structured logging with fluent-logger integration
- **Container Runtime**: Incus daemon running inside Docker container

### Frontend (React.js)
- **Framework**: React 18 with modern hooks and functional components
- **Build Tool**: Vite for fast development and optimized builds
- **State Management**: Redux Toolkit with Zustand for local state
- **UI Framework**: React Bootstrap with custom styling
- **Routing**: React Router DOM for SPA navigation
- **Authentication**: JWT handling with automatic token refresh
- **Real-time**: WebSocket integration for live updates
- **Testing**: Vitest with React Testing Library

### DevOps & Deployment
- **Containerization**: Docker with docker-compose for local development
- **Development**: Hot reloading for both frontend and backend
- **Production**: Nginx reverse proxy with Gunicorn for Django
- **Monitoring**: Integrated logging with Fluentd support
- **Security**: CORS configuration and security headers

## 📊 Database Structure

### Core Models

#### 1. Instance Model
Complete instance information storage with user isolation:

```python
class Instance(models.Model):
    # Identification & Ownership
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    
    # Status & Configuration
    status = models.CharField(max_length=20, choices=STATUS_CHOICES)
    instance_type = models.CharField(max_length=100)  # container/virtual-machine
    architecture = models.CharField(max_length=50)    # x86_64, aarch64
    
    # Resource Allocation
    cpu_count = models.IntegerField(default=1)
    memory_size = models.BigIntegerField(default=0)  # bytes
    disk_size = models.BigIntegerField(default=0)    # bytes
    
    # Image Information
    image_name = models.CharField(max_length=255)
    image_fingerprint = models.CharField(max_length=255)
    image_architecture = models.CharField(max_length=50)
    
    # Network Configuration
    ipv4_addresses = models.JSONField(default=list)
    ipv6_addresses = models.JSONField(default=list)
    mac_addresses = models.JSONField(default=list)
    
    # Metadata & Tracking
    location = models.CharField(max_length=100)
    distribution = models.CharField(max_length=100)  # ubuntu, debian
    release = models.CharField(max_length=100)      # 22.04, 12
    tags = models.JSONField(default=dict)
    config = models.JSONField(default=dict)
    devices = models.JSONField(default=dict)
    
    # Resource Usage Monitoring
    cpu_usage = models.FloatField(default=0.0)
    memory_usage = models.BigIntegerField(default=0)
    disk_usage = models.BigIntegerField(default=0)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_started = models.DateTimeField(blank=True, null=True)
    last_stopped = models.DateTimeField(blank=True, null=True)
```

#### 2. Network & Profile Models
Advanced networking and resource profiling:

```python
class Network(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    type = models.CharField(max_length=50)  # bridge, macvlan, etc.
    config = models.JSONField(default=dict)
    managed = models.BooleanField(default=True)
    
class Profile(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    config = models.JSONField(default=dict)
    devices = models.JSONField(default=dict)
```

#### 3. Event Tracking System
Comprehensive audit logging:

```python
class InstanceEvent(models.Model):
    instance = models.ForeignKey(Instance, on_delete=models.CASCADE)
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    event_type = models.CharField(max_length=50, choices=EVENT_TYPES)
    description = models.TextField()
    metadata = models.JSONField(default=dict)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    EVENT_TYPES = [
        ('created', 'Created'),
        ('started', 'Started'),
        ('stopped', 'Stopped'),
        ('restarted', 'Restarted'),
        ('deleted', 'Deleted'),
        ('package_installed', 'Package Installed'),
        ('command_executed', 'Command Executed'),
        ('config_changed', 'Configuration Changed'),
        ('backup_created', 'Backup Created'),
        ('snapshot_created', 'Snapshot Created'),
        ('error', 'Error'),
    ]
```

#### 4. Resource Usage Tracking
Historical performance monitoring:

```python
class InstanceResourceUsage(models.Model):
    instance = models.ForeignKey(Instance, on_delete=models.CASCADE)
    timestamp = models.DateTimeField(auto_now_add=True)
    cpu_usage = models.FloatField()
    memory_usage = models.BigIntegerField()
    disk_usage = models.BigIntegerField()
    network_in = models.BigIntegerField(default=0)
    network_out = models.BigIntegerField(default=0)
```

## 🔌 API Endpoints

### Authentication & User Management
```
POST /api/auth/register/          # User registration
POST /api/auth/login/             # User login
POST /api/auth/logout/            # User logout
POST /api/auth/refresh/           # Token refresh
GET  /api/auth/user/              # Current user info
```

### Instance Management
```
GET    /api/v1/instances/                    # List user instances
POST   /api/v1/instances/                    # Create instance
GET    /api/v1/instances/{id}/               # Instance details
PUT    /api/v1/instances/{id}/               # Update instance
DELETE /api/v1/instances/{id}/               # Delete instance
GET    /api/v1/instances/my_instances/       # User's instances
GET    /api/v1/instances/search/             # Search instances
```

### Instance Actions & Automation
```
POST /api/v1/instances/{id}/start/              # Start instance
POST /api/v1/instances/{id}/stop/               # Stop instance
POST /api/v1/instances/{id}/restart/            # Restart instance
POST /api/v1/instances/{id}/update_status/      # Refresh status
POST /api/v1/instances/{id}/update_resources/   # Update resource usage
POST /api/v1/instances/{id}/install_packages/   # Install packages
POST /api/v1/instances/{id}/execute_command/    # Execute command
POST /api/v1/instances/{id}/file_upload/        # Upload files
POST /api/v1/instances/{id}/file_download/      # Download files
```

### Monitoring & Analytics
```
GET /api/v1/instance-events/                    # List events
GET /api/v1/instance-events/instance_events/    # Instance-specific events
GET /api/v1/instance-resource-usage/            # Resource usage history
GET /api/v1/instance-resource-usage/recent_usage/  # Recent usage stats
GET /api/v1/system/stats/                       # System statistics
```

### Network & Profile Management
```
GET    /api/v1/networks/          # List networks
POST   /api/v1/networks/          # Create network
GET    /api/v1/profiles/          # List profiles
POST   /api/v1/profiles/          # Create profile
```

## 🛠️ Installation & Setup

> **🆕 New Host Integration Approach**  
> The system now uses Incus installed on the host system instead of containerized Incus for better performance and reliability. See [HOST_INTEGRATION.md](HOST_INTEGRATION.md) for detailed information.

### Quick Start (Recommended)

The management system now integrates with Incus running on your host system for optimal performance and reliability.

#### Prerequisites
- **Incus**: Incus daemon installed and running on host
- **Docker**: Docker and Docker Compose  
- **Permissions**: User in the `incus` group

#### Option 1: Automatic Setup (New Incus Installation)
```bash
# Clone the repository
git clone <repository-url>
cd p016-incus-management

# Set up host Incus (installs Incus if needed)
./setup_host_incus.sh

# Complete setup with configuration
./setup.sh
```

#### Option 2: Quick Start (Existing Incus)
```bash
# If Incus is already installed and configured
./start.sh
```

#### Option 3: Manual Setup (Advanced)
```bash
# Ensure Incus is installed and running
sudo systemctl start incus
sudo usermod -aG incus $USER
newgrp incus  # or log out and back in

# Verify Incus connection
incus info

# Start the management system
./start.sh
```

The setup script will:
- ✅ Check for Incus installation and accessibility
- ✅ Check for Docker installation
- ✅ Create environment configuration
- ✅ Build containers optimized for host Incus
- ✅ Start all services automatically
- ✅ Run database migrations
- ✅ Offer to create admin user
- ✅ Verify Incus integration is working
- ✅ Show you access URLs

#### Access Your Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000  
- **Admin Panel**: http://localhost:8000/admin

#### Management Commands
```bash
# Complete setup (first time)
./setup.sh

# Start the system
./start.sh

# Stop the system
./stop.sh

# Troubleshoot issues
./troubleshoot.sh

# View logs
docker compose logs -f

# Create admin user (anytime)
docker compose exec backend python manage.py createsuperuser

# Access backend shell
docker compose exec backend bash
```

#### Troubleshooting
If you encounter issues:
1. Run `./troubleshoot.sh` for automated diagnostics
2. Check logs with `docker compose logs -f`
3. Reset everything: `docker compose down -v && ./setup.sh`
4. Ensure you're using Linux or WSL2 (required for Incus)

### Traditional Installation (Advanced Users)

> **Note**: The system now requires Incus to be installed on the host system. This provides better performance and reliability than the previous containerized approach.

#### Prerequisites
- **Host Incus**: Incus daemon installed and running on the host
- **Docker**: Docker and docker-compose for the web application
- **Permissions**: User must be in the `incus` group
- **Node.js**: Version 18+ for frontend development (if building from source)
- **Python**: Version 3.10+ for backend development (if building from source)

#### Step-by-Step Installation

1. **Install and Configure Host Incus**
   ```bash
   # Use our setup script (recommended)
   ./setup_host_incus.sh
   
   # OR install manually:
   # For Ubuntu/Debian:
   curl -fsSL https://pkgs.zabbly.com/key.asc | sudo gpg --dearmor -o /etc/apt/keyrings/zabbly.asc
   echo "deb [signed-by=/etc/apt/keyrings/zabbly.asc] https://pkgs.zabbly.com/incus/stable $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/zabbly-incus-stable.list
   sudo apt update && sudo apt install incus
   
   # Initialize Incus
   incus admin init --minimal
   
   # Add user to incus group
   sudo usermod -aG incus $USER
   newgrp incus
   ```

### Quick Start with Docker

1. **Clone the Repository**
   ```bash
   git clone <repository-url>
   cd p016-incus-management
   ```

2. **Environment Setup**
   ```bash
   # Copy environment template
   cp backend/.env.example backend/.env
   # Edit configuration as needed
   ```

3. **Start with Docker Compose**
   ```bash
   # Build and start all services
   docker-compose up --build
   
   # Access the application
   # Frontend: http://localhost:5173
   # Backend API: http://localhost:8000
   # Admin Interface: http://localhost:8000/admin
   ```

### Development Setup

#### Backend Setup
```bash
cd backend

# Create virtual environment
python3 -m venv env
source env/bin/activate

# Install dependencies
pip install -r requirements.txt

# Database setup
python manage.py migrate
python manage.py createsuperuser

# Start development server
python manage.py runserver 0.0.0.0:8000
```

#### Frontend Setup
```bash
cd frontend

# Install dependencies
npm install
# or
yarn install

# Start development server
npm run dev
# or
yarn dev
```

### Environment Configuration

#### Backend Environment Variables
```env
# Django Settings
DEBUG=True
SECRET_KEY=your-secret-key
ALLOWED_HOSTS=localhost,127.0.0.1

# Database (optional - defaults to SQLite)
DATABASE_URL=postgresql://user:password@localhost:5432/incus_mgmt

# Incus Configuration
INCUS_SOCKET_PATH=/var/lib/incus/unix.socket

# Email Configuration (optional)
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@example.com
EMAIL_HOST_PASSWORD=your-app-password

# Logging
LOG_LEVEL=INFO
FLUENTD_HOST=localhost
FLUENTD_PORT=24224
```

### Docker Configuration

The application includes comprehensive Docker support:

#### docker-compose.yml Structure
```yaml
services:
  backend:
    build: ./backend
    ports: ["8000:8000"]
    volumes:
      - ./backend:/app
      - /var/lib/incus/unix.socket:/var/lib/incus/unix.socket
    environment:
      - DJANGO_SETTINGS_MODULE=backend.settings

  frontend:
    build: ./frontend
    ports: ["5173:80"]
    depends_on: [backend]

  # Optional: Add Redis for WebSocket scaling
  redis:
    image: redis:alpine
    ports: ["6379:6379"]
```

## 📖 Usage Guide

### Accessing the Platform

1. **Dashboard Access**
   - Navigate to `/incus` for the main dashboard
   - Use the **"Automation"** tab for container management features
   - Direct access via `/incus/containers` for the dedicated management page

2. **User Registration & Login**
   - Register new accounts through the web interface
   - JWT-based authentication with automatic token refresh
   - Role-based access control for different user levels

### Container Management Features

#### Package Installation 📦
**Supported Package Managers**: apt (Ubuntu/Debian), yum/dnf (RHEL/CentOS/Fedora), apk (Alpine), pacman (Arch), zypper (openSUSE)

**Usage Steps**:
1. Navigate to a running container in the dashboard
2. Click the **Package** icon (📦) in the "Automation" column
3. Select packages from the list or enter custom package names
4. Choose whether to update package lists first
5. Click "Install Packages" and monitor real-time progress
6. View detailed installation logs and error reports

**API Usage**:
```bash
curl -X POST http://localhost:8000/api/v1/instances/{id}/install_packages/ \
  -H "Authorization: Bearer <your-jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "packages": ["nginx", "git", "curl"],
    "update_first": true
  }'
```

#### Command Execution 💻
**Features**: Custom commands, environment variables, working directory specification, timeout configuration

**Usage Steps**:
1. Click the **Command** icon (💻) for any running container
2. Enter your command or select from preset commands
3. Configure working directory and environment variables
4. Set timeout and execution parameters
5. Execute and view detailed results with STDOUT/STDERR capture

**API Usage**:
```bash
curl -X POST http://localhost:8000/api/v1/instances/{id}/execute_command/ \
  -H "Authorization: Bearer <your-jwt-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "command": "ls -la /var/log",
    "working_directory": "/home",
    "environment": {"DEBUG": "1"},
    "timeout": 30
  }'
```

### Monitoring & Alerts

#### Real-time Monitoring
- **Resource Tracking**: Live CPU, memory, and disk usage monitoring
- **Network Monitoring**: Bandwidth usage and connection tracking
- **Status Updates**: Real-time instance status changes via WebSocket

#### Alert Configuration
1. Navigate to **Settings** → **Alert Management**
2. Create custom alert rules with conditions:
   - CPU usage thresholds
   - Memory usage limits
   - Disk space warnings
   - Instance status changes
3. Configure notification channels:
   - Browser notifications
   - Email alerts
   - Webhook integrations

#### Notification Center
- Access via the notification icon in the top navigation
- Filter notifications by type, date, and status
- Bulk actions for managing multiple notifications
- Real-time updates for new alerts and events

### Admin Features

#### Django Admin Interface
Access comprehensive administrative features at `/admin`:

- **User Management**: Create, modify, and manage user accounts
- **Instance Overview**: System-wide instance monitoring and management
- **Event Logging**: Complete audit trail of all system activities
- **Resource Analytics**: Historical usage patterns and system performance
- **System Configuration**: Global settings and feature toggles

#### System Monitoring
- **Dashboard Analytics**: Real-time system statistics and health metrics
- **Performance Monitoring**: Resource usage trends and capacity planning
- **Event Analytics**: User activity patterns and system usage insights
- **Error Tracking**: Comprehensive error logging and debugging information

## 🧪 Testing

### Backend Testing
```bash
cd backend

# Run all tests
python manage.py test

# Run specific test modules
python manage.py test api.tests
python manage.py test userauths.tests

# Test with coverage
coverage run --source='.' manage.py test
coverage report
coverage html
```

### Frontend Testing
```bash
cd frontend

# Run unit tests
npm run test
# or
yarn test

# Run tests with UI
npm run test:ui
# or
yarn test:ui

# Run tests with coverage
npm run test:coverage
# or
yarn test:coverage

# Run linting
npm run lint
# or
yarn lint
```

### Integration Testing
The project includes comprehensive integration tests:

- **API Testing**: Complete endpoint testing with authentication
- **Container Operations**: End-to-end testing of container lifecycle
- **Network Testing**: Multi-network type validation
- **Bulk Operations**: Performance testing for batch operations

### Available Test Scripts
- `test_all_network_types_final.py`: Comprehensive network configuration testing
- `test_api_overview.py`: API endpoint validation
- `test_bulk_creation.py`: Performance testing for bulk instance creation
- `test_instance_creation.py`: Instance lifecycle testing
- `test_macvlan_network.py`: MACVLAN network configuration testing

## 🔒 Security Features

### Authentication & Authorization
- **JWT Tokens**: Secure token-based authentication with automatic refresh
- **User Isolation**: Complete separation of user data and instances
- **Role-Based Access**: Granular permissions for different user types
- **Session Management**: Secure session handling with configurable timeouts

### Data Protection
- **Input Validation**: Comprehensive validation for all API inputs
- **SQL Injection Protection**: Django ORM provides built-in protection
- **XSS Prevention**: React's built-in XSS protection and content sanitization
- **CSRF Protection**: Django's CSRF middleware for form submissions

### System Security
- **Audit Logging**: Complete trail of all user actions and system events
- **Rate Limiting**: API rate limiting to prevent abuse
- **Secure Headers**: Security headers for web application protection
- **HTTPS Support**: SSL/TLS configuration for production deployments

### Container Security
- **User Namespace Isolation**: Containers run with proper user separation
- **Resource Limits**: Enforced CPU, memory, and disk limits
- **Network Isolation**: Secure network segmentation between containers
- **Command Validation**: Secure command execution with input sanitization

## 🚀 Deployment

### Production Deployment

#### Using Docker (Recommended)
```bash
# Production docker-compose
docker-compose -f docker-compose.prod.yml up -d

# With SSL/HTTPS
docker-compose -f docker-compose.prod.yml -f docker-compose.ssl.yml up -d
```

#### Manual Deployment
```bash
# Backend production setup
cd backend
pip install -r requirements.txt
python manage.py collectstatic
python manage.py migrate
gunicorn backend.wsgi:application --bind 0.0.0.0:8000

# Frontend production build
cd frontend
npm run build
# Serve build/ directory with nginx
```

#### Environment Configuration
```env
# Production settings
DEBUG=False
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
DATABASE_URL=postgresql://user:password@db:5432/incus_mgmt

# Security settings
SECURE_SSL_REDIRECT=True
SECURE_HSTS_SECONDS=31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS=True
SECURE_HSTS_PRELOAD=True
```

### Performance Optimization

#### Database Optimization
- **Indexes**: Optimized database indexes for common queries
- **Connection Pooling**: Database connection pooling for high loads
- **Query Optimization**: Efficient queries with select_related and prefetch_related

#### Caching Strategy
- **Redis Caching**: Optional Redis integration for session and data caching
- **Frontend Caching**: Browser caching for static assets
- **API Response Caching**: Cached responses for frequently accessed data

#### Monitoring & Logging
- **Structured Logging**: JSON-formatted logs with Fluentd integration
- **Performance Monitoring**: Application performance monitoring
- **Error Tracking**: Comprehensive error tracking and alerting
- **Resource Monitoring**: System resource usage monitoring

## 📚 Additional Documentation

- **[Usage Guide](USAGE_GUIDE.md)**: Comprehensive user guide with step-by-step instructions
- **[Container Automation](CONTAINER_AUTOMATION.md)**: Detailed automation features documentation
- **[Notification System](NOTIFICATION_SYSTEM.md)**: Complete notification and alerting system guide
- **[API Documentation](http://localhost:8000/swagger/)**: Interactive API documentation (when running)
- **[Admin Guide](http://localhost:8000/admin/)**: Django admin interface documentation

## 🤝 Contributing

We welcome contributions to the Incus Management System! Please follow these guidelines:

### Development Process
1. **Fork the Repository**: Create your own fork of the project
2. **Create Feature Branch**: `git checkout -b feature/amazing-feature`
3. **Make Changes**: Implement your feature or bug fix
4. **Add Tests**: Ensure your changes are properly tested
5. **Commit Changes**: `git commit -m 'Add amazing feature'`
6. **Push to Branch**: `git push origin feature/amazing-feature`
7. **Open Pull Request**: Submit a pull request with detailed description

### Code Standards
- **Backend**: Follow PEP 8 Python style guidelines
- **Frontend**: Use ESLint configuration provided in the project
- **Testing**: Maintain or improve test coverage
- **Documentation**: Update documentation for new features

### Bug Reports & Feature Requests
- Use GitHub Issues for bug reports and feature requests
- Provide detailed information including steps to reproduce
- Include system information and error logs when applicable

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support & Community

- **Issues**: [GitHub Issues](https://github.com/your-repo/issues) for bug reports and feature requests
- **Discussions**: [GitHub Discussions](https://github.com/your-repo/discussions) for community support
- **Documentation**: Comprehensive documentation available in the project repository
- **Email**: Contact the development team for enterprise support

---

**Built with ❤️ by the Incus Management Team**

*Empowering container management with enterprise-grade features and user-friendly interfaces.*
