from django.urls import path
from .views import (
    TestimonialListView, SettingsDetailView, ContactCreateView, 
    BulkOrderCreateView, AdminStatsView, AdminGlobalSearchView
)
from inquiries.views import (
    QuotationListCreateView, QuotationRespondView, QuotationPDFView,
    QuotationConvertToOrderView, AdminQuotationListView, AdminQuotationDetailView
)

urlpatterns = [
    path('testimonials/', TestimonialListView.as_view(), name='testimonial-list'),
    path('settings/', SettingsDetailView.as_view(), name='settings-detail'),
    path('contact/', ContactCreateView.as_view(), name='contact-create'),
    path('bulk-order/', BulkOrderCreateView.as_view(), name='bulk-order-create'),
    path('quotations/', QuotationListCreateView.as_view(), name='quotation-list-create'),
    path('quotations/<int:pk>/respond/', QuotationRespondView.as_view(), name='quotation-respond'),
    path('quotations/<int:pk>/pdf/', QuotationPDFView.as_view(), name='quotation-pdf'),
    path('quotations/<int:pk>/convert-to-order/', QuotationConvertToOrderView.as_view(), name='quotation-convert-order'),
    path('admin/quotations/', AdminQuotationListView.as_view(), name='admin-quotation-list'),
    path('admin/quotations/<int:pk>/', AdminQuotationDetailView.as_view(), name='admin-quotation-detail'),
    path('admin/stats/', AdminStatsView.as_view(), name='admin-stats'),
    path('admin/search/', AdminGlobalSearchView.as_view(), name='admin-search'),
]
