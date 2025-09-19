import pylxd
import pylxd.exceptions

_client = None

def get_incus_client():
    """
    Returns a singleton instance of the pylxd client.
    Handles connection errors gracefully.
    """
    global _client
    if _client:
        return _client

    try:
        # Connect via UNIX socket, as we established this is the best method.
        _client = pylxd.Client(endpoint='/var/lib/incus/unix.socket')
        
        # Test the connection by trying to access a simple property
        try:
            # Try to get server info to verify connection
            _ = _client.host_info  # This will raise if not connected
            return _client
        except Exception as conn_error:
            print(f"Connection test failed: {conn_error}")
            _client = None
            return None
            
    except pylxd.exceptions.ClientConnectionFailed as e:
        # This will be caught by our API views and returned as a 500 error.
        print(f"FATAL: Could not connect to Incus daemon: {e}")
        # Return None so callers know the connection failed.
        return None
    except Exception as e:
        print(f"An unexpected error occurred during Incus client initialization: {e}")
        return None


def get_instance_resources(instance_name):
    """
    Get real-time resource usage for an instance from Incus.
    Returns dict with CPU, memory, and disk usage.
    """
    client = get_incus_client()
    if not client:
        print(f"No Incus client available for {instance_name}")
        return None
    
    try:
        # Get the instance
        instance = client.instances.get(instance_name)
        print(f"Got instance {instance_name}, status: {instance.status}")
        
        # Check if instance is running
        if instance.status != 'Running':
            return {
                'cpu_usage': 0.0,
                'memory_usage': 0,
                'disk_usage': 0,
                'status': instance.status
            }
        
        # Get instance state (includes resource usage)
        state = instance.state()
        print(f"Instance state for {instance_name}: {state}")
        
        # Extract resource usage
        cpu_usage = 0.0
        memory_usage = 0
        disk_usage = 0
        
        # CPU usage (nanoseconds of CPU time used)
        # Note: CPU usage from Incus is cumulative time, not real-time percentage
        # For now, we'll convert to a reasonable approximation
        if hasattr(state, 'cpu') and state.cpu:
            cpu_usage_ns = state.cpu.get('usage', 0.0)
            print(f"CPU usage for {instance_name}: {cpu_usage_ns} nanoseconds")
            
            # Convert nanoseconds to a percentage approximation
            # This is not perfect but better than raw nanoseconds
            if cpu_usage_ns > 0:
                # Very rough approximation: assume 1 second of CPU time = high usage
                cpu_usage = min((cpu_usage_ns / 1000000000) / 10, 100.0)  # Normalize and cap at 100%
            else:
                cpu_usage = 0.0
                
            print(f"Approximated CPU usage for {instance_name}: {cpu_usage}%")
        
        # Memory usage (bytes)
        if hasattr(state, 'memory') and state.memory:
            memory_usage = state.memory.get('usage', 0)
            print(f"Memory usage for {instance_name}: {memory_usage} bytes")
        
        # Disk usage (sum of all disks)
        if hasattr(state, 'disk') and state.disk:
            for disk_name, disk_info in state.disk.items():
                if isinstance(disk_info, dict) and 'usage' in disk_info:
                    disk_usage += disk_info['usage']
            print(f"Disk usage for {instance_name}: {disk_usage} bytes")
        
        result = {
            'cpu_usage': cpu_usage,
            'memory_usage': memory_usage,
            'disk_usage': disk_usage,
            'status': instance.status
        }
        print(f"Final resource data for {instance_name}: {result}")
        return result
        
    except Exception as e:
        print(f"Error getting resource usage for instance {instance_name}: {e}")
        return None


def get_all_instances_resources():
    """
    Get resource usage for all instances.
    Returns dict mapping instance names to their resource usage.
    """
    client = get_incus_client()
    if not client:
        return {}
    
    try:
        instances = client.instances.all()
        resources = {}
        
        for instance in instances:
            resource_data = get_instance_resources(instance.name)
            if resource_data:
                resources[instance.name] = resource_data
        
        return resources
        
    except Exception as e:
        print(f"Error getting resources for all instances: {e}")
        return {}
