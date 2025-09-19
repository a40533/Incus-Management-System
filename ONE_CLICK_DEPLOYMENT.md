# One-Click Incus Management System

## 🎯 Solution Overview

This is a **complete containerized solution** for Incus container management that requires **NO host Incus installation**. Everything runs inside Docker containers for maximum portability and ease of deployment.

## 🚀 Key Features

### ✅ True One-Click Deployment
- **No prerequisites** except Docker
- **Self-contained** - Incus runs inside the backend container
- **Automated setup** with intelligent initialization
- **Cross-platform** - works on Linux, macOS (Docker Desktop), and Windows WSL2

### ✅ Complete Package
- **Frontend**: React.js web interface
- **Backend**: Django REST API with Incus integration
- **Container Runtime**: Incus daemon in privileged container
- **Database**: SQLite with persistent storage
- **Networking**: Secure container networking

### ✅ Developer-Friendly
- **Live reloading** for development
- **Persistent data** across container restarts
- **Comprehensive logging** and debugging tools
- **Easy troubleshooting** with diagnostic scripts

## 📁 Script Overview

| Script | Purpose | Usage |
|--------|---------|--------|
| `setup.sh` | Complete first-time setup | `./setup.sh` |
| `start.sh` | Start existing system | `./start.sh` |
| `stop.sh` | Stop the system | `./stop.sh` |
| `info.sh` | Show system information | `./info.sh` |
| `troubleshoot.sh` | Diagnose issues | `./troubleshoot.sh` |

## 🏗️ Architecture

```
┌─────────────────────┐    ┌─────────────────────┐
│   Frontend          │    │   Backend           │
│   (React + Nginx)   │    │   (Django + Incus)  │
│   Port: 5173        │◄──►│   Port: 8000        │
└─────────────────────┘    └─────────────────────┘
                                      │
                           ┌─────────────────────┐
                           │   Incus Daemon      │
                           │   (Inside Container)│
                           │   Unix Socket       │
                           └─────────────────────┘
```

## 💾 Data Persistence

- **incus_data**: Stores Incus containers, images, and configuration
- **incus_logs**: Stores Incus daemon logs
- **backend/db.sqlite3**: Application database (mounted from host)

## 🔒 Security Features

- **Privileged containers** only where necessary (backend)
- **Capability restrictions** with specific privileges
- **Network isolation** between services
- **Non-root user** for application processes
- **Secure authentication** with JWT tokens

## 🚨 System Requirements

### Minimum Requirements
- **OS**: Linux, macOS with Docker Desktop, or Windows with WSL2
- **Docker**: Version 20.10+ with Docker Compose
- **RAM**: 2GB minimum, 4GB recommended
- **Disk**: 10GB free space for containers and data
- **CPU**: x64 architecture

### Optimal Requirements
- **OS**: Ubuntu 20.04+ or similar modern Linux distribution
- **RAM**: 8GB for running multiple Incus instances
- **Disk**: 50GB+ for container storage
- **Network**: Unrestricted internet access for image downloads

## 🔧 Advanced Configuration

### Environment Variables
Edit `backend/.env` for custom configuration:
- `DEBUG`: Enable/disable debug mode
- `ALLOWED_HOSTS`: Configure allowed hostnames
- `SECRET_KEY`: Django secret key (change in production)

### Docker Compose Overrides
Create `docker-compose.override.yml` for custom settings:
```yaml
version: '3.8'
services:
  backend:
    environment:
      - CUSTOM_VAR=value
    ports:
      - "8001:8000"  # Custom port mapping
```

## 🎯 Use Cases

1. **Development Environment**: Test Incus applications without host installation
2. **CI/CD Pipelines**: Automated testing of container management features
3. **Education**: Learn container orchestration without complex setup
4. **Proof of Concept**: Demonstrate Incus capabilities quickly
5. **Production Deployment**: Self-contained deployment for cloud environments

## 📈 Performance Considerations

- **Container-in-Container**: Some performance overhead due to nested containerization
- **Resource Allocation**: Ensure adequate CPU and memory for nested containers
- **Storage Performance**: Use SSD storage for optimal Incus performance
- **Network**: Default bridge networking should be sufficient for most use cases

## 🆘 Common Issues and Solutions

### Issue: Backend fails to start
```bash
./troubleshoot.sh  # Run diagnostics
docker compose logs backend  # Check logs
```

### Issue: Incus daemon not starting
- Ensure you're running on Linux or WSL2
- Check that Docker has privileged container support
- Verify cgroup v2 is available: `ls /sys/fs/cgroup/cgroup.controllers`

### Issue: Permission denied errors
```bash
docker compose down -v  # Reset volumes
sudo docker system prune -f  # Clean Docker
./setup.sh  # Rebuild everything
```

## 🔄 Updates and Maintenance

### Update the application:
```bash
git pull  # Get latest code
docker compose build --no-cache  # Rebuild containers
docker compose up -d  # Restart services
```

### Backup data:
```bash
docker compose exec backend tar -czf /tmp/backup.tar.gz /var/lib/incus
docker compose cp backend:/tmp/backup.tar.gz ./incus-backup.tar.gz
```

### Restore data:
```bash
docker compose cp ./incus-backup.tar.gz backend:/tmp/
docker compose exec backend tar -xzf /tmp/backup.tar.gz -C /
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Test with `./setup.sh`
4. Submit a pull request

## 📝 License

[Add your license information here]

---

**Ready to get started?** Run `./setup.sh` and you'll have a complete Incus management system running in minutes!
