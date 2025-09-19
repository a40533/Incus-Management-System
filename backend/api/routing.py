from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/instances/(?P<instance_id>\d+)/terminal/(?P<session_id>[^/]+)/$', consumers.TerminalConsumer.as_asgi()),
    re_path(r'ws/instances/(?P<instance_id>\d+)/terminal/session/(?P<session_id>[^/]+)/$', consumers.TerminalSessionConsumer.as_asgi()),
]
