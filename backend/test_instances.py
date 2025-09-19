#!/usr/bin/env python3
"""
Test script for the Instance database models.
This script demonstrates how to create, query, and manage instances.
"""

import os
import sys
import django
from datetime import datetime, timedelta

# Add the backend directory to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Set up Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from api.models import Instance, InstanceEvent, InstanceResourceUsage
from userauths.models import User

def test_instance_creation():
    """Test creating instances and related data"""
    print("=== Testing Instance Creation ===")
    
    # Get or create a test user
    user, created = User.objects.get_or_create(
        email='test@example.com',
        defaults={
            'username': 'testuser',
            'full_name': 'Test User',
            'is_staff': False
        }
    )
    
    if created:
        print(f"Created test user: {user.email}")
    else:
        print(f"Using existing user: {user.email}")
    
    # Create a test instance
    instance = Instance.objects.create(
        name='test-ubuntu-container',
        description='Test Ubuntu 22.04 container',
        user=user,
        status='stopped',
        instance_type='container',
        architecture='x86_64',
        cpu_count=2,
        memory_size=2 * 1024 * 1024 * 1024,  # 2GB
        disk_size=10 * 1024 * 1024 * 1024,   # 10GB
        image_name='ubuntu:22.04',
        image_fingerprint='abc123',
        image_architecture='x86_64',
        ipv4_addresses=['192.168.1.100'],
        ipv6_addresses=['2001:db8::100'],
        mac_addresses=['00:11:22:33:44:55'],
        location='local',
        distribution='ubuntu',
        release='22.04',
        tags={'environment': 'test', 'purpose': 'demo'},
        config={'security.nesting': 'true'},
        devices={'eth0': {'type': 'nic', 'nictype': 'bridged'}},
        notes='This is a test instance for demonstration purposes'
    )
    
    print(f"Created instance: {instance.name}")
    print(f"  Status: {instance.status}")
    print(f"  Memory: {instance.get_memory_size_mb()} MB")
    print(f"  Disk: {instance.get_disk_size_gb()} GB")
    print(f"  User: {instance.user.email}")
    
    return instance, user

def test_instance_events(instance, user):
    """Test creating instance events"""
    print("\n=== Testing Instance Events ===")
    
    # Create various events
    events_data = [
        ('created', 'Instance created for testing'),
        ('started', 'Instance started successfully'),
        ('config_changed', 'Updated memory allocation'),
        ('stopped', 'Instance stopped for maintenance')
    ]
    
    for event_type, description in events_data:
        event = InstanceEvent.objects.create(
            instance=instance,
            user=user,
            event_type=event_type,
            description=description,
            metadata={
                'action': event_type,
                'timestamp': datetime.now().isoformat(),
                'test': True
            }
        )
        print(f"Created event: {event.event_type} - {event.description}")
    
    # Query events
    all_events = InstanceEvent.objects.filter(instance=instance).order_by('timestamp')
    print(f"\nTotal events for instance: {all_events.count()}")
    
    return all_events

def test_resource_usage(instance):
    """Test creating resource usage records"""
    print("\n=== Testing Resource Usage ===")
    
    # Create resource usage records for the last 24 hours
    base_time = datetime.now() - timedelta(hours=24)
    
    for i in range(24):
        timestamp = base_time + timedelta(hours=i)
        usage = InstanceResourceUsage.objects.create(
            instance=instance,
            timestamp=timestamp,
            cpu_usage=20.0 + (i % 10),  # Varying CPU usage
            memory_usage=1.5 * 1024 * 1024 * 1024 + (i * 100 * 1024 * 1024),  # Varying memory
            disk_usage=5 * 1024 * 1024 * 1024 + (i * 50 * 1024 * 1024),       # Varying disk
            network_in=i * 1024 * 1024,    # 1MB per hour
            network_out=i * 512 * 1024     # 512KB per hour
        )
        print(f"Created usage record for {timestamp.strftime('%H:%M')}: CPU={usage.cpu_usage}%, Memory={usage.get_memory_usage_mb():.1f}MB")
    
    # Query recent usage
    recent_usage = InstanceResourceUsage.objects.filter(
        instance=instance,
        timestamp__gte=datetime.now() - timedelta(hours=6)
    ).order_by('-timestamp')
    
    print(f"\nRecent usage records (last 6 hours): {recent_usage.count()}")
    
    return recent_usage

