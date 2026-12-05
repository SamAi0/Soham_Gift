import os
import ssl
import uuid
import certifi
import jwt
from jwt import PyJWKClient
from django.conf import settings
from django.db import IntegrityError, transaction
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth.models import User
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_exempt
from django.middleware.csrf import get_token
from .serializers import RegisterSerializer, UserSerializer, MyTokenObtainPairSerializer

class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer
    throttle_scope = 'login'

    @method_decorator(ensure_csrf_cookie)
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            access_token = response.data.get('access')
            refresh_token = response.data.get('refresh')

            from django.conf import settings
            cookie_max_age = 24 * 60 * 60  # 1 day
            refresh_cookie_max_age = 7 * 24 * 60 * 60  # 7 days

            response.set_cookie(
                key=settings.SIMPLE_JWT['AUTH_COOKIE'],
                value=access_token,
                max_age=cookie_max_age,
                secure=settings.SIMPLE_JWT['AUTH_COOKIE_SECURE'],
                httponly=settings.SIMPLE_JWT['AUTH_COOKIE_HTTP_ONLY'],
                samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
                path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
            )
            response.set_cookie(
                key=settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'],
                value=refresh_token,
                max_age=refresh_cookie_max_age,
                secure=settings.SIMPLE_JWT['AUTH_COOKIE_SECURE'],
                httponly=settings.SIMPLE_JWT['AUTH_COOKIE_HTTP_ONLY'],
                samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
                path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
            )
            
            # Keep access token in response body for Bearer fallback on mobile/cross-site
            response.data.pop('refresh', None)
            
            # Add a clear success indicator
            response.data['status'] = 'success'
            response.data['message'] = 'Authentication successful'
            response.data['csrf_token'] = get_token(request)
            
        return response

class LogoutView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        from django.conf import settings
        response = Response({"message": "Successfully logged out"}, status=status.HTTP_200_OK)
        response.delete_cookie(
            settings.SIMPLE_JWT['AUTH_COOKIE'],
            path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
            samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
        )
        response.delete_cookie(
            settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'],
            path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
            samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
        )
        return response

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer
    throttle_scope = 'signup'

    def perform_create(self, serializer):
        user = serializer.save()
        from core.email_utils import send_welcome_email
        send_welcome_email(user)

class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    @method_decorator(ensure_csrf_cookie)
    def get(self, request, *args, **kwargs):
        response = super().get(request, *args, **kwargs)
        response['X-CSRFToken'] = get_token(request)
        return response

    def get_object(self):
        return self.request.user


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


def _set_jwt_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    cookie_max_age = 24 * 60 * 60
    refresh_cookie_max_age = 7 * 24 * 60 * 60
    response.set_cookie(
        key=settings.SIMPLE_JWT['AUTH_COOKIE'],
        value=access_token,
        max_age=cookie_max_age,
        secure=settings.SIMPLE_JWT['AUTH_COOKIE_SECURE'],
        httponly=settings.SIMPLE_JWT['AUTH_COOKIE_HTTP_ONLY'],
        samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
        path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
    )
    response.set_cookie(
        key=settings.SIMPLE_JWT['AUTH_COOKIE_REFRESH'],
        value=refresh_token,
        max_age=refresh_cookie_max_age,
        secure=settings.SIMPLE_JWT['AUTH_COOKIE_SECURE'],
        httponly=settings.SIMPLE_JWT['AUTH_COOKIE_HTTP_ONLY'],
        samesite=settings.SIMPLE_JWT['AUTH_COOKIE_SAMESITE'],
        path=settings.SIMPLE_JWT['AUTH_COOKIE_PATH'],
    )


@method_decorator(csrf_exempt, name='dispatch')
class SupabaseLoginView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    throttle_scope = 'login'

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
        if email_verified is None:
            email_verified = user_meta.get("email_verified", False)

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
                    from core.email_utils import send_welcome_email
                    send_welcome_email(user)
                except IntegrityError:
                    user = User.objects.filter(email__iexact=email).first()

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
