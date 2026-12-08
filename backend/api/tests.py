from django.conf import settings
from django.template.loader import render_to_string
from django.test import TestCase

from core.email_utils import get_company_context


class EmailTemplateRenderTests(TestCase):
    def test_all_email_templates_render_html_and_text(self):
        base_ctx = {
            **get_company_context(),
            "recipient_name": "Test Customer",
            "otp_code": "123456",
            "expiry_minutes": 5,
            "order_id": 101,
            "order_status": "Confirmed",
            "payment_method": "Online Payment",
            "total_amount": "2500.00",
            "payment_reference": "pay_test_123",
            "status_label": "Shipped",
            "tracking_number": "",
            "estimated_delivery": "",
            "items": [{"name": "Gift Box", "quantity": 2, "price": "1250.00"}],
            "shipping_address": "Airoli, Navi Mumbai",
            "inquiry_type": "bulk order inquiry",
            "company_label": "Acme Corp",
            "reference_summary": "50 gift boxes",
            "heading_text": "Quotation Updated",
            "intro_text": "Your quotation has been updated.",
            "quote_number": "SGQ-12345678",
            "client_company": "Acme Corp",
            "quote_status": "REVISED",
            "discount_amount": "100.00",
            "admin_notes": "Approved discount.",
            "cta_text": "View",
            "cta_url": "https://sohamgifting.com",
        }
        template_names = [
            "signup_otp",
            "password_reset_otp",
            "welcome",
            "password_changed",
            "order_confirmation",
            "payment_confirmation",
            "order_processing",
            "order_shipped",
            "order_delivered",
            "order_cancelled",
            "refund_processed",
            "inquiry_acknowledgement",
            "quotation_notification",
        ]
        for tpl in template_names:
            txt = render_to_string(f"emails/{tpl}.txt", base_ctx)
            html = render_to_string(f"emails/{tpl}.html", base_ctx)
            self.assertTrue(len(txt.strip()) > 0, f"{tpl}.txt rendered empty")
            self.assertIn("Soham Gift", html, f"{tpl}.html missing branding")

    def test_smtp_settings_loaded_from_env(self):
        self.assertEqual(settings.EMAIL_HOST, "smtp.gmail.com")
        self.assertEqual(settings.EMAIL_PORT, 587)
        self.assertTrue(settings.EMAIL_USE_TLS)
        self.assertTrue(bool(settings.DEFAULT_FROM_EMAIL))
