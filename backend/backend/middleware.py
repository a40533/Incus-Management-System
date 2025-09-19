import uuid
import logging
from threading import local

# Use thread-local storage to hold request-specific context
_thread_locals = local()

def get_current_request_id():
    return getattr(_thread_locals, 'request_id', None)

class RequestLogContextMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Generate a unique ID for each request
        request_id = str(uuid.uuid4())
        _thread_locals.request_id = request_id
        
        response = self.get_response(request)
        
        # Clean up after the request is done
        delattr(_thread_locals, 'request_id')
        
        return response

# Now, create a custom logging filter to inject this context
class RequestIdFilter(logging.Filter):
    def filter(self, record):
        record.request_id = get_current_request_id()
        # You could also add user info here
        # record.user_id = ...
        return True