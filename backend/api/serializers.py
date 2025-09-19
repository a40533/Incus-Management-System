from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password

from userauths.models import User
from .models import Instance, InstanceEvent, InstanceResourceUsage, Network, Profile as IncusProfile


class UserSerializer(serializers.ModelSerializer):
    """Simplified User serializer for API use"""
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'full_name']
        ref_name = 'APIUser'


class InstanceResourceUsageSerializer(serializers.ModelSerializer):
    """Serializer for InstanceResourceUsage model"""
    memory_usage_mb = serializers.SerializerMethodField()
    disk_usage_gb = serializers.SerializerMethodField()
    
    class Meta:
        model = InstanceResourceUsage
        fields = [
            'id', 'timestamp', 'cpu_usage', 'memory_usage', 'disk_usage',
            'network_in', 'network_out', 'memory_usage_mb', 'disk_usage_gb'
        ]
        read_only_fields = ['id', 'timestamp']
    
    def get_memory_usage_mb(self, obj):
        return obj.memory_usage / (1024 * 1024) if obj.memory_usage else 0
    
    def get_disk_usage_gb(self, obj):
        return obj.disk_usage / (1024 * 1024 * 1024) if obj.disk_usage else 0


class InstanceEventSerializer(serializers.ModelSerializer):
    """Serializer for InstanceEvent model"""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = InstanceEvent
        fields = [
            'id', 'instance', 'user', 'event_type', 'description',
            'metadata', 'timestamp'
        ]
        read_only_fields = ['id', 'timestamp']


class InstanceSerializer(serializers.ModelSerializer):
    """Serializer for Instance model"""
    user = UserSerializer(read_only=True)
    events = InstanceEventSerializer(many=True, read_only=True)
    resource_history = InstanceResourceUsageSerializer(many=True, read_only=True)
    
    # Computed fields
    memory_size_mb = serializers.SerializerMethodField()
    disk_size_gb = serializers.SerializerMethodField()
    memory_usage_mb = serializers.SerializerMethodField()
    disk_usage_gb = serializers.SerializerMethodField()
    is_running = serializers.ReadOnlyField()
    is_stopped = serializers.ReadOnlyField()
    user_email = serializers.ReadOnlyField()
    user_full_name = serializers.ReadOnlyField()
    
    class Meta:
        model = Instance
        fields = [
            'id', 'name', 'description', 'user', 'status', 'instance_type',
            'architecture', 'cpu_count', 'memory_size', 'disk_size',
            'image_name', 'image_fingerprint', 'image_architecture',
            'ipv4_addresses', 'ipv6_addresses', 'mac_addresses',
            'location', 'distribution', 'release', 'created_at', 'updated_at',
            'last_started', 'last_stopped', 'tags', 'config', 'devices',
            'cpu_usage', 'memory_usage', 'disk_usage', 'last_backup',
            'backup_count', 'snapshot_count', 'notes', 'events',
            'resource_history', 'memory_size_mb', 'disk_size_gb',
            'memory_usage_mb', 'disk_usage_gb', 'is_running', 'is_stopped',
            'user_email', 'user_full_name'
        ]
        read_only_fields = [
            'id', 'created_at', 'updated_at', 'events', 'resource_history',
            'is_running', 'is_stopped', 'user_email', 'user_full_name'
        ]
    
    def get_memory_size_mb(self, obj):
        return obj.get_memory_size_mb()
    
    def get_disk_size_gb(self, obj):
        return obj.get_disk_size_gb()
    
    def get_memory_usage_mb(self, obj):
        return obj.get_memory_usage_mb()
    
    def get_disk_usage_gb(self, obj):
        return obj.get_disk_usage_gb()
    
    def validate_name(self, value):
        """Validate instance name uniqueness"""
        if Instance.objects.filter(name=value).exists():
            raise serializers.ValidationError("An instance with this name already exists.")
        return value


class InstanceCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new instances"""
    image = serializers.CharField(source='image_name', required=False, allow_blank=True, help_text="Image alias (e.g., ubuntu/jammy)")
    memory_size_gb = serializers.IntegerField(write_only=True, min_value=1, max_value=128, help_text="Memory size in GB")
    disk_size_gb = serializers.IntegerField(write_only=True, min_value=1, max_value=1000, help_text="Disk size in GB")
    profile = serializers.CharField(required=False, allow_blank=True, default='default', help_text="Profile to apply to the instance")
    network = serializers.CharField(required=False, allow_blank=True, help_text="Network to attach to the instance (optional)")
    
    class Meta:
        model = Instance
        fields = [
            'name', 'cpu_count', 'memory_size_gb', 'disk_size_gb', 'image',
            'description', 'instance_type', 'architecture', 'profile', 'network',
            'image_fingerprint', 'image_architecture', 'location',
            'distribution', 'release', 'tags', 'config', 'devices', 'notes'
        ]
        extra_kwargs = {
            'description': {'required': False, 'allow_blank': True, 'default': ''},
            'instance_type': {'required': False, 'default': 'container'},
            'architecture': {'required': False, 'default': 'x86_64'},
            'image_fingerprint': {'required': False, 'allow_blank': True, 'default': ''},
            'image_architecture': {'required': False, 'allow_blank': True, 'default': ''},
            'location': {'required': False, 'default': 'local'},
            'distribution': {'required': False, 'default': 'ubuntu'},
            'release': {'required': False, 'default': '22.04'},
            'tags': {'required': False, 'default': dict},
            'config': {'required': False, 'default': dict},
            'devices': {'required': False, 'default': dict},
            'notes': {'required': False, 'allow_blank': True, 'default': ''},
        }
    
    def validate_name(self, value):
        """Validate instance name uniqueness"""
        if Instance.objects.filter(name=value).exists():
            raise serializers.ValidationError("An instance with this name already exists.")
        return value
    
    def validate(self, data):
        """Validate required fields and set defaults for optional fields"""
        if not data.get('instance_type'):
            data['instance_type'] = 'container'
        if not data.get('architecture'):
            data['architecture'] = 'x86_64'
        if not data.get('location'):
            data['location'] = 'local'
        if not data.get('distribution'):
            data['distribution'] = 'ubuntu'
        if not data.get('release'):
            data['release'] = '22.04'
        if not data.get('tags'):
            data['tags'] = {}
        if not data.get('config'):
            data['config'] = {}
        if not data.get('devices'):
            data['devices'] = {}
        if not data.get('description'):
            data['description'] = ''
        if not data.get('image_fingerprint'):
            data['image_fingerprint'] = ''
        if not data.get('image_architecture'):
            data['image_architecture'] = ''
        if not data.get('notes'):
            data['notes'] = ''
        return data
    
    def create(self, validated_data):
        """Convert GB values to bytes before creating the instance"""
        # Convert memory_size_gb to memory_size (bytes)
        if 'memory_size_gb' in validated_data:
            validated_data['memory_size'] = validated_data.pop('memory_size_gb') * 1024 * 1024 * 1024
        
        # Convert disk_size_gb to disk_size (bytes)
        if 'disk_size_gb' in validated_data:
            validated_data['disk_size'] = validated_data.pop('disk_size_gb') * 1024 * 1024 * 1024
        
        # Remove profile and network fields as they are not part of the Instance model
        # These will be handled by the view when creating the actual Incus instance
        validated_data.pop('profile', None)
        validated_data.pop('network', None)
        
        return super().create(validated_data)


class InstanceUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating existing instances"""
    class Meta:
        model = Instance
        fields = [
            'description', 'cpu_count', 'memory_size', 'disk_size',
            'tags', 'config', 'devices', 'notes'
        ]


class InstanceStatusUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating instance status"""
    class Meta:
        model = Instance
        fields = ['status', 'last_started', 'last_stopped']


class InstanceResourceUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating instance resource usage"""
    class Meta:
        model = Instance
        fields = ['cpu_usage', 'memory_usage', 'disk_usage']


class InstanceEventCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating instance events"""
    class Meta:
        model = InstanceEvent
        fields = ['instance', 'event_type', 'description', 'metadata']


class InstanceResourceUsageCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating resource usage records"""
    class Meta:
        model = InstanceResourceUsage
        fields = [
            'instance', 'cpu_usage', 'memory_usage', 'disk_usage',
            'network_in', 'network_out'
        ]


class InstanceSummarySerializer(serializers.ModelSerializer):
    """Simplified serializer for instance summaries (e.g., in lists)"""
    user = UserSerializer(read_only=True)
    memory_size_mb = serializers.SerializerMethodField()
    disk_size_gb = serializers.SerializerMethodField()
    
    class Meta:
        model = Instance
        fields = [
            'id', 'name', 'description', 'user', 'status', 'instance_type',
            'architecture', 'cpu_count', 'memory_size_mb', 'disk_size_gb',
            'distribution', 'release', 'created_at', 'last_started',
            'cpu_usage', 'memory_usage', 'disk_usage'
        ]
    
    def get_memory_size_mb(self, obj):
        return obj.get_memory_size_mb()
    
    def get_disk_size_gb(self, obj):
        return obj.get_disk_size_gb()


class NetworkSerializer(serializers.ModelSerializer):
    """Serializer for Network model"""
    user = UserSerializer(read_only=True)
    ipv4_subnet = serializers.ReadOnlyField()
    ipv6_subnet = serializers.ReadOnlyField()
    
    class Meta:
        model = Network
        fields = [
            'id', 'name', 'description', 'user', 'network_type', 'managed',
            'ipv4_address', 'ipv4_size', 'ipv6_address', 'ipv6_size',
            'dhcp_enabled', 'dhcp_start', 'dhcp_end', 'dns_enabled',
            'dns_servers', 'config', 'tags', 'created_at', 'updated_at',
            'status', 'ipv4_subnet', 'ipv6_subnet'
        ]
        read_only_fields = [
            'id', 'created_at', 'updated_at', 'ipv4_subnet', 'ipv6_subnet'
        ]
    
    def validate_name(self, value):
        """Validate network name uniqueness"""
        if Network.objects.filter(name=value).exists():
            raise serializers.ValidationError("A network with this name already exists.")
        return value


class NetworkCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new networks"""
    class Meta:
        model = Network
        fields = [
            'name', 'description', 'network_type', 'managed',
            'ipv4_address', 'ipv4_size', 'ipv6_address', 'ipv6_size',
            'dhcp_enabled', 'dhcp_start', 'dhcp_end', 'dns_enabled',
            'dns_servers', 'config', 'tags'
        ]
        extra_kwargs = {
            'description': {'required': False, 'allow_blank': True, 'default': ''},
            'network_type': {'required': False, 'default': 'bridge'},
            'managed': {'required': False, 'default': True},
            'dhcp_enabled': {'required': False, 'default': True},
            'dns_enabled': {'required': False, 'default': True},
            'config': {'required': False, 'default': dict},
            'tags': {'required': False, 'default': dict},
        }
    
    def validate(self, data):
        """Validate network configuration"""
        if data.get('ipv4_address') and not data.get('ipv4_size'):
            raise serializers.ValidationError("IPv4 size is required when IPv4 address is provided.")
        
        if data.get('ipv6_address') and not data.get('ipv6_size'):
            raise serializers.ValidationError("IPv6 size is required when IPv6 address is provided.")
        
        if data.get('dhcp_start') and data.get('dhcp_end'):
            # Basic validation that start < end
            try:
                from ipaddress import IPv4Address
                start = IPv4Address(data['dhcp_start'])
                end = IPv4Address(data['dhcp_end'])
                if start >= end:
                    raise serializers.ValidationError("DHCP start address must be less than DHCP end address.")
            except ValueError:
                raise serializers.ValidationError("Invalid IPv4 address format.")
        
        return data


class NetworkUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating existing networks"""
    class Meta:
        model = Network
        fields = [
            'description', 'network_type', 'managed', 'ipv4_address',
            'ipv4_size', 'ipv6_address', 'ipv6_size', 'dhcp_enabled',
            'dhcp_start', 'dhcp_end', 'dns_enabled', 'dns_servers',
            'config', 'tags', 'status'
        ]


class NetworkSummarySerializer(serializers.ModelSerializer):
    """Simplified serializer for network summaries (e.g., in lists)"""
    user = UserSerializer(read_only=True)
    ipv4_subnet = serializers.ReadOnlyField()
    ipv6_subnet = serializers.ReadOnlyField()
    
    class Meta:
        model = Network
        fields = [
            'id', 'name', 'description', 'user', 'network_type',
            'ipv4_subnet', 'ipv6_subnet', 'status', 'created_at'
        ]


class ProfileSerializer(serializers.ModelSerializer):
    """Serializer for Profile model"""
    user = UserSerializer(read_only=True)
    instance_count = serializers.ReadOnlyField()
    
    class Meta:
        model = IncusProfile
        fields = [
            'id', 'name', 'description', 'user', 'config', 'devices',
            'used_by', 'restricted', 'tags', 'notes', 'created_at',
            'updated_at', 'status', 'instance_count'
        ]
        read_only_fields = [
            'id', 'created_at', 'updated_at', 'instance_count'
        ]
    
    def validate_name(self, value):
        """Validate profile name uniqueness"""
        if IncusProfile.objects.filter(name=value).exists():
            raise serializers.ValidationError("A profile with this name already exists.")
        return value


class ProfileCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating new profiles"""
    class Meta:
        model = IncusProfile
        fields = [
            'name', 'description', 'config', 'devices', 'restricted',
            'tags', 'notes'
        ]
        extra_kwargs = {
            'description': {'required': False, 'allow_blank': True, 'default': ''},
            'config': {'required': False, 'default': dict},
            'devices': {'required': False, 'default': dict},
            'restricted': {'required': False, 'default': False},
            'tags': {'required': False, 'default': dict},
            'notes': {'required': False, 'allow_blank': True, 'default': ''},
        }


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating existing profiles"""
    class Meta:
        model = IncusProfile
        fields = [
            'description', 'config', 'devices', 'restricted',
            'tags', 'notes', 'status'
        ]


class ProfileSummarySerializer(serializers.ModelSerializer):
    """Simplified serializer for profile summaries (e.g., in lists)"""
    user = UserSerializer(read_only=True)
    instance_count = serializers.ReadOnlyField()
    
    class Meta:
        model = IncusProfile
        fields = [
            'id', 'name', 'description', 'user', 'restricted',
            'status', 'created_at', 'instance_count'
        ]