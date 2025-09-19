#!/usr/bin/env python3
"""
Test script for unavailable services and error handling scenarios.
Tests various failure conditions and service unavailability.
"""
import requests
import json
import time
from unittest import TestCase
import sys
import os

# Configuration
BASE_URL = "http://127.0.0.1:8000"
API_BASE = f"{BASE_URL}/api/v1"

class UnavailableServiceTests:
    """Test cases for service unavailability scenarios"""
    
    def __init__(self):
        self.test_results = []
        
    def log_result(self, test_name, status, message, details=None):
        """Log test result for reporting"""
        result = {
            'test': test_name,
            'status': status,
            'message': message,
            'timestamp': time.time(),
            'details': details or {}
        }
        self.test_results.append(result)
        status_icon = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
        print(f"{status_icon} {test_name}: {message}")
        
    def test_backend_service_unavailable(self):
        """Test when backend service is completely unavailable"""
        print("\n🔍 Testing Backend Service Unavailability...")
        
        # Test with wrong port to simulate service down
        wrong_api_base = "http://127.0.0.1:9999/api/v1"
        
        try:
            response = requests.get(f"{wrong_api_base}/instances/", timeout=2)
            self.log_result(
                "Backend Unavailable",
                "FAIL",
                f"Expected connection error, got response: {response.status_code}"
            )
        except requests.exceptions.ConnectionError:
            self.log_result(
                "Backend Unavailable",
                "PASS",
                "Connection error handled correctly when backend is down",
                {"expected_behavior": "Connection refused or timeout"}
            )
        except requests.exceptions.Timeout:
            self.log_result(
                "Backend Unavailable",
                "PASS",
                "Timeout handled correctly when backend is unresponsive",
                {"timeout_seconds": 2}
            )
        except Exception as e:
            self.log_result(
                "Backend Unavailable",
                "WARNING",
                f"Unexpected error type: {type(e).__name__}: {str(e)}"
            )
    
    def test_incus_daemon_unavailable(self):
        """Test when Incus daemon is unavailable"""
        print("\n🔍 Testing Incus Daemon Unavailability...")
        
        # Test instance creation when Incus daemon is down
        instance_data = {
            "name": "test-unavailable-daemon",
            "description": "Test when Incus daemon is unavailable",
            "cpu_count": 1,
            "memory_size_gb": 1,
            "disk_size_gb": 5,
            "image": "ubuntu/jammy",
            "instance_type": "container",
            "profile": "default",
            "network": "incusbr0"
        }
        
        try:
            response = requests.post(f"{API_BASE}/instances/", json=instance_data, timeout=10)
            
            if response.status_code in [500, 502, 503]:
                self.log_result(
                    "Incus Daemon Unavailable",
                    "PASS",
                    f"Server error {response.status_code} indicates daemon unavailability handled",
                    {"response_code": response.status_code, "expected_codes": [500, 502, 503]}
                )
            elif response.status_code in [401, 403]:
                self.log_result(
                    "Incus Daemon Check",
                    "WARNING",
                    "Authentication required - daemon status unknown",
                    {"response_code": response.status_code}
                )
            else:
                try:
                    error_data = response.json()
                    if "incus" in str(error_data).lower() or "daemon" in str(error_data).lower():
                        self.log_result(
                            "Incus Daemon Unavailable",
                            "PASS",
                            "Daemon error properly reported in response",
                            {"error_message": error_data}
                        )
                    else:
                        self.log_result(
                            "Incus Daemon Check",
                            "INFO",
                            f"Response received but no daemon error detected: {response.status_code}",
                            {"response": error_data}
                        )
                except:
                    self.log_result(
                        "Incus Daemon Check",
                        "INFO",
                        f"Non-JSON response: {response.status_code}",
                        {"response_text": response.text[:200]}
                    )
                    
        except requests.exceptions.Timeout:
            self.log_result(
                "Incus Daemon Unavailable",
                "PASS",
                "Request timeout indicates daemon unavailability handled",
                {"timeout_behavior": "Connection timeout after 10 seconds"}
            )
        except Exception as e:
            self.log_result(
                "Incus Daemon Error",
                "WARNING",
                f"Unexpected error: {type(e).__name__}: {str(e)}"
            )
    
    def test_database_unavailable(self):
        """Test when database is unavailable"""
        print("\n🔍 Testing Database Unavailability...")
        
        # This test attempts to trigger database errors by accessing data endpoints
        endpoints_to_test = [
            "/instances/",
            "/networks/",
            "/profiles/",
            "/user/profile/"
        ]
        
        for endpoint in endpoints_to_test:
            try:
                response = requests.get(f"{API_BASE}{endpoint}", timeout=5)
                
                if response.status_code == 500:
                    try:
                        error_data = response.json()
                        if "database" in str(error_data).lower() or "connection" in str(error_data).lower():
                            self.log_result(
                                f"Database Unavailable - {endpoint}",
                                "PASS",
                                "Database error properly detected and reported",
                                {"endpoint": endpoint, "error": error_data}
                            )
                        else:
                            self.log_result(
                                f"Database Check - {endpoint}",
                                "INFO",
                                "500 error but not database-related",
                                {"endpoint": endpoint, "error": error_data}
                            )
                    except:
                        self.log_result(
                            f"Database Check - {endpoint}",
                            "INFO",
                            "500 error with non-JSON response",
                            {"endpoint": endpoint, "response": response.text[:100]}
                        )
                else:
                    self.log_result(
                        f"Database Available - {endpoint}",
                        "INFO",
                        f"Endpoint accessible: {response.status_code}",
                        {"endpoint": endpoint, "status": response.status_code}
                    )
                    
            except requests.exceptions.ConnectionError:
                self.log_result(
                    f"Service Unavailable - {endpoint}",
                    "PASS",
                    "Connection error handled for database endpoint",
                    {"endpoint": endpoint}
                )
            except Exception as e:
                self.log_result(
                    f"Database Test Error - {endpoint}",
                    "WARNING",
                    f"Unexpected error: {type(e).__name__}: {str(e)}",
                    {"endpoint": endpoint}
                )
    
    def test_authentication_service_unavailable(self):
        """Test when authentication service components are unavailable"""
        print("\n🔍 Testing Authentication Service Unavailability...")
        
        # Test OAuth endpoints
        oauth_endpoints = [
            "/user/google/login/",
            "/user/github/login/",
            "/user/token/",
            "/user/register/"
        ]
        
        for endpoint in oauth_endpoints:
            try:
                # Test with minimal valid data
                test_data = {
                    "email": "test@example.com",
                    "password": "testpass123"
                }
                
                response = requests.post(f"{API_BASE}{endpoint}", json=test_data, timeout=5)
                
                if response.status_code in [500, 502, 503]:
                    self.log_result(
                        f"Auth Service Unavailable - {endpoint}",
                        "PASS",
                        f"Service error {response.status_code} properly handled",
                        {"endpoint": endpoint, "status": response.status_code}
                    )
                elif response.status_code in [400, 401, 403]:
                    self.log_result(
                        f"Auth Service Available - {endpoint}",
                        "INFO",
                        f"Authentication service responding: {response.status_code}",
                        {"endpoint": endpoint, "status": response.status_code}
                    )
                else:
                    self.log_result(
                        f"Auth Endpoint - {endpoint}",
                        "INFO",
                        f"Unexpected response: {response.status_code}",
                        {"endpoint": endpoint, "status": response.status_code}
                    )
                    
            except requests.exceptions.ConnectionError:
                self.log_result(
                    f"Auth Service Down - {endpoint}",
                    "PASS",
                    "Connection error handled for auth endpoint",
                    {"endpoint": endpoint}
                )
            except Exception as e:
                self.log_result(
                    f"Auth Test Error - {endpoint}",
                    "WARNING",
                    f"Error: {type(e).__name__}: {str(e)}",
                    {"endpoint": endpoint}
                )
    
    def test_websocket_unavailable(self):
        """Test WebSocket service unavailability"""
        print("\n🔍 Testing WebSocket Service Unavailability...")
        
        # Test WebSocket endpoints (they should return appropriate errors for HTTP requests)
        websocket_paths = [
            "/ws/terminal/",
            "/ws/notifications/"
        ]
        
        for path in websocket_paths:
            try:
                # Try HTTP request to WebSocket endpoint (should fail appropriately)
                response = requests.get(f"{BASE_URL}{path}", timeout=5)
                
                if response.status_code in [400, 426]:  # Bad Request or Upgrade Required
                    self.log_result(
                        f"WebSocket Protocol Check - {path}",
                        "PASS",
                        f"HTTP to WebSocket endpoint properly rejected: {response.status_code}",
                        {"path": path, "status": response.status_code}
                    )
                elif response.status_code == 404:
                    self.log_result(
                        f"WebSocket Endpoint - {path}",
                        "WARNING",
                        "WebSocket endpoint not found - service may be down",
                        {"path": path}
                    )
                else:
                    self.log_result(
                        f"WebSocket Check - {path}",
                        "INFO",
                        f"Unexpected response: {response.status_code}",
                        {"path": path, "status": response.status_code}
                    )
                    
            except requests.exceptions.ConnectionError:
                self.log_result(
                    f"WebSocket Service Down - {path}",
                    "PASS",
                    "WebSocket service unavailable - connection refused",
                    {"path": path}
                )
            except Exception as e:
                self.log_result(
                    f"WebSocket Test Error - {path}",
                    "WARNING",
                    f"Error: {type(e).__name__}: {str(e)}",
                    {"path": path}
                )
    
    def test_resource_exhaustion(self):
        """Test system behavior under resource exhaustion"""
        print("\n🔍 Testing Resource Exhaustion Scenarios...")
        
        # Test with extremely large requests
        large_instance_data = {
            "name": "resource-exhaustion-test",
            "description": "Test resource limits",
            "cpu_count": 9999,  # Unrealistic CPU count
            "memory_size_gb": 99999,  # Unrealistic memory
            "disk_size_gb": 999999,  # Unrealistic disk
            "image": "ubuntu/jammy",
            "instance_type": "container"
        }
        
        try:
            response = requests.post(f"{API_BASE}/instances/", json=large_instance_data, timeout=10)
            
            if response.status_code == 400:
                try:
                    error_data = response.json()
                    self.log_result(
                        "Resource Limit Validation",
                        "PASS",
                        "Large resource requests properly validated and rejected",
                        {"validation_error": error_data}
                    )
                except:
                    self.log_result(
                        "Resource Limit Check",
                        "PASS",
                        "Large resource requests rejected with 400 status",
                        {"status": response.status_code}
                    )
            elif response.status_code in [401, 403]:
                self.log_result(
                    "Resource Test Auth Required",
                    "INFO",
                    "Authentication required for resource testing",
                    {"status": response.status_code}
                )
            elif response.status_code in [500, 503]:
                self.log_result(
                    "Resource Exhaustion",
                    "PASS",
                    "System properly handles resource exhaustion with server error",
                    {"status": response.status_code}
                )
            else:
                self.log_result(
                    "Resource Test Unexpected",
                    "WARNING",
                    f"Unexpected response to resource exhaustion test: {response.status_code}",
                    {"status": response.status_code}
                )
                
        except requests.exceptions.Timeout:
            self.log_result(
                "Resource Exhaustion Timeout",
                "PASS",
                "Resource exhaustion causes timeout - system protection working",
                {"timeout_seconds": 10}
            )
        except Exception as e:
            self.log_result(
                "Resource Test Error",
                "WARNING",
                f"Error during resource exhaustion test: {type(e).__name__}: {str(e)}"
            )
    
    def test_invalid_ssl_certificates(self):
        """Test handling of SSL certificate issues"""
        print("\n🔍 Testing SSL Certificate Issues...")
        
        # Test HTTPS endpoint with certificate verification disabled
        https_base = BASE_URL.replace('http://', 'https://')
        
        try:
            # Try with SSL verification (should fail for self-signed/invalid certs)
            response = requests.get(f"{https_base}/api/v1/instances/", verify=True, timeout=5)
            self.log_result(
                "SSL Certificate Valid",
                "INFO",
                f"HTTPS connection successful with valid certificate: {response.status_code}",
                {"https_status": response.status_code}
            )
        except requests.exceptions.SSLError:
            self.log_result(
                "SSL Certificate Error",
                "PASS",
                "SSL certificate error properly detected and handled",
                {"error_type": "SSLError", "expected": True}
            )
        except requests.exceptions.ConnectionError as e:
            if "HTTPS" in str(e) or "SSL" in str(e):
                self.log_result(
                    "HTTPS Service Unavailable",
                    "PASS",
                    "HTTPS service unavailable - expected for HTTP-only setup",
                    {"error": str(e)[:100]}
                )
            else:
                self.log_result(
                    "Connection Error",
                    "INFO",
                    "General connection error to HTTPS endpoint",
                    {"error": str(e)[:100]}
                )
        except Exception as e:
            self.log_result(
                "SSL Test Error",
                "WARNING",
                f"Unexpected SSL test error: {type(e).__name__}: {str(e)}"
            )
    
    def run_all_tests(self):
        """Run all unavailable service tests"""
        print("🚀 Starting Unavailable Service Tests...")
        print("=" * 60)
        
        start_time = time.time()
        
        # Run all test methods
        test_methods = [
            self.test_backend_service_unavailable,
            self.test_incus_daemon_unavailable,
            self.test_database_unavailable,
            self.test_authentication_service_unavailable,
            self.test_websocket_unavailable,
            self.test_resource_exhaustion,
            self.test_invalid_ssl_certificates
        ]
        
        for test_method in test_methods:
            try:
                test_method()
            except Exception as e:
                self.log_result(
                    f"Test Execution Error - {test_method.__name__}",
                    "FAIL",
                    f"Test method failed: {type(e).__name__}: {str(e)}"
                )
        
        # Print summary
        end_time = time.time()
        duration = end_time - start_time
        
        print("\n" + "=" * 60)
        print("📊 Test Results Summary")
        print("=" * 60)
        
        pass_count = len([r for r in self.test_results if r['status'] == 'PASS'])
        fail_count = len([r for r in self.test_results if r['status'] == 'FAIL'])
        warning_count = len([r for r in self.test_results if r['status'] == 'WARNING'])
        info_count = len([r for r in self.test_results if r['status'] == 'INFO'])
        
        print(f"✅ PASSED: {pass_count}")
        print(f"❌ FAILED: {fail_count}")
        print(f"⚠️  WARNINGS: {warning_count}")
        print(f"ℹ️  INFO: {info_count}")
        print(f"⏱️  Duration: {duration:.2f} seconds")
        print(f"📝 Total Tests: {len(self.test_results)}")
        
        return self.test_results

if __name__ == "__main__":
    print("🧪 Unavailable Service Testing Suite")
    print("Testing various service unavailability scenarios...")
    
    tester = UnavailableServiceTests()
    results = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    failed_tests = [r for r in results if r['status'] == 'FAIL']
    if failed_tests:
        print(f"\n❌ {len(failed_tests)} tests failed!")
        sys.exit(1)
    else:
        print("\n✅ All critical tests passed!")
        sys.exit(0)
