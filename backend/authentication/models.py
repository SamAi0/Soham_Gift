import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone


OTP_EXPIRY_MINUTES = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
RESET_TOKEN_EXPIRY_MINUTES = 10


def generate_numeric_otp(length: int = 6) -> str:
    """Generate a cryptographically secure random numeric OTP."""
    upper = 10 ** length
    return f"{secrets.randbelow(upper):0{length}d}"


def hash_otp_value(purpose: str, email: str, salt: str, otp: str) -> str:
    """Return an HMAC-SHA256 digest of the OTP bound to purpose, email, and salt."""
    normalized_email = (email or "").strip().lower()
    message = f"{purpose}:{normalized_email}:{salt}:{otp}".encode("utf-8")
    key = settings.SECRET_KEY.encode("utf-8")
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def hash_reset_token(raw_token: str) -> str:
    """Return an HMAC-SHA256 digest of a single-use password reset token."""
    key = settings.SECRET_KEY.encode("utf-8")
    return hmac.new(key, (raw_token or "").encode("utf-8"), hashlib.sha256).hexdigest()


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    phone = models.CharField(max_length=30, blank=True, default="")

    def __str__(self):
        return f"Profile({self.user.username})"


class PendingSignup(models.Model):
    """Stores pending customer registration data (with hashed password) until OTP verification."""

    email = models.EmailField(unique=True, db_index=True)
    username = models.CharField(max_length=150)
    first_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    password_hash = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"PendingSignup({self.email})"

    @property
    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at


class EmailOTP(models.Model):
    """Stores hashed single-use 6-digit OTPs for signup verification and password reset."""

    PURPOSE_SIGNUP = "signup"
    PURPOSE_PASSWORD_RESET = "password_reset"
    PURPOSE_CHOICES = (
        (PURPOSE_SIGNUP, "Signup Verification"),
        (PURPOSE_PASSWORD_RESET, "Password Reset"),
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="email_otps",
    )
    pending_signup = models.ForeignKey(
        PendingSignup,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="otps",
    )
    email = models.EmailField(db_index=True)
    purpose = models.CharField(max_length=32, choices=PURPOSE_CHOICES, db_index=True)
    otp_salt = models.CharField(max_length=64)
    otp_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=OTP_MAX_ATTEMPTS)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)
    resend_available_at = models.DateTimeField()
    verified_at = models.DateTimeField(null=True, blank=True)
    used_at = models.DateTimeField(null=True, blank=True)
    invalidated_at = models.DateTimeField(null=True, blank=True)
    requested_ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["email", "purpose", "-created_at"]),
        ]

    def __str__(self):
        return f"EmailOTP({self.purpose}, {self.email}, used={bool(self.used_at)})"

    @classmethod
    def create_otp(
        cls,
        *,
        email: str,
        purpose: str,
        user: User | None = None,
        pending_signup: PendingSignup | None = None,
        requested_ip: str | None = None,
        expiry_minutes: int = OTP_EXPIRY_MINUTES,
        resend_cooldown_seconds: int = OTP_RESEND_COOLDOWN_SECONDS,
    ) -> tuple["EmailOTP", str]:
        """Invalidate previous active OTPs for email+purpose and create a new hashed OTP."""
        now = timezone.now()
        normalized_email = (email or "").strip().lower()
        cls.objects.filter(
            email__iexact=normalized_email,
            purpose=purpose,
            used_at__isnull=True,
            invalidated_at__isnull=True,
        ).update(invalidated_at=now)

        raw_otp = generate_numeric_otp(6)
        salt = secrets.token_hex(16)
        otp_obj = cls.objects.create(
            user=user,
            pending_signup=pending_signup,
            email=normalized_email,
            purpose=purpose,
            otp_salt=salt,
            otp_hash=hash_otp_value(purpose, normalized_email, salt, raw_otp),
            expires_at=now + timedelta(minutes=expiry_minutes),
            resend_available_at=now + timedelta(seconds=resend_cooldown_seconds),
            requested_ip=requested_ip,
        )
        return otp_obj, raw_otp

    def verify_code(self, candidate_otp: str) -> bool:
        """Constant-time verification of candidate OTP against stored HMAC hash."""
        candidate_hash = hash_otp_value(self.purpose, self.email, self.otp_salt, (candidate_otp or "").strip())
        return hmac.compare_digest(candidate_hash, self.otp_hash)

    @property
    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at

    @property
    def is_verified(self) -> bool:
        return self.verified_at is not None

    @property
    def is_used(self) -> bool:
        return self.used_at is not None


class PasswordResetToken(models.Model):
    """Short-lived, single-use authorization token issued only after password-reset OTP verification."""

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="password_reset_tokens",
    )
    email = models.EmailField(db_index=True)
    otp = models.ForeignKey(
        EmailOTP,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reset_tokens",
    )
    token_hash = models.CharField(max_length=128, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)
    invalidated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"PasswordResetToken({self.email}, used={bool(self.used_at)})"

    @classmethod
    def issue_for_user(cls, *, user: User, otp: EmailOTP) -> tuple["PasswordResetToken", str]:
        """Invalidate prior unused reset tokens for this user and issue a fresh single-use token."""
        now = timezone.now()
        cls.objects.filter(
            user=user,
            used_at__isnull=True,
            invalidated_at__isnull=True,
        ).update(invalidated_at=now)

        raw_token = secrets.token_urlsafe(32)
        token_obj = cls.objects.create(
            user=user,
            email=(user.email or "").strip().lower(),
            otp=otp,
            token_hash=hash_reset_token(raw_token),
            expires_at=now + timedelta(minutes=RESET_TOKEN_EXPIRY_MINUTES),
        )
        return token_obj, raw_token

    @property
    def is_active(self) -> bool:
        return (
            self.used_at is None
            and self.invalidated_at is None
            and timezone.now() < self.expires_at
        )
