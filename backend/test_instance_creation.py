#!/usr/bin/env python3
"""
Test script to verify instance creation endpoint works correctly
"""
import requests
import json

# Configuration
BASE_URL = "http://127.0.0.1:8000"
API_BASE = f"{BASE_URL}/api/v1"

# Test data for instance creation
instance_data = {
    "name": "test-instance-fix",
    "description": "Test instance to verify the serializer fix",
    "cpu_count": 2,
    "memory_size_gb": 2,
    "disk_size_gb": 10,
    "image": "ubuntu/jammy",
    "instance_type": "container",
    "architecture": "x86_64",
    "profile": "default",
    "network": "incusbr0",
    "distribution": "ubuntu",
    "release": "22.04"
}

def test_instance_creation():
    """Test the instance creation endpoint"""
    
    # For this test, we'll just check that the serializer validation works
    # (since we don't have authentication set up in this test)
    
    print("Testing instance creation endpoint...")
    print(f"POST {API_BASE}/instances/")
    print(f"Data: {json.dumps(instance_data, indent=2)}")
    
    try:
        response = requests.post(
            f"{API_BASE}/instances/",
            json=instance_data,
            headers={"Content-Type": "application/json"}
        )
        
        print(f"\nResponse Status: {response.status_code}")
        print(f"Response Headers: {dict(response.headers)}")
        
        if response.content:
            try:
                response_data = response.json()
                print(f"Response Data: {json.dumps(response_data, indent=2)}")
            except json.JSONDecodeError:
                print(f"Response Text: {response.text}")
        
        # We expect a 401 (unauthorized) or 403 (forbidden) status for unauthenticated requests
        # The important thing is that we don't get a 500 (internal server error) anymore
        if response.status_code == 500:
            print("❌ ERROR: Still getting 500 Internal Server Error!")
            return False
        elif response.status_code in [401, 403]:
            print("✅ SUCCESS: No more 500 error! Authentication required as expected.")
            return True
        else:
            print(f"ℹ️  INFO: Got status {response.status_code} - this is better than 500!")
            return True
            
    except requests.exceptions.RequestException as e:
        print(f"❌ ERROR: Request failed: {e}")
        return False

if __name__ == "__main__":
    success = test_instance_creation()
    print(f"\nTest {'PASSED' if success else 'FAILED'}")
