import logging
from django.conf import settings
from django.core.mail import EmailMultiAlternatives, send_mail

logger = logging.getLogger(__name__)

BRAND_NAME = "Soham Gift"
BRAND_LOGO_URL = "https://sohamgifting.com/logo.png"
SITE_URL = "https://sohamgifting.com"


def _build_branded_html(title: str, greeting: str, body_html: str, cta_text: str | None = None, cta_url: str | None = None) -> str:
    from django.utils.html import escape
    safe_title = escape(title)
    safe_greeting = escape(greeting)
    cta_block = ""
    if cta_text and cta_url:
        cta_block = (
            f'<div style="margin:28px 0;text-align:center;">'
            f'<a href="{escape(cta_url)}" style="background:#D91656;color:#ffffff;text-decoration:none;'
            f'padding:12px 28px;border-radius:10px;font-weight:700;display:inline-block;">{escape(cta_text)}</a>'
            f'</div>'
        )
    return f"""
    <div style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;">
      <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <div style="background:#0f172a;padding:24px;text-align:center;">
          <img src="{BRAND_LOGO_URL}" alt="{BRAND_NAME}" style="height:44px;margin-bottom:8px;" />
          <div style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.5px;">{BRAND_NAME}</div>
        </div>
        <div style="padding:28px;">
          <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">{safe_title}</h2>
          <p style="margin:0 0 16px;font-size:15px;color:#334155;">{safe_greeting}</p>
          <div style="font-size:14px;line-height:1.6;color:#475569;">{body_html}</div>
          {cta_block}
        </div>
        <div style="background:#f1f5f9;padding:16px;text-align:center;font-size:12px;color:#64748b;">
          &copy; {BRAND_NAME} &bull; <a href="{SITE_URL}" style="color:#D91656;text-decoration:none;">sohamgifting.com</a>
        </div>
      </div>
    </div>
    """


def _send_html_email(recipient: str, subject: str, text_body: str, html_body: str) -> None:
    if not recipient:
        return
    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient],
        )
        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=True)
    except Exception as exc:
        logger.warning(f"Failed to send email '{subject}' to {recipient}: {exc}")


def send_welcome_email(user) -> None:
    recipient = getattr(user, "email", None)
    name = user.first_name or user.username
    subject = f"Welcome to {BRAND_NAME}!"
    text_body = f"Hi {name},\n\nWelcome to {BRAND_NAME}! Your account is ready.\n\nVisit: {SITE_URL}"
    html_body = _build_branded_html(
        title=f"Welcome to {BRAND_NAME}!",
        greeting=f"Hi {name},",
        body_html="<p>Thank you for joining <strong>Soham Gift</strong>. Explore our corporate &amp; personalized gifting collection anytime.</p>",
        cta_text="Explore Gifts",
        cta_url=f"{SITE_URL}/products",
    )
    _send_html_email(recipient, subject, text_body, html_body)


def send_order_receipt_email(order) -> None:
    recipient = getattr(order.user, "email", None)
    name = order.user.first_name or order.user.username
    subject = f"{BRAND_NAME} - Order #{order.id} Confirmation"
    text_body = (
        f"Hi {name},\n\nThank you for your order #{order.id}!\n"
        f"Total: INR {order.total_amount}\nPayment: {order.payment_method}\nStatus: {order.status}"
    )
    html_body = _build_branded_html(
        title=f"Order #{order.id} Confirmed",
        greeting=f"Hi {name},",
        body_html=(
            f"<p>Thank you for your order with <strong>{BRAND_NAME}</strong>!</p>"
            f"<p><strong>Order ID:</strong> #{order.id}<br/>"
            f"<strong>Total Amount:</strong> INR {order.total_amount}<br/>"
            f"<strong>Payment Method:</strong> {order.payment_method}<br/>"
            f"<strong>Status:</strong> {order.status}</p>"
        ),
        cta_text="View My Orders",
        cta_url=f"{SITE_URL}/orders",
    )
    _send_html_email(recipient, subject, text_body, html_body)


def send_payment_confirmation_email(order) -> None:
    recipient = getattr(order.user, "email", None)
    name = order.user.first_name or order.user.username
    subject = f"{BRAND_NAME} - Payment Received for Order #{order.id}"
    text_body = f"Hi {name},\n\nWe have received your payment of INR {order.total_amount} for Order #{order.id}."
    html_body = _build_branded_html(
        title=f"Payment Confirmed (Order #{order.id})",
        greeting=f"Hi {name},",
        body_html=f"<p>Your payment of <strong>INR {order.total_amount}</strong> for Order <strong>#{order.id}</strong> has been successfully verified.</p>",
        cta_text="Track Order",
        cta_url=f"{SITE_URL}/orders",
    )
    _send_html_email(recipient, subject, text_body, html_body)


def send_order_status_email(order, new_status: str) -> None:
    recipient = getattr(order.user, "email", None)
    name = order.user.first_name or order.user.username
    status_messages = {
        "PROCESSING": ("Order Being Processed", f"Your Order #{order.id} is now being prepared and packed."),
        "SHIPPED": ("Order Shipped", f"Great news! Your Order #{order.id} has been shipped and is on the way."),
        "DELIVERED": ("Order Delivered", f"Your Order #{order.id} has been delivered. Thank you for choosing {BRAND_NAME}!"),
        "CANCELLED": ("Order Cancelled", f"Your Order #{order.id} has been cancelled. Contact support if you have questions."),
        "REFUNDED": ("Refund Processed", f"Your refund for Order #{order.id} (INR {order.total_amount}) has been initiated."),
    }
    key = (new_status or "").upper()
    if key not in status_messages:
        return
    title, msg = status_messages[key]
    subject = f"{BRAND_NAME} - {title} (#{order.id})"
    html_body = _build_branded_html(
        title=title,
        greeting=f"Hi {name},",
        body_html=f"<p>{msg}</p>",
        cta_text="View Order Details",
        cta_url=f"{SITE_URL}/orders",
    )
    _send_html_email(recipient, subject, f"Hi {name},\n\n{msg}", html_body)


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
        logger.warning(f"Failed to send inquiry notification email: {exc}")
