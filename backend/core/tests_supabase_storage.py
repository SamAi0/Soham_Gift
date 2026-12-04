from io import BytesIO
from unittest.mock import MagicMock, patch
from PIL import Image
from django.contrib.auth.models import User
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import transaction
from django.test import TestCase
from rest_framework.test import APIClient

from core.supabase_storage import (
    MAX_IMAGE_SIZE_BYTES,
    SupabaseMediaStorage,
    delete_from_supabase,
    get_owned_signed_url,
    upload_user_scoped_file,
    validate_image_file,
)


def _make_png(color="blue") -> bytes:
    buf = BytesIO()
    Image.new("RGB", (12, 12), color=color).save(buf, format="PNG")
    return buf.getvalue()


class SupabaseStorageTestSuite(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("admin_test", "admin@test.com", "pass12345")
        self.user_a = User.objects.create_user("cust_a", "a@test.com", "pass12345")
        self.user_b = User.objects.create_user("cust_b", "b@test.com", "pass12345")
        self.client = APIClient()

    def test_admin_product_upload_allowed_and_customer_rejected(self):
        # Customer should get 403 on product creation
        self.client.force_authenticate(user=self.user_a)
        res = self.client.post("/api/products/", {"name": "Forbidden Mug"}, format="json")
        self.assertEqual(res.status_code, 403)

        # Admin is permitted (past permission check)
        self.client.force_authenticate(user=self.admin)
        res_admin = self.client.post("/api/products/", {}, format="json")
        self.assertNotEqual(res_admin.status_code, 403)

    @patch("core.supabase_storage.upload_to_supabase")
    def test_customer_user_scoped_upload_and_cross_user_rejection(self, mock_upload):
        mock_upload.return_value = "1/cart_customizations/abc.png"
        png = SimpleUploadedFile("custom.png", _make_png(), content_type="image/png")

        stored = upload_user_scoped_file(png, bucket="customizer", prefix="cart_customizations", user_id=self.user_a.id)
        self.assertTrue(stored.startswith(f"sb://customizer/{self.user_a.id}/cart_customizations/"))

        # Cross-user access must raise PermissionDenied
        with self.assertRaises(PermissionDenied):
            get_owned_signed_url(stored, requesting_user=self.user_b, owner_user_id=self.user_a.id)

        # Owner access succeeds
        with patch("core.supabase_storage.get_signed_url", return_value="https://signed.example/ok") as mock_sign:
            url = get_owned_signed_url(stored, requesting_user=self.user_a, owner_user_id=self.user_a.id)
            self.assertEqual(url, "https://signed.example/ok")
            mock_sign.assert_called_once()

    def test_invalid_mime_corrupted_and_size_limit(self):
        # Reject SVG
        svg = SimpleUploadedFile("bad.svg", b"<svg></svg>", content_type="image/svg+xml")
        with self.assertRaises(ValidationError):
            validate_image_file(svg)

        # Reject corrupted bytes
        corrupt = SimpleUploadedFile("bad.png", b"not-an-image", content_type="image/png")
        with self.assertRaises(ValidationError):
            validate_image_file(corrupt)

        # Reject > 10 MB
        oversized = SimpleUploadedFile("big.png", b"0" * (MAX_IMAGE_SIZE_BYTES + 1), content_type="image/png")
        with self.assertRaises(ValidationError):
            validate_image_file(oversized)

    @patch("core.supabase_storage.get_supabase_client")
    @patch("core.supabase_storage.is_supabase_storage_configured", return_value=True)
    def test_storage_methods_and_legacy_compatibility(self, _mock_cfg, mock_client_fn):
        mock_bucket = MagicMock()
        mock_bucket.get_public_url.return_value = "https://pub.example/products/x.png"
        mock_bucket.download.return_value = _make_png()
        mock_client = MagicMock()
        mock_client.storage.from_.return_value = mock_bucket
        mock_client_fn.return_value = mock_client

        storage = SupabaseMediaStorage()

        # Legacy local URL preserved
        self.assertEqual(storage.url("products/legacy.jpg"), "/media/products/legacy.jpg")

        # save(), exists(), open(), url(), delete()
        png = SimpleUploadedFile("new.png", _make_png(), content_type="image/png")
        saved_name = storage._save("products/new.png", png)
        self.assertTrue(saved_name.startswith("sb://products/"))
        self.assertFalse(storage.exists(saved_name))
        opened = storage._open(saved_name)
        self.assertTrue(len(opened.read()) > 0)
        self.assertEqual(storage.url(saved_name), "https://pub.example/products/x.png")
        storage.delete(saved_name)
        mock_bucket.remove.assert_called_once()

    @patch("core.supabase_storage.get_supabase_client")
    @patch("core.supabase_storage.is_supabase_storage_configured", return_value=True)
    def test_failed_db_operation_cleanup(self, _mock_cfg, mock_client_fn):
        mock_bucket = MagicMock()
        mock_client = MagicMock()
        mock_client.storage.from_.return_value = mock_bucket
        mock_client_fn.return_value = mock_client

        uploaded_path = "1/cart_customizations/orphan.png"
        try:
            with transaction.atomic():
                raise RuntimeError("Simulated DB failure")
        except RuntimeError:
            delete_from_supabase("customizer", uploaded_path)

        mock_bucket.remove.assert_called_once_with([uploaded_path])
