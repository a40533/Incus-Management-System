from django.shortcuts import render
from django.http import HttpResponseRedirect
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework.views import APIView
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.conf import settings
from django.contrib.auth.hashers import check_password
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.db import IntegrityError
from django.utils.decorators import method_decorator
from django_ratelimit.decorators import ratelimit
import requests
import secrets
import logging

from .models import User, Profile, SecurityEvent, LoginAttempt
from . import serializers as userauth_serializers

logger = logging.getLogger(__name__)


def generate_random_otp(length=7):
    otp = ''.join([str(secrets.randbelow(10)) for _ in range(length)])
    return otp


@method_decorator(ratelimit(key='ip', rate='5/m', method='POST'), name='post')
class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = userauth_serializers.MyTokenObtainPairSerializer


@method_decorator(ratelimit(key='ip', rate='3/m', method='POST'), name='post')
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    serializer_class = userauth_serializers.RegisterSerializer
    
    def create(self, request, *args, **kwargs):
        import logging
        logger = logging.getLogger(__name__)
        
        try:
            logger.info(f"Registration attempt with data: {request.data}")
            serializer = self.get_serializer(data=request.data)
            
            if not serializer.is_valid():
                logger.warning(f"Serializer validation failed: {serializer.errors}")
                return Response({
                    "error": "Validation failed",
                    "details": serializer.errors
                }, status=status.HTTP_400_BAD_REQUEST)
            
            user = serializer.save()
            logger.info(f"User created successfully: {user.username}")
            
            # Send verification email
            self.send_verification_email(user)
            
            return Response({
                "message": "Registration successful. Please check your email to verify your account.",
                "user_id": user.id
            }, status=status.HTTP_201_CREATED)
        except IntegrityError as e:
            logger.error(f"IntegrityError during registration: {e}")
            if 'username' in str(e):
                return Response({
                    "error": "Username already exists. Please try again.",
                    "details": "There was a conflict with the generated username."
                }, status=status.HTTP_400_BAD_REQUEST)
            elif 'email' in str(e):
                return Response({
                    "error": "Email already exists. Please use a different email address.",
                    "details": "An account with this email already exists."
                }, status=status.HTTP_400_BAD_REQUEST)
            else:
                return Response({
                    "error": "Registration failed due to a database constraint.",
                    "details": str(e)
                }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.error(f"Unexpected error during registration: {e}")
            return Response({
                "error": "Registration failed. Please try again.",
                "details": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def send_verification_email(self, user):
        """Send email verification"""
        try:
            link = f"http://localhost:5173/verify-email?token={user.email_verification_token}"
            
            context = {
                "link": link,
                "username": user.full_name,
                "token": user.email_verification_token
            }
            
            subject = "Verify Your Email Address"
            text_body = render_to_string("email/email_verification.txt", context)
            html_body = render_to_string("email/email_verification.html", context)
            
            msg = EmailMultiAlternatives(
                subject=subject,
                from_email=settings.FROM_EMAIL,
                to=[user.email],
                body=text_body
            )
            
            msg.attach_alternative(html_body, "text/html")
            msg.send()
            
            logger.info(f"Verification email sent to {user.email}")
        except Exception as e:
            logger.error(f"Failed to send verification email to {user.email}: {e}")


@api_view(['POST'])
@permission_classes([AllowAny])
@ratelimit(key='ip', rate='5/m', method='POST')
def verify_email(request):
    """Verify email address"""
    serializer = userauth_serializers.EmailVerificationSerializer(data=request.data)
    if serializer.is_valid():
        token = serializer.validated_data['token']
        
        try:
            user = User.objects.get(
                email_verification_token=token,
                email_verification_expires__gt=timezone.now()
            )
            
            user.is_email_verified = True
            user.email_verification_token = None
            user.email_verification_expires = None
            user.save()
            
            # Log security event
            SecurityEvent.objects.create(
                user=user,
                event_type='email_verified',
                description='Email verified successfully',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            return Response({"message": "Email verified successfully"}, status=status.HTTP_200_OK)
            
        except User.DoesNotExist:
            return Response({"message": "Invalid or expired token"}, status=status.HTTP_400_BAD_REQUEST)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class TwoFactorSetupView(generics.CreateAPIView):
    """Setup, enable, or disable 2FA"""
    permission_classes = [IsAuthenticated]
    serializer_class = userauth_serializers.TwoFactorSetupSerializer
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        user = request.user
        action = serializer.validated_data['action']
        password = serializer.validated_data['password']
        
        # Verify password
        if not user.check_password(password):
            return Response({"message": "Invalid password"}, status=status.HTTP_400_BAD_REQUEST)
        
        if action == 'enable':
            secret = user.generate_totp_secret()
            qr_code = user.generate_qr_code()
            
            return Response({
                "message": "2FA setup initiated",
                "qr_code": qr_code,
                "secret": secret,
                "manual_entry_key": secret
            }, status=status.HTTP_200_OK)
        
        elif action == 'verify':
            totp_code = serializer.validated_data.get('totp_code')
            if not totp_code:
                return Response({"message": "TOTP code required"}, status=status.HTTP_400_BAD_REQUEST)
            
            if user.verify_totp(totp_code):
                user.is_2fa_enabled = True
                user.save()
                
                # Generate backup codes
                backup_codes = user.generate_backup_codes()
                
                # Log security event
                SecurityEvent.objects.create(
                    user=user,
                    event_type='2fa_enabled',
                    description='2FA enabled successfully',
                    ip_address=get_client_ip(request),
                    user_agent=request.META.get('HTTP_USER_AGENT', '')
                )
                
                return Response({
                    "message": "2FA enabled successfully",
                    "backup_codes": backup_codes
                }, status=status.HTTP_200_OK)
            else:
                return Response({"message": "Invalid TOTP code"}, status=status.HTTP_400_BAD_REQUEST)
        
        elif action == 'disable':
            totp_code = serializer.validated_data.get('totp_code')
            if user.is_2fa_enabled and not totp_code:
                return Response({"message": "TOTP code required to disable 2FA"}, status=status.HTTP_400_BAD_REQUEST)
            
            if user.is_2fa_enabled and not user.verify_totp(totp_code):
                return Response({"message": "Invalid TOTP code"}, status=status.HTTP_400_BAD_REQUEST)
            
            user.is_2fa_enabled = False
            user.totp_secret = None
            user.backup_codes = []
            user.save()
            
            # Log security event
            SecurityEvent.objects.create(
                user=user,
                event_type='2fa_disabled',
                description='2FA disabled',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            return Response({"message": "2FA disabled successfully"}, status=status.HTTP_200_OK)


class TwoFactorBackupCodesView(generics.CreateAPIView):
    """Generate new backup codes"""
    permission_classes = [IsAuthenticated]
    serializer_class = userauth_serializers.TwoFactorBackupCodesSerializer
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        user = request.user
        password = serializer.validated_data['password']
        
        if not user.check_password(password):
            return Response({"message": "Invalid password"}, status=status.HTTP_400_BAD_REQUEST)
        
        if not user.is_2fa_enabled:
            return Response({"message": "2FA not enabled"}, status=status.HTTP_400_BAD_REQUEST)
        
        backup_codes = user.generate_backup_codes()
        
        return Response({
            "message": "New backup codes generated",
            "backup_codes": backup_codes
        }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@ratelimit(key='ip', rate='3/m', method='POST')
def oauth_login(request):
    """OAuth login endpoint"""
    serializer = userauth_serializers.OAuthLoginSerializer(data=request.data)
    if serializer.is_valid():
        provider = serializer.validated_data['provider']
        access_token = serializer.validated_data['access_token']
        
        try:
            if provider == 'google':
                user_data = get_google_user_data(access_token)
            elif provider == 'github':
                user_data = get_github_user_data(access_token)
            else:
                return Response({"message": "Unsupported provider"}, status=status.HTTP_400_BAD_REQUEST)
            
            if not user_data:
                return Response({"message": "Failed to get user data"}, status=status.HTTP_400_BAD_REQUEST)
            
            # Get or create user
            user = get_or_create_oauth_user(user_data, provider)
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            
            # Log security event
            SecurityEvent.objects.create(
                user=user,
                event_type='oauth_login',
                description=f'OAuth login via {provider}',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            return Response({
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'user': userauth_serializers.UserSerializer(user).data
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"OAuth login error: {e}")
            return Response({"message": "OAuth login failed"}, status=status.HTTP_400_BAD_REQUEST)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


def get_google_user_data(access_token):
    """Get user data from Google"""
    try:
        response = requests.get(
            'https://www.googleapis.com/oauth2/v2/userinfo',
            headers={'Authorization': f'Bearer {access_token}'}
        )
        
        if response.status_code == 200:
            data = response.json()
            return {
                'email': data.get('email'),
                'full_name': data.get('name'),
                'avatar_url': data.get('picture'),
                'oauth_uid': data.get('id'),
                'is_email_verified': data.get('verified_email', False)
            }
    except Exception as e:
        logger.error(f"Google OAuth error: {e}")
    
    return None


def get_github_user_data(access_token):
    """Get user data from GitHub"""
    try:
        # Get user profile
        response = requests.get(
            'https://api.github.com/user',
            headers={'Authorization': f'token {access_token}'}
        )
        
        if response.status_code == 200:
            user_data = response.json()
            
            # Get primary email
            email_response = requests.get(
                'https://api.github.com/user/emails',
                headers={'Authorization': f'token {access_token}'}
            )
            
            primary_email = None
            is_verified = False
            
            if email_response.status_code == 200:
                emails = email_response.json()
                for email in emails:
                    if email.get('primary'):
                        primary_email = email.get('email')
                        is_verified = email.get('verified', False)
                        break
            
            return {
                'email': primary_email or user_data.get('email'),
                'full_name': user_data.get('name') or user_data.get('login'),
                'avatar_url': user_data.get('avatar_url'),
                'oauth_uid': str(user_data.get('id')),
                'is_email_verified': is_verified
            }
    except Exception as e:
        logger.error(f"GitHub OAuth error: {e}")
    
    return None


def get_or_create_oauth_user(user_data, provider):
    """Get or create user from OAuth data"""
    email = user_data['email']
    oauth_uid = user_data['oauth_uid']
    
    # Try to find existing user by OAuth UID and provider
    try:
        user = User.objects.get(oauth_uid=oauth_uid, oauth_provider=provider)
        # Update user data
        user.full_name = user_data['full_name']
        user.avatar_url = user_data.get('avatar_url')
        if user_data.get('is_email_verified'):
            user.is_email_verified = True
        user.save()
        return user
    except User.DoesNotExist:
        pass
    
    # Try to find existing user by email
    try:
        user = User.objects.get(email=email)
        # Link OAuth account
        user.oauth_provider = provider
        user.oauth_uid = oauth_uid
        user.avatar_url = user_data.get('avatar_url')
        if user_data.get('is_email_verified'):
            user.is_email_verified = True
        user.save()
        return user
    except User.DoesNotExist:
        pass
    
    # Create new user
    username = email.split('@')[0]
    # Ensure username is unique
    base_username = username
    counter = 1
    while User.objects.filter(username=username).exists():
        username = f"{base_username}{counter}"
        counter += 1
    
    user = User.objects.create(
        email=email,
        username=username,
        full_name=user_data['full_name'],
        oauth_provider=provider,
        oauth_uid=oauth_uid,
        avatar_url=user_data.get('avatar_url'),
        is_email_verified=user_data.get('is_email_verified', False)
    )
    
    return user


def get_client_ip(request):
    """Get client IP address"""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0]
    return request.META.get('REMOTE_ADDR', '127.0.0.1')


@method_decorator(ratelimit(key='ip', rate='3/h', method='GET'), name='get')
class PasswordResetEmailVerifyAPIView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = userauth_serializers.UserSerializer

    def get_object(self):
        email = self.kwargs['email']
        user = User.objects.filter(email=email).first()

        if user:
            # Increment password reset attempts
            user.password_reset_attempts += 1
            if user.password_reset_attempts > 5:  # Limit reset attempts
                return None
            
            uuidb64 = user.pk
            refresh = RefreshToken.for_user(user)
            refresh_token = str(refresh.access_token)

            user.refresh_token = refresh_token
            user.otp = generate_random_otp()
            user.save()

            link = f"http://localhost:5173/create-new-password/?otp={user.otp}&uuidb64={uuidb64}&refresh_token={refresh_token}"

            context = {
                "link": link,
                "username": user.username
            }

            subject = "Password Reset Email"
            text_body = render_to_string("email/password_reset.txt", context)
            html_body = render_to_string("email/password_reset.html", context)

            msg = EmailMultiAlternatives(
                subject=subject,
                from_email=settings.FROM_EMAIL,
                to=[user.email],
                body=text_body
            )

            msg.attach_alternative(html_body, "text/html")
            msg.send()

            logger.info(f"Password reset email sent to {email}")
        return user


class PasswordChangeAPIView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = userauth_serializers.UserSerializer

    def create(self, request, *args, **kwargs):
        otp = request.data['otp']
        uuidb64 = request.data['uuidb64']
        password = request.data['password']

        try:
            user = User.objects.get(id=uuidb64, otp=otp)
            user.set_password(password)
            user.otp = ""
            user.password_reset_attempts = 0  # Reset attempts
            user.last_password_change = timezone.now()
            user.save()
            
            # Log security event
            SecurityEvent.objects.create(
                user=user,
                event_type='password_change',
                description='Password reset via email',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', '')
            )
            
            return Response({"message": "Password Changed Successfully"}, status=status.HTTP_201_CREATED)
        except User.DoesNotExist:
            return Response({"message": "User Does Not Exist"}, status=status.HTTP_404_NOT_FOUND)


class ChangePasswordAPIView(generics.CreateAPIView):
    serializer_class = userauth_serializers.PasswordChangeSerializer
    permission_classes = [IsAuthenticated]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        
        user = request.user
        new_password = serializer.validated_data['new_password']
        
        user.set_password(new_password)
        user.last_password_change = timezone.now()
        user.save()
        
        # Log security event
        SecurityEvent.objects.create(
            user=user,
            event_type='password_change',
            description='Password changed by user',
            ip_address=get_client_ip(request),
            user_agent=request.META.get('HTTP_USER_AGENT', '')
        )
        
        return Response({
            "message": "Password changed successfully", 
            "icon": "success"
        }, status=status.HTTP_200_OK)


class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    View for retrieving and updating user profile information.
    """
    serializer_class = userauth_serializers.UserSerializer
    permission_classes = [IsAuthenticated]
    
    def get_object(self):
        return self.request.user
    
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({
            "message": "Profile updated successfully", 
            "icon": "success",
            "data": serializer.data
        })


class SecurityDashboardView(generics.ListAPIView):
    """View for security dashboard - recent events and login attempts"""
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        user = request.user
        
        # Get recent security events
        security_events = SecurityEvent.objects.filter(user=user)[:10]
        login_attempts = LoginAttempt.objects.filter(user=user)[:10]
        
        return Response({
            'security_events': userauth_serializers.SecurityEventSerializer(security_events, many=True).data,
            'login_attempts': userauth_serializers.LoginAttemptSerializer(login_attempts, many=True).data,
            'account_security': {
                'is_2fa_enabled': user.is_2fa_enabled,
                'is_email_verified': user.is_email_verified,
                'last_password_change': user.last_password_change,
                'oauth_provider': user.oauth_provider,
            }
        })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Enhanced logout with security event logging"""
    user = request.user
    
    # Log security event
    SecurityEvent.objects.create(
        user=user,
        event_type='logout',
        description='User logged out',
        ip_address=get_client_ip(request),
        user_agent=request.META.get('HTTP_USER_AGENT', '')
    )
    
    return Response({"message": "Logged out successfully"}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
def oauth_callback(request):
    """Handle OAuth callback and return JWT tokens"""
    try:
        # Check if user is authenticated after OAuth
        if request.user.is_authenticated:
            user = request.user
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            access_token = str(refresh.access_token)
            refresh_token = str(refresh)
            
            # Create security event
            SecurityEvent.objects.create(
                user=user,
                event_type='oauth_login',
                description=f'OAuth login via {user.oauth_provider}',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', ''),
                success=True
            )
            
            # Prepare user data
            user_data = {
                'id': user.id,
                'email': user.email,
                'full_name': user.full_name,
                'oauth_provider': user.oauth_provider,
                'is_verified': user.is_verified,
                'requires_2fa': user.otp_enabled,
            }
            
            # Return JSON response for API clients or redirect to frontend
            frontend_url = settings.FRONTEND_URL
            if request.GET.get('format') == 'json':
                return Response({
                    'message': 'OAuth login successful',
                    'access_token': access_token,
                    'refresh_token': refresh_token,
                    'user': user_data,
                }, status=status.HTTP_200_OK)
            else:
                # Redirect to frontend with tokens in URL params (for web flow)
                redirect_url = f"{frontend_url}/auth/callback?access_token={access_token}&refresh_token={refresh_token}"
                return HttpResponseRedirect(redirect_url)
        else:
            return Response({
                'message': 'OAuth authentication failed'
            }, status=status.HTTP_401_UNAUTHORIZED)
            
    except Exception as e:
        logger.error(f"OAuth callback error: {e}")
        return Response({
            'message': 'OAuth callback failed'
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def debug_session(request):
    """Debug endpoint to check session state"""
    try:
        return Response({
            'session_key': request.session.session_key,
            'user_authenticated': request.user.is_authenticated,
            'user_id': getattr(request.user, 'id', None),
            'user_email': getattr(request.user, 'email', None),
            'session_items': dict(request.session.items()),
            'cookies': dict(request.COOKIES),
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({
            'error': str(e)
        }, status=status.HTTP_400_BAD_REQUEST)


class OAuthSessionToJWTView(APIView):
    """Convert OAuth session authentication to JWT tokens"""
    permission_classes = [AllowAny]
    
    def post(self, request):
        return self._handle_request(request)
    
    def get(self, request):
        return self._handle_request(request)
    
    def _handle_request(self, request):
        try:
            # Log session information for debugging
            logger.info(f"=== OAuth Session to JWT Debug ===")
            logger.info(f"Method: {request.method}")
            logger.info(f"Session key: {request.session.session_key}")
            logger.info(f"User authenticated: {request.user.is_authenticated}")
            logger.info(f"User ID: {getattr(request.user, 'id', None)}")
            
            # Handle session data carefully to avoid corruption warnings
            session_data = {}
            try:
                session_data = dict(request.session.items()) if hasattr(request.session, 'items') else {}
                logger.info(f"Session data keys: {list(session_data.keys())}")
            except Exception as session_error:
                logger.warning(f"Could not load session data: {session_error}")
            
            # If no session key exists, this might be right after OAuth callback
            if not request.session.session_key:
                logger.warning("No session key found, creating new session")
                request.session.create()
            
            # Check if user is authenticated via session (from OAuth)
            if request.user.is_authenticated:
                user = request.user
                logger.info(f"Authenticated user found: {user.email}")
                
                # Generate JWT tokens
                refresh = RefreshToken.for_user(user)
                access_token = str(refresh.access_token)
                refresh_token = str(refresh)
                
                # Prepare user data
                user_data = {
                    'id': user.id,
                    'email': user.email,
                    'full_name': user.full_name,
                    'oauth_provider': getattr(user, 'oauth_provider', None),
                    'is_verified': user.is_verified,
                    'requires_2fa': user.otp_enabled,
                }
                
                # Log successful token generation
                logger.info(f"Successfully generated JWT tokens for user: {user.email}")
                
                return Response({
                    'message': 'JWT tokens generated successfully',
                    'access_token': access_token,
                    'refresh_token': refresh_token,
                    'user': user_data,
                }, status=status.HTTP_200_OK)
            else:
                logger.warning("User not authenticated in session, trying recovery methods")
                
                # Method 1: Try to get user from session manually
                user_id = session_data.get('_auth_user_id') or request.session.get('_auth_user_id')
                logger.info(f"Trying to recover user from session user_id: {user_id}")
                
                if user_id:
                    try:
                        from django.contrib.auth import get_user_model
                        User = get_user_model()
                        user = User.objects.get(id=user_id)
                        logger.info(f"Successfully recovered user from session: {user.email}")
                        
                        # Generate JWT tokens
                        refresh = RefreshToken.for_user(user)
                        access_token = str(refresh.access_token)
                        refresh_token = str(refresh)
                        
                        # Prepare user data
                        user_data = {
                            'id': user.id,
                            'email': user.email,
                            'full_name': user.full_name,
                            'oauth_provider': getattr(user, 'oauth_provider', None),
                            'is_verified': user.is_email_verified,
                            'requires_2fa': user.is_2fa_enabled,
                        }
                        
                        return Response({
                            'message': 'JWT tokens generated successfully (recovered from session)',
                            'access_token': access_token,
                            'refresh_token': refresh_token,
                            'user': user_data,
                        }, status=status.HTTP_200_OK)
                        
                    except User.DoesNotExist:
                        logger.error(f"User with ID {user_id} not found")
                
                # Method 2: Try to recover from recent OAuth login by IP (extended time window)
                client_ip = get_client_ip(request)
                logger.info(f"Trying to recover user from recent OAuth login for IP: {client_ip}")
                
                # Check for OAuth logins in the last 5 minutes (extended from 10 minutes)
                recent_login = SecurityEvent.objects.filter(
                    event_type='oauth_login',
                    ip_address=client_ip,
                    timestamp__gte=timezone.now() - timezone.timedelta(minutes=5)
                ).order_by('-timestamp').first()
                
                if recent_login and recent_login.user:
                    user = recent_login.user
                    logger.info(f"Recovered user from recent OAuth login: {user.email} (event time: {recent_login.timestamp})")
                    
                    # Generate JWT tokens
                    refresh = RefreshToken.for_user(user)
                    access_token = str(refresh.access_token)
                    refresh_token = str(refresh)
                    
                    # Prepare user data
                    user_data = {
                        'id': user.id,
                        'email': user.email,
                        'full_name': user.full_name,
                        'oauth_provider': getattr(user, 'oauth_provider', None),
                        'is_verified': user.is_email_verified,
                        'requires_2fa': user.is_2fa_enabled,
                    }
                    
                    logger.info(f"Successfully recovered and generated JWT tokens for user: {user.email}")
                    
                    return Response({
                        'message': 'JWT tokens generated successfully (recovered from IP)',
                        'access_token': access_token,
                        'refresh_token': refresh_token,
                        'user': user_data,
                    }, status=status.HTTP_200_OK)
                
                # Method 3: Check for OAuth sessions by IP (session ID mismatch recovery)
                logger.info(f"Checking for OAuth sessions with different session IDs for IP: {client_ip}")
                
                # Look for any session that completed OAuth flow for this IP
                oauth_sessions = SecurityEvent.objects.filter(
                    event_type='oauth_login',
                    ip_address=client_ip,
                    timestamp__gte=timezone.now() - timezone.timedelta(minutes=5)
                ).order_by('-timestamp')
                
                for oauth_event in oauth_sessions:
                    if oauth_event.user:
                        logger.info(f"Found OAuth session for user {oauth_event.user.email} at {oauth_event.timestamp}")
                        user = oauth_event.user
                        
                        # Generate JWT tokens
                        refresh = RefreshToken.for_user(user)
                        access_token = str(refresh.access_token)
                        refresh_token = str(refresh)
                        
                        # Prepare user data
                        user_data = {
                            'id': user.id,
                            'email': user.email,
                            'full_name': user.full_name,
                            'oauth_provider': getattr(user, 'oauth_provider', None),
                            'is_verified': user.is_email_verified,
                            'requires_2fa': user.is_2fa_enabled,
                        }
                        
                        logger.info(f"Successfully recovered user from OAuth session mismatch: {user.email}")
                        
                        return Response({
                            'message': 'JWT tokens generated successfully (session ID mismatch recovery)',
                            'access_token': access_token,
                            'refresh_token': refresh_token,
                            'user': user_data,
                        }, status=status.HTTP_200_OK)
                
                # Method 4: Check for socialaccount data in session (django-allauth specific)
                socialaccount_data = session_data.get('socialaccount_sociallogin')
                if socialaccount_data:
                    logger.info("Found socialaccount data in session, attempting recovery")
                    try:
                        # Try to extract user info from socialaccount session data
                        if isinstance(socialaccount_data, dict) and 'user' in socialaccount_data:
                            user_email = socialaccount_data['user'].get('email')
                            if user_email:
                                from django.contrib.auth import get_user_model
                                User = get_user_model()
                                user = User.objects.get(email=user_email)
                                
                                # Generate JWT tokens
                                refresh = RefreshToken.for_user(user)
                                access_token = str(refresh.access_token)
                                refresh_token = str(refresh)
                                
                                # Prepare user data
                                user_data = {
                                    'id': user.id,
                                    'email': user.email,
                                    'full_name': user.full_name,
                                    'oauth_provider': getattr(user, 'oauth_provider', None),
                                    'is_verified': user.is_email_verified,
                                    'requires_2fa': user.is_2fa_enabled,
                                }
                                
                                logger.info(f"Successfully recovered user from socialaccount data: {user.email}")
                                
                                return Response({
                                    'message': 'JWT tokens generated successfully (recovered from socialaccount)',
                                    'access_token': access_token,
                                    'refresh_token': refresh_token,
                                    'user': user_data,
                                }, status=status.HTTP_200_OK)
                    except Exception as social_error:
                        logger.error(f"Failed to recover from socialaccount data: {social_error}")
                
                logger.error("All recovery methods failed")
                return Response({
                    'message': 'User not authenticated - OAuth session may have expired',
                    'debug_info': {
                        'session_key': request.session.session_key,
                        'session_exists': bool(request.session.session_key),
                        'user_id_in_session': request.session.get('_auth_user_id'),
                        'recent_oauth_found': bool(recent_login),
                        'session_data_keys': list(session_data.keys()),
                        'client_ip': client_ip,
                    }
                }, status=status.HTTP_401_UNAUTHORIZED)
                
        except Exception as e:
            logger.error(f"OAuth session to JWT error: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return Response({
                'message': 'Failed to generate JWT tokens',
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

# Keep the old function for backwards compatibility, but redirect to the class-based view
oauth_session_to_jwt = OAuthSessionToJWTView.as_view()


@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def debug_session(request):
    """Debug endpoint to check session state"""
    try:
        return Response({
            'session_key': request.session.session_key,
            'user_authenticated': request.user.is_authenticated,
            'user_id': getattr(request.user, 'id', None),
            'user_email': getattr(request.user, 'email', None),
            'session_items': dict(request.session.items()),
            'cookies': dict(request.COOKIES),
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({
            'error': str(e)
        }, status=status.HTTP_400_BAD_REQUEST)
