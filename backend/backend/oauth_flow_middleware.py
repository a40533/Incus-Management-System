"""
Enhanced OAuth-specific middleware to handle session issues during authentication flow
"""
import logging
from django.utils.deprecation import MiddlewareMixin
from django.contrib.sessions.models import Session
from django.utils import timezone
from django.http import HttpResponseRedirect
from django.urls import reverse

logger = logging.getLogger(__name__)


class OAuthFlowMiddleware(MiddlewareMixin):
    """
    Middleware specifically designed to handle OAuth flow session issues
    """
    
    def __init__(self, get_response):
        self.get_response = get_response
        self.oauth_paths = [
            '/accounts/github/login/',
            '/accounts/github/login/callback/',
            '/accounts/google/login/',
            '/accounts/google/login/callback/',
            '/api/v1/user/oauth/session-to-jwt/',
        ]
        super().__init__(get_response)
    
    def process_request(self, request):
        """
        Process OAuth-related requests with enhanced session handling
        """
        # Only process OAuth-related paths
        if not any(request.path.startswith(path) for path in self.oauth_paths):
            return None
            
        logger.info(f"Processing OAuth request: {request.path}")
        
        # For OAuth login initiation, ensure we have a working session
        if request.path.endswith('/login/'):
            try:
                # Only create new session if current one is problematic
                if not request.session.session_key:
                    request.session.create()
                    logger.info(f"Created fresh session for OAuth login: {request.session.session_key}")
                else:
                    # Test if existing session is healthy
                    try:
                        # Check session health if the method exists
                        if hasattr(request.session, 'is_healthy') and not request.session.is_healthy():
                            logger.info(f"Existing session unhealthy, creating new one for OAuth login")
                            request.session.flush()
                            request.session.create()
                            logger.info(f"Created fresh session for OAuth login: {request.session.session_key}")
                        else:
                            # Simple test to see if session is accessible
                            test_key = '_oauth_test'
                            request.session[test_key] = True
                            del request.session[test_key]
                            logger.debug(f"Using existing session for OAuth login: {request.session.session_key}")
                    except Exception:
                        # Session is corrupted, create new one
                        logger.info(f"Existing session corrupted, creating new one for OAuth login")
                        request.session.flush()
                        request.session.create()
                        logger.info(f"Created fresh session for OAuth login: {request.session.session_key}")
                        
                # Ensure session is saved immediately for OAuth consistency
                try:
                    request.session.save()
                    logger.debug(f"Pre-saved session for OAuth login: {request.session.session_key}")
                except Exception as save_error:
                    logger.warning(f"Failed to pre-save OAuth login session: {save_error}")
                        
            except Exception as e:
                logger.warning(f"OAuth login session setup failed: {e}")
                # Continue anyway, let the OAuth provider handle it
        
        # For OAuth callbacks, handle potential session issues
        elif request.path.endswith('/callback/'):
            try:
                logger.info(f"Processing OAuth callback with session: {request.session.session_key}")
                
                # Ensure session exists for callback processing
                if not request.session.session_key:
                    logger.warning("No session key in OAuth callback, creating new session")
                    request.session.create()
                    logger.info(f"Created session for OAuth callback: {request.session.session_key}")
                else:
                    # Simple session validation - don't over-complicate
                    try:
                        # Just ensure the session object exists and is accessible
                        session_exists = bool(request.session.session_key)
                        if session_exists:
                            logger.debug(f"OAuth callback using existing session: {request.session.session_key}")
                        else:
                            # Create if needed
                            request.session.create()
                            logger.info(f"Created fallback session for OAuth callback: {request.session.session_key}")
                    except Exception as e:
                        logger.warning(f"Session validation failed in OAuth callback: {e}")
                        # Simple recovery - create new session
                        try:
                            request.session.create()
                            logger.info(f"Recovered OAuth callback with new session: {request.session.session_key}")
                        except Exception as recovery_error:
                            logger.error(f"Failed to recover OAuth callback session: {recovery_error}")
                            # Let the OAuth provider handle the error
                
            except Exception as e:
                logger.error(f"OAuth callback session error: {e}")
                # Try to recover by creating a fresh session only as last resort
                try:
                    if not request.session.session_key:
                        request.session.create()
                        logger.info(f"Recovered OAuth callback with new session: {request.session.session_key}")
                except Exception as recovery_error:
                    logger.error(f"Failed to recover OAuth callback session: {recovery_error}")
        
        # For session-to-JWT conversion, ensure we can access session data
        elif 'session-to-jwt' in request.path:
            try:
                # Pre-validate session before JWT conversion
                if request.session.session_key:
                    session_data = dict(request.session.items())
                    logger.debug(f"Session-to-JWT with data: {len(session_data)} items")
                else:
                    logger.warning("No session key for JWT conversion")
                    
            except Exception as e:
                logger.warning(f"Session-to-JWT pre-validation failed: {e}")
                # Let the view handle the recovery
        
        return None
    
    def process_response(self, request, response):
        """
        Process OAuth response and ensure session consistency
        """
        # Only process OAuth-related paths
        if not any(request.path.startswith(path) for path in self.oauth_paths):
            return response
            
        try:
            # Ensure session is saved after OAuth operations, but handle race conditions
            if hasattr(request, 'session') and request.session.modified:
                try:
                    # Use atomic save for OAuth-critical operations
                    from django.db import transaction
                    with transaction.atomic():
                        request.session.save()
                        logger.debug(f"Saved modified session after OAuth operation: {request.session.session_key}")
                except transaction.TransactionManagementError:
                    # Fallback if already in transaction
                    try:
                        request.session.save()
                        logger.debug(f"Saved modified session after OAuth operation (fallback): {request.session.session_key}")
                    except Exception as save_error:
                        # Don't fail the OAuth flow for session save issues
                        logger.warning(f"Session save failed after OAuth operation (non-critical): {save_error}")
                except Exception as e:
                    # Handle save errors gracefully - don't break OAuth flow
                    logger.warning(f"Session save failed after OAuth operation (non-critical): {e}")
                
        except Exception as e:
            logger.error(f"Failed to process OAuth response session: {e}")
        
        return response
