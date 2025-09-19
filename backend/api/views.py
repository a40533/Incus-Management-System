from rest_framework import generics, status, viewsets, permissions
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.decorators import api_view, action
from django.shortcuts import render, redirect, get_object_or_404
from django.db import models
from django.db.models.functions import ExtractMonth
from django.core.files.uploadedfile import InMemoryUploadedFile
from .incus_client import get_incus_client
from pylxd.exceptions import LXDAPIException, NotFound
from userauths.models import User, Profile
from api import models as api_models
from api import serializers as api_serializer
from django.db.models import Q
from django.utils import timezone
from .models import Instance, InstanceEvent, InstanceResourceUsage, Network, Profile as IncusProfile
from .serializers import (
    InstanceSerializer, InstanceCreateSerializer, InstanceUpdateSerializer,
    InstanceStatusUpdateSerializer, InstanceResourceUpdateSerializer,
    InstanceSummarySerializer, InstanceEventSerializer, InstanceEventCreateSerializer,
    InstanceResourceUsageSerializer, InstanceResourceUsageCreateSerializer, NetworkCreateSerializer, NetworkSerializer, NetworkSummarySerializer, NetworkUpdateSerializer, ProfileCreateSerializer, ProfileSerializer, ProfileSummarySerializer, ProfileUpdateSerializer
)

import requests
from decimal import Decimal
from datetime import datetime, timedelta
from distutils.util import strtobool
import logging

# Create your views here.


class InstanceViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing instances.
    Provides CRUD operations with user-specific filtering.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = InstanceSerializer
    
    def get_queryset(self):
        """Filter instances by the authenticated user"""
        # Handle schema generation case
        if getattr(self, 'swagger_fake_view', False):
            return Instance.objects.none()
            
        user = self.request.user
        if user.is_staff:
            # Staff can see all instances
            return Instance.objects.all().select_related('user')
        else:
            # Regular users can only see their own instances
            return Instance.objects.filter(user=user).select_related('user')
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action"""
        if self.action == 'create':
            return InstanceCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return InstanceUpdateSerializer
        elif self.action == 'list':
            return InstanceSummarySerializer
        return InstanceSerializer
    
    def perform_create(self, serializer):
        """Set the user when creating an instance and create actual Incus instance"""
        # Save the database record first
        instance = serializer.save(user=self.request.user)
        
        try:
            # Create the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            # Determine image alias, enforce default if missing
            image_alias = instance.image_name or 'ubuntu/jammy'

            # Check if the image exists on the Incus server
            image_found = False
            for img in incus_client.images.all():
                aliases = getattr(img, 'aliases', [])
                if any(a['name'] == image_alias for a in aliases):
                    image_found = True
                    break
            if not image_found:
                raise Exception(f"Image '{image_alias}' not found on Incus server. Please provide a valid image alias.")

            # Prepare Incus instance configuration
            # Get profile and network from request data
            profile = self.request.data.get('profile', 'default')
            network = self.request.data.get('network', '')
            
            incus_config = {
                'name': instance.name,
                'source': {
                    'type': 'image',
                    'alias': image_alias
                },
                'profiles': [profile] if profile else ['default'],
                'config': {
                    'limits.cpu': str(instance.cpu_count),
                    'limits.memory': f"{instance.memory_size // (1024 * 1024)}MB",
                },
                'devices': {
                    'root': {
                        'type': 'disk',
                        'path': '/',
                        'pool': 'default',
                        'size': f"{instance.disk_size // (1024 * 1024 * 1024)}GB"
                    }
                }
            }
            
            # Add network device if specified
            if network:
                incus_config['devices']['eth0'] = {
                    'type': 'nic',
                    'network': network
                }
            
            # Debug: Print the configuration
            print(f"Creating Incus instance with config: {incus_config}")
            print(f"Instance memory_size: {instance.memory_size} bytes = {instance.memory_size // (1024 * 1024)} MB")
            print(f"Instance disk_size: {instance.disk_size} bytes = {instance.disk_size // (1024 * 1024 * 1024)} GB")

            # Create the Incus instance
            try:
                incus_instance = incus_client.instances.create(incus_config, wait=True)
                print(f"Successfully created Incus instance: {incus_instance.name}")
            except Exception as create_error:
                print(f"Error creating instance: {create_error}")
                # Try without custom disk configuration if it fails
                print("Retrying without custom disk configuration...")
                incus_config.pop('devices', None)
                incus_instance = incus_client.instances.create(incus_config, wait=True)
                print(f"Successfully created Incus instance without custom disk config: {incus_instance.name}")

            # Start the instance
            incus_instance.start(wait=True)

            # Update the database record with Incus instance info
            instance.status = 'running'
            instance.save()

            # Create an event record
            InstanceEvent.objects.create(
                instance=instance,
                user=self.request.user,
                event_type='created',
                description=f'Instance "{instance.name}" created and started successfully',
                metadata={
                    'action': 'create', 
                    'incus_instance_id': incus_instance.name,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
        except Exception as e:
            # If Incus creation fails, update the database record and log the error
            instance.status = 'error'
            instance.notes = f"Failed to create Incus instance: {str(e)}"
            instance.save()
            
            # Create an error event record
            InstanceEvent.objects.create(
                instance=instance,
                user=self.request.user,
                event_type='error',
                description=f'Failed to create Incus instance: {str(e)}',
                metadata={
                    'action': 'create', 
                    'error': str(e),
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise the exception so the API returns an error
            raise Exception(f"Failed to create Incus instance: {str(e)}")
    
    def perform_update(self, serializer):
        """Handle instance updates and create event records"""
        old_instance = self.get_object()
        old_status = old_instance.status
        
        # Save the updated instance
        instance = serializer.save()
        
        # Create event record for configuration changes
        if self.action == 'partial_update':
            changed_fields = []
            for field, value in serializer.validated_data.items():
                if getattr(old_instance, field) != value:
                    changed_fields.append(field)
            
            if changed_fields:
                InstanceEvent.objects.create(
                    instance=instance,
                    user=self.request.user,
                    event_type='config_changed',
                    description=f'Configuration updated: {", ".join(changed_fields)}',
                    metadata={'changed_fields': changed_fields, 'timestamp': timezone.now().isoformat()}
                )
        
        # Create event record for status changes
        if old_status != instance.status:
            InstanceEvent.objects.create(
                instance=instance,
                user=self.request.user,
                event_type='other',
                description=f'Status changed from {old_status} to {instance.status}',
                metadata={'old_status': old_status, 'new_status': instance.status, 'timestamp': timezone.now().isoformat()}
            )
    
    def perform_destroy(self, instance):
        """Create event record and delete actual Incus instance"""
        try:
            # Delete the actual Incus instance first
            incus_client = get_incus_client()
            if incus_client:
                try:
                    incus_instance = incus_client.instances.get(instance.name)
                    if incus_instance.status == "Running":
                        incus_instance.stop(wait=True)
                    incus_instance.delete(wait=True)
                except Exception as e:
                    # Log the error but continue with database deletion
                    print(f"Warning: Could not delete Incus instance {instance.name}: {e}")
            
            # Create event record
            InstanceEvent.objects.create(
                instance=instance,
                user=self.request.user,
                event_type='deleted',
                description=f'Instance "{instance.name}" deleted successfully',
                metadata={
                    'action': 'delete', 
                    'incus_deleted': True,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Delete the database record
            instance.delete()
            
        except Exception as e:
            # Create error event record
            InstanceEvent.objects.create(
                instance=instance,
                user=self.request.user,
                event_type='error',
                description=f'Error during instance deletion: {str(e)}',
                metadata={
                    'action': 'delete', 
                    'error': str(e),
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise the exception
            raise Exception(f"Failed to delete instance: {str(e)}")
    
    @action(detail=True, methods=['post'])
    def start(self, request, pk=None):
        """Start an instance"""
        instance = self.get_object()
        
        try:
            # Update status
            instance.status = 'starting'
            instance.save()
            
            # Start the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            incus_instance = incus_client.instances.get(instance.name)
            incus_instance.start(wait=True)
            
            # Update status and timestamp
            instance.status = 'running'
            instance.last_started = timezone.now()
            instance.save()
            
            # Create an event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='started',
                description=f'Instance "{instance.name}" started successfully',
                metadata={'action': 'start', 'timestamp': timezone.now().isoformat()}
            )
            
            serializer = self.get_serializer(instance)
            return Response(serializer.data)
            
        except Exception as e:
            # Update status to error
            instance.status = 'error'
            instance.save()
            
            # Create error event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='error',
                description=f'Failed to start instance: {str(e)}',
                metadata={'action': 'start', 'error': str(e), 'timestamp': timezone.now().isoformat()}
            )
            
            raise Exception(f"Failed to start instance: {str(e)}")
    
    @action(detail=True, methods=['post'])
    def stop(self, request, pk=None):
        """Stop an instance"""
        instance = self.get_object()
        
        try:
            # Update status
            instance.status = 'stopping'
            instance.save()
            
            # Stop the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            incus_instance = incus_client.instances.get(instance.name)
            incus_instance.stop(wait=True)
            
            # Update status and timestamp
            instance.status = 'stopped'
            instance.last_stopped = timezone.now()
            instance.save()
            
            # Create an event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='stopped',
                description=f'Instance "{instance.name}" stopped successfully',
                metadata={'action': 'stop', 'timestamp': timezone.now().isoformat()}
            )
            
            serializer = self.get_serializer(instance)
            return Response(serializer.data)
            
        except Exception as e:
            # Update status to error
            instance.status = 'error'
            instance.save()
            
            # Create error event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='error',
                description=f'Failed to stop instance: {str(e)}',
                metadata={'action': 'stop', 'error': str(e), 'timestamp': timezone.now().isoformat()}
            )
            
            raise Exception(f"Failed to stop instance: {str(e)}")
    
    @action(detail=True, methods=['post'])
    def restart(self, request, pk=None):
        """Restart an instance"""
        instance = self.get_object()
        
        try:
            # Restart the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            incus_instance = incus_client.instances.get(instance.name)
            incus_instance.restart(wait=True)
            
            # Update status and timestamps
            instance.status = 'running'
            instance.last_started = timezone.now()
            instance.save()
            
            # Create event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='restarted',
                description=f'Instance "{instance.name}" restarted successfully',
                metadata={'action': 'restart', 'timestamp': timezone.now().isoformat()}
            )
            
            serializer = self.get_serializer(instance)
            return Response(serializer.data)
            
        except Exception as e:
            # Update status to error
            instance.status = 'error'
            instance.save()
            
            # Create error event record
            InstanceEvent.objects.create(
                instance=instance,
                user=request.user,
                event_type='error',
                description=f'Failed to restart instance: {str(e)}',
                metadata={'action': 'restart', 'error': str(e), 'timestamp': timezone.now().isoformat()}
            )
            
            raise Exception(f"Failed to restart instance: {str(e)}")
    
    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        """Update instance status"""
        instance = self.get_object()
        serializer = InstanceStatusUpdateSerializer(instance, data=request.data, partial=True)
        
        if serializer.is_valid():
            old_status = instance.status
            instance = serializer.save()
            
            # Create event record for status change
            if old_status != instance.status:
                InstanceEvent.objects.create(
                    instance=instance,
                    user=request.user,
                    event_type='other',
                    description=f'Status updated to {instance.status}',
                    metadata={'old_status': old_status, 'new_status': instance.status, 'timestamp': timezone.now().isoformat()}
                )
            
            return Response(InstanceSerializer(instance).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def update_resources(self, request, pk=None):
        """Update instance resource usage"""
        instance = self.get_object()
        serializer = InstanceResourceUpdateSerializer(instance, data=request.data, partial=True)
        
        if serializer.is_valid():
            instance = serializer.save()
            
            # Create resource usage record
            InstanceResourceUsage.objects.create(
                instance=instance,
                cpu_usage=instance.cpu_usage,
                memory_usage=instance.memory_usage,
                disk_usage=instance.disk_usage,
                network_in=request.data.get('network_in', 0),
                network_out=request.data.get('network_out', 0)
            )
            
            return Response(InstanceSerializer(instance).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['get'])
    def my_instances(self, request):
        """Get instances for the authenticated user"""
        instances = self.get_queryset()
        serializer = InstanceSummarySerializer(instances, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['post'])
    def refresh_resources(self, request):
        """Refresh resource usage data for all user instances"""
        from .incus_client import get_instance_resources
        
        instances = self.get_queryset()
        updated_count = 0
        
        for instance in instances:
            try:
                # Get live resource data from Incus
                resource_data = get_instance_resources(instance.name)
                
                if resource_data:
                    # Update instance resource fields with validation
                    cpu_usage = resource_data.get('cpu_usage', 0.0)
                    memory_usage = resource_data.get('memory_usage', 0)
                    disk_usage = resource_data.get('disk_usage', 0)
                    
                    # Validate and sanitize values
                    instance.cpu_usage = max(0.0, min(cpu_usage, 100.0))  # CPU: 0-100%
                    instance.memory_usage = max(0, memory_usage)  # Memory: non-negative bytes
                    instance.disk_usage = max(0, disk_usage)  # Disk: non-negative bytes
                    
                    instance.save()
                    
                    # Create resource usage record
                    InstanceResourceUsage.objects.create(
                        instance=instance,
                        cpu_usage=instance.cpu_usage,
                        memory_usage=instance.memory_usage,
                        disk_usage=instance.disk_usage,
                        network_in=0,  # Could be enhanced to get network stats
                        network_out=0
                    )
                    
                    updated_count += 1
                    
            except Exception as e:
                print(f"Error updating resources for instance {instance.name}: {e}")
                continue
        
        return Response({
            'message': f'Updated resource data for {updated_count} instances',
            'updated_count': updated_count
        })
    
    @action(detail=False, methods=['get'])
    def dashboard_stats(self, request):
        """Get dashboard statistics with live resource data"""
        instances = self.get_queryset()
        
        # Calculate totals
        total_instances = instances.count()
        total_cpu = sum(instance.cpu_count for instance in instances)
        total_memory = sum(instance.memory_size for instance in instances)
        total_disk = sum(instance.disk_size for instance in instances)
        
        # Status counts
        status_counts = {
            'running': instances.filter(status='running').count(),
            'stopped': instances.filter(status='stopped').count(),
            'starting': instances.filter(status='starting').count(),
            'stopping': instances.filter(status='stopping').count(),
            'error': instances.filter(status='error').count(),
        }
        
        # Resource utilization (current usage vs allocated)
        total_cpu_usage = sum(instance.cpu_usage for instance in instances)
        total_memory_usage = sum(instance.memory_usage for instance in instances)
        total_disk_usage = sum(instance.disk_usage for instance in instances)
        
        # Fix resource usage calculations with proper bounds checking
        cpu_usage_percent = 0
        if total_cpu > 0 and total_cpu_usage > 0:
            # CPU usage is already a percentage value, just average it across instances
            running_instances = instances.filter(status='running')
            if running_instances.count() > 0:
                avg_cpu_usage = sum(instance.cpu_usage for instance in running_instances) / running_instances.count()
                cpu_usage_percent = min(max(avg_cpu_usage, 0), 100)  # Ensure it's between 0-100%
        
        # Memory usage calculation
        memory_usage_percent = 0
        if total_memory > 0 and total_memory_usage > 0:
            memory_usage_percent = min(max((total_memory_usage / total_memory) * 100, 0), 100)
        
        # Disk usage calculation  
        disk_usage_percent = 0
        if total_disk > 0 and total_disk_usage > 0:
            disk_usage_percent = min(max((total_disk_usage / total_disk) * 100, 0), 100)
        
        return Response({
            'totals': {
                'instances': total_instances,
                'cpu_cores': total_cpu,
                'memory_bytes': total_memory,
                'disk_bytes': total_disk
            },
            'status_distribution': status_counts,
            'resource_utilization': {
                'cpu_usage_percent': round(cpu_usage_percent, 2),
                'memory_usage_percent': round(memory_usage_percent, 2),
                'disk_usage_percent': round(disk_usage_percent, 2),
            }
        })
    
    @action(detail=False, methods=['get'])
    def search(self, request):
        """Search instances by name, description, or tags"""
        query = request.query_params.get('q', '')
        if not query:
            return Response([])
        
        instances = self.get_queryset().filter(
            Q(name__icontains=query) |
            Q(description__icontains=query) |
            Q(tags__icontains=query)
        )
        
        serializer = InstanceSummarySerializer(instances, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def available_images(self, request):
        """Get list of available images on the Incus server"""
        try:
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            images = []
            for img in incus_client.images.all():
                image_info = {
                    'fingerprint': img.fingerprint,
                    'description': getattr(img, 'description', ''),
                    'architecture': getattr(img, 'architecture', ''),
                    'type': getattr(img, 'type', ''),
                    'size': getattr(img, 'size', 0),
                    'aliases': []
                }
                
                # Get aliases
                if hasattr(img, 'aliases') and img.aliases:
                    for alias in img.aliases:
                        image_info['aliases'].append({
                            'name': alias.get('name', ''),
                            'description': alias.get('description', '')
                        })
                
                images.append(image_info)
            
            return Response(images)
            
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch images: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def storage_pools(self, request):
        """Get list of available storage pools on the Incus server"""
        try:
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            pools = []
            for pool in incus_client.storage_pools.all():
                pool_info = {
                    'name': pool.name,
                    'driver': pool.driver,
                    'description': getattr(pool, 'description', ''),
                    'config': getattr(pool, 'config', {}),
                }
                pools.append(pool_info)
            
            return Response(pools)
            
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch storage pools: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['post'])
    def bulk_create(self, request):
        """Create multiple instances in bulk"""
        count = request.data.get('count', 1)
        base_name = request.data.get('base_name', '')
        image = request.data.get('image', 'ubuntu/jammy')
        description = request.data.get('description', '')
        cpu_count = request.data.get('cpu_count', 1)
        memory_size = request.data.get('memory_size', 1024 * 1024 * 1024)  # 1GB in bytes
        disk_size = request.data.get('disk_size', 10 * 1024 * 1024 * 1024)  # 10GB in bytes
        profile = request.data.get('profile', 'default')
        network = request.data.get('network', '')
        profiles = request.data.get('profiles', ['default'])  # Keep for backward compatibility
        
        # Validate input
        if not base_name:
            return Response(
                {"error": "base_name is required"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not isinstance(count, int) or count <= 0 or count > 50:  # Limit to 50 instances
            return Response(
                {"error": "count must be a positive integer between 1 and 50"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        created_instances = []
        failed_instances = []
        
        # Create instances one by one
        for i in range(1, count + 1):
            instance_name = f"{base_name}-{i}"
            
            try:
                # Check if instance name already exists in database
                if Instance.objects.filter(name=instance_name).exists():
                    failed_instances.append({
                        "name": instance_name,
                        "error": "Instance with this name already exists in database"
                    })
                    continue
                
                # Create instance data
                instance_data = {
                    'name': instance_name,
                    'description': description or f'Bulk created instance {i} of {count}',
                    'image_name': image,
                    'cpu_count': cpu_count,
                    'memory_size': memory_size,
                    'disk_size': disk_size,
                    'status': 'creating',
                    'tags': ['bulk-created']
                }
                
                # Create database instance
                instance = Instance.objects.create(
                    user=request.user,
                    **instance_data
                )
                
                try:
                    # Create the actual Incus instance
                    incus_client = get_incus_client()
                    if not incus_client:
                        raise Exception("Cannot connect to Incus daemon")
                    
                    # Prepare Incus instance configuration
                    incus_config = {
                        'name': instance.name,
                        'source': {
                            'type': 'image',
                            'alias': image
                        },
                        'profiles': [profile] if profile else profiles,
                        'config': {
                            'limits.cpu': str(instance.cpu_count),
                            'limits.memory': f"{instance.memory_size // (1024 * 1024)}MB",
                        }
                    }
                    
                    # Add network device if specified
                    if network:
                        incus_config['devices'] = {
                            'eth0': {
                                'type': 'nic',
                                'network': network
                            }
                        }
                    
                    # Create and start the Incus instance
                    incus_instance = incus_client.instances.create(incus_config, wait=True)
                    incus_instance.start(wait=True)
                    
                    # Update the database record
                    instance.status = 'running'
                    instance.last_started = timezone.now()
                    instance.save()
                    
                    # Create success event
                    InstanceEvent.objects.create(
                        instance=instance,
                        user=request.user,
                        event_type='created',
                        description=f'Bulk created instance "{instance.name}" successfully',
                        metadata={
                            'action': 'bulk_create',
                            'batch_number': i,
                            'total_count': count,
                            'timestamp': timezone.now().isoformat()
                        }
                    )
                    
                    created_instances.append({
                        "id": instance.id,
                        "name": instance.name,
                        "status": instance.status
                    })
                    
                except Exception as e:
                    # If Incus creation fails, update the database record
                    instance.status = 'error'
                    instance.notes = f"Failed to create Incus instance: {str(e)}"
                    instance.save()
                    
                    # Create error event
                    InstanceEvent.objects.create(
                        instance=instance,
                        user=request.user,
                        event_type='error',
                        description=f'Failed to create Incus instance during bulk creation: {str(e)}',
                        metadata={
                            'action': 'bulk_create',
                            'batch_number': i,
                            'total_count': count,
                            'error': str(e),
                            'timestamp': timezone.now().isoformat()
                        }
                    )
                    
                    failed_instances.append({
                        "name": instance_name,
                        "error": str(e)
                    })
                    
            except Exception as e:
                # Database creation failed
                failed_instances.append({
                    "name": instance_name,
                    "error": f"Database error: {str(e)}"
                })
        
        # Return results
        response_data = {
            "message": f"Bulk creation completed. {len(created_instances)} successful, {len(failed_instances)} failed.",
            "success": created_instances,
            "failures": failed_instances,
            "total_requested": count,
            "total_created": len(created_instances),
            "total_failed": len(failed_instances)
        }
        
        # Log the bulk creation completion
        print(f"Bulk creation completed: {len(created_instances)} successful, {len(failed_instances)} failed")
        for instance in created_instances:
            print(f"  Created: {instance['name']} (id: {instance['id']})")
        for failure in failed_instances:
            print(f"  Failed: {failure['name']} - {failure['error']}")
        
        return Response(response_data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def install_packages(self, request, pk=None):
        """Install packages on a container instance"""
        instance = self.get_object()
        packages = request.data.get('packages', [])
        update_system = request.data.get('update_system', True)
        package_manager = request.data.get('package_manager', 'auto')  # auto, apt, yum, apk, etc.
        install_options = request.data.get('install_options', [])  # Additional options like -y, --force, etc.
        
        # Validate input
        if not packages or not isinstance(packages, list):
            return Response(
                {"error": "A JSON array 'packages' is required."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate package names (basic security check)
        invalid_packages = []
        for pkg in packages:
            if not isinstance(pkg, str) or not pkg.strip():
                invalid_packages.append(pkg)
            # Basic security: no shell metacharacters
            if any(char in str(pkg) for char in [';', '&', '|', '`', '$', '(', ')', '<', '>', '"', "'"]):
                invalid_packages.append(pkg)
        
        if invalid_packages:
            return Response(
                {"error": f"Invalid package names: {invalid_packages}"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Get the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            incus_instance = incus_client.instances.get(instance.name)
            
            # Check if instance is running
            if incus_instance.status.lower() != 'running':
                return Response(
                    {"error": f"Instance is not running. Current status: {incus_instance.status}"}, 
                    status=status.HTTP_409_CONFLICT
                )
            
            # Detect package manager if auto
            if package_manager == 'auto':
                # Try to detect the package manager
                detection_commands = [
                    (['which', 'apt-get'], 'apt'),
                    (['which', 'yum'], 'yum'),
                    (['which', 'dnf'], 'dnf'),
                    (['which', 'apk'], 'apk'),
                    (['which', 'pacman'], 'pacman'),
                    (['which', 'zypper'], 'zypper'),
                ]
                
                detected_pm = None
                for cmd, pm_name in detection_commands:
                    try:
                        result = incus_instance.execute(cmd, environment={'PATH': '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'})
                        if result.exit_code == 0:
                            detected_pm = pm_name
                            break
                    except Exception:
                        continue
                
                if not detected_pm:
                    return Response(
                        {"error": "Could not detect package manager. Please specify manually."}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
                package_manager = detected_pm
            
            # Prepare commands based on package manager
            update_cmd = None
            install_cmd = None
            env = {'DEBIAN_FRONTEND': 'noninteractive', 'PATH': '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'}
            
            if package_manager == 'apt':
                if update_system:
                    update_cmd = ['apt-get', 'update']
                install_cmd = ['apt-get', 'install', '-y'] + install_options + packages
            elif package_manager in ['yum', 'dnf']:
                install_cmd = [package_manager, 'install', '-y'] + install_options + packages
            elif package_manager == 'apk':
                if update_system:
                    update_cmd = ['apk', 'update']
                install_cmd = ['apk', 'add'] + install_options + packages
            elif package_manager == 'pacman':
                if update_system:
                    update_cmd = ['pacman', '-Sy']
                install_cmd = ['pacman', '-S', '--noconfirm'] + install_options + packages
            elif package_manager == 'zypper':
                install_cmd = ['zypper', 'install', '-y'] + install_options + packages
            else:
                return Response(
                    {"error": f"Unsupported package manager: {package_manager}"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            results = {}
            
            # Run system update if requested
            if update_cmd:
                try:
                    update_result = incus_instance.execute(update_cmd, environment=env)
                    results['update'] = {
                        'command': ' '.join(update_cmd),
                        'exit_code': update_result.exit_code,
                        'stdout': update_result.stdout,
                        'stderr': update_result.stderr,
                        'success': update_result.exit_code == 0
                    }
                    
                    if update_result.exit_code != 0:
                        # Continue with installation even if update fails
                        print(f"Warning: System update failed for {instance.name}: {update_result.stderr}")
                except Exception as e:
                    results['update'] = {
                        'command': ' '.join(update_cmd),
                        'error': str(e),
                        'success': False
                    }
            
            # Install packages
            try:
                install_result = incus_instance.execute(install_cmd, environment=env)
                results['install'] = {
                    'command': ' '.join(install_cmd),
                    'exit_code': install_result.exit_code,
                    'stdout': install_result.stdout,
                    'stderr': install_result.stderr,
                    'success': install_result.exit_code == 0,
                    'packages': packages,
                    'package_manager': package_manager
                }
                
                # Create event record
                if install_result.exit_code == 0:
                    InstanceEvent.objects.create(
                        instance=instance,
                        user=request.user,
                        event_type='config_changed',
                        description=f'Successfully installed packages: {", ".join(packages)}',
                        metadata={
                            'action': 'install_packages',
                            'packages': packages,
                            'package_manager': package_manager,
                            'command': ' '.join(install_cmd),
                            'timestamp': timezone.now().isoformat()
                        }
                    )
                    
                    return Response({
                        "success": True,
                        "message": f"Successfully installed packages: {', '.join(packages)}",
                        "results": results,
                        "package_manager": package_manager
                    })
                else:
                    # Create error event
                    InstanceEvent.objects.create(
                        instance=instance,
                        user=request.user,
                        event_type='error',
                        description=f'Failed to install packages: {", ".join(packages)}',
                        metadata={
                            'action': 'install_packages',
                            'packages': packages,
                            'package_manager': package_manager,
                            'error': install_result.stderr,
                            'command': ' '.join(install_cmd),
                            'timestamp': timezone.now().isoformat()
                        }
                    )
                    
                    return Response({
                        "success": False,
                        "error": "Package installation failed",
                        "results": results,
                        "package_manager": package_manager
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
                    
            except Exception as e:
                # Create error event
                InstanceEvent.objects.create(
                    instance=instance,
                    user=request.user,
                    event_type='error',
                    description=f'Exception during package installation: {str(e)}',
                    metadata={
                        'action': 'install_packages',
                        'packages': packages,
                        'package_manager': package_manager,
                        'error': str(e),
                        'timestamp': timezone.now().isoformat()
                    }
                )
                
                return Response({
                    "success": False,
                    "error": f"Exception during package installation: {str(e)}",
                    "results": results,
                    "package_manager": package_manager
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
                
        except NotFound:
            return Response(
                {"error": "Incus instance not found"}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"error": f"Failed to install packages: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def execute_command(self, request, pk=None):
        """Execute a command inside the container instance"""
        instance = self.get_object()
        command = request.data.get('command', '')
        working_directory = request.data.get('working_directory', '/')
        environment = request.data.get('environment', {})
        timeout = request.data.get('timeout', 30)  # Default 30 seconds timeout
        
        # Validate input
        if not command or not isinstance(command, str):
            return Response(
                {"error": "A 'command' string is required."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Basic security checks
        dangerous_commands = ['rm -rf /', 'format', 'mkfs', 'dd if=/dev/zero', 'shutdown', 'reboot', 'init 0']
        if any(dangerous in command.lower() for dangerous in dangerous_commands):
            return Response(
                {"error": "Command contains potentially dangerous operations and is not allowed."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Get the actual Incus instance
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            incus_instance = incus_client.instances.get(instance.name)
            
            # Check if instance is running
            if incus_instance.status.lower() != 'running':
                return Response(
                    {"error": f"Instance is not running. Current status: {incus_instance.status}"}, 
                    status=status.HTTP_409_CONFLICT
                )
            
            # Prepare command - split into array for execution
            import shlex
            cmd_array = shlex.split(command)
            
            # Set up environment
            exec_env = {
                'PATH': '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
                'HOME': '/root',
                'TERM': 'xterm-256color'
            }
            exec_env.update(environment)
            
            # Execute command
            try:
                result = incus_instance.execute(
                    cmd_array, 
                    environment=exec_env,
                    cwd=working_directory if working_directory != '/' else None
                )
                
                # Create event record
                InstanceEvent.objects.create(
                    instance=instance,
                    user=request.user,
                    event_type='other',
                    description=f'Executed command: {command}',
                    metadata={
                        'action': 'execute_command',
                        'command': command,
                        'working_directory': working_directory,
                        'exit_code': result.exit_code,
                        'timestamp': timezone.now().isoformat()
                    }
                )
                
                return Response({
                    "success": result.exit_code == 0,
                    "command": command,
                    "exit_code": result.exit_code,
                    "stdout": result.stdout,
                    "stderr": result.stderr,
                    "working_directory": working_directory,
                    "environment": exec_env
                })
                
            except Exception as e:
                # Create error event
                InstanceEvent.objects.create(
                    instance=instance,
                    user=request.user,
                    event_type='error',
                    description=f'Failed to execute command: {command}',
                    metadata={
                        'action': 'execute_command',
                        'command': command,
                        'error': str(e),
                        'timestamp': timezone.now().isoformat()
                    }
                )
                
                return Response({
                    "success": False,
                    "error": f"Command execution failed: {str(e)}",
                    "command": command
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
                
        except NotFound:
            return Response(
                {"error": "Incus instance not found"}, 
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"error": f"Failed to execute command: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get', 'post'])
    def terminal(self, request, pk=None):
        """Provide web terminal access to the container"""
        instance = self.get_object()
        
        if request.method == 'GET':
            # Return terminal connection information
            try:
                # Get the actual Incus instance
                incus_client = get_incus_client()
                if not incus_client:
                    return Response(
                        {"error": "Cannot connect to Incus daemon"}, 
                        status=status.HTTP_503_SERVICE_UNAVAILABLE
                    )
                
                incus_instance = incus_client.instances.get(instance.name)
                
                # Check if instance is running
                if incus_instance.status.lower() != 'running':
                    return Response(
                        {"error": f"Instance is not running. Current status: {incus_instance.status}"}, 
                        status=status.HTTP_409_CONFLICT
                    )
                
                # Generate a terminal session token (you might want to implement proper token management)
                import uuid
                session_id = str(uuid.uuid4())
                
                # Store session info (in a real implementation, you'd use Redis or database)
                # For now, we'll just return connection info
                terminal_info = {
                    "session_id": session_id,
                    "instance_name": instance.name,
                    "instance_id": instance.id,
                    "status": incus_instance.status,
                    "websocket_url": f"/api/instances/{instance.id}/terminal/ws/{session_id}/",
                    "connection_info": {
                        "shell": "/bin/bash",
                        "term": "xterm-256color",
                        "cols": 80,
                        "rows": 24
                    }
                }
                
                return Response(terminal_info)
                
            except NotFound:
                return Response(
                    {"error": "Incus instance not found"}, 
                    status=status.HTTP_404_NOT_FOUND
                )
            except Exception as e:
                return Response(
                    {"error": f"Failed to get terminal info: {str(e)}"}, 
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )
        
        elif request.method == 'POST':
            # Handle terminal operations (resize, etc.)
            operation = request.data.get('operation')
            
            if operation == 'resize':
                cols = request.data.get('cols', 80)
                rows = request.data.get('rows', 24)
                
                # In a real implementation, you would resize the terminal session
                # For now, just return success
                return Response({
                    "success": True,
                    "operation": "resize",
                    "cols": cols,
                    "rows": rows
                })
            
            elif operation == 'get_session_info':
                session_id = request.data.get('session_id')
                if not session_id:
                    return Response(
                        {"error": "session_id is required"}, 
                        status=status.HTTP_400_BAD_REQUEST
                    )
                
                # Return session information
                return Response({
                    "session_id": session_id,
                    "instance_name": instance.name,
                    "active": True,
                    "created_at": timezone.now().isoformat()
                })
            
            else:
                return Response(
                    {"error": f"Unknown operation: {operation}"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )


class InstanceEventViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing instance events.
    Read-only access to event history.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = InstanceEventSerializer
    
    def get_queryset(self):
        """Filter events by user's instances"""
        # Handle schema generation case
        if getattr(self, 'swagger_fake_view', False):
            return InstanceEvent.objects.none()
            
        user = self.request.user
        if user.is_staff:
            return InstanceEvent.objects.all().select_related('instance', 'user')
        else:
            return InstanceEvent.objects.filter(
                Q(user=user) | Q(instance__user=user)
            ).select_related('instance', 'user')
    
    @action(detail=False, methods=['get'])
    def instance_events(self, request):
        """Get events for a specific instance"""
        instance_id = request.query_params.get('instance_id')
        if not instance_id:
            return Response({'error': 'instance_id parameter required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if user has access to this instance
        try:
            instance = Instance.objects.get(id=instance_id)
            if not (request.user.is_staff or instance.user == request.user):
                return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
        except Instance.DoesNotExist:
            return Response({'error': 'Instance not found'}, status=status.HTTP_404_NOT_FOUND)
        
        events = self.get_queryset().filter(instance=instance)
        serializer = self.get_serializer(events, many=True)
        return Response(serializer.data)


class InstanceResourceUsageViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing instance resource usage history.
    Read-only access to resource metrics.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = InstanceResourceUsageSerializer
    
    def get_queryset(self):
        """Filter resource usage by user's instances"""
        # Handle schema generation case
        if getattr(self, 'swagger_fake_view', False):
            return InstanceResourceUsage.objects.none()
            
        user = self.request.user
        if user.is_staff:
            return InstanceResourceUsage.objects.all().select_related('instance', 'instance__user')
        else:
            return InstanceResourceUsage.objects.filter(
                instance__user=user
            ).select_related('instance', 'instance__user')
    
    @action(detail=False, methods=['get'])
    def instance_usage(self, request):
        """Get resource usage for a specific instance"""
        instance_id = request.query_params.get('instance_id')
        if not instance_id:
            return Response({'error': 'instance_id parameter required'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Check if user has access to this instance
        try:
            instance = Instance.objects.get(id=instance_id)
            if not (request.user.is_staff or instance.user == request.user):
                return Response({'error': 'Access denied'}, status=status.HTTP_403_FORBIDDEN)
        except Instance.DoesNotExist:
            return Response({'error': 'Instance not found'}, status=status.HTTP_404_NOT_FOUND)
        
        usage = self.get_queryset().filter(instance=instance)
        serializer = self.get_serializer(usage, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def recent_usage(self, request):
        """Get recent resource usage for user's instances"""
        hours = int(request.query_params.get('hours', 24))
        since = timezone.now() - timezone.timedelta(hours=hours)
        
        usage = self.get_queryset().filter(timestamp__gte=since)
        serializer = self.get_serializer(usage, many=True)
        return Response(serializer.data)


class NetworkViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing networks.
    Provides CRUD operations with user-specific filtering.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = NetworkSerializer
    
    def create(self, request, *args, **kwargs):
        """Override create to provide detailed error logging"""
        import logging
        from rest_framework import status
        from rest_framework.response import Response
        logger = logging.getLogger(__name__)
        
        logger.info(f"Network creation request: {request.data}")
        
        try:
            serializer = self.get_serializer(data=request.data)
            if not serializer.is_valid():
                logger.error(f"Serializer validation errors: {serializer.errors}")
                return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
            
            self.perform_create(serializer)
            headers = self.get_success_headers(serializer.data)
            return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)
        except Exception as e:
            logger.error(f"Network creation error: {str(e)}")
            logger.error(f"Request data: {request.data}")
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
    
    def get_queryset(self):
        """Filter networks by the authenticated user"""
        # Handle schema generation case
        if getattr(self, 'swagger_fake_view', False):
            return Network.objects.none()
            
        user = self.request.user
        if user.is_staff:
            # Staff can see all networks
            return Network.objects.all().select_related('user')
        else:
            # Regular users can only see their own networks
            return Network.objects.filter(user=user).select_related('user')
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action"""
        if self.action == 'create':
            return NetworkCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return NetworkUpdateSerializer
        elif self.action == 'list':
            return NetworkSummarySerializer
        return NetworkSerializer
    
    def perform_create(self, serializer):
        """Set the user when creating a network and create actual Incus network"""
        import logging
        logger = logging.getLogger(__name__)
        
        # Debug: Log the request data
        logger.info(f"Network creation request data: {self.request.data}")
        
        # Save the database record first
        network = serializer.save(user=self.request.user)
        
        try:
            # Create the actual Incus network
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            # Prepare Incus network configuration
            # Start with minimal config and build up
            incus_config = {
                'name': network.name,
                'type': network.network_type,
                'config': {}
            }
            
            # Handle special configuration for different network types
            if network.network_type in ['macvlan', 'physical']:
                # For macvlan and physical networks, the 'parent' option is required
                # Check if parent interface was provided in request data
                parent_interface = self.request.data.get('parent_interface')
                
                if not parent_interface:
                    # Try to get from network config
                    parent_interface = network.config.get('parent')
                
                if not parent_interface:
                    # Fallback: determine the appropriate parent interface automatically
                    import subprocess
                    try:
                        # First try to get the default route interface
                        result = subprocess.run(['ip', 'route', 'show', 'default'], 
                                              capture_output=True, text=True, check=True)
                        if result.stdout:
                            # Extract interface name from default route
                            parts = result.stdout.split()
                            if 'dev' in parts:
                                dev_index = parts.index('dev')
                                if dev_index + 1 < len(parts):
                                    parent_interface = parts[dev_index + 1]
                                    logger.info(f"Auto-detected default interface '{parent_interface}' as parent for {network.network_type}")
                    except Exception as iface_error:
                        logger.warning(f"Could not determine default interface: {iface_error}")
                
                    # If still no interface found, try common interface names
                    if not parent_interface:
                        try:
                            # Get list of available interfaces (excluding loopback and virtual interfaces)
                            result = subprocess.run(['ip', 'link', 'show'], 
                                                  capture_output=True, text=True, check=True)
                            if result.stdout:
                                # Look for common physical interface patterns
                                lines = result.stdout.split('\n')
                                for line in lines:
                                    if ': ' in line and ('eth0' in line or 'enp' in line):
                                        # Extract interface name
                                        parts = line.split(': ')
                                        if len(parts) > 1:
                                            iface_name = parts[1].split('@')[0]  # Remove @if part if present
                                            # Skip virtual/bridge interfaces
                                            if not any(skip in iface_name for skip in ['incus', 'docker', 'br-', 'veth']):
                                                parent_interface = iface_name
                                                logger.info(f"Auto-detected interface '{parent_interface}' from available interfaces")
                                                break
                        except Exception as iface_error:
                            logger.warning(f"Could not list available interfaces: {iface_error}")
                    
                    # Final fallback to common interface names
                    if not parent_interface:
                        for fallback in ['eth0', 'enp0s3', 'ens18', 'ens33']:
                            try:
                                # Check if this interface actually exists
                                result = subprocess.run(['ip', 'link', 'show', fallback], 
                                                      capture_output=True, text=True, check=True)
                                if result.returncode == 0:
                                    parent_interface = fallback
                                    logger.info(f"Using verified fallback interface '{parent_interface}' as parent for {network.network_type}")
                                    break
                            except:
                                continue
                    
                    # Last resort fallback
                    if not parent_interface:
                        parent_interface = 'eth0'  # Most common interface name
                        logger.warning(f"Using final fallback interface '{parent_interface}' as parent for {network.network_type} (may not exist)")
                
                incus_config['config']['parent'] = parent_interface
                logger.info(f"Added parent interface '{parent_interface}' for {network.network_type} network")
                
                # Store the parent interface in the network config for future reference
                if not network.config:
                    network.config = {}
                network.config['parent'] = parent_interface
                network.save()
            
            # IPv4, NAT and DHCP configuration depends on network type
            if network.ipv4_address and network.ipv4_size:
                if network.network_type == 'bridge':
                    # Bridge networks support full IPv4 configuration
                    incus_config['config']['ipv4.address'] = network.ipv4_subnet
                    incus_config['config']['ipv4.nat'] = 'true'
                    
                    # Only add DHCP if both start and end are provided
                    if network.dhcp_enabled and network.dhcp_start and network.dhcp_end:
                        incus_config['config']['ipv4.dhcp.ranges'] = f"{network.dhcp_start}-{network.dhcp_end}"
                
                elif network.network_type == 'macvlan':
                    # MACVLAN networks don't support IPv4 address configuration in Incus
                    # They rely on the parent interface's network configuration
                    logger.info("MACVLAN network - skipping IPv4 address, NAT and DHCP configuration (not supported)")
                
                elif network.network_type == 'physical':
                    # Physical networks don't support IPv4 address configuration in Incus
                    # They use the physical interface's existing network configuration
                    logger.info("Physical network - skipping IPv4 address and NAT configuration (not supported)")
                    
                    # DHCP is also typically not supported for physical networks in Incus
                    # Physical networks usually rely on existing DHCP servers on the physical network
                    if network.dhcp_enabled and network.dhcp_start and network.dhcp_end:
                        logger.warning("Physical network - DHCP configuration requested but typically not supported by Incus")
            
            # Only add DNS if enabled and servers provided, and network type supports it
            if network.dns_enabled and network.dns_servers:
                if network.network_type == 'bridge':
                    # Bridge networks support DNS configuration
                    if isinstance(network.dns_servers, list):
                        incus_config['config']['dns.nameservers'] = ','.join(network.dns_servers)
                    else:
                        logger.warning(f"DNS servers is not a list: {network.dns_servers}")
                elif network.network_type in ['macvlan', 'physical']:
                    # MACVLAN and physical networks don't support managed DNS
                    logger.info(f"{network.network_type.upper()} network - skipping DNS configuration (not supported)")
                else:
                    # For other network types, try to add DNS but log it
                    logger.info(f"Adding DNS configuration for {network.network_type} network (may not be supported)")
                    if isinstance(network.dns_servers, list):
                        incus_config['config']['dns.nameservers'] = ','.join(network.dns_servers)
                    else:
                        logger.warning(f"DNS servers is not a list: {network.dns_servers}")
            
            # Don't merge additional config for now to avoid conflicts
            # if network.config:
            #     incus_config['config'].update(network.config)
            
            # Debug: Log the Incus configuration being sent
            logger.info(f"Incus network config being sent: {incus_config}")
            
            # Create the Incus network using the correct pylxd format
            # The create method signature is: create(name, description=None, type=None, config=None)
            network_name = incus_config['name']
            network_type = incus_config['type']
            network_config = incus_config['config']
            network_description = network.description or None
            
            logger.info(f"Creating network '{network_name}' of type '{network_type}' with config: {network_config}")
            incus_client.networks.create(
                name=network_name,
                description=network_description,
                type=network_type,
                config=network_config
            )
            
            # Update the database record with Incus network info
            network.status = 'active'
            network.save()
            
            # Create an event record
            InstanceEvent.objects.create(
                instance=None,  # Networks don't have instances
                user=self.request.user,
                event_type='created',
                description=f'Network "{network.name}" created successfully',
                metadata={
                    'action': 'create_network', 
                    'network_name': network.name,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
        except Exception as e:
            # If Incus creation fails, update the database record and log the error
            network.status = 'error'
            network.save()
            
            # Parse error message for better user feedback
            error_message = str(e)
            if "Address already in use" in error_message:
                user_message = f"The IP address {network.ipv4_address} is already in use by another network. Please choose a different IP address."
            elif "dnsmasq" in error_message:
                user_message = "Network configuration error: DHCP/DNS service failed to start. Please check your network settings."
            else:
                user_message = f"Failed to create Incus network: {error_message}"
            
            # Create an error event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='error',
                description=f'Failed to create network "{network.name}": {error_message}',
                metadata={
                    'action': 'create_network', 
                    'network_name': network.name,
                    'error': error_message,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise with user-friendly message
            raise Exception(user_message)
    
    def perform_update(self, serializer):
        """Handle network updates and create event records"""
        old_network = self.get_object()
        old_status = old_network.status
        
        # Save the updated network
        network = serializer.save()
        
        # Create event record for configuration changes
        if self.action == 'partial_update':
            changed_fields = []
            for field, value in serializer.validated_data.items():
                if getattr(old_network, field) != value:
                    changed_fields.append(field)
            
            if changed_fields:
                InstanceEvent.objects.create(
                    instance=None,
                    user=self.request.user,
                    event_type='config_changed',
                    description=f'Network configuration updated: {", ".join(changed_fields)}',
                    metadata={'changed_fields': changed_fields, 'timestamp': timezone.now().isoformat()}
                )
        
        # Create event record for status changes
        if old_status != network.status:
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='other',
                description=f'Network status changed from {old_status} to {network.status}',
                metadata={'old_status': old_status, 'new_status': network.status, 'timestamp': timezone.now().isoformat()}
            )
    
    def perform_destroy(self, network):
        """Create event record and delete actual Incus network"""
        try:
            # Delete the actual Incus network first
            incus_client = get_incus_client()
            if incus_client:
                try:
                    incus_network = incus_client.networks.get(network.name)
                    incus_network.delete()
                except Exception as e:
                    # Log the error but continue with database deletion
                    print(f"Warning: Could not delete Incus network {network.name}: {e}")
            
            # Create event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='deleted',
                description=f'Network "{network.name}" deleted successfully',
                metadata={
                    'action': 'delete_network', 
                    'network_name': network.name,
                    'incus_deleted': True,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Delete the database record
            network.delete()
            
        except Exception as e:
            # Create error event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='error',
                description=f'Error during network deletion: {str(e)}',
                metadata={
                    'action': 'delete_network', 
                    'network_name': network.name,
                    'error': str(e),
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise the exception
            raise Exception(f"Failed to delete network: {str(e)}")
    
    @action(detail=False, methods=['get'])
    def my_networks(self, request):
        """Get networks for the authenticated user"""
        networks = self.get_queryset()
        serializer = NetworkSummarySerializer(networks, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def search(self, request):
        """Search networks by name, description, or tags"""
        query = request.query_params.get('q', '')
        if not query:
            return Response([])
        
        networks = self.get_queryset().filter(
            Q(name__icontains=query) |
            Q(description__icontains=query) |
            Q(tags__icontains=query)
        )
        
        serializer = NetworkSummarySerializer(networks, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def available_networks(self, request):
        """Get list of available networks on the Incus server"""
        try:
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            networks = []
            for net in incus_client.networks.all():
                network_info = {
                    'name': net.name,
                    'type': getattr(net, 'type', ''),
                    'managed': getattr(net, 'managed', True),
                    'description': getattr(net, 'description', ''),
                    'config': getattr(net, 'config', {}),
                    'status': getattr(net, 'status', ''),
                }
                networks.append(network_info)
            
            return Response(networks)
            
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch networks: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ProfileViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing profiles.
    Provides CRUD operations with user-specific filtering.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = ProfileSerializer
    
    def get_queryset(self):
        """Filter profiles by the authenticated user"""
        # Handle schema generation case
        if getattr(self, 'swagger_fake_view', False):
            return IncusProfile.objects.none()
            
        user = self.request.user
        if user.is_staff:
            # Staff can see all profiles
            return IncusProfile.objects.all().select_related('user')
        else:
            # Regular users can only see their own profiles and public ones
            return IncusProfile.objects.filter(
                Q(user=user) | Q(restricted=False)
            ).select_related('user')
    
    def get_serializer_class(self):
        """Return appropriate serializer class based on action"""
        if self.action == 'create':
            return ProfileCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return ProfileUpdateSerializer
        elif self.action == 'list':
            return ProfileSummarySerializer
        return ProfileSerializer
    
    def perform_create(self, serializer):
        """Set the user when creating a profile and create actual Incus profile"""
        # Save the database record first
        profile = serializer.save(user=self.request.user)
        
        try:
            # Create the actual Incus profile
            incus_client = get_incus_client()
            if not incus_client:
                raise Exception("Cannot connect to Incus daemon")
            
            # Prepare Incus profile configuration
            incus_config = {
                'name': profile.name,
                'description': profile.description or '',
                'config': profile.config or {},
                'devices': profile.devices or {}
            }
            
            # Create the Incus profile
            incus_client.profiles.create(profile.name, config=profile.config, description=profile.description, devices=profile.devices)
            
            # Update the database record with Incus profile info
            profile.status = 'active'
            profile.save()
            
            # Create an event record
            InstanceEvent.objects.create(
                instance=None,  # Profiles don't have instances
                user=self.request.user,
                event_type='created',
                description=f'Profile "{profile.name}" created successfully',
                metadata={
                    'action': 'create_profile', 
                    'profile_name': profile.name,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
        except Exception as e:
            # If Incus creation fails, update the database record and log the error
            profile.status = 'error'
            profile.save()
            
            # Create an error event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='error',
                description=f'Failed to create Incus profile: {str(e)}',
                metadata={
                    'action': 'create_profile', 
                    'profile_name': profile.name,
                    'error': str(e),
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise the exception so the API returns an error
            raise Exception(f"Failed to create Incus profile: {str(e)}")
    
    def perform_update(self, serializer):
        """Handle profile updates and create event records"""
        old_profile = self.get_object()
        old_status = old_profile.status
        
        # Save the updated profile
        profile = serializer.save()
        
        # Create event record for configuration changes
        if self.action == 'partial_update':
            changed_fields = []
            for field, value in serializer.validated_data.items():
                if getattr(old_profile, field) != value:
                    changed_fields.append(field)
            
            if changed_fields:
                InstanceEvent.objects.create(
                    instance=None,
                    user=self.request.user,
                    event_type='config_changed',
                    description=f'Profile configuration updated: {", ".join(changed_fields)}',
                    metadata={'changed_fields': changed_fields, 'timestamp': timezone.now().isoformat()}
                )
        
        # Create event record for status changes
        if old_status != profile.status:
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='other',
                description=f'Profile status changed from {old_status} to {profile.status}',
                metadata={'old_status': old_status, 'new_status': profile.status, 'timestamp': timezone.now().isoformat()}
            )
    
    def perform_destroy(self, profile):
        """Create event record and delete actual Incus profile"""
        try:
            # Delete the actual Incus profile first
            incus_client = get_incus_client()
            if incus_client:
                try:
                    incus_profile = incus_client.profiles.get(profile.name)
                    incus_profile.delete()
                except Exception as e:
                    # Log the error but continue with database deletion
                    print(f"Warning: Could not delete Incus profile {profile.name}: {e}")
            
            # Create event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='deleted',
                description=f'Profile "{profile.name}" deleted successfully',
                metadata={
                    'action': 'delete_profile', 
                    'profile_name': profile.name,
                    'incus_deleted': True,
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Delete the database record
            profile.delete()
            
        except Exception as e:
            # Create error event record
            InstanceEvent.objects.create(
                instance=None,
                user=self.request.user,
                event_type='error',
                description=f'Error during profile deletion: {str(e)}',
                metadata={
                    'action': 'delete_profile', 
                    'profile_name': profile.name,
                    'error': str(e),
                    'timestamp': timezone.now().isoformat()
                }
            )
            
            # Re-raise the exception
            raise Exception(f"Failed to delete profile: {str(e)}")
    
    @action(detail=False, methods=['get'])
    def my_profiles(self, request):
        """Get profiles for the authenticated user"""
        profiles = self.get_queryset()
        serializer = ProfileSummarySerializer(profiles, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def search(self, request):
        """Search profiles by name, description, or tags"""
        query = request.query_params.get('q', '')
        if not query:
            return Response([])
        
        profiles = self.get_queryset().filter(
            Q(name__icontains=query) |
            Q(description__icontains=query) |
            Q(tags__icontains=query)
        )
        
        serializer = ProfileSummarySerializer(profiles, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def available_profiles(self, request):
        """Get list of available profiles on the Incus server"""
        try:
            incus_client = get_incus_client()
            if not incus_client:
                return Response(
                    {"error": "Cannot connect to Incus daemon"}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
            
            profiles = []
            for prof in incus_client.profiles.all():
                profile_info = {
                    'name': prof.name,
                    'description': getattr(prof, 'description', ''),
                    'config': getattr(prof, 'config', {}),
                    'devices': getattr(prof, 'devices', {}),
                    'used_by': getattr(prof, 'used_by', []),
                }
                profiles.append(profile_info)
            
            return Response(profiles)
            
        except Exception as e:
            return Response(
                {"error": f"Failed to fetch profiles: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
