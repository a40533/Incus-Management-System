from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.signals import pre_social_login, social_account_added
from allauth.account.signals import user_logged_in
from django.contrib.auth import login
from django.http import JsonResponse, HttpResponseRedirect
from django.dispatch import receiver
from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken
import logging

logger = logging.getLogger(__name__)

class CustomSocialAccountAdapter(DefaultSocialAccountAdapter):
    """Custom adapter for social account authentication"""
    
    def is_open_for_signup(self, request, sociallogin):
        """Allow signup for social accounts"""
        return True
    
    def save_user(self, request, sociallogin, form=None):
        """Save the social account user"""
        user = super().save_user(request, sociallogin, form)
        
        # Update user profile with social account data
        if sociallogin.account.provider == 'google':
            extra_data = sociallogin.account.extra_data
            user.oauth_provider = 'google'
            user.oauth_uid = extra_data.get('id')
            user.is_verified = True  # Google emails are verified
            
        elif sociallogin.account.provider == 'github':
            extra_data = sociallogin.account.extra_data
            user.oauth_provider = 'github'
            user.oauth_uid = str(extra_data.get('id'))
            user.is_verified = True  # GitHub emails are verified
            
        user.save()
        
        # Log OAuth login security event
        self._log_oauth_login_event(request, user, sociallogin.account.provider)
        
        # Ensure session is properly saved after user creation/update
        try:
            if hasattr(request, 'session'):
                request.session.save()
                logger.info(f"Session saved after OAuth user creation for {user.email}")
        except Exception as e:
            logger.error(f"Failed to save session after OAuth user creation: {e}")
        
        return user
    
    def _log_oauth_login_event(self, request, user, provider):
        """Log OAuth login event for security tracking"""
        try:
            from .models import SecurityEvent
            
            # Get client IP
            def get_client_ip(request):
                x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
                if x_forwarded_for:
                    ip = x_forwarded_for.split(',')[0]
                else:
                    ip = request.META.get('REMOTE_ADDR')
                return ip
            
            SecurityEvent.objects.create(
                user=user,
                event_type='oauth_login',
                description=f'OAuth login via {provider} (session: {request.session.session_key})',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', 'Unknown'),
            )
            logger.info(f"Logged OAuth login event for {user.email} via {provider}")
            
        except Exception as e:
            logger.error(f"Failed to log OAuth login event: {e}")

@receiver(pre_social_login)
def link_social_account(sender, request, sociallogin, **kwargs):
    """Link social account to existing user if email matches"""
    email = sociallogin.account.extra_data.get('email')
    if email:
        try:
            from django.contrib.auth import get_user_model
            User = get_user_model()
            existing_user = User.objects.get(email=email)
            sociallogin.connect(request, existing_user)
            logger.info(f"Linked social account to existing user: {email}")
        except User.DoesNotExist:
            logger.info(f"No existing user found for email: {email}, will create new user")
            pass
    
    # Ensure session is healthy before social login
    try:
        if hasattr(request, 'session'):
            # Test session access
            session_key = request.session.session_key
            if not session_key:
                request.session.create()
                logger.info(f"Created session for social login: {request.session.session_key}")
            else:
                logger.debug(f"Using existing session for social login: {session_key}")
    except Exception as e:
        logger.warning(f"Session issue during pre_social_login: {e}")
        try:
            request.session.create()
            logger.info(f"Created new session after error: {request.session.session_key}")
        except Exception as create_error:
            logger.error(f"Failed to create session during pre_social_login: {create_error}")


@receiver(social_account_added)
def log_oauth_login_event(sender, request, sociallogin, **kwargs):
    """Log OAuth login event for both new and existing users"""
    try:
        from .models import SecurityEvent
        
        user = sociallogin.user
        provider = sociallogin.account.provider
        
        # Get client IP
        def get_client_ip(request):
            x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
            if x_forwarded_for:
                ip = x_forwarded_for.split(',')[0]
            else:
                ip = request.META.get('REMOTE_ADDR')
            return ip
        
        SecurityEvent.objects.create(
            user=user,
            event_type='oauth_login',
            description=f'OAuth login via {provider} (session: {request.session.session_key})',
            ip_address=get_client_ip(request),
            user_agent=request.META.get('HTTP_USER_AGENT', 'Unknown'),
        )
        logger.info(f"Logged OAuth login event for {user.email} via {provider} (session: {request.session.session_key})")
        
    except Exception as e:
        logger.error(f"Failed to log OAuth login event: {e}")


@receiver(user_logged_in)
def log_oauth_session_login(sender, request, user, **kwargs):
    """Log OAuth session login for existing users"""
    try:
        # Only log if this is from an OAuth flow (check if there's socialaccount data)
        if hasattr(request, 'session') and 'socialaccount_sociallogin' in request.session:
            from .models import SecurityEvent
            
            # Get client IP
            def get_client_ip(request):
                x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
                if x_forwarded_for:
                    ip = x_forwarded_for.split(',')[0]
                else:
                    ip = request.META.get('REMOTE_ADDR')
                return ip
            
            # Try to get provider from session data
            provider = "unknown"
            try:
                sociallogin_data = request.session.get('socialaccount_sociallogin')
                if sociallogin_data and hasattr(sociallogin_data, 'account'):
                    provider = sociallogin_data.account.provider
            except:
                pass
            
            SecurityEvent.objects.create(
                user=user,
                event_type='oauth_login',
                description=f'OAuth session login via {provider} (session: {request.session.session_key})',
                ip_address=get_client_ip(request),
                user_agent=request.META.get('HTTP_USER_AGENT', 'Unknown'),
            )
            logger.info(f"Logged OAuth session login for existing user {user.email} (session: {request.session.session_key})")
        
    except Exception as e:
        logger.error(f"Failed to log OAuth session login: {e}")
