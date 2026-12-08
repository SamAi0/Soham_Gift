import re
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from api.models import EmailNotificationLog
from authentication.models import EmailOTP, PasswordResetToken, PendingSignup


def _extract_otp_from_email(message) -> str:
    match = re.search(r"\b(\d{6})\b", message.body)
    assert match, f"No 6-digit OTP found in email body: {message.body}"
    return match.group(1)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class SignupOTPFlowTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.send_url = "/api/auth/signup/send-otp/"
        self.verify_url = "/api/auth/signup/verify-otp/"
        self.login_url = "/api/auth/login/"
        self.signup_payload = {
            "first_name": "Aarav",
            "last_name": "Sharma",
            "username": "aarav_sharma",
            "email": "aarav@example.com",
            "phone": "+919876543210",
            "password": "StrongPass!2026",
            "confirm_password": "StrongPass!2026",
        }

    def test_valid_signup_sends_otp_verifies_creates_user_and_sends_welcome(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn("otp", str(res.data).lower().replace("otp sent", ""))
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Verify Your Email", mail.outbox[0].subject)
        self.assertTrue(len(mail.outbox[0].alternatives) == 1)

        # User must not exist yet before OTP verification
        self.assertFalse(User.objects.filter(email="aarav@example.com").exists())
        pending = PendingSignup.objects.get(email="aarav@example.com")
        self.assertNotEqual(pending.password_hash, self.signup_payload["password"])
        self.assertTrue(pending.password_hash.startswith("pbkdf2_"))

        otp_record = EmailOTP.objects.get(email="aarav@example.com", purpose=EmailOTP.PURPOSE_SIGNUP)
        raw_otp = _extract_otp_from_email(mail.outbox[0])
        self.assertNotEqual(otp_record.otp_hash, raw_otp)

        with self.captureOnCommitCallbacks(execute=True):
            verify_res = self.client.post(
                self.verify_url,
                {"email": "aarav@example.com", "otp": raw_otp},
                format="json",
            )
        self.assertEqual(verify_res.status_code, status.HTTP_201_CREATED)
        self.assertIn("access_token", verify_res.cookies)
        self.assertIn("access", verify_res.data)

        user = User.objects.get(email="aarav@example.com")
        self.assertTrue(user.is_active)
        self.assertTrue(user.check_password("StrongPass!2026"))
        self.assertFalse(PendingSignup.objects.filter(email="aarav@example.com").exists())

        # Welcome email sent
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Welcome to", mail.outbox[1].subject)

        # OTP reuse prevented
        reuse_res = self.client.post(
            self.verify_url,
            {"email": "aarav@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unverified_user_cannot_login(self):
        self.client.post(self.send_url, self.signup_payload, format="json")
        login_res = self.client.post(
            self.login_url,
            {"username": "aarav@example.com", "password": "StrongPass!2026"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Also inactive User cannot login
        User.objects.create_user("inactive_u", "inactive@example.com", "StrongPass!2026", is_active=False)
        inactive_res = self.client.post(
            self.login_url,
            {"username": "inactive@example.com", "password": "StrongPass!2026"},
            format="json",
        )
        self.assertEqual(inactive_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_duplicate_email_rejected(self):
        User.objects.create_user("existing", "aarav@example.com", "StrongPass!2026")
        res = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(len(mail.outbox), 0)

    def test_incorrect_otp_and_max_attempts(self):
        self.client.post(self.send_url, self.signup_payload, format="json")
        raw_otp = _extract_otp_from_email(mail.outbox[0])
        wrong_otp = "000000" if raw_otp != "000000" else "999999"

        for attempt in range(1, 6):
            res = self.client.post(
                self.verify_url,
                {"email": "aarav@example.com", "otp": wrong_otp},
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(res.data["attempts_remaining"], 5 - attempt)

        # Even correct OTP fails after 5 attempts
        locked_res = self.client.post(
            self.verify_url,
            {"email": "aarav@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(locked_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email="aarav@example.com").exists())

    def test_expired_otp_rejected(self):
        self.client.post(self.send_url, self.signup_payload, format="json")
        raw_otp = _extract_otp_from_email(mail.outbox[0])
        EmailOTP.objects.filter(email="aarav@example.com").update(
            expires_at=timezone.now() - timedelta(seconds=5)
        )
        res = self.client.post(
            self.verify_url,
            {"email": "aarav@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("expired", res.data["error"].lower())

    def test_resend_cooldown_and_invalidates_previous_otp(self):
        self.client.post(self.send_url, self.signup_payload, format="json")
        first_otp = _extract_otp_from_email(mail.outbox[0])

        # Immediate resend blocked
        too_soon = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(too_soon.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Simulate cooldown elapsed
        EmailOTP.objects.filter(email="aarav@example.com").update(
            resend_available_at=timezone.now() - timedelta(seconds=1)
        )
        resend_res = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(resend_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)
        second_otp = _extract_otp_from_email(mail.outbox[1])

        # Previous OTP invalidated
        if first_otp != second_otp:
            old_res = self.client.post(
                self.verify_url,
                {"email": "aarav@example.com", "otp": first_otp},
                format="json",
            )
            self.assertEqual(old_res.status_code, status.HTTP_400_BAD_REQUEST)

        with self.captureOnCommitCallbacks(execute=True):
            ok_res = self.client.post(
                self.verify_url,
                {"email": "aarav@example.com", "otp": second_otp},
                format="json",
            )
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)

    def test_smtp_failure_returns_503_and_logs_without_blocking_retry(self):
        with patch("core.email_utils.EmailMultiAlternatives.send", side_effect=OSError("SMTP down")):
            res = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertTrue(
            EmailNotificationLog.objects.filter(
                event_type="signup_otp", status=EmailNotificationLog.STATUS_FAILED
            ).exists()
        )
        # Retry succeeds immediately once SMTP recovers
        ok_res = self.client.post(self.send_url, self.signup_payload, format="json")
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class PasswordResetOTPFlowTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="priya_k",
            email="priya@example.com",
            password="OldPassword!123",
            first_name="Priya",
        )
        self.send_url = "/api/auth/password-reset/send-otp/"
        self.verify_url = "/api/auth/password-reset/verify-otp/"
        self.confirm_url = "/api/auth/password-reset/confirm/"
        self.login_url = "/api/auth/login/"

    def test_unknown_email_returns_generic_200_and_sends_no_email(self):
        res_unknown = self.client.post(self.send_url, {"email": "nobody@example.com"}, format="json")
        self.assertEqual(res_unknown.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

        res_known = self.client.post(self.send_url, {"email": "priya@example.com"}, format="json")
        self.assertEqual(res_known.status_code, status.HTTP_200_OK)
        self.assertEqual(res_unknown.data["message"], res_known.data["message"])
        self.assertEqual(len(mail.outbox), 1)

    def test_full_password_reset_flow_and_token_single_use(self):
        self.client.post(self.send_url, {"email": "priya@example.com"}, format="json")
        raw_otp = _extract_otp_from_email(mail.outbox[0])

        verify_res = self.client.post(
            self.verify_url,
            {"email": "priya@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        reset_token = verify_res.data["reset_token"]
        self.assertTrue(len(reset_token) >= 20)

        # OTP cannot be reused
        reuse_otp = self.client.post(
            self.verify_url,
            {"email": "priya@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(reuse_otp.status_code, status.HTTP_400_BAD_REQUEST)

        # Password confirmation mismatch rejected
        mismatch_res = self.client.post(
            self.confirm_url,
            {
                "email": "priya@example.com",
                "reset_token": reset_token,
                "new_password": "NewStrongPass!456",
                "confirm_password": "DifferentPass!456",
            },
            format="json",
        )
        self.assertEqual(mismatch_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Invalid token rejected
        bad_tok_res = self.client.post(
            self.confirm_url,
            {
                "email": "priya@example.com",
                "reset_token": "invalid-reset-token-123456",
                "new_password": "NewStrongPass!456",
                "confirm_password": "NewStrongPass!456",
            },
            format="json",
        )
        self.assertEqual(bad_tok_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid reset succeeds and sends confirmation email
        with self.captureOnCommitCallbacks(execute=True):
            confirm_res = self.client.post(
                self.confirm_url,
                {
                    "email": "priya@example.com",
                    "reset_token": reset_token,
                    "new_password": "NewStrongPass!456",
                    "confirm_password": "NewStrongPass!456",
                },
                format="json",
            )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Password Updated", mail.outbox[1].subject)

        # Reusing consumed reset token fails
        reuse_tok = self.client.post(
            self.confirm_url,
            {
                "email": "priya@example.com",
                "reset_token": reset_token,
                "new_password": "AnotherPass!789",
                "confirm_password": "AnotherPass!789",
            },
            format="json",
        )
        self.assertEqual(reuse_tok.status_code, status.HTTP_400_BAD_REQUEST)

        # Old password no longer works, new password works
        old_login = self.client.post(
            self.login_url,
            {"username": "priya@example.com", "password": "OldPassword!123"},
            format="json",
        )
        self.assertEqual(old_login.status_code, status.HTTP_401_UNAUTHORIZED)

        new_login = self.client.post(
            self.login_url,
            {"username": "priya@example.com", "password": "NewStrongPass!456"},
            format="json",
        )
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)

    def test_password_reset_incorrect_otp_max_attempts_expired_and_cooldown(self):
        self.client.post(self.send_url, {"email": "priya@example.com"}, format="json")
        # Immediate resend blocked
        cd_res = self.client.post(self.send_url, {"email": "priya@example.com"}, format="json")
        self.assertEqual(cd_res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        raw_otp = _extract_otp_from_email(mail.outbox[0])
        wrong_otp = "111111" if raw_otp != "111111" else "222222"
        for _ in range(5):
            r = self.client.post(
                self.verify_url,
                {"email": "priya@example.com", "otp": wrong_otp},
                format="json",
            )
            self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

        # Even right OTP now rejected
        r_locked = self.client.post(
            self.verify_url,
            {"email": "priya@example.com", "otp": raw_otp},
            format="json",
        )
        self.assertEqual(r_locked.status_code, status.HTTP_400_BAD_REQUEST)

        # Clear cooldown and test expiry
        cache.clear()
        EmailOTP.objects.filter(email="priya@example.com").update(
            resend_available_at=timezone.now() - timedelta(seconds=1)
        )
        self.client.post(self.send_url, {"email": "priya@example.com"}, format="json")
        second_otp = _extract_otp_from_email(mail.outbox[1])
        EmailOTP.objects.filter(email="priya@example.com", invalidated_at__isnull=True).update(
            expires_at=timezone.now() - timedelta(seconds=1)
        )
        expired_res = self.client.post(
            self.verify_url,
            {"email": "priya@example.com", "otp": second_otp},
            format="json",
        )
        self.assertEqual(expired_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(PasswordResetToken.objects.filter(user=self.user).exists())
