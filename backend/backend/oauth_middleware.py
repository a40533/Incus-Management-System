"""
Custom middleware to handle OAuth session corruption issues
"""
import logging
from django.utils.deprecation import MiddlewareMixin
from django.contrib.sessions.backends.base import SessionBase
from django.contrib.sessions.models import Session
from django.utils import timezone

logger = logging.getLogger(__name__)


class OAuthSessionMiddleware(MiddlewareMixin):
    """Middleware to handle OAuth session corruption gracefully"""
    
    def process_request(self, request):
        """Process incoming request and handle session corruption"""
        # Skip session handling for static files and admin
        if request.path.startswith('/static/') or request.path.startswith('/admin/'):
            return None
            
        try:
            # Check if session exists and is valid first
            if hasattr(request, 'session') and request.session.session_key:
                # For OAuth-related paths, be more careful with session handling
                if any(path in request.path for path in ['/accounts/', '/oauth/', '/session-to-jwt']):
                    # Try to validate session exists in database
                    try:
                        session_obj = Session.objects.get(
                            session_key=request.session.session_key,
                            expire_date__gt=timezone.now()
                        )
                        # Try to decode session data to check for corruption
                        session_data = session_obj.get_decoded()
                        logger.debug(f"Valid session found for OAuth path {request.path}")
                    except (Session.DoesNotExist, ValueError, TypeError) as e:
                        logger.warning(f"Invalid or corrupted session for OAuth path {request.path}: {e}")
                        # Create new session for OAuth flow
                        request.session.flush()
                        request.session.create()
                        logger.info(f"Created new session for OAuth flow: {request.session.session_key}")
                        return None
                
                # For non-OAuth paths, do lighter session check
                try:
                    # Just check if session can be accessed without full loading
                    session_key = request.session.session_key
                    if session_key:
                        logger.debug(f"Session access successful for {request.path}")
                except Exception as e:
                    logger.warning(f"Session access failed for {request.path}: {e}")
                    # Only recreate session if it's truly corrupted
                    try:
                        request.session.flush()
                        request.session.create()
                        logger.info(f"Recreated session due to corruption: {request.session.session_key}")
                    except Exception as session_error:
                        logger.error(f"Failed to create new session: {session_error}")
            
        except Exception as e:
            logger.warning(f"Session middleware error for {request.path}: {e}")
            # Only create new session if current one is completely broken
            try:
                if not hasattr(request, 'session') or not request.session.session_key:
                    request.session.create()
                    logger.info(f"Created session for request without session: {request.session.session_key}")
            except Exception as session_error:
                logger.error(f"Failed to create fallback session: {session_error}")
        
        return None
    
    def process_response(self, request, response):
        """Process response and ensure session is properly saved"""
        try:
            if hasattr(request, 'session') and request.session.modified:
                request.session.save()
        except Exception as e:
            logger.error(f"Failed to save session: {e}")
        
        return response
