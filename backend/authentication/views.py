import hmac
import logging
import os
import ssl
import uuid
from datetime import timedelta

import certifi
import jwt
from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from jwt import PyJWKClient
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from core.email_utils import (
    send_password_changed_email,
    send_password_reset_otp_email,
    send_signup_otp_email,
    send_welcome_email,
)

from .models import (
    OTP_EXPIRY_MINUTES,
    OTP_RESEND_COOLDOWN_SECONDS,
    RESET_TOKEN_EXPIRY_MINUTES,
    EmailOTP,
    PasswordResetToken,
    PendingSignup,
    hash_reset_token,
)
from .serializers import (
    MyTokenObtainPairSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetSendOTPSerializer,
    PasswordResetVerifyOTPSerializer,
    RegisterSerializer,
    SignupSendOTPSerializer,
    SignupVerifyOTPSerializer,
    UserSerializer,
)

logger = logging.getLogger(__name__)


def _get_client_ip(request) -> str | None:
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def _check_rate_limit(key: str, limit: int, window_seconds: int) -> bool:
    """Increment cache counter; return True if within limit, False if exceeded."""
    try:
        current = cache.get(key)
        if current is None:
            cache.set(key, 1, timeout=window_seconds)
            return True
        if int(current) >= limit:
            return False
        try:
            cache.incr(key)
        except Exception:
            cache.set(key, int(current) + 1, timeout=window_seconds)
        return True
    except Exception:
        return True


def _set_jwt_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    cookie_max_age = 24 * 60 * 60
    refresh_cookie_max_age = 7 * 24 * 60 * 60
    response.set_cookie(
        key=settings.SIMPLE_JWT["AUTH_COOKIE"],
        value=access_token,
        max_age=cookie_max_age,
        secure=settings.SIMPLE_JWT["AUTH_COOKIE_SECURE"],
        httponly=settings.SIMPLE_JWT["AUTH_COOKIE_HTTP_ONLY"],
        samesite=settings.SIMPLE_JWT["AUTH_COOKIE_SAMESITE"],
        path=settings.SIMPLE_JWT["AUTH_COOKIE_PATH"],
    )
    response.set_cookie(
        key=settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"],
        value=refresh_token,
        max_age=refresh_cookie_max_age,
        secure=settings.SIMPLE_JWT["AUTH_COOKIE_SECURE"],
        httponly=settings.SIMPLE_JWT["AUTH_COOKIE_HTTP_ONLY"],
        samesite=settings.SIMPLE_JWT["AUTH_COOKIE_SAMESITE"],
        path=settings.SIMPLE_JWT["AUTH_COOKIE_PATH"],
    )


class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer
    throttle_scope = "login"

    @method_decorator(ensure_csrf_cookie)
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            access_token = response.data.get("access")
            refresh_token = response.data.get("refresh")

            _set_jwt_cookies(response, access_token, refresh_token)

            # Keep access token in response body for Bearer fallback on mobile/cross-site
            response.data.pop("refresh", None)
            response.data["status"] = "success"
            response.data["message"] = "Authentication successful"
            response.data["csrf_token"] = get_token(request)

        return response


class LogoutView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        response = Response({"message": "Successfully logged out"}, status=status.HTTP_200_OK)
        response.delete_cookie(
            settings.SIMPLE_JWT["AUTH_COOKIE"],
            path=settings.SIMPLE_JWT["AUTH_COOKIE_PATH"],
            samesite=settings.SIMPLE_JWT["AUTH_COOKIE_SAMESITE"],
        )
        response.delete_cookie(
            settings.SIMPLE_JWT["AUTH_COOKIE_REFRESH"],
            path=settings.SIMPLE_JWT["AUTH_COOKIE_PATH"],
            samesite=settings.SIMPLE_JWT["AUTH_COOKIE_SAMESITE"],
        )
        return response


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer
    throttle_scope = "signup"

    def perform_create(self, serializer):
        user = serializer.save()
        transaction.on_commit(lambda: send_welcome_email(user))


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    @method_decorator(ensure_csrf_cookie)
    def get(self, request, *args, **kwargs):
        response = super().get(request, *args, **kwargs)
        response["X-CSRFToken"] = get_token(request)
        return response

    def get_object(self):
        return self.request.user


