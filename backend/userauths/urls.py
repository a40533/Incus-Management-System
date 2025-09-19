from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    # JWT Authentication
    path("token/", views.MyTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("login/", views.MyTokenObtainPairView.as_view(), name="login"),  # Alias for better UX
    
    # User Registration and Profile
    path("register/", views.RegisterView.as_view(), name="register"),
    path("profile/", views.UserProfileView.as_view(), name="user_profile"),
    
    # Email Verification
    path("verify-email/", views.verify_email, name="verify_email"),
    
    # Password Management
    path("password-reset/<email>/", views.PasswordResetEmailVerifyAPIView.as_view(), name="password_reset"),
    path("password-change/", views.PasswordChangeAPIView.as_view(), name="password_change"),  # Password reset with OTP
    path("change-password/", views.ChangePasswordAPIView.as_view(), name="change_password"),  # Change current password
    
    # Two-Factor Authentication
    path("2fa/setup/", views.TwoFactorSetupView.as_view(), name="2fa_setup"),
    path("2fa/backup-codes/", views.TwoFactorBackupCodesView.as_view(), name="2fa_backup_codes"),
    
    # OAuth Authentication
    path("oauth/login/", views.oauth_login, name="oauth_login"),
    path("oauth/callback/", views.oauth_callback, name="oauth_callback"),
    path("oauth/session-to-jwt/", views.oauth_session_to_jwt, name="oauth_session_to_jwt"),
    path("debug/session/", views.debug_session, name="debug_session"),
    
    # Security Dashboard
    path("security/dashboard/", views.SecurityDashboardView.as_view(), name="security_dashboard"),
    
    # Logout
    path("logout/", views.logout_view, name="logout"),
]
