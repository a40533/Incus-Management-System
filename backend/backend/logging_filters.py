"""
Custom logging filter to handle OAuth session warnings
"""
import logging


class OAuthSessionCorruptionFilter(logging.Filter):
    """
    Filter to suppress 'Session data corrupted' warnings during OAuth flow
    These warnings are often false positives during OAuth redirects and don't indicate
    actual system issues when our recovery mechanisms are in place.
    """
    
    def filter(self, record):
        # Suppress "Session data corrupted" warnings from various sources
        message = getattr(record, 'msg', '') or getattr(record, 'message', '')
        if hasattr(record, 'getMessage'):
            try:
                message = record.getMessage()
            except:
                pass
        
        # Convert message to string for comparison
        message_str = str(message)
        
        # Suppress session corruption warnings
        if (record.levelno == logging.WARNING and 
            ("Session data corrupted" in message_str or 
             "session corruption" in message_str.lower() or
             "corrupted session" in message_str.lower())):
            # Log a debug message instead for troubleshooting
            logger = logging.getLogger('logging_filters')
            logger.debug(f"Suppressed session corruption warning: {message_str}")
            return False
        
        # Also suppress certain Django session errors that are false positives
        if (record.levelno >= logging.WARNING and 
            ("Invalid session key" in message_str or
             "Session key is corrupted" in message_str)):
            logger = logging.getLogger('logging_filters')
            logger.debug(f"Suppressed session corruption warning: {message_str}")
            return False
            
        return True