class SignupSendOTPView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = SignupSendOTPSerializer
    throttle_scope = "otp_send"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        email = data["email"]
        client_ip = _get_client_ip(request)
        now = timezone.now()

        if client_ip and not _check_rate_limit(f"otp_ip:signup:{client_ip}", limit=25, window_seconds=900):
            return Response(
                {"error": "Too many OTP requests from your network. Please wait and try again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if not _check_rate_limit(f"otp_email:signup:{email}", limit=6, window_seconds=900):
            return Response(
                {"error": "Too many OTP requests for this email. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        latest_otp = (
            EmailOTP.objects.filter(
                email__iexact=email,
                purpose=EmailOTP.PURPOSE_SIGNUP,
                used_at__isnull=True,
                invalidated_at__isnull=True,
            )
            .order_by("-created_at")
            .first()
        )
        if latest_otp and latest_otp.resend_available_at > now:
            retry_after = max(1, int((latest_otp.resend_available_at - now).total_seconds()))
            return Response(
                {
                    "error": f"Please wait {retry_after} seconds before requesting another OTP.",
                    "retry_after": retry_after,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        password_hash = make_password(data["password"])
        with transaction.atomic():
            pending, _ = PendingSignup.objects.update_or_create(
                email=email,
                defaults={
                    "username": data["username"],
                    "first_name": data["first_name"],
                    "last_name": data["last_name"],
                    "phone": data["phone"],
                    "password_hash": password_hash,
                    "expires_at": now + timedelta(minutes=30),
                },
            )
            otp_obj, raw_otp = EmailOTP.create_otp(
                email=email,
                purpose=EmailOTP.PURPOSE_SIGNUP,
                pending_signup=pending,
                requested_ip=client_ip,
            )

        try:
            send_signup_otp_email(
                email=email,
                otp_code=raw_otp,
                recipient_name=data["first_name"] or data["username"],
                expiry_minutes=OTP_EXPIRY_MINUTES,
            )
        except Exception:
            # Do not keep an unsendable OTP blocking resend cooldown.
            otp_obj.invalidated_at = timezone.now()
            otp_obj.resend_available_at = timezone.now()
            otp_obj.save(update_fields=["invalidated_at", "resend_available_at"])
            return Response(
                {"error": "Unable to send verification email right now. Please try again shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "status": "success",
                "message": "Verification OTP sent to your email address.",
                "email": email,
                "expires_in_seconds": OTP_EXPIRY_MINUTES * 60,
                "resend_after_seconds": OTP_RESEND_COOLDOWN_SECONDS,
            },
            status=status.HTTP_200_OK,
        )


class SignupVerifyOTPView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = SignupVerifyOTPSerializer
    throttle_scope = "otp_verify"

    @method_decorator(ensure_csrf_cookie)
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        submitted_otp = serializer.validated_data["otp"]
        now = timezone.now()

        with transaction.atomic():
            otp_obj = (
                EmailOTP.objects.select_for_update()
                .filter(
                    email__iexact=email,
                    purpose=EmailOTP.PURPOSE_SIGNUP,
                    used_at__isnull=True,
                    invalidated_at__isnull=True,
                )
                .order_by("-created_at")
                .first()
            )
            if otp_obj is None:
                return Response(
                    {"error": "No active verification OTP found. Please request a new code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if otp_obj.expires_at <= now:
                otp_obj.invalidated_at = now
                otp_obj.save(update_fields=["invalidated_at"])
                return Response(
                    {"error": "OTP has expired. Please request a new verification code."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if otp_obj.attempts >= otp_obj.max_attempts:
                otp_obj.invalidated_at = now
                otp_obj.save(update_fields=["invalidated_at"])
                return Response(
                    {"error": "Maximum verification attempts exceeded. Please request a new OTP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not otp_obj.verify_code(submitted_otp):
                otp_obj.attempts += 1
                update_fields = ["attempts"]
                if otp_obj.attempts >= otp_obj.max_attempts:
                    otp_obj.invalidated_at = now
                    update_fields.append("invalidated_at")
                otp_obj.save(update_fields=update_fields)
                remaining = max(0, otp_obj.max_attempts - otp_obj.attempts)
                msg = (
                    "Maximum verification attempts exceeded. Please request a new OTP."
                    if remaining == 0
                    else f"Invalid OTP. {remaining} attempt(s) remaining."
                )
                return Response(
                    {"error": msg, "attempts_remaining": remaining},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if User.objects.filter(email__iexact=email).exists():
                otp_obj.invalidated_at = now
                otp_obj.save(update_fields=["invalidated_at"])
                return Response(
                    {"error": "An account with this email already exists."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            pending = (
                PendingSignup.objects.select_for_update()
                .filter(email__iexact=email)
                .first()
            )
            if pending is None or pending.expires_at <= now:
                return Response(
                    {"error": "Signup session has expired. Please submit your details again."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            username = pending.username
            if User.objects.filter(username__iexact=username).exists():
                username = f"{username[:20]}_{uuid.uuid4().hex[:6]}"

            user = User(
                username=username,
                email=email,
                first_name=pending.first_name,
                last_name=pending.last_name,
                password=pending.password_hash,
                is_active=True,
            )
            user.save()

            otp_obj.user = user
            otp_obj.pending_signup = None
            otp_obj.verified_at = now
            otp_obj.used_at = now
            otp_obj.save(update_fields=["user", "pending_signup", "verified_at", "used_at"])

            EmailOTP.objects.filter(
                email__iexact=email,
                purpose=EmailOTP.PURPOSE_SIGNUP,
                used_at__isnull=True,
                invalidated_at__isnull=True,
            ).update(invalidated_at=now)
            pending.delete()

            transaction.on_commit(lambda: send_welcome_email(user))

        refresh = RefreshToken.for_user(user)
        response = Response(
            {
                "status": "success",
                "message": "Email verified and account created successfully.",
                "access": str(refresh.access_token),
                "csrf_token": get_token(request),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )
        _set_jwt_cookies(response, str(refresh.access_token), str(refresh))
        return response


class PasswordResetSendOTPView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = PasswordResetSendOTPSerializer
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        client_ip = _get_client_ip(request)
        now = timezone.now()

        if client_ip and not _check_rate_limit(f"otp_ip:pwreset:{client_ip}", limit=25, window_seconds=900):
            return Response(
                {"error": "Too many password reset requests. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        cooldown_key = f"pwreset_cooldown:{email}"
        cooldown_until = cache.get(cooldown_key)
        if cooldown_until and int(cooldown_until) > int(now.timestamp()):
            retry_after = max(1, int(cooldown_until) - int(now.timestamp()))
            return Response(
                {
                    "error": f"Please wait {retry_after} seconds before requesting another OTP.",
                    "retry_after": retry_after,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if not _check_rate_limit(f"otp_email:pwreset:{email}", limit=6, window_seconds=900):
            return Response(
                {"error": "Too many password reset attempts for this email. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None:
            latest_otp = (
                EmailOTP.objects.filter(
                    email__iexact=email,
                    purpose=EmailOTP.PURPOSE_PASSWORD_RESET,
                    used_at__isnull=True,
                    invalidated_at__isnull=True,
                )
                .order_by("-created_at")
                .first()
            )
            if latest_otp and latest_otp.resend_available_at > now:
                retry_after = max(1, int((latest_otp.resend_available_at - now).total_seconds()))
                return Response(
                    {
                        "error": f"Please wait {retry_after} seconds before requesting another OTP.",
                        "retry_after": retry_after,
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

            with transaction.atomic():
                otp_obj, raw_otp = EmailOTP.create_otp(
                    email=email,
                    purpose=EmailOTP.PURPOSE_PASSWORD_RESET,
                    user=user,
                    requested_ip=client_ip,
                )

            try:
                send_password_reset_otp_email(
                    email=email,
                    otp_code=raw_otp,
                    recipient_name=user.first_name or user.username,
                    expiry_minutes=OTP_EXPIRY_MINUTES,
                )
            except Exception:
                otp_obj.invalidated_at = timezone.now()
                otp_obj.resend_available_at = timezone.now()
                otp_obj.save(update_fields=["invalidated_at", "resend_available_at"])
                return Response(
                    {"error": "Unable to send password reset email right now. Please try again shortly."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        cache.set(
            cooldown_key,
            int(now.timestamp()) + OTP_RESEND_COOLDOWN_SECONDS,
            timeout=OTP_RESEND_COOLDOWN_SECONDS,
        )

        # Identical response regardless of whether account exists to prevent user enumeration.
        return Response(
            {
                "status": "success",
                "message": "If an account with that email exists, a password reset OTP has been sent.",
                "expires_in_seconds": OTP_EXPIRY_MINUTES * 60,
                "resend_after_seconds": OTP_RESEND_COOLDOWN_SECONDS,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetVerifyOTPView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = PasswordResetVerifyOTPSerializer
    throttle_scope = "otp_verify"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        submitted_otp = serializer.validated_data["otp"]
        now = timezone.now()

        with transaction.atomic():
            otp_obj = (
                EmailOTP.objects.select_for_update()
                .filter(
                    email__iexact=email,
                    purpose=EmailOTP.PURPOSE_PASSWORD_RESET,
                    used_at__isnull=True,
                    invalidated_at__isnull=True,
                )
                .order_by("-created_at")
                .first()
            )
            if otp_obj is None:
                return Response(
                    {"error": "Invalid or expired OTP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if otp_obj.expires_at <= now:
                otp_obj.invalidated_at = now
                otp_obj.save(update_fields=["invalidated_at"])
                return Response(
                    {"error": "OTP has expired. Please request a new one."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if otp_obj.attempts >= otp_obj.max_attempts:
                otp_obj.invalidated_at = now
                otp_obj.save(update_fields=["invalidated_at"])
                return Response(
                    {"error": "Maximum verification attempts exceeded. Please request a new OTP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not otp_obj.verify_code(submitted_otp):
                otp_obj.attempts += 1
                update_fields = ["attempts"]
                if otp_obj.attempts >= otp_obj.max_attempts:
                    otp_obj.invalidated_at = now
                    update_fields.append("invalidated_at")
                otp_obj.save(update_fields=update_fields)
                remaining = max(0, otp_obj.max_attempts - otp_obj.attempts)
                msg = (
                    "Maximum verification attempts exceeded. Please request a new OTP."
                    if remaining == 0
                    else f"Invalid OTP. {remaining} attempt(s) remaining."
                )
                return Response(
                    {"error": msg, "attempts_remaining": remaining},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if otp_obj.user is None or not otp_obj.user.is_active:
                return Response(
                    {"error": "Invalid or expired OTP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            otp_obj.verified_at = now
            otp_obj.used_at = now
            otp_obj.save(update_fields=["verified_at", "used_at"])

            _, raw_reset_token = PasswordResetToken.issue_for_user(user=otp_obj.user, otp=otp_obj)

        return Response(
            {
                "status": "success",
                "message": "OTP verified. You may now set a new password.",
                "reset_token": raw_reset_token,
                "expires_in_seconds": RESET_TOKEN_EXPIRY_MINUTES * 60,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    serializer_class = PasswordResetConfirmSerializer
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        raw_token = serializer.validated_data["reset_token"]
        new_password = serializer.validated_data["new_password"]
        now = timezone.now()
        computed_hash = hash_reset_token(raw_token)

        with transaction.atomic():
            token_obj = (
                PasswordResetToken.objects.select_for_update()
                .filter(token_hash=computed_hash)
                .first()
            )
            if (
                token_obj is None
                or not hmac.compare_digest(token_obj.token_hash, computed_hash)
                or token_obj.email.lower() != email
                or token_obj.used_at is not None
                or token_obj.invalidated_at is not None
                or token_obj.expires_at <= now
                or not token_obj.user.is_active
            ):
                return Response(
                    {"error": "Invalid or expired password reset authorization token."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user = token_obj.user
            try:
                validate_password(new_password, user=user)
            except DjangoValidationError as exc:
                return Response(
                    {"error": exc.messages[0], "new_password": list(exc.messages)},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user.set_password(new_password)
            user.save(update_fields=["password"])

            token_obj.used_at = now
            token_obj.save(update_fields=["used_at"])

            PasswordResetToken.objects.filter(
                user=user,
                used_at__isnull=True,
                invalidated_at__isnull=True,
            ).update(invalidated_at=now)

            EmailOTP.objects.filter(
                email__iexact=email,
                purpose=EmailOTP.PURPOSE_PASSWORD_RESET,
                used_at__isnull=True,
                invalidated_at__isnull=True,
            ).update(invalidated_at=now)

            transaction.on_commit(lambda: send_password_changed_email(user))

        return Response(
            {
                "status": "success",
                "message": "Password reset successfully. You can now log in with your new password.",
            },
            status=status.HTTP_200_OK,
        )


_jwks_client_cache = {}


def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    if jwks_url not in _jwks_client_cache:
        ssl_ctx = ssl.create_default_context(cafile=certifi.where())
        _jwks_client_cache[jwks_url] = PyJWKClient(jwks_url, cache_keys=True, ssl_context=ssl_ctx)
    return _jwks_client_cache[jwks_url]


def _verify_supabase_jwt(token: str) -> dict:
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    if not supabase_url:
        raise ValueError("SUPABASE_URL is not configured.")

    jwks_client = _get_jwks_client(supabase_url)
    signing_key = jwks_client.get_signing_key_from_jwt(token)
    return jwt.decode(
        token,
        signing_key.key,
        algorithms=["ES256", "RS256"],
        audience="authenticated",
        issuer=f"{supabase_url}/auth/v1",
        options={"require": ["exp", "sub", "email"]},
    )


@method_decorator(csrf_exempt, name="dispatch")
class SupabaseLoginView(generics.GenericAPIView):
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    throttle_scope = "login"

    @method_decorator(ensure_csrf_cookie)
    def post(self, request):
        token = request.data.get("access_token")
        if not token:
            return Response({"detail": "access_token is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            claims = _verify_supabase_jwt(token)
        except jwt.ExpiredSignatureError:
            return Response({"detail": "Supabase token has expired."}, status=status.HTTP_401_UNAUTHORIZED)
        except (jwt.InvalidTokenError, Exception):
            return Response({"detail": "Invalid Supabase token."}, status=status.HTTP_401_UNAUTHORIZED)

        email = (claims.get("email") or "").strip().lower()
        user_meta = claims.get("user_metadata") or {}
        email_verified = claims.get("email_verified")

        if not email or email_verified is not True:
            return Response(
                {"detail": "Verified email is required for Google login."},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            user = User.objects.filter(email__iexact=email).first()
            if user is None:
                base_username = email.split("@")[0][:24] or "user"
                username = base_username
                if User.objects.filter(username=username).exists():
                    username = f"{base_username}_{uuid.uuid4().hex[:6]}"
                full_name = (user_meta.get("full_name") or user_meta.get("name") or "").strip()
                parts = full_name.split(" ", 1)
                first_name = parts[0][:30] if parts else ""
                last_name = parts[1][:30] if len(parts) > 1 else ""
                try:
                    user = User.objects.create_user(
                        username=username,
                        email=email,
                        first_name=first_name,
                        last_name=last_name,
                    )
                    user.set_unusable_password()
                    user.save(update_fields=["password"])
                    transaction.on_commit(lambda: send_welcome_email(user))
                except IntegrityError:
                    user = User.objects.filter(email__iexact=email).first()

            if user and not user.is_active:
                return Response(
                    {"detail": "Account is inactive or unverified."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        refresh = RefreshToken.for_user(user)
        response = Response(
            {
                "status": "success",
                "message": "Authentication successful",
                "access": str(refresh.access_token),
                "csrf_token": get_token(request),
            },
            status=status.HTTP_200_OK,
        )
        _set_jwt_cookies(response, str(refresh.access_token), str(refresh))
        return response
