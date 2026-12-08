from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.contrib.auth.models import User
from django.core import mail
from django.db import transaction
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from api.models import EmailNotificationLog
from company_info.models import Settings as CompanySettings
from products.models import Category, Product

from .models import Address, Cart, CartItem, Order


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class OrderNotificationTests(TestCase):
    def setUp(self):
        CompanySettings.objects.create(
            company_name="Soham Gift",
            tagline="Corporate Gifting",
            address="Airoli, Navi Mumbai",
            phone1="+918169975287",
            email="support@sohamgifting.com",
        )
        self.user = User.objects.create_user("buyer1", "buyer1@example.com", "PassWord!123", first_name="Rohan")
        self.category = Category.objects.create(name="Drinkware")
        self.product = Product.objects.create(
            name="Steel Flask",
            description="Insulated bottle",
            price=Decimal("1000.00"),
            category=self.category,
            stock=20,
            is_active=True,
        )
        self.address = Address.objects.create(
            user=self.user,
            street_address="Sector 3, Airoli",
            city="Navi Mumbai",
            state="Maharashtra",
            pincode="400708",
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def _add_cart_item(self):
        cart, _ = Cart.objects.get_or_create(user=self.user)
        CartItem.objects.create(cart=cart, product=self.product, quantity=2)

    @patch("orders.views.get_razorpay_client")
    def test_order_placed_payment_verified_and_failed_payment_no_email(self, mock_rzp_fn):
        self._add_cart_item()
        mock_client = MagicMock()
        mock_client.order.create.return_value = {"id": "order_rzp_123"}
        mock_rzp_fn.return_value = mock_client

        with self.captureOnCommitCallbacks(execute=True):
            create_res = self.client.post(
                "/api/orders/create-order/",
                {"address_id": self.address.id, "payment_method": "ONLINE"},
                format="json",
            )
        self.assertEqual(create_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Confirmation", mail.outbox[0].subject)
        self.assertNotIn("Payment Confirmed", mail.outbox[0].subject)

        order = Order.objects.get(id=create_res.data["order_id"])

        # Failed payment must NOT send payment confirmation
        mock_client.utility.verify_payment_signature.side_effect = Exception("Invalid signature")
        with self.captureOnCommitCallbacks(execute=True):
            fail_res = self.client.post(
                "/api/orders/verify-payment/",
                {
                    "razorpay_order_id": "order_rzp_123",
                    "razorpay_payment_id": "pay_fail_1",
                    "razorpay_signature": "bad",
                },
                format="json",
            )
        self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(len(mail.outbox), 1)

        # Successful payment sends payment confirmation once
        mock_client.utility.verify_payment_signature.side_effect = None
        mock_client.payment.fetch.return_value = {
            "status": "captured",
            "currency": "INR",
            "amount": int(order.total_amount * 100),
        }
        with self.captureOnCommitCallbacks(execute=True):
            ok_res = self.client.post(
                "/api/orders/verify-payment/",
                {
                    "razorpay_order_id": "order_rzp_123",
                    "razorpay_payment_id": "pay_ok_1",
                    "razorpay_signature": "valid_sig",
                },
                format="json",
            )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Payment Confirmed", mail.outbox[1].subject)
        self.assertIn("support@sohamgifting.com", mail.outbox[1].body)

    def test_order_status_notifications_and_duplicate_prevention(self):
        order = Order.objects.create(
            user=self.user,
            address=self.address,
            total_amount=Decimal("2360.00"),
            status="CONFIRMED",
            tracking_number="",
        )

        # SHIPPED without tracking_number must NOT invent tracking info
        with self.captureOnCommitCallbacks(execute=True):
            order.status = "SHIPPED"
            order.save()
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Shipped", mail.outbox[0].subject)
        self.assertNotIn("Tracking Number", mail.outbox[0].body)

        # Re-saving SHIPPED or toggling back to SHIPPED must NOT send duplicate email
        with self.captureOnCommitCallbacks(execute=True):
            order.save()
            order.status = "PROCESSING"
            order.save()
            order.status = "SHIPPED"
            order.save()
        # Only PROCESSING should be newly sent (SHIPPED deduplicated!)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Processed", mail.outbox[1].subject)

        # DELIVERED, CANCELLED, REFUNDED
        for st, expected_word in (
            ("DELIVERED", "Delivered"),
            ("CANCELLED", "Cancelled"),
            ("REFUNDED", "Refund"),
        ):
            with self.captureOnCommitCallbacks(execute=True):
                order.status = st
                order.save()
            self.assertIn(expected_word, mail.outbox[-1].subject)

        self.assertEqual(len(mail.outbox), 5)

    def test_rolled_back_transaction_sends_no_email_and_smtp_error_does_not_rollback_order(self):
        order = Order.objects.create(
            user=self.user,
            address=self.address,
            total_amount=Decimal("500.00"),
            status="CONFIRMED",
        )
        try:
            with self.captureOnCommitCallbacks(execute=True):
                with transaction.atomic():
                    order.status = "DELIVERED"
                    order.save()
                    raise RuntimeError("Force rollback")
        except RuntimeError:
            pass
        self.assertEqual(len(mail.outbox), 0)

        # SMTP error during status change must not fail or roll back the saved status
        with patch("core.email_utils.EmailMultiAlternatives.send", side_effect=OSError("SMTP down")):
            with self.captureOnCommitCallbacks(execute=True):
                order.status = "DELIVERED"
                order.save()
        order.refresh_from_db()
        self.assertEqual(order.status, "DELIVERED")
        self.assertTrue(
            EmailNotificationLog.objects.filter(
                related_object_type="Order",
                related_object_id=str(order.id),
                status=EmailNotificationLog.STATUS_FAILED,
            ).exists()
        )
