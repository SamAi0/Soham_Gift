import re
import uuid

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import exceptions, serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import PendingSignup, UserProfile


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["username"] = user.username
        token["email"] = user.email
        token["is_staff"] = user.is_staff
        return token

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or "").strip()
        if identifier:
            # Allow login with email in addition to username
            user_by_username = User.objects.filter(username=identifier).first()
            if user_by_username is None and "@" in identifier:
                matched_users = list(User.objects.filter(email__iexact=identifier)[:2])
                if len(matched_users) == 1:
                    user_by_username = matched_users[0]
                    attrs = dict(attrs)
                    attrs[self.username_field] = user_by_username.username

            if user_by_username is not None and not user_by_username.is_active:
                raise exceptions.AuthenticationFailed(
                    "Please verify your email address before logging in.",
                    code="account_unverified",
                )

            if user_by_username is None and "@" in identifier:
                if PendingSignup.objects.filter(email__iexact=identifier).exists():
                    raise exceptions.AuthenticationFailed(
                        "Please verify your email address with the OTP sent to your inbox before logging in.",
                        code="account_unverified",
                    )

        return super().validate(attrs)


class UserSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "phone", "is_staff", "is_superuser")
        read_only_fields = ("id", "email", "is_staff", "is_superuser")

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        try:
            ret["phone"] = instance.profile.phone or ""
        except UserProfile.DoesNotExist:
            ret["phone"] = ""
        return ret

    def update(self, instance, validated_data):
        phone = validated_data.pop("phone", None)
        instance = super().update(instance, validated_data)
        if phone is not None:
            UserProfile.objects.update_or_create(
                user=instance,
                defaults={"phone": phone.strip()},
            )
        return instance


class RegisterSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "first_name", "last_name")
        extra_kwargs = {"password": {"write_only": True}}

    def validate_email(self, value):
        email = (value or "").strip().lower()
        if not email:
            raise serializers.ValidationError("Email is required.")
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        user = User.objects.create_user(
            validated_data["username"],
            validated_data["email"],
            validated_data["password"],
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
        )
        return user


def _derive_username(email: str, requested_username: str = "") -> str:
    candidate = re.sub(r"[^a-zA-Z0-9_.+-]", "", (requested_username or "").strip())
    if candidate:
        return candidate[:150]
    base = re.sub(r"[^a-zA-Z0-9_]", "", email.split("@")[0])[:24] or "user"
    if not User.objects.filter(username__iexact=base).exists():
        return base
    return f"{base[:20]}_{uuid.uuid4().hex[:6]}"


class SignupSendOTPSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate_email(self, value):
        email = (value or "").strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_username(self, value):
        username = (value or "").strip()
        if username and User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError("This username is already taken.")
        return username

    def validate(self, attrs):
        first_name = (attrs.get("first_name") or "").strip()
        last_name = (attrs.get("last_name") or "").strip()
        full_name = (attrs.get("full_name") or "").strip()

        if full_name and not (first_name or last_name):
            parts = full_name.split(" ", 1)
            first_name = parts[0][:150]
            last_name = parts[1][:150] if len(parts) > 1 else ""

        if not first_name and not full_name:
            raise serializers.ValidationError({"full_name": "Full name or first name is required."})

        password = attrs.get("password") or ""
        confirm_password = attrs.get("confirm_password")
        if confirm_password is None:
            raise serializers.ValidationError({"confirm_password": "Password confirmation is required."})
        if password != confirm_password:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        resolved_username = _derive_username(attrs["email"], attrs.get("username", ""))
        candidate_user = User(
            username=resolved_username,
            email=attrs["email"],
            first_name=first_name,
            last_name=last_name,
        )
        try:
            validate_password(password, user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        attrs["first_name"] = first_name
        attrs["last_name"] = last_name
        attrs["username"] = resolved_username
        attrs["phone"] = (attrs.get("phone") or "").strip()
        return attrs


class SignupVerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(min_length=6, max_length=6)

    def validate_email(self, value):
        return (value or "").strip().lower()

    def validate_otp(self, value):
        code = (value or "").strip()
        if not re.fullmatch(r"\d{6}", code):
            raise serializers.ValidationError("OTP must be a 6-digit numeric code.")
        return code


class PasswordResetSendOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return (value or "").strip().lower()


class PasswordResetVerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(min_length=6, max_length=6)

    def validate_email(self, value):
        return (value or "").strip().lower()

    def validate_otp(self, value):
        code = (value or "").strip()
        if not re.fullmatch(r"\d{6}", code):
            raise serializers.ValidationError("OTP must be a 6-digit numeric code.")
        return code


class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField()
    reset_token = serializers.CharField(min_length=16, max_length=256)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)

    def validate_email(self, value):
        return (value or "").strip().lower()

    def validate(self, attrs):
        if attrs.get("new_password") != attrs.get("confirm_password"):
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs
