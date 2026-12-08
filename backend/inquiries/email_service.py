import logging
from django.conf import settings
from django.core.mail import EmailMessage

logger = logging.getLogger(__name__)


def send_transactional_email(to_email, subject, html_content, attachment_bytes=None, attachment_name=None):
    """Send transactional email via Django's configured SMTP backend using DEFAULT_FROM_EMAIL."""
    msg = EmailMessage(
        subject=subject,
        body=html_content,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to_email],
    )
    msg.content_subtype = 'html'
    if attachment_bytes and attachment_name:
        msg.attach(attachment_name, attachment_bytes, 'application/pdf')

    try:
        sent_count = msg.send(fail_silently=False)
        return {'sent': sent_count > 0, 'count': sent_count}
    except Exception as e:
        logger.warning("Failed to send transactional email to %s: %s", to_email, e)
        return {'sent': False, 'error': str(e)}


# Backwards-compatible alias
def send_brevo_email(to_email, to_name, subject, html_content, attachment_bytes=None, attachment_name=None):
    return send_transactional_email(
        to_email=to_email,
        subject=subject,
        html_content=html_content,
        attachment_bytes=attachment_bytes,
        attachment_name=attachment_name,
    )