def test_queries(instance, user):
    """Test various database queries"""
    print("\n=== Testing Database Queries ===")
    
    # Get user's instances
    user_instances = Instance.objects.filter(user=user)
    print(f"User {user.email} has {user_instances.count()} instances")
    
    # Get running instances
    running_instances = Instance.objects.filter(status='running')
    print(f"Running instances: {running_instances.count()}")
    
    # Get instances by type
    containers = Instance.objects.filter(instance_type='container')
    print(f"Containers: {containers.count()}")
    
    # Get instances by distribution
    ubuntu_instances = Instance.objects.filter(distribution='ubuntu')
    print(f"Ubuntu instances: {ubuntu_instances.count()}")
    
    # Get instances with specific tags
    test_instances = Instance.objects.filter(tags__environment='test')
    print(f"Test environment instances: {test_instances.count()}")
    
    # Get instances created in the last hour
    recent_instances = Instance.objects.filter(
        created_at__gte=datetime.now() - timedelta(hours=1)
    )
    print(f"Instances created in last hour: {recent_instances.count()}")
    
    # Get resource usage for the instance
    total_usage_records = InstanceResourceUsage.objects.filter(instance=instance).count()
    print(f"Total resource usage records for {instance.name}: {total_usage_records}")
    
    # Get average CPU usage
    avg_cpu = InstanceResourceUsage.objects.filter(instance=instance).aggregate(
        avg_cpu=django.db.models.Avg('cpu_usage')
    )['avg_cpu']
    print(f"Average CPU usage: {avg_cpu:.2f}%")

def test_instance_methods(instance):
    """Test instance model methods and properties"""
    print("\n=== Testing Instance Methods ===")
    
    print(f"Instance: {instance.name}")
    print(f"  Is running: {instance.is_running}")
    print(f"  Is stopped: {instance.is_stopped}")
    print(f"  Memory size: {instance.get_memory_size_mb()} MB")
    print(f"  Disk size: {instance.get_disk_size_gb()} GB")
    print(f"  User email: {instance.user_email}")
    print(f"  User full name: {instance.user_full_name}")
    
    # Test status changes
    print(f"\nOriginal status: {instance.status}")
    
    instance.status = 'running'
    instance.last_started = datetime.now()
    instance.save()
    print(f"Updated status: {instance.status}")
    print(f"  Is running: {instance.is_running}")
    print(f"  Is stopped: {instance.is_stopped}")

def cleanup_test_data(instance, user):
    """Clean up test data"""
    print("\n=== Cleaning Up Test Data ===")
    
    # Delete resource usage records
    usage_count = InstanceResourceUsage.objects.filter(instance=instance).delete()[0]
    print(f"Deleted {usage_count} resource usage records")
    
    # Delete events
    events_count = InstanceEvent.objects.filter(instance=instance).delete()[0]
    print(f"Deleted {events_count} events")
    
    # Delete instance
    instance.delete()
    print(f"Deleted instance: {instance.name}")
    
    # Delete test user (only if it was created for testing)
    if user.email == 'test@example.com':
        user.delete()
        print(f"Deleted test user: {user.email}")

def main():
    """Main test function"""
    print("Starting Instance Database Tests...")
    print("=" * 50)
    
    try:
        # Run tests
        instance, user = test_instance_creation()
        events = test_instance_events(instance, user)
        usage = test_resource_usage(instance)
        test_queries(instance, user)
        test_instance_methods(instance)
        
        print("\n" + "=" * 50)
        print("All tests completed successfully!")
        print("=" * 50)
        
        # Clean up
        cleanup_test_data(instance, user)
        
    except Exception as e:
        print(f"\nError during testing: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    return 0

if __name__ == '__main__':
    exit(main())
