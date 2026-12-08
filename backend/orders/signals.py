from django.db import transaction
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from .models import Order


@receiver(pre_save, sender=Order)
def _track_previous_order_status(sender, instance, **kwargs):
    if instance.pk:
        previous = Order.objects.filter(pk=instance.pk).values_list("status", flat=True).first()
        instance._previous_status = previous
    else:
        instance._previous_status = None


@receiver(post_save, sender=Order)
def _notify_order_status_change(sender, instance, created, **kwargs):
    if created:
        return
    prev = getattr(instance, "_previous_status", None)
    if prev and prev != instance.status:
        from core.email_utils import send_order_status_email
        status_value = instance.status
        transaction.on_commit(lambda o=instance, st=status_value: send_order_status_email(o, st))
