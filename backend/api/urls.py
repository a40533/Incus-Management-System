from django.urls import path, include
from rest_framework.routers import DefaultRouter
from api import views as api_views


# Create a router for ViewSets
router = DefaultRouter()
router.register(r'instances', api_views.InstanceViewSet, basename='instance')
router.register(r'instance-events', api_views.InstanceEventViewSet, basename='instance-event')
router.register(r'instance-resource-usage', api_views.InstanceResourceUsageViewSet, basename='instance-resource-usage')
router.register(r'networks', api_views.NetworkViewSet, basename='network')
router.register(r'profiles', api_views.ProfileViewSet, basename='profile')

urlpatterns = [
    # Include router URLs
    path('', include(router.urls)),
    
    # Include user authentication URLs
    path("user/", include("userauths.urls")),
]


