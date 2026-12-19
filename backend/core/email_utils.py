import logging
import os
from typing import Any

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, send_mail
from django.db import IntegrityError
from django.template.loader import render_to_string
from django.utils import timezone

logger = logging.getLogger(__name__)

BRAND_NAME = "Soham Gift"
DEFAULT_SITE_URL = "https://sohamgifting.com"


def get_company_context() -> dict[str, Any]:
    """Build shared branding and support context from company_info.Settings if available."""
    site_url = os.environ.get("FRONTEND_SITE_URL", DEFAULT_SITE_URL).rstrip("/")
    ctx: dict[str, Any] = {
        "company_name": BRAND_NAME,
        "company_tagline": "Corporate & Personalized Gifting",
        "support_email": settings.EMAIL_HOST_USER or "orders@sohamgifting.com",
        "support_phone": "",
        "company_address": "",
        "site_url": site_url,
        "current_year": timezone.now().year,
    }
    try:
        from company_info.models import Settings as CompanySettings

        company = CompanySettings.objects.first()
        if company:
            ctx["company_name"] = company.company_name or BRAND_NAME
            if company.tagline:
                ctx["company_tagline"] = company.tagline
            if company.email:
                ctx["support_email"] = company.email
            if company.phone1:
                ctx["support_phone"] = company.phone1
            if company.address:
                ctx["company_address"] = company.address
    except Exception:
        # Company settings may be absent in fresh/test databases.
        pass
    return ctx


def _record_log_entry(
    *,
    event_type: str,
    recipient_email: str,
    subject: str,
    idempotency_key: str | None,
    related_object_type: str,
    related_object_id: str,
):
    from api.models import EmailNotificationLog

    if idempotency_key:
        try:
            log_obj, created = EmailNotificationLog.objects.get_or_create(
                idempotency_key=idempotency_key,
                defaults={
                    "event_type": event_type,
                    "recipient_email": recipient_email,
                    "subject": subject[:255],
                    "related_object_type": related_object_type,
                    "related_object_id": str(related_object_id or ""),
                    "status": EmailNotificationLog.STATUS_PENDING,
                },
            )
        except IntegrityError:
            log_obj = EmailNotificationLog.objects.filter(idempotency_key=idempotency_key).first()
            created = False

        if log_obj and not created and log_obj.status == EmailNotificationLog.STATUS_SENT:
            return log_obj, False
        if log_obj:
            log_obj.status = EmailNotificationLog.STATUS_PENDING
            log_obj.error_message = ""
            log_obj.save(update_fields=["status", "error_message", "updated_at"])
        return log_obj, True

    log_obj = EmailNotificationLog.objects.create(
        event_type=event_type,
        recipient_email=recipient_email,
        subject=subject[:255],
        related_object_type=related_object_type,
        related_object_id=str(related_object_id or ""),
        idempotency_key=None,
        status=EmailNotificationLog.STATUS_PENDING,
    )
    return log_obj, True


