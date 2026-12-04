from unittest.mock import patch
import jwt
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient


class SupabaseAuthIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    @patch("authentication.views._verify_supabase_jwt")
    def test_new_google_user_signup_and_existing_login(self, mock_verify):
        mock_verify.return_value = {
            "sub": "supa-123",
            "email": "newgoogle@example.com",
            "email_verified": True,
            "user_metadata": {"full_name": "Google User"},
        }
        res = self.client.post("/api/auth/supabase-login/", {"access_token": "tok"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertIn("access_token", res.cookies)
        self.assertIn("refresh_token", res.cookies)
        self.assertEqual(User.objects.filter(email="newgoogle@example.com").count(), 1)

        # Second login reuses same user (no duplicate)
        res2 = self.client.post("/api/auth/supabase-login/", {"access_token": "tok"}, format="json")
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(User.objects.filter(email="newgoogle@example.com").count(), 1)

    @patch("authentication.views._verify_supabase_jwt")
    def test_existing_password_user_linked_on_verified_email(self, mock_verify):
        existing = User.objects.create_user("existing_u", "match@example.com", "SecretPass123!")
        mock_verify.return_value = {
            "sub": "supa-456",
            "email": "match@example.com",
            "email_verified": True,
        }
        res = self.client.post("/api/auth/supabase-login/", {"access_token": "tok"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(User.objects.filter(email="match@example.com").count(), 1)
        existing.refresh_from_db()
        self.assertTrue(existing.check_password("SecretPass123!"))

    @patch("authentication.views._verify_supabase_jwt")
    def test_unverified_email_rejected(self, mock_verify):
        mock_verify.return_value = {
            "sub": "supa-789",
            "email": "unverified@example.com",
            "email_verified": False,
        }
        res = self.client.post("/api/auth/supabase-login/", {"access_token": "tok"}, format="json")
        self.assertEqual(res.status_code, 403)
        self.assertFalse(User.objects.filter(email="unverified@example.com").exists())

    @patch("authentication.views._verify_supabase_jwt", side_effect=jwt.ExpiredSignatureError("expired"))
    def test_expired_and_invalid_token_rejected(self, _mock_verify):
        res = self.client.post("/api/auth/supabase-login/", {"access_token": "expired"}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_existing_password_login_and_logout_regression(self):
        User.objects.create_user("pw_user", "pw@example.com", "SecretPass123!")
        res = self.client.post("/api/auth/login/", {"username": "pw_user", "password": "SecretPass123!"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertIn("access_token", res.cookies)

        res_out = self.client.post("/api/auth/logout/")
        self.assertEqual(res_out.status_code, 200)
