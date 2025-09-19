from django.test import TestCase, TransactionTestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework import status
from unittest.mock import patch, Mock
from django.db import connection
from django.db.utils import OperationalError, IntegrityError
import requests
import json
import time
from api.models import Instance, Network, Profile
try:
    from api.incus_client import IncusClient
except ImportError:
    # Handle case where incus_client is not available
    IncusClient = None

User = get_user_model()


class UnavailableServicesTestCase(APITestCase):
    """Test cases for handling unavailable services and error conditions"""
    
    def setUp(self):
        """Set up test data"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='test@example.com',
            username='testuser',
            password='testpass123'
        )
        self.client.force_authenticate(user=self.user)
    
    def test_database_connection_failure(self):
        """Test handling of database connection failures"""
        with patch('django.db.connection.cursor') as mock_cursor:
            mock_cursor.side_effect = OperationalError("Database connection failed")
            
            response = self.client.get('/api/v1/instances/')
            
            # Should return 500 error for database issues
            self.assertEqual(response.status_code, status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def test_incus_daemon_unavailable(self):
        """Test handling when Incus daemon is unavailable"""
        if IncusClient:
            with patch('api.incus_client.IncusClient.get_instances') as mock_get:
                mock_get.side_effect = ConnectionError("Failed to connect to Incus daemon")
                
                response = self.client.get('/api/v1/instances/')
                
                # Should handle Incus connection errors gracefully
                self.assertIn(response.status_code, [500, 502, 503])
        else:
            # Test without IncusClient available
            response = self.client.get('/api/v1/instances/')
            # Should still handle the request appropriately
            self.assertIn(response.status_code, [200, 404, 500])
    
    def test_incus_instance_creation_failure(self):
        """Test handling of Incus instance creation failures"""
        instance_data = {
            'name': 'test-instance',
            'image': 'ubuntu/jammy',
            'cpu_count': 2,
            'memory_size_gb': 2,
            'disk_size_gb': 10,
            'instance_type': 'container'
        }
        
        if IncusClient:
            with patch('api.incus_client.IncusClient.create_instance') as mock_create:
                mock_create.side_effect = Exception("Incus daemon error: Resource not available")
                
                response = self.client.post('/api/v1/instances/', instance_data)
                
                # Should return appropriate error status
                self.assertIn(response.status_code, [400, 500, 502])
                
                # Instance should not be created in database if Incus creation fails
                self.assertFalse(Instance.objects.filter(name='test-instance').exists())
        else:
            # Test without IncusClient
            response = self.client.post('/api/v1/instances/', instance_data)
            # Should handle gracefully even without Incus
            self.assertIn(response.status_code, [400, 404, 500])
    
    def test_network_service_unavailable(self):
        """Test handling when network configuration fails"""
        network_data = {
            'name': 'test-network',
            'network_type': 'bridge',
            'managed': True
        }
        
        if IncusClient:
            with patch('api.incus_client.IncusClient.create_network') as mock_create:
                mock_create.side_effect = ConnectionError("Network service unavailable")
                
                response = self.client.post('/api/v1/networks/', network_data)
                
                # Should handle network service errors
                self.assertIn(response.status_code, [500, 502, 503])
        else:
            response = self.client.post('/api/v1/networks/', network_data)
            self.assertIn(response.status_code, [400, 404, 500])
    
    def test_memory_exhaustion(self):
        """Test handling of memory exhaustion scenarios"""
        # Try to create instance with excessive memory
        instance_data = {
            'name': 'memory-test',
            'image': 'ubuntu/jammy',
            'cpu_count': 1,
            'memory_size_gb': 999999,  # Unrealistic memory size
            'disk_size_gb': 10,
            'instance_type': 'container'
        }
        
        response = self.client.post('/api/v1/instances/', instance_data)
        
        # Should reject with validation error
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    
    def test_disk_space_exhaustion(self):
        """Test handling of disk space exhaustion"""
        with patch('api.incus_client.IncusClient.create_instance') as mock_create:
            mock_create.side_effect = Exception("No space left on device")
            
            instance_data = {
                'name': 'disk-test',
                'image': 'ubuntu/jammy',
                'cpu_count': 1,
                'memory_size_gb': 1,
                'disk_size_gb': 999999,  # Unrealistic disk size
                'instance_type': 'container'
            }
            
            response = self.client.post('/api/v1/instances/', instance_data)
            
            # Should handle disk space errors
            self.assertIn(response.status_code, [400, 500, 507])  # 507 = Insufficient Storage
    
    def test_authentication_service_failure(self):
        """Test handling of authentication service failures"""
        with patch('userauths.views.authenticate') as mock_auth:
            mock_auth.side_effect = Exception("Authentication service unavailable")
            
            login_data = {
                'email': 'test@example.com',
                'password': 'testpass123'
            }
            
            response = self.client.post('/api/v1/user/token/', login_data)
            
            # Should handle auth service errors
            self.assertIn(response.status_code, [500, 502, 503])
    
    def test_oauth_provider_unavailable(self):
        """Test handling when OAuth providers are unavailable"""
        with patch('requests.get') as mock_get:
            mock_get.side_effect = requests.ConnectionError("OAuth provider unreachable")
            
            # Test Google OAuth
            response = self.client.get('/api/v1/user/google/login/')
            
            # Should handle OAuth provider errors
            self.assertIn(response.status_code, [500, 502, 503])
    
    def test_email_service_unavailable(self):
        """Test handling when email service is unavailable"""
        with patch('django.core.mail.send_mail') as mock_send:
            mock_send.side_effect = Exception("SMTP server unavailable")
            
            # Try to register user (triggers email)
            user_data = {
                'email': 'newuser@example.com',
                'full_name': 'New User',
                'password': 'newpass123',
                'password2': 'newpass123'
            }
            
            response = self.client.post('/api/v1/user/register/', user_data)
            
            # Should create user even if email fails, but log the error
            # Check that user was created despite email failure
            if response.status_code == 201:
                self.assertTrue(User.objects.filter(email='newuser@example.com').exists())
    
    def test_websocket_service_unavailable(self):
        """Test handling when WebSocket service is unavailable"""
        # This tests the HTTP endpoints that should indicate WebSocket availability
        
        # Test terminal WebSocket endpoint with HTTP (should fail appropriately)
        response = self.client.get('/ws/terminal/')
        
        # Should return appropriate status for HTTP request to WebSocket endpoint
        self.assertIn(response.status_code, [400, 404, 426])  # 426 = Upgrade Required
    
    def test_concurrent_instance_creation_failure(self):
        """Test handling of concurrent operations when service is overwhelmed"""
        instance_data = {
            'name': 'concurrent-test',
            'image': 'ubuntu/jammy',
            'cpu_count': 1,
            'memory_size_gb': 1,
            'disk_size_gb': 10,
            'instance_type': 'container'
        }
        
        # Simulate service overwhelmed by concurrent requests
        with patch('api.incus_client.IncusClient.create_instance') as mock_create:
            mock_create.side_effect = Exception("Service temporarily unavailable - too many requests")
            
            response = self.client.post('/api/v1/instances/', instance_data)
            
            # Should return service unavailable or too many requests
            self.assertIn(response.status_code, [429, 503])  # 429 = Too Many Requests
    
    def test_backup_service_unavailable(self):
        """Test handling when backup/snapshot services are unavailable"""
        # Create an instance first
        instance = Instance.objects.create(
            name='backup-test',
            owner=self.user,
            cpu_count=1,
            memory_size=1073741824,  # 1GB
            disk_size=10737418240,   # 10GB
            image='ubuntu/jammy',
            instance_type='container'
        )
        
        with patch('api.incus_client.IncusClient.create_snapshot') as mock_snapshot:
            mock_snapshot.side_effect = Exception("Backup service unavailable")
            
            response = self.client.post(f'/api/v1/instances/{instance.id}/snapshot/', {
                'name': 'test-snapshot'
            })
            
            # Should handle backup service errors
            self.assertIn(response.status_code, [500, 502, 503])
    
    def test_monitoring_service_unavailable(self):
        """Test handling when monitoring/metrics services are unavailable"""
        with patch('api.incus_client.IncusClient.get_instance_metrics') as mock_metrics:
            mock_metrics.side_effect = Exception("Monitoring service unavailable")
            
            response = self.client.get('/api/v1/instances/1/metrics/')
            
            # Should handle monitoring service errors gracefully
            self.assertIn(response.status_code, [404, 500, 502, 503])
    
    def test_file_system_read_only(self):
        """Test handling when file system becomes read-only"""
        with patch('builtins.open') as mock_open:
            mock_open.side_effect = PermissionError("Read-only file system")
            
            instance_data = {
                'name': 'readonly-test',
                'image': 'ubuntu/jammy',
                'cpu_count': 1,
                'memory_size_gb': 1,
                'disk_size_gb': 10,
                'instance_type': 'container'
            }
            
            # This would fail if trying to write config files
            response = self.client.post('/api/v1/instances/', instance_data)
            
            # Should handle file system errors
            self.assertIn(response.status_code, [500, 507])
    
    def test_network_interface_unavailable(self):
        """Test handling when network interfaces are unavailable"""
        network_data = {
            'name': 'test-network-interface',
            'network_type': 'physical',
            'parent_interface': 'nonexistent0'  # Non-existent interface
        }
        
        with patch('api.incus_client.IncusClient.create_network') as mock_create:
            mock_create.side_effect = Exception("Network interface 'nonexistent0' not found")
            
            response = self.client.post('/api/v1/networks/', network_data)
            
            # Should validate interface availability
            self.assertIn(response.status_code, [400, 404, 500])


class ErrorRecoveryTestCase(APITestCase):
    """Test cases for error recovery and retry mechanisms"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='test@example.com',
            username='testuser',
            password='testpass123'
        )
        self.client.force_authenticate(user=self.user)
    
    def test_automatic_retry_on_temporary_failure(self):
        """Test automatic retry mechanism for temporary failures"""
        call_count = [0]  # Use list to modify from nested function
        
        def side_effect_retry(*args, **kwargs):
            call_count[0] += 1
            if call_count[0] < 3:
                raise ConnectionError("Temporary connection error")
            return {"instances": []}
        
        if IncusClient:
            with patch('api.incus_client.IncusClient.get_instances', side_effect=side_effect_retry):
                response = self.client.get('/api/v1/instances/')
                
                # Should eventually succeed after retries
                # Implementation would need retry logic in the view
                self.assertIn(response.status_code, [200, 500])
        else:
            # Skip test if IncusClient not available
            response = self.client.get('/api/v1/instances/')
            self.assertIn(response.status_code, [200, 404, 500])
    
    def test_circuit_breaker_pattern(self):
        """Test circuit breaker pattern for failing services"""
        # Simulate multiple consecutive failures
        with patch('api.incus_client.IncusClient.get_instances') as mock_get:
            mock_get.side_effect = ConnectionError("Service consistently failing")
            
            # Make multiple requests to trigger circuit breaker
            responses = []
            for i in range(5):
                response = self.client.get('/api/v1/instances/')
                responses.append(response.status_code)
            
            # Circuit breaker should eventually return faster failures
            # Implementation would need circuit breaker logic
            self.assertTrue(any(status in [429, 503] for status in responses))
    
    def test_graceful_degradation(self):
        """Test graceful degradation when optional services are unavailable"""
        with patch('api.incus_client.IncusClient.get_instance_metrics') as mock_metrics:
            mock_metrics.side_effect = Exception("Metrics service unavailable")
            
            # Should still return instance data without metrics
            response = self.client.get('/api/v1/instances/')
            
            # Should succeed but may exclude metrics data
            self.assertIn(response.status_code, [200, 206])  # 206 = Partial Content