def dispatch_templated_email(
    *,
    event_type: str,
    recipient_email: str,
    subject: str,
    template_name: str,
    context: dict[str, Any],
    idempotency_key: str | None = None,
    related_object_type: str = "",
    related_object_id: str = "",
    raise_on_error: bool = False,
    attachments: list[tuple[str, bytes, str]] | None = None,
) -> bool:
    """
    Render HTML + plain-text email templates, send via Django's configured backend,
    and track delivery status in EmailNotificationLog.
    Structured so an async task runner (e.g. Celery) can invoke this function directly.
    """
    recipient = (recipient_email or "").strip()
    if not recipient:
        return False

    from api.models import EmailNotificationLog

    log_obj, should_send = _record_log_entry(
        event_type=event_type,
        recipient_email=recipient,
        subject=subject,
        idempotency_key=idempotency_key,
        related_object_type=related_object_type,
        related_object_id=related_object_id,
    )
    if not should_send:
        return True

    merged_context = {**get_company_context(), **context}
    try:
        text_body = render_to_string(f"emails/{template_name}.txt", merged_context)
        html_body = render_to_string(f"emails/{template_name}.html", merged_context)

        brevo_key = os.environ.get("BREVO_API_KEY", "").strip()
        if brevo_key and not getattr(settings, "TESTING", False):
            import base64
            import requests
            payload = {
                "sender": {"name": merged_context.get("company_name", BRAND_NAME), "email": settings.DEFAULT_FROM_EMAIL or "noreply@sohamgifting.com"},
                "to": [{"email": recipient}],
                "subject": subject,
                "htmlContent": html_body,
                "textContent": text_body,
            }
            if attachments:
                payload["attachment"] = [
                    {"name": fn, "content": base64.b64encode(cb).decode("ascii")}
                    for fn, cb, _ in attachments
                ]
            resp = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": brevo_key, "Content-Type": "application/json", "Accept": "application/json"},
                json=payload,
                timeout=10,
            )
            if resp.status_code not in (200, 201, 202):
                raise RuntimeError(f"Brevo API error ({resp.status_code}): {resp.text}")
        else:
            msg = EmailMultiAlternatives(
                subject=subject,
                body=text_body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[recipient],
            )
            msg.attach_alternative(html_body, "text/html")
            for filename, content_bytes, mimetype in attachments or []:
                msg.attach(filename, content_bytes, mimetype)

            sent_count = msg.send(fail_silently=False)
            if sent_count <= 0:
                raise RuntimeError("Email backend returned 0 sent messages.")

        if log_obj:
            log_obj.status = EmailNotificationLog.STATUS_SENT
            log_obj.sent_at = timezone.now()
            log_obj.error_message = ""
            log_obj.save(update_fields=["status", "sent_at", "error_message", "updated_at"])
        return True
    except Exception as exc:
        err_str = f"{type(exc).__name__}: {str(exc)}"[:500]
        logger.warning("Email dispatch failed for event=%s recipient=%s: %s", event_type, recipient, err_str)
        if log_obj:
            log_obj.status = EmailNotificationLog.STATUS_FAILED
            log_obj.error_message = err_str
            log_obj.save(update_fields=["status", "error_message", "updated_at"])
        if raise_on_error:
            raise
        return False


def send_signup_otp_email(email: str, otp_code: str, recipient_name: str = "", expiry_minutes: int = 5) -> bool:
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="signup_otp",
        recipient_email=email,
        subject=f"Verify Your Email - {company_ctx['company_name']}",
        template_name="signup_otp",
        context={
            "recipient_name": recipient_name,
            "otp_code": otp_code,
            "expiry_minutes": expiry_minutes,
        },
        related_object_type="PendingSignup",
        related_object_id=email,
        raise_on_error=True,
    )


def send_password_reset_otp_email(email: str, otp_code: str, recipient_name: str = "", expiry_minutes: int = 5) -> bool:
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="password_reset_otp",
        recipient_email=email,
        subject=f"Password Reset Verification Code - {company_ctx['company_name']}",
        template_name="password_reset_otp",
        context={
            "recipient_name": recipient_name,
            "otp_code": otp_code,
            "expiry_minutes": expiry_minutes,
        },
        related_object_type="PasswordReset",
        related_object_id=email,
        raise_on_error=True,
    )


def send_welcome_email(user) -> bool:
    recipient = getattr(user, "email", None)
    if not recipient:
        return False
    name = (getattr(user, "first_name", "") or getattr(user, "username", "")).strip()
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="welcome",
        recipient_email=recipient,
        subject=f"Welcome to {company_ctx['company_name']}!",
        template_name="welcome",
        context={
            "recipient_name": name,
            "cta_text": "Explore Gifts",
            "cta_url": f"{company_ctx['site_url']}/products",
        },
        idempotency_key=f"user:{user.id}:welcome",
        related_object_type="User",
        related_object_id=str(user.id),
    )


