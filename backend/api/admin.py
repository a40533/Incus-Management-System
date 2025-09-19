from django.contrib import admin
from .models import Instance, InstanceEvent, InstanceResourceUsage

@admin.register(Instance)
class InstanceAdmin(admin.ModelAdmin):
    """Admin interface for Instance model"""
    list_display = [
        'name', 'user', 'status', 'instance_type', 'architecture',
        'cpu_count', 'memory_size_display', 'disk_size_display',
        'distribution', 'release', 'created_at', 'last_started'
    ]
    list_filter = [
        'status', 'instance_type', 'architecture', 'distribution',
        'created_at', 'last_started', 'user'
    ]
    search_fields = [
        'name', 'description', 'user__username', 'user__email',
        'user__full_name', 'image_name'
    ]
    readonly_fields = [
        'created_at', 'updated_at', 'events', 'resource_history',
        'is_running', 'is_stopped', 'user_email', 'user_full_name'
    ]
    list_per_page = 25
    ordering = ['-created_at']
    
    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'description', 'user', 'status')
        }),
        ('Instance Configuration', {
            'fields': (
                'instance_type', 'architecture', 'cpu_count',
                'memory_size', 'disk_size'
            )
        }),
        ('Image Information', {
            'fields': (
                'image_name', 'image_fingerprint', 'image_architecture'
            )
        }),
        ('Network Configuration', {
            'fields': (
                'ipv4_addresses', 'ipv6_addresses', 'mac_addresses'
            )
        }),
        ('Location & Distribution', {
            'fields': ('location', 'distribution', 'release')
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at', 'last_started', 'last_stopped')
        }),
        ('Resource Usage', {
            'fields': ('cpu_usage', 'memory_usage', 'disk_usage')
        }),
        ('Backup & Snapshots', {
            'fields': ('last_backup', 'backup_count', 'snapshot_count')
        }),
        ('Additional Information', {
            'fields': ('tags', 'config', 'devices', 'notes')
        }),
        ('Computed Fields', {
            'fields': ('is_running', 'is_stopped', 'user_email', 'user_full_name'),
            'classes': ('collapse',)
        }),
    )
    
    def memory_size_display(self, obj):
        """Display memory size in human-readable format"""
        if obj.memory_size:
            return f"{obj.get_memory_size_mb()} MB"
        return "0 MB"
    memory_size_display.short_description = "Memory Size"
    
    def disk_size_display(self, obj):
        """Display disk size in human-readable format"""
        if obj.disk_size:
            return f"{obj.get_disk_size_gb()} GB"
        return "0 GB"
    disk_size_display.short_description = "Disk Size"
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('user')


@admin.register(InstanceEvent)
class InstanceEventAdmin(admin.ModelAdmin):
    """Admin interface for InstanceEvent model"""
    list_display = [
        'instance', 'user', 'event_type', 'description',
        'timestamp'
    ]
    list_filter = [
        'event_type', 'timestamp', 'user', 'instance'
    ]
    search_fields = [
        'instance__name', 'user__username', 'user__email',
        'description', 'metadata'
    ]
    readonly_fields = ['timestamp']
    list_per_page = 25
    ordering = ['-timestamp']
    
    fieldsets = (
        ('Event Information', {
            'fields': ('instance', 'user', 'event_type', 'description')
        }),
        ('Additional Data', {
            'fields': ('metadata', 'timestamp')
        }),
    )
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('instance', 'user')


@admin.register(InstanceResourceUsage)
class InstanceResourceUsageAdmin(admin.ModelAdmin):
    """Admin interface for InstanceResourceUsage model"""
    list_display = [
        'instance', 'timestamp', 'cpu_usage', 'memory_usage_display',
        'disk_usage_display', 'network_in_display', 'network_out_display'
    ]
    list_filter = [
        'timestamp', 'instance', 'instance__user'
    ]
    search_fields = [
        'instance__name', 'instance__user__username',
        'instance__user__email'
    ]
    readonly_fields = ['timestamp']
    list_per_page = 25
    ordering = ['-timestamp']
    
    fieldsets = (
        ('Instance Information', {
            'fields': ('instance', 'timestamp')
        }),
        ('Resource Metrics', {
            'fields': (
                'cpu_usage', 'memory_usage', 'disk_usage',
                'network_in', 'network_out'
            )
        }),
    )
    
    def memory_usage_display(self, obj):
        """Display memory usage in human-readable format"""
        if obj.memory_usage:
            return f"{obj.memory_usage / (1024 * 1024):.2f} MB"
        return "0 MB"
    memory_usage_display.short_description = "Memory Usage"
    
    def disk_usage_display(self, obj):
        """Display disk usage in human-readable format"""
        if obj.disk_usage:
            return f"{obj.disk_usage / (1024 * 1024 * 1024):.2f} GB"
        return "0 GB"
    disk_usage_display.short_description = "Disk Usage"
    
    def network_in_display(self, obj):
        """Display network in in human-readable format"""
        if obj.network_in:
            return f"{obj.network_in / (1024 * 1024):.2f} MB"
        return "0 MB"
    network_in_display.short_description = "Network In"
    
    def network_out_display(self, obj):
        """Display network out in human-readable format"""
        if obj.network_out:
            return f"{obj.network_out / (1024 * 1024):.2f} MB"
        return "0 MB"
    network_out_display.short_description = "Network Out"
    
    def get_queryset(self, request):
        """Optimize queryset with select_related"""
        return super().get_queryset(request).select_related('instance', 'instance__user')
