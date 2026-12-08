from django.contrib import admin

from .models import EmailNotificationLog


@admin.register(EmailNotificationLog)
class EmailNotificationLogAdmin(admin.ModelAdmin):
    list_display = (
        'event_type',
        'recipient_email',
        'subject',
        'related_object_type',
        'related_object_id',
        'status',
        'sent_at',
        'created_at',
    )
    list_filter = ('status', 'event_type', 'related_object_type', 'created_at')
    search_fields = ('recipient_email', 'subject', 'related_object_id', 'idempotency_key')
    ordering = ('-created_at',)
    readonly_fields = (
        'event_type',
        'recipient_email',
        'subject',
        'related_object_type',
        'related_object_id',
        'idempotency_key',
        'status',
        'error_message',
        'sent_at',
        'created_at',
        'updated_at',
    )

    def has_add_permission(self, request):
        return False
