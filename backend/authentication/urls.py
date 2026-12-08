from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    LogoutView,
    MyTokenObtainPairView,
    PasswordResetConfirmView,
    PasswordResetSendOTPView,
    PasswordResetVerifyOTPView,
    ProfileView,
    RegisterView,
    SignupSendOTPView,
    SignupVerifyOTPView,
    SupabaseLoginView,
)

urlpatterns = [
    path('login/', MyTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('supabase-login/', SupabaseLoginView.as_view(), name='supabase_login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/', RegisterView.as_view(), name='auth_register'),
    path('signup/send-otp/', SignupSendOTPView.as_view(), name='signup_send_otp'),
    path('signup/verify-otp/', SignupVerifyOTPView.as_view(), name='signup_verify_otp'),
    path('password-reset/send-otp/', PasswordResetSendOTPView.as_view(), name='password_reset_send_otp'),
    path('password-reset/verify-otp/', PasswordResetVerifyOTPView.as_view(), name='password_reset_verify_otp'),
    path('password-reset/confirm/', PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('profile/', ProfileView.as_view(), name='auth_profile'),
    path('logout/', LogoutView.as_view(), name='logout'),
]
