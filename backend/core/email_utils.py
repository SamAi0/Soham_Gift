import logging
from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_order_receipt_email(order) -> None:
    """Send an order confirmation/receipt email to the customer (non-blocking)."""
    recipient = getattr(order.user, "email", None)
    if not recipient:
        return

    subject = f"Soham Gift - Order #{order.id} Confirmation"
    body = (
        f"Hi {order.user.first_name or order.user.username},\n\n"
        f"Thank you for your order with Soham Gift!\n\n"
        f"Order ID: #{order.id}\n"
        f"Total Amount: INR {order.total_amount}\n"
        f"Payment Method: {order.payment_method}\n"
        f"Status: {order.status}\n\n"
        f"We will notify you once your order is processed.\n\n"
        f"Best regards,\nSoham Gift Team"
    )
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=True,
        )
    except Exception as exc:
        logger.warning(f"Failed to send order receipt email for order #{order.id}: {exc}")


def send_inquiry_notification_email(subject: str, body: str) -> None:
    """Send a support or bulk-order inquiry notification to the admin email."""
    admin_email = settings.EMAIL_HOST_USER or settings.DEFAULT_FROM_EMAIL
    if not admin_email:
        return
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[admin_email],
            fail_silently=True,
        )
    except Exception as exc:
        logger.warning(f"Failed to send inquiry notification email: {exc}")
