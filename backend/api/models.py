from django.db import models
from django.contrib.auth.models import User
from userauths.models import User as CustomUser
# Create your models here.

class Instance(models.Model):
    """
    Model to store information about instances created by users.
    This separates instances by user and tracks all relevant metadata.
    """
    
    # Instance identification
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    
    # User relationship
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='instances')
    
    # Instance status and state
    STATUS_CHOICES = [
        ('running', 'Running'),
        ('stopped', 'Stopped'),
        ('starting', 'Starting'),
        ('stopping', 'Stopping'),
        ('error', 'Error'),
        ('unknown', 'Unknown'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='unknown')
    
    # Instance configuration
    instance_type = models.CharField(max_length=100, blank=True, null=True)  # e.g., 'container', 'virtual-machine'
    architecture = models.CharField(max_length=50, blank=True, null=True)  # e.g., 'x86_64', 'aarch64'
    cpu_count = models.IntegerField(default=1)
    memory_size = models.BigIntegerField(default=0)  # in bytes
    disk_size = models.BigIntegerField(default=0)    # in bytes
    
    # Image information
    image_name = models.CharField(max_length=255, blank=True, null=True)
    image_fingerprint = models.CharField(max_length=255, blank=True, null=True)
    image_architecture = models.CharField(max_length=50, blank=True, null=True)
    
    # Network configuration
    ipv4_addresses = models.JSONField(default=list, blank=True)  # Store list of IPv4 addresses
    ipv6_addresses = models.JSONField(default=list, blank=True)  # Store list of IPv6 addresses
    mac_addresses = models.JSONField(default=list, blank=True)   # Store list of MAC addresses
    
    # Location and distribution
    location = models.CharField(max_length=100, blank=True, null=True)
    distribution = models.CharField(max_length=100, blank=True, null=True)  # e.g., 'ubuntu', 'debian'
    release = models.CharField(max_length=100, blank=True, null=True)      # e.g., '22.04', '12'
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_started = models.DateTimeField(blank=True, null=True)
    last_stopped = models.DateTimeField(blank=True, null=True)
    
    # Additional metadata
    tags = models.JSONField(default=dict, blank=True)  # Store custom tags/labels
    config = models.JSONField(default=dict, blank=True)  # Store instance configuration
    devices = models.JSONField(default=dict, blank=True)  # Store device configurations
    
    # Resource usage tracking
    cpu_usage = models.FloatField(default=0.0)  # CPU usage percentage
    memory_usage = models.BigIntegerField(default=0)  # Current memory usage in bytes
    disk_usage = models.BigIntegerField(default=0)    # Current disk usage in bytes
    
    # Backup and snapshot information
    last_backup = models.DateTimeField(blank=True, null=True)
    backup_count = models.IntegerField(default=0)
    snapshot_count = models.IntegerField(default=0)
    
    # Notes and comments
    notes = models.TextField(blank=True, null=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Instance'
        verbose_name_plural = 'Instances'
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['instance_type', 'architecture']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.user.username})"
    
    def get_memory_size_mb(self):
        """Return memory size in MB"""
        return round(self.memory_size / (1024 * 1024), 2)
    
    def get_disk_size_gb(self):
        """Return disk size in GB"""
        return round(self.disk_size / (1024 * 1024 * 1024), 2)
    
    def get_memory_usage_mb(self):
        """Return current memory usage in MB"""
        return round(self.memory_usage / (1024 * 1024), 2)
    
    def get_disk_usage_gb(self):
        """Return current disk usage in GB"""
        return round(self.disk_usage / (1024 * 1024 * 1024), 2)
    
    @property
    def is_running(self):
        """Check if instance is currently running"""
        return self.status == 'running'
    
    @property
    def is_stopped(self):
        """Check if instance is currently stopped"""
        return self.status == 'stopped'
    
    @property
    def user_email(self):
        """Get user email for easy access"""
        return self.user.email
    
    @property
    def user_full_name(self):
        """Get user full name for easy access"""
        return self.user.full_name


class InstanceEvent(models.Model):
    """
    Model to track events and actions performed on instances.
    Useful for audit trails and debugging.
    """
    
    EVENT_TYPES = [
        ('created', 'Created'),
        ('started', 'Started'),
        ('stopped', 'Stopped'),
        ('restarted', 'Restarted'),
        ('deleted', 'Deleted'),
        ('backup_created', 'Backup Created'),
        ('snapshot_created', 'Snapshot Created'),
        ('config_changed', 'Configuration Changed'),
        ('error', 'Error'),
        ('other', 'Other'),
    ]

    instance = models.ForeignKey(Instance, on_delete=models.CASCADE, related_name='events', null=True, blank=True)
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='instance_events')
    event_type = models.CharField(max_length=50, choices=EVENT_TYPES)
    description = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)  # Additional event data
    timestamp = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['instance', 'timestamp']),
            models.Index(fields=['user', 'timestamp']),
            models.Index(fields=['event_type', 'timestamp']),
        ]
    
    def __str__(self):
        if self.instance:
            return f"{self.event_type} on {self.instance.name} by {self.user.username}"
        else:
            return f"{self.event_type} by {self.user.username}"


