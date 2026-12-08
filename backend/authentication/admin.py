from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.models import User

from .models import EmailOTP, PasswordResetToken, PendingSignup

# Unregister the default User admin
admin.site.unregister(User)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """
    Custom UserAdmin to make user management easier for the admin.
    """

    list_display = ('username', 'email', 'first_name', 'last_name', 'is_staff', 'is_active', 'last_login', 'date_joined')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'groups', 'date_joined')
    search_fields = ('username', 'first_name', 'last_name', 'email')
    ordering = ('-date_joined',)
    fieldsets = BaseUserAdmin.fieldsets


@admin.register(EmailOTP)
class EmailOTPAdmin(admin.ModelAdmin):
    list_display = (
        'email',
        'purpose',
        'attempts',
        'is_verified_display',
        'is_used_display',
        'created_at',
        'expires_at',
        'invalidated_at',
    )
    list_filter = ('purpose', 'created_at', 'expires_at')
    search_fields = ('email', 'user__username')
    ordering = ('-created_at',)
    # Never expose otp_hash or otp_salt
    exclude = ('otp_hash', 'otp_salt')
    readonly_fields = (
        'user',
        'pending_signup',
        'email',
        'purpose',
        'attempts',
        'max_attempts',
        'created_at',
        'expires_at',
        'resend_available_at',
        'verified_at',
        'used_at',
        'invalidated_at',
        'requested_ip',
    )

    def has_add_permission(self, request):
        return False

    @admin.display(boolean=True, description='Verified')
    def is_verified_display(self, obj):
        return obj.verified_at is not None

    @admin.display(boolean=True, description='Used')
    def is_used_display(self, obj):
        return obj.used_at is not None


@admin.register(PendingSignup)
class PendingSignupAdmin(admin.ModelAdmin):
    list_display = ('email', 'username', 'first_name', 'last_name', 'created_at', 'expires_at')
    search_fields = ('email', 'username', 'first_name', 'last_name')
    ordering = ('-updated_at',)
    # Never expose password_hash
    exclude = ('password_hash',)
    readonly_fields = ('email', 'username', 'first_name', 'last_name', 'phone', 'created_at', 'updated_at', 'expires_at')

    def has_add_permission(self, request):
        return False


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ('email', 'user', 'is_used_display', 'created_at', 'expires_at', 'invalidated_at')
    list_filter = ('created_at', 'expires_at')
    search_fields = ('email', 'user__username')
    ordering = ('-created_at',)
    # Never expose token_hash
    exclude = ('token_hash',)
    readonly_fields = ('user', 'email', 'otp', 'created_at', 'expires_at', 'used_at', 'invalidated_at')

    def has_add_permission(self, request):
        return False

    @admin.display(boolean=True, description='Used')
    def is_used_display(self, obj):
        return obj.used_at is not None
