"""
Custom session backends for improved OAuth handling
"""
import logging
from django.contrib.sessions.backends.db import SessionStore as DBSessionStore
from django.core.exceptions import SuspiciousOperation
from django.contrib.sessions.models import Session
from django.utils import timezone
import warnings

logger = logging.getLogger(__name__)


class SessionStore(DBSessionStore):
    """
    A more robust database session store that handles corruption gracefully
    Django looks for SessionStore class in the session backend module
    """
    
    def __init__(self, session_key=None):
        self._creating = False  # Flag to prevent double creation logging
        super().__init__(session_key)
    
    def load(self):
        """
        Load session data, handling corruption and race conditions gracefully
        """
        try:
            logger.debug(f"Loading session: {self.session_key}")
            
            # If no session key, return empty data but don't log as error
            if not self.session_key:
                logger.debug("No session key present, returning empty data")
                return {}
            
            # Pre-validate session exists and is not expired with retry logic
            max_retries = 2
            for attempt in range(max_retries):
                try:
                    session_obj = Session.objects.get(
                        session_key=self.session_key,
                        expire_date__gt=timezone.now()
                    )
                    # Try to decode to check for corruption before Django's load
                    try:
                        session_data = session_obj.get_decoded()
                        logger.debug(f"Pre-validation successful for session: {self.session_key}")
                        break  # Success, exit retry loop
                    except Exception:
                        logger.debug(f"Pre-validation found corrupted session: {self.session_key}")
                        # Delete the corrupted session and return empty data
                        session_obj.delete()
                        return {}
                except Session.DoesNotExist:
                    if attempt == 0:
                        logger.debug(f"Session not found in database on attempt {attempt + 1}: {self.session_key}")
                        # Wait a bit and retry once (might be race condition)
                        import time
                        time.sleep(0.1)
                        continue
                    else:
                        logger.debug(f"Session not found in database: {self.session_key}")
                        # Don't reset session key here - let Django's normal load handle it
                        break
            
            # Suppress warnings during load
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                data = super().load()
                
            logger.debug(f"Session loaded successfully: {self.session_key}")
            return data
            
        except (ValueError, TypeError, SuspiciousOperation) as e:
            logger.debug(f"Session corruption handled during load for {self.session_key}: {e}")
            # Return empty session data instead of raising exception
            # But don't clear the session key - let the caller decide
            return {}
        except Exception as e:
            logger.debug(f"Unexpected session load error for {self.session_key}: {e}")
            # For unexpected errors, also don't clear session key
            return {}
    
    def decode(self, session_data):
        """
        Decode session data with better error handling
        """
        try:
            logger.debug(f"Decoding session data for {self.session_key}")
            
            # Suppress warnings during decode
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                decoded = super().decode(session_data)
                
            logger.debug(f"Session decoded successfully: {self.session_key}")
            return decoded
            
        except (ValueError, TypeError) as e:
            logger.debug(f"Session decode error handled for {self.session_key}: {e}")
            # Return empty dict instead of raising exception
            return {}
        except Exception as e:
            logger.debug(f"Unexpected session decode error for {self.session_key}: {e}")
            return {}
    
    def save(self, must_create=False):
        """
        Save session with simplified race condition handling
        """
        try:
            # Log session data for debugging OAuth issues
            if self._session is not None and logger.isEnabledFor(logging.DEBUG):
                session_size = len(str(self._session))
                session_keys = list(self._session.keys())
                logger.debug(f"Session {self.session_key}: {len(session_keys)} keys, {session_size} bytes")
                
                # Log OAuth-specific data
                if any('oauth' in key.lower() or 'socialaccount' in key.lower() for key in session_keys):
                    logger.debug(f"OAuth-related session save for {self.session_key}")
            
            # Validate session data before saving
            if self._session is not None:
                # Check if session data is serializable
                try:
                    import json
                    session_dict = dict(self._session)
                    json.dumps(session_dict)
                    logger.debug(f"Session data validation passed for {self.session_key}")
                except (TypeError, ValueError) as e:
                    logger.warning(f"Session contains non-serializable data, cleaning: {e}")
                    # Remove non-serializable items
                    cleaned_session = {}
                    for key, value in self._session.items():
                        try:
                            json.dumps(value)
                            cleaned_session[key] = value
                        except (TypeError, ValueError):
                            logger.warning(f"Removing non-serializable session key: {key} (type: {type(value)})")
                    self._session = cleaned_session
            
            logger.debug(f"Saving session: {self.session_key}")
            
            # For OAuth flows, use a retry mechanism with backoff
            max_retries = 3
            for attempt in range(max_retries):
                try:
                    # Use atomic save operation to prevent race conditions
                    from django.db import transaction
                    with transaction.atomic():
                        result = super().save(must_create)
                        logger.debug(f"Session saved successfully: {self.session_key}")
                        return result
                except transaction.TransactionManagementError:
                    # Fallback to regular save if we're already in a transaction
                    result = super().save(must_create)
                    logger.debug(f"Session saved successfully (fallback): {self.session_key}")
                    return result
                except Exception as retry_error:
                    if attempt < max_retries - 1:
                        # Short delay before retry
                        import time
                        time.sleep(0.1 * (attempt + 1))  # Increasing delay
                        logger.debug(f"Retrying session save {attempt + 1}/{max_retries} for {self.session_key}")
                        continue
                    else:
                        # Re-raise the last error
                        raise retry_error
            
        except Exception as e:
            error_type = type(e).__name__
            error_msg = str(e)
            
            # Handle specific UpdateError (race condition) with simplified recovery
            if "UpdateError" in error_type or "did not affect any rows" in error_msg:
                logger.debug(f"Race condition detected for session {self.session_key} (this is normal during OAuth flow)")
                
                # For OAuth flows, try one simple recovery attempt
                if not must_create:
                    try:
                        logger.info(f"Attempting force create for race condition session: {self.session_key}")
                        # Check if session still exists first
                        from django.contrib.sessions.models import Session
                        from django.utils import timezone
                        
                        # Use select_for_update to prevent concurrent modifications
                        from django.db import transaction
                        try:
                            with transaction.atomic():
                                existing_session = Session.objects.select_for_update().filter(
                                    session_key=self.session_key,
                                    expire_date__gt=timezone.now()
                                ).first()
                                
                                if existing_session:
                                    # Session exists and is valid, skip save to avoid race condition
                                    logger.info(f"Session exists and is valid, skipping save: {self.session_key}")
                                    return  # Skip the save, let the existing session remain
                                else:
                                    # Session doesn't exist or is expired, safe to create
                                    logger.debug(f"Session doesn't exist, creating new one: {self.session_key}")
                                    return super().save(must_create=True)
                        except Exception as check_error:
                            # If check fails, try simple create
                            logger.debug(f"Session check failed, trying simple create: {check_error}")
                            return super().save(must_create=True)
                            
                    except Exception as create_error:
                        logger.error(f"Force create failed: {type(create_error).__name__}: {str(create_error)}")
                        # Don't create new session, just return - let OAuth flow continue
                        logger.info(f"Suppressing UpdateError to allow OAuth flow to continue")
                        return
                else:
                    # If must_create was already True, just suppress the error
                    logger.info(f"Suppressing UpdateError (must_create=True) to allow OAuth flow to continue")
                    return
            else:
                logger.error(f"Session save error for {self.session_key}: {error_type}: {error_msg}")
            
            # For other errors, try simple recovery
            if not must_create:
                try:
                    logger.info(f"Attempting to create new session after save failure")
                    self.create()
                    from django.db import transaction
                    with transaction.atomic():
                        return super().save(must_create=True)
                except Exception as create_error:
                    logger.error(f"Failed to create new session: {type(create_error).__name__}: {str(create_error)}")
            
            # Don't re-raise for UpdateError or race conditions - let OAuth flow continue
            if "UpdateError" in error_type or "did not affect any rows" in error_msg or "race" in error_msg.lower():
                logger.info(f"Suppressing {error_type} to allow OAuth flow to continue")
                return
            
            raise
    
    def create(self):
        """
        Create new session with better error handling and duplicate prevention
        """
        try:
            # Check if we already have a session key
            if self.session_key:
                logger.debug(f"Session key already exists: {self.session_key}")
                return
            
            # Prevent duplicate creation logging
            if self._creating:
                logger.debug("Session creation already in progress")
                return super().create()
                
            self._creating = True
            logger.debug(f"Creating new session")
            result = super().create()
            logger.info(f"New session created: {self.session_key}")
            self._creating = False
            return result
        except Exception as e:
            self._creating = False
            logger.error(f"Session creation error: {e}")
            # Clear any existing data and try again
            self._session = {}
            self._session_key = None
            result = super().create()
            logger.info(f"Session created after cleanup: {self.session_key}")
            return result
    
    def is_healthy(self):
        """
        Check if the session is in a healthy state
        """
        try:
            if not self.session_key:
                return False
            
            # Check if session exists in database
            Session.objects.get(
                session_key=self.session_key,
                expire_date__gt=timezone.now()
            )
            
            # Check if session data is accessible
            list(self.items())
            
            return True
        except Exception:
            return False