class InstanceResourceUsage(models.Model):
    """
    Model to track historical resource usage of instances.
    Useful for monitoring and capacity planning.
    """
    
    instance = models.ForeignKey(Instance, on_delete=models.CASCADE, related_name='resource_history')
    timestamp = models.DateTimeField(auto_now_add=True)
    
    # Resource metrics
    cpu_usage = models.FloatField()  # CPU usage percentage
    memory_usage = models.BigIntegerField()  # Memory usage in bytes
    disk_usage = models.BigIntegerField()    # Disk usage in bytes
    network_in = models.BigIntegerField(default=0)   # Network bytes received
    network_out = models.BigIntegerField(default=0)  # Network bytes sent
    
    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['instance', 'timestamp']),
            models.Index(fields=['timestamp']),
        ]
    
    def __str__(self):
        return f"Resource usage for {self.instance.name} at {self.timestamp}"
    
    def get_memory_usage_mb(self):
        """Return memory usage in MB"""
        return round(self.memory_usage / (1024 * 1024), 2)
    
    def get_disk_usage_gb(self):
        """Return disk usage in GB"""
        return round(self.disk_usage / (1024 * 1024 * 1024), 2)
    
    def get_network_in_mb(self):
        """Return network in usage in MB"""
        return round(self.network_in / (1024 * 1024), 2)
    
    def get_network_out_mb(self):
        """Return network out usage in MB"""
        return round(self.network_out / (1024 * 1024), 2)


class Network(models.Model):
    """
    Model to store information about networks in the Incus system.
    """
    
    # Network identification
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    
    # User relationship
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='networks')
    
    # Network configuration
    network_type = models.CharField(max_length=50, default='bridge')  # bridge, macvlan, ovn, etc.
    managed = models.BooleanField(default=True)
    
    # Network settings
    ipv4_address = models.GenericIPAddressField(protocol='IPv4', blank=True, null=True)
    ipv4_size = models.IntegerField(blank=True, null=True)  # Subnet size (e.g., 24 for /24)
    ipv6_address = models.GenericIPAddressField(protocol='IPv6', blank=True, null=True)
    ipv6_size = models.IntegerField(blank=True, null=True)  # Subnet size (e.g., 64 for /64)
    
    # DHCP configuration
    dhcp_enabled = models.BooleanField(default=True)
    dhcp_start = models.GenericIPAddressField(protocol='IPv4', blank=True, null=True)
    dhcp_end = models.GenericIPAddressField(protocol='IPv4', blank=True, null=True)
    
    # DNS configuration
    dns_enabled = models.BooleanField(default=True)
    dns_servers = models.JSONField(default=list, blank=True)
    
    # Additional configuration
    config = models.JSONField(default=dict, blank=True)  # Store additional network configuration
    tags = models.JSONField(default=dict, blank=True)  # Store custom tags/labels
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Status
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('error', 'Error'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Network'
        verbose_name_plural = 'Networks'
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['network_type', 'status']),
            models.Index(fields=['name']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.user.username})"
    
    @property
    def ipv4_subnet(self):
        """Get IPv4 subnet in CIDR notation"""
        if self.ipv4_address and self.ipv4_size:
            return f"{self.ipv4_address}/{self.ipv4_size}"
        return None
    
    @property
    def ipv6_subnet(self):
        """Get IPv6 subnet in CIDR notation"""
        if self.ipv6_address and self.ipv6_size:
            return f"{self.ipv6_address}/{self.ipv6_size}"
        return None


class Profile(models.Model):
    """
    Model to store information about profiles in the Incus system.
    """
    
    # Profile identification
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    
    # User relationship
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='incus_profiles')
    
    # Profile configuration
    config = models.JSONField(default=dict, blank=True)  # Store profile configuration
    devices = models.JSONField(default=dict, blank=True)  # Store device configurations
    
    # Profile settings
    used_by = models.JSONField(default=list, blank=True)  # List of instances using this profile
    restricted = models.BooleanField(default=False)  # Whether profile is restricted to specific users
    
    # Additional metadata
    tags = models.JSONField(default=dict, blank=True)  # Store custom tags/labels
    notes = models.TextField(blank=True, null=True)
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Status
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('inactive', 'Inactive'),
        ('deprecated', 'Deprecated'),
    ]
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    
    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Profile'
        verbose_name_plural = 'Profiles'
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['name']),
            models.Index(fields=['restricted']),
        ]
    
    def __str__(self):
        return f"{self.name} ({self.user.username})"
    
    @property
    def instance_count(self):
        """Get count of instances using this profile"""
        return len(self.used_by) if self.used_by else 0
