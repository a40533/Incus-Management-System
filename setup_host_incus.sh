#!/bin/bash

# Host Incus Setup Script for Incus Management System
# This script helps configure the host system for optimal integration

set -e

echo "🔧 Host Incus Setup for Management System"
echo "=========================================="

# Check if running as root
if [ "$EUID" -eq 0 ]; then
    echo "⚠️  Warning: Running as root. Some steps may need to be repeated for regular users."
fi

# Check if Incus is installed
if ! command -v incus &> /dev/null; then
    echo "❌ Incus is not installed. Installing Incus..."
    
    # Detect distribution
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        
        case "$ID" in
            ubuntu|debian)
                echo "📦 Installing Incus on $PRETTY_NAME..."
                
                # Add Zabbly repository
                sudo mkdir -p /etc/apt/keyrings/
                sudo curl -fsSL https://pkgs.zabbly.com/key.asc -o /etc/apt/keyrings/zabbly.asc
                
                cat > /tmp/zabbly-incus-stable.sources << EOF
Enabled: yes
Types: deb
URIs: https://pkgs.zabbly.com/incus/stable
Suites: $VERSION_CODENAME
Components: main
Architectures: amd64
Signed-By: /etc/apt/keyrings/zabbly.asc
EOF
                sudo mv /tmp/zabbly-incus-stable.sources /etc/apt/sources.list.d/
                
                sudo apt-get update
                sudo apt-get install -y incus
                ;;
            *)
                echo "❌ Unsupported distribution. Please install Incus manually:"
                echo "   https://linuxcontainers.org/incus/docs/main/installing/"
                exit 1
                ;;
        esac
    else
        echo "❌ Cannot detect distribution. Please install Incus manually:"
        echo "   https://linuxcontainers.org/incus/docs/main/installing/"
        exit 1
    fi
fi

echo "✅ Incus is installed"

# Check if Incus service is enabled and running
if ! systemctl is-enabled incus >/dev/null 2>&1; then
    echo "🔧 Enabling Incus service..."
    sudo systemctl enable incus
fi

if ! systemctl is-active incus >/dev/null 2>&1; then
    echo "🚀 Starting Incus service..."
    sudo systemctl start incus
fi

echo "✅ Incus service is running"

# Add current user to incus group if not already member
if ! groups "$USER" | grep -q incus; then
    echo "👤 Adding user $USER to incus group..."
    sudo usermod -aG incus "$USER"
    echo "⚠️  Important: You need to log out and back in for group changes to take effect!"
    echo "   Or run: newgrp incus"
fi

# Check if Incus is initialized
if ! incus info >/dev/null 2>&1; then
    echo "🔧 Initializing Incus..."
    echo "   Note: This will use default settings. You can reconfigure later with 'incus admin init'"
    
    # Initialize with minimal configuration
    incus admin init --minimal
    
    echo "✅ Incus initialized with minimal configuration"
else
    echo "✅ Incus is already initialized"
fi

# Display current configuration
echo ""
echo "📊 Current Incus Status:"
echo "========================"
incus info

echo ""
echo "🐳 Storage Pools:"
incus storage list

echo ""
echo "🌐 Networks:"
incus network list

echo ""
echo "🔧 Next Steps:"
echo "=============="
echo "1. If you added your user to the incus group, log out and back in"
echo "2. Run './start.sh' to start the management system"
echo "3. Access the web interface at http://localhost:5173"
echo ""
echo "✅ Host Incus setup complete!"