def send_password_changed_email(user) -> bool:
    recipient = getattr(user, "email", None)
    if not recipient:
        return False
    name = (getattr(user, "first_name", "") or getattr(user, "username", "")).strip()
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="password_changed",
        recipient_email=recipient,
        subject=f"Security Alert: Password Updated - {company_ctx['company_name']}",
        template_name="password_changed",
        context={
            "recipient_name": name,
            "cta_text": "Sign In to Account",
            "cta_url": f"{company_ctx['site_url']}/login",
        },
        related_object_type="User",
        related_object_id=str(user.id),
    )


def _format_order_address(order) -> str:
    addr = getattr(order, "address", None)
    if not addr:
        return ""
    parts = [addr.street_address, addr.city, addr.state, addr.pincode]
    return ", ".join(p for p in parts if p)


def send_order_receipt_email(order) -> bool:
    user = getattr(order, "user", None)
    recipient = getattr(user, "email", None)
    if not recipient:
        return False
    name = (user.first_name or user.username).strip()
    company_ctx = get_company_context()
    items_ctx = [
        {"name": item.product.name, "quantity": item.quantity, "price": item.price}
        for item in order.items.select_related("product").all()
    ]
    return dispatch_templated_email(
        event_type="order_confirmed",
        recipient_email=recipient,
        subject=f"{company_ctx['company_name']} - Order #{order.id} Confirmation",
        template_name="order_confirmation",
        context={
            "recipient_name": name,
            "order_id": order.id,
            "order_status": order.get_status_display() if hasattr(order, "get_status_display") else order.status,
            "payment_method": order.get_payment_method_display() if hasattr(order, "get_payment_method_display") else order.payment_method,
            "total_amount": order.total_amount,
            "items": items_ctx,
            "shipping_address": _format_order_address(order),
            "cta_text": "View My Orders",
            "cta_url": f"{company_ctx['site_url']}/orders",
        },
        idempotency_key=f"order:{order.id}:placed",
        related_object_type="Order",
        related_object_id=str(order.id),
    )


def send_payment_confirmation_email(order) -> bool:
    user = getattr(order, "user", None)
    recipient = getattr(user, "email", None)
    if not recipient:
        return False
    name = (user.first_name or user.username).strip()
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="payment_confirmed",
        recipient_email=recipient,
        subject=f"{company_ctx['company_name']} - Payment Confirmed for Order #{order.id}",
        template_name="payment_confirmation",
        context={
            "recipient_name": name,
            "order_id": order.id,
            "total_amount": order.total_amount,
            "payment_reference": order.razorpay_payment_id or "",
            "cta_text": "Track Order",
            "cta_url": f"{company_ctx['site_url']}/orders",
        },
        idempotency_key=f"order:{order.id}:payment_confirmed",
        related_object_type="Order",
        related_object_id=str(order.id),
    )


def send_order_status_email(order, new_status: str) -> bool:
    user = getattr(order, "user", None)
    recipient = getattr(user, "email", None)
    if not recipient:
        return False

    key = (new_status or "").strip().upper()
    status_template_map = {
        "PROCESSING": ("order_processing", "order_processing", "Order Being Processed"),
        "CUSTOMIZED": ("order_processing", "order_processing", "Order Customization in Progress"),
        "PACKED": ("order_processing", "order_processing", "Order Packed & Ready"),
        "SHIPPED": ("order_shipped", "order_shipped", "Order Shipped"),
        "OUT_FOR_DELIVERY": ("order_shipped", "order_shipped", "Order Out for Delivery"),
        "DELIVERED": ("order_delivered", "order_delivered", "Order Delivered"),
        "CANCELLED": ("order_cancelled", "order_cancelled", "Order Cancelled"),
        "REFUNDED": ("refund_processed", "refund_processed", "Refund Processed"),
    }
    if key not in status_template_map:
        return False

    event_type, template_name, subject_title = status_template_map[key]
    name = (user.first_name or user.username).strip()
    company_ctx = get_company_context()
    status_label = order.get_status_display() if hasattr(order, "get_status_display") else key.title()

    return dispatch_templated_email(
        event_type=event_type,
        recipient_email=recipient,
        subject=f"{company_ctx['company_name']} - {subject_title} (#{order.id})",
        template_name=template_name,
        context={
            "recipient_name": name,
            "order_id": order.id,
            "total_amount": order.total_amount,
            "status_label": status_label,
            "tracking_number": getattr(order, "tracking_number", "") or "",
            "estimated_delivery": getattr(order, "estimated_delivery", None) or "",
            "cta_text": "View Order Details",
            "cta_url": f"{company_ctx['site_url']}/orders",
        },
        idempotency_key=f"order:{order.id}:status:{key}",
        related_object_type="Order",
        related_object_id=str(order.id),
    )


