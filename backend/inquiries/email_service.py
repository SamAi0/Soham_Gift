import os
import certifi
from django.core.mail import EmailMessage

os.environ.setdefault('SSL_CERT_FILE', certifi.where())


def send_transactional_email(to_email, subject, html_content, attachment_bytes=None, attachment_name=None):
    """Send transactional email via Django's configured Hostinger SMTP."""
    sender_email = os.getenv('DEFAULT_FROM_EMAIL', 'orders@sohamgifting.com').strip()
    sender_name = os.getenv('DEFAULT_FROM_NAME', 'Soham Gifting').strip()
    from_header = f"{sender_name} <{sender_email}>"

    msg = EmailMessage(
        subject=subject,
        body=html_content,
        from_email=from_header,
        to=[to_email],
    )
    msg.content_subtype = 'html'
    if attachment_bytes and attachment_name:
        msg.attach(attachment_name, attachment_bytes, 'application/pdf')

    try:
        sent_count = msg.send(fail_silently=False)
        return {'sent': sent_count > 0, 'count': sent_count}
    except Exception as e:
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
