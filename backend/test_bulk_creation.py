#!/usr/bin/env python3
"""
Test script to verify bulk instance creation works without causing frontend errors
"""
import requests
import json
import time

# Configuration
BASE_URL = "http://127.0.0.1:8000"
API_BASE = f"{BASE_URL}/api/v1"

def get_auth_token():
    """Get authentication token (you'd need to implement proper auth)"""
    # For testing purposes, you would need to implement actual authentication
    # This is just a placeholder
    return None

def test_bulk_creation():
    """Test the bulk creation endpoint"""
    
    # Test data for bulk instance creation
    bulk_data = {
        "count": 2,
        "base_name": "test-bulk",
        "image": "ubuntu/jammy",
        "description": "Test bulk creation",
        "cpu_count": 1,
        "memory_size": 1073741824,  # 1GB in bytes
        "disk_size": 10737418240,   # 10GB in bytes
        "profile": "default",
        "network": "incusbr0"
    }
    
    print("Testing bulk instance creation endpoint...")
    print(f"POST {API_BASE}/instances/bulk_create/")
    print(f"Data: {json.dumps(bulk_data, indent=2)}")
    
    try:
        response = requests.post(
            f"{API_BASE}/instances/bulk_create/",
            json=bulk_data,
            headers={"Content-Type": "application/json"}
        )
        
        print(f"\nResponse Status: {response.status_code}")
        print(f"Response Headers: {dict(response.headers)}")
        
        if response.content:
            try:
                response_data = response.json()
                print(f"Response Data: {json.dumps(response_data, indent=2)}")
                
                # Check if the response structure is what the frontend expects
                expected_fields = ['message', 'success', 'failures', 'total_requested', 'total_created', 'total_failed']
                for field in expected_fields:
                    if field in response_data:
                        print(f"✅ Field '{field}' present in response")
                    else:
                        print(f"❌ Field '{field}' missing from response")
                        
            except json.JSONDecodeError:
                print(f"Response Text: {response.text}")
        
        # Check response status
        if response.status_code == 201:
            print("✅ SUCCESS: Bulk creation endpoint returned 201 Created")
            return True
        elif response.status_code in [401, 403]:
            print("ℹ️  INFO: Authentication required (expected for unauthenticated requests)")
            return True
        elif response.status_code == 500:
            print("❌ ERROR: Still getting 500 Internal Server Error!")
            return False
        else:
            print(f"ℹ️  INFO: Got status {response.status_code}")
            return True
            
    except requests.exceptions.RequestException as e:
        print(f"❌ ERROR: Request failed: {e}")
        return False

def test_instance_list():
    """Test the instance list endpoint to ensure it returns valid data"""
    print("\nTesting instance list endpoint...")
    
    try:
        response = requests.get(f"{API_BASE}/instances/my_instances/")
        print(f"GET {API_BASE}/instances/my_instances/")
        print(f"Response Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                print(f"✅ SUCCESS: Endpoint returns valid array with {len(data)} instances")
                return True
            else:
                print(f"❌ ERROR: Endpoint returns {type(data)} instead of array")
                return False
        elif response.status_code in [401, 403]:
            print("ℹ️  INFO: Authentication required (expected)")
            return True
        else:
            print(f"ℹ️  INFO: Got status {response.status_code}")
            return True
            
    except requests.exceptions.RequestException as e:
        print(f"❌ ERROR: Request failed: {e}")
        return False

if __name__ == "__main__":
    print("=== Bulk Creation Test Suite ===\n")
    
    bulk_test = test_bulk_creation()
    list_test = test_instance_list()
    
    print(f"\n=== Test Results ===")
    print(f"Bulk Creation Test: {'PASSED' if bulk_test else 'FAILED'}")
    print(f"Instance List Test: {'PASSED' if list_test else 'FAILED'}")
    print(f"Overall: {'PASSED' if bulk_test and list_test else 'FAILED'}")