def send_inquiry_acknowledgement_email(
    *,
    recipient_email: str,
    recipient_name: str,
    inquiry_type: str = "inquiry",
    company_label: str = "",
    reference_summary: str = "",
    idempotency_key: str | None = None,
    related_object_type: str = "",
    related_object_id: str = "",
) -> bool:
    company_ctx = get_company_context()
    return dispatch_templated_email(
        event_type="inquiry_acknowledgement",
        recipient_email=recipient_email,
        subject=f"We Received Your Inquiry - {company_ctx['company_name']}",
        template_name="inquiry_acknowledgement",
        context={
            "recipient_name": recipient_name,
            "inquiry_type": inquiry_type,
            "company_label": company_label,
            "reference_summary": reference_summary,
            "cta_text": "Explore Catalog",
            "cta_url": f"{company_ctx['site_url']}/products",
        },
        idempotency_key=idempotency_key,
        related_object_type=related_object_type,
        related_object_id=related_object_id,
    )


def send_quotation_notification_email(quotation, is_update: bool = False) -> bool:
    recipient = getattr(quotation, "email", None)
    if not recipient:
        return False

    company_ctx = get_company_context()
    if is_update:
        event_type = "quotation_updated"
        heading = f"Quotation {quotation.quote_number} Updated"
        subject = f"Quotation {quotation.quote_number} Updated - {company_ctx['company_name']}"
        intro = (
            f"Your corporate quotation {quotation.quote_number} has been updated to status "
            f"{quotation.status}."
        )
        idem_key = (
            f"quotation:{quotation.id}:updated:"
            f"{quotation.status}:{quotation.discount_amount}:{quotation.total_amount}"
        )
    else:
        event_type = "quotation_created"
        heading = f"Quotation Request Received ({quotation.quote_number})"
        subject = f"Quotation Request Received - {quotation.quote_number}"
        intro = (
            f"Thank you for submitting your quotation request {quotation.quote_number} "
            f"for {quotation.company_name}. Our corporate gifting team will review it shortly."
        )
        idem_key = f"quotation:{quotation.id}:created"

    return dispatch_templated_email(
        event_type=event_type,
        recipient_email=recipient,
        subject=subject,
        template_name="quotation_notification",
        context={
            "recipient_name": quotation.contact_name,
            "heading_text": heading,
            "intro_text": intro,
            "quote_number": quotation.quote_number,
            "client_company": quotation.company_name,
            "quote_status": quotation.status,
            "discount_amount": f"{quotation.discount_amount:.2f}",
            "total_amount": f"{quotation.total_amount:.2f}",
            "admin_notes": quotation.admin_notes or "",
            "cta_text": "View My Quotations",
            "cta_url": f"{company_ctx['site_url']}/my-quotations",
        },
        idempotency_key=idem_key,
        related_object_type="Quotation",
        related_object_id=str(quotation.id),
    )


def send_inquiry_notification_email(subject: str, body: str) -> None:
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
        logger.warning("Failed to send inquiry notification email: %s", exc)
