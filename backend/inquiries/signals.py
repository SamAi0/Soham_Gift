from django.db import transaction
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from .models import Quotation


@receiver(pre_save, sender=Quotation)
def _track_previous_quotation_state(sender, instance, **kwargs):
    if instance.pk:
        prev = (
            Quotation.objects.filter(pk=instance.pk)
            .values("status", "discount_amount", "total_amount", "admin_notes")
            .first()
        )
        instance._previous_quote_state = prev
    else:
        instance._previous_quote_state = None


@receiver(post_save, sender=Quotation)
def _notify_quotation_update(sender, instance, created, **kwargs):
    if created or getattr(instance, "_suppress_update_email", False):
        return
    prev = getattr(instance, "_previous_quote_state", None)
    if not prev:
        return
    changed = (
        prev["status"] != instance.status
        or prev["discount_amount"] != instance.discount_amount
        or prev["total_amount"] != instance.total_amount
        or prev["admin_notes"] != instance.admin_notes
    )
    if changed:
        from core.email_utils import send_quotation_notification_email
        transaction.on_commit(lambda q=instance: send_quotation_notification_email(q, is_update=True))
