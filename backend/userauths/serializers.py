from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from django.utils import timezone
from .models import User, Profile, LoginAttempt, SecurityEvent
import pyotp


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['totp_code'] = serializers.CharField(required=False, allow_blank=True)
    
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['full_name'] = user.full_name
        token['email'] = user.email
        token['username'] = user.username
        token['is_2fa_enabled'] = user.is_2fa_enabled
        token['is_email_verified'] = user.is_email_verified
        return token
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        totp_code = attrs.get('totp_code', '')
        
        if email and password:
            user = authenticate(request=self.context.get('request'),
                              username=email, password=password)
            
            if not user:
                # Log failed attempt
                self._log_login_attempt(email, False, 'Invalid credentials')
                raise serializers.ValidationError('Invalid credentials')
            
            # Check if account is locked
            if user.is_account_locked():
                self._log_login_attempt(email, False, 'Account locked')
                raise serializers.ValidationError('Account is temporarily locked')
            
            # Check if email is verified
            if not user.is_email_verified:
                raise serializers.ValidationError('Email not verified')
            
            # Check 2FA if enabled
            if user.is_2fa_enabled:
                if not totp_code:
                    raise serializers.ValidationError('2FA code required')
                
                # Check if it's a backup code
                if len(totp_code) == 8 and totp_code.isalnum():
                    if not user.verify_backup_code(totp_code):
                        user.increment_failed_login()
                        self._log_login_attempt(email, False, 'Invalid backup code')
                        raise serializers.ValidationError('Invalid backup code')
                else:
                    # Verify TOTP
                    if not user.verify_totp(totp_code):
                        user.increment_failed_login()
                        self._log_login_attempt(email, False, 'Invalid 2FA code')
                        raise serializers.ValidationError('Invalid 2FA code')
            
            # Reset failed attempts on successful login
            user.unlock_account()
            
            # Log successful attempt
            self._log_login_attempt(email, True)
            
            # Log security event
            SecurityEvent.objects.create(
                user=user,
                event_type='login',
                description='Successful login',
                ip_address=self._get_client_ip(),
                user_agent=self._get_user_agent()
            )
            
            attrs['user'] = user
            return super().validate(attrs)
        
        raise serializers.ValidationError('Email and password required')
    
    def _log_login_attempt(self, email, success, failure_reason=None):
        try:
            user = User.objects.get(email=email) if success else None
        except User.DoesNotExist:
            user = None
        
        LoginAttempt.objects.create(
            user=user,
            ip_address=self._get_client_ip(),
            user_agent=self._get_user_agent(),
            success=success,
            failure_reason=failure_reason
        )
    
    def _get_client_ip(self):
        request = self.context.get('request')
        if request:
            x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
            if x_forwarded_for:
                return x_forwarded_for.split(',')[0]
            return request.META.get('REMOTE_ADDR', '127.0.0.1')
        return '127.0.0.1'
    
    def _get_user_agent(self):
        request = self.context.get('request')
        if request:
            return request.META.get('HTTP_USER_AGENT', '')
        return ''


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ['full_name', 'email', 'password', 'password2']

    def validate(self, attr):
        if attr['password'] != attr['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attr
    
    def create(self, validated_data):
        validated_data.pop('password2')
        
        # Generate unique username from email before creating user
        email_username, _ = validated_data['email'].split("@")
        base_username = email_username
        username = base_username
        counter = 1
        
        # Check for existing username and append number if needed
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1
        
        # Create user with all required fields including unique username
        user = User.objects.create(
            username=username,
            full_name=validated_data['full_name'],
            email=validated_data['email'],
        )
        
        user.set_password(validated_data['password'])
        
        # Generate email verification token
        import secrets
        user.email_verification_token = secrets.token_urlsafe(32)
        user.email_verification_expires = timezone.now() + timezone.timedelta(hours=24)
        user.save()

        return user


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model"""
    profile = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'full_name', 'is_2fa_enabled', 
                 'is_email_verified', 'avatar_url', 'oauth_provider', 'profile']
        ref_name = 'AuthUser'
    
    def get_profile(self, obj):
        if hasattr(obj, 'profile'):
            return ProfileSerializer(obj.profile).data
        return None


class ProfileSerializer(serializers.ModelSerializer):
    """Serializer for Profile model"""
    class Meta:
        model = Profile
        fields = "__all__"


class TwoFactorSetupSerializer(serializers.Serializer):
    """Serializer for 2FA setup"""
    action = serializers.ChoiceField(choices=['enable', 'disable', 'verify'])
    totp_code = serializers.CharField(required=False)
    password = serializers.CharField(write_only=True)


class TwoFactorBackupCodesSerializer(serializers.Serializer):
    """Serializer for 2FA backup codes"""
    password = serializers.CharField(write_only=True)


class EmailVerificationSerializer(serializers.Serializer):
    """Serializer for email verification"""
    token = serializers.CharField()


class OAuthLoginSerializer(serializers.Serializer):
    """Serializer for OAuth login"""
    provider = serializers.ChoiceField(choices=['google', 'github'])
    access_token = serializers.CharField()


class SecurityEventSerializer(serializers.ModelSerializer):
    """Serializer for security events"""
    class Meta:
        model = SecurityEvent
        fields = ['event_type', 'description', 'ip_address', 'timestamp']


class LoginAttemptSerializer(serializers.ModelSerializer):
    """Serializer for login attempts"""
    class Meta:
        model = LoginAttempt
        fields = ['ip_address', 'success', 'timestamp', 'failure_reason']


class PasswordChangeSerializer(serializers.Serializer):
    """Enhanced password change serializer"""
    old_password = serializers.CharField()
    new_password = serializers.CharField(validators=[validate_password])
    totp_code = serializers.CharField(required=False, allow_blank=True)
    
    def validate(self, attrs):
        user = self.context['request'].user
        
        # Verify old password
        if not user.check_password(attrs['old_password']):
            raise serializers.ValidationError({'old_password': 'Incorrect password'})
        
        # Check 2FA if enabled
        if user.is_2fa_enabled and not attrs.get('totp_code'):
            raise serializers.ValidationError({'totp_code': '2FA code required'})
        
        if user.is_2fa_enabled and attrs.get('totp_code'):
            if not user.verify_totp(attrs['totp_code']):
                raise serializers.ValidationError({'totp_code': 'Invalid 2FA code'})
        
        return attrs
