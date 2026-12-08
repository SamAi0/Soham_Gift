from decimal import Decimal

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from products.models import Category, Product

from .models import Quotation


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    EMAIL_HOST_USER="admin@sohamgifting.com",
)
class InquiryAndQuotationNotificationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user("corp_client", "corp@example.com", "StrongPass!123")
        self.admin = User.objects.create_superuser("admin_q", "adminq@example.com", "StrongPass!123")
        self.category = Category.objects.create(name="Corporate Kits")
        self.product = Product.objects.create(
            name="Welcome Hamper",
            description="Curated box",
            price=Decimal("1500.00"),
            category=self.category,
            stock=100,
        )

    def test_contact_and_bulk_inquiry_send_customer_acknowledgement(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(
                "/api/contact/",
                {
                    "name": "Neha Patel",
                    "email": "neha@example.com",
                    "phone": "+919820012345",
                    "message": "Need 50 custom gift hampers for annual event.",
                },
                format="json",
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        recipients = [m.to[0] for m in mail.outbox]
        self.assertIn("neha@example.com", recipients)
        self.assertIn("admin@sohamgifting.com", recipients)

        mail.outbox.clear()
        with self.captureOnCommitCallbacks(execute=True):
            bulk_res = self.client.post(
                "/api/bulk-order/",
                {
                    "company_name": "Acme Corp",
                    "contact_person": "Vikram Rao",
                    "email": "vikram@acme.com",
                    "phone": "+919811122233",
                    "message": "200 custom bottles needed.",
                },
                format="json",
            )
        self.assertEqual(bulk_res.status_code, status.HTTP_201_CREATED)
        bulk_recipients = [m.to[0] for m in mail.outbox]
        self.assertIn("vikram@acme.com", bulk_recipients)

    def test_quotation_created_and_updated_notifications(self):
        self.client.force_authenticate(user=self.user)
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(
                "/api/quotations/",
                {
                    "company_name": "Globex Pvt Ltd",
                    "contact_name": "Ananya",
                    "email": "ananya@globex.com",
                    "phone": "+919800011122",
                    "items": [{"product": self.product.id, "quantity": 10}],
                },
                format="json",
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Quotation Request Received", mail.outbox[0].subject)

        quote_id = res.data["id"]
        self.client.force_authenticate(user=self.admin)
        with self.captureOnCommitCallbacks(execute=True):
            patch_res = self.client.patch(
                f"/api/admin/quotations/{quote_id}/",
                {
                    "status": "REVISED",
                    "discount_amount": "500.00",
                    "total_amount": "14500.00",
                    "admin_notes": "Bulk discount applied.",
                },
                format="json",
            )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Updated", mail.outbox[1].subject)

        # Saving without changes does not resend
        quote = Quotation.objects.get(id=quote_id)
        with self.captureOnCommitCallbacks(execute=True):
            quote.save()
        self.assertEqual(len(mail.outbox), 2)
