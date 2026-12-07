import io
import os
from decimal import Decimal
from django.db import transaction
from django.http import HttpResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from .email_service import send_brevo_email
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import serializers
from products.models import Product
from .models import Quotation, QuotationItem


class QuotationItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_image = serializers.CharField(source='product.image', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    product_slug = serializers.CharField(source='product.slug', read_only=True)

    class Meta:
        model = QuotationItem
        fields = [
            'id', 'product', 'product_name', 'product_image',
            'product_sku', 'product_slug', 'quantity', 'unit_price', 'notes',
        ]


class QuotationSerializer(serializers.ModelSerializer):
    items = QuotationItemSerializer(many=True, read_only=True)

    class Meta:
        model = Quotation
        fields = [
            'id', 'quote_number', 'user', 'company_name', 'contact_name',
            'email', 'phone', 'delivery_city', 'expected_delivery_date',
            'customization_notes', 'terms_and_conditions', 'admin_notes',
            'status', 'discount_amount', 'total_amount', 'items',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'quote_number', 'user', 'created_at', 'updated_at']


class QuotationListCreateView(APIView):
    throttle_scope = 'login'

    def get_permissions(self):
        if self.request.method == 'GET':
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request):
        qs = Quotation.objects.filter(user=request.user).prefetch_related('items__product')
        return Response(QuotationSerializer(qs, many=True).data)

    def post(self, request):
        data = request.data
        items_data = data.get('items') or []
        if not items_data:
            return Response(
                {'error': 'At least one product is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        required_fields = ['company_name', 'contact_name', 'email', 'phone']
        for f in required_fields:
            if not str(data.get(f, '')).strip():
                return Response(
                    {'error': f'{f.replace("_", " ").title()} is required.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        with transaction.atomic():
            quotation = Quotation.objects.create(
                user=request.user if request.user.is_authenticated else None,
                company_name=data['company_name'].strip(),
                contact_name=data['contact_name'].strip(),
                email=data['email'].strip(),
                phone=data['phone'].strip(),
                delivery_city=(data.get('delivery_city') or '').strip(),
                expected_delivery_date=data.get('expected_delivery_date') or None,
                customization_notes=(data.get('customization_notes') or '').strip(),
            )
            total = Decimal('0.00')
            for item in items_data:
                try:
                    qty = int(item.get('quantity', 1))
                except (TypeError, ValueError):
                    qty = 0
                if qty < 1:
                    return Response(
                        {'error': 'Quantity must be at least 1.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                product = Product.objects.filter(id=item.get('product')).first()
                if not product:
                    return Response(
                        {'error': f'Product {item.get("product")} not found.'},
                        status=status.HTTP_404_NOT_FOUND,
                    )
                unit_price = product.discount_price or product.price or Decimal('0.00')
                QuotationItem.objects.create(
                    quotation=quotation,
                    product=product,
                    quantity=qty,
                    unit_price=unit_price,
                    notes=(item.get('notes') or '').strip()[:255],
                )
                total += unit_price * qty

            quotation.total_amount = total
            quotation.save(update_fields=['total_amount'])

        from django.utils.html import escape
        send_brevo_email(
            to_email=quotation.email,
            to_name=quotation.contact_name,
            subject=f"Quotation Request Received - {quotation.quote_number}",
            html_content=f"<p>Hi {escape(quotation.contact_name)},</p><p>We received your quotation request <strong>{escape(quotation.quote_number)}</strong> for {escape(quotation.company_name)}. Our team will review it shortly.</p>",
        )
        return Response(QuotationSerializer(quotation).data, status=status.HTTP_201_CREATED)


class QuotationRespondView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        quotation = Quotation.objects.filter(id=pk, user=request.user).first()
        if not quotation:
            return Response({'error': 'Quotation not found.'}, status=status.HTTP_404_NOT_FOUND)
        if quotation.status not in ('PENDING', 'REVISED'):
            return Response({'error': f'Quotation cannot be modified in {quotation.status} state.'}, status=status.HTTP_400_BAD_REQUEST)
        action = (request.data.get('action') or '').upper()
        if action == 'APPROVE':
            quotation.status = 'APPROVED'
        elif action == 'REJECT':
            quotation.status = 'REJECTED'
        else:
            return Response({'error': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)
        quotation.save(update_fields=['status'])
        return Response(QuotationSerializer(quotation).data)


class QuotationPDFView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        if request.user.is_staff:
            quotation = Quotation.objects.filter(id=pk).prefetch_related('items__product').first()
        else:
            quotation = Quotation.objects.filter(id=pk, user=request.user).prefetch_related('items__product').first()
        if not quotation:
            return Response({'error': 'Quotation not found.'}, status=status.HTTP_404_NOT_FOUND)

        buf = io.BytesIO()
        p = canvas.Canvas(buf, pagesize=A4)
        w, h = A4

        # Navy Header
        p.setFillColor(colors.HexColor('#0E172D'))
        p.rect(0, h - 90, w, 90, fill=1, stroke=0)
        p.setFillColor(colors.white)
        p.setFont('Helvetica-Bold', 20)
        p.drawString(40, h - 48, os.getenv('COMPANY_NAME', 'Soham Gifting'))
        p.setFillColor(colors.HexColor('#D71656'))
        p.setFont('Helvetica-Bold', 11)
        p.drawString(40, h - 68, f"QUOTATION: {quotation.quote_number}")

        y = h - 125
        p.setFillColor(colors.HexColor('#0E172D'))
        p.setFont('Helvetica-Bold', 11)
        p.drawString(40, y, f"Company: {quotation.company_name}")
        p.setFont('Helvetica', 10)
        p.drawString(40, y - 16, f"Contact: {quotation.contact_name} | {quotation.email} | {quotation.phone}")
        p.drawString(40, y - 32, f"Status: {quotation.status} | Date: {quotation.created_at.strftime('%d %b %Y')}")

        y -= 65
        p.setFont('Helvetica-Bold', 10)
        p.drawString(40, y, 'Product')
        p.drawString(330, y, 'Qty')
        p.drawString(400, y, 'Unit Price')
        p.drawString(490, y, 'Total')
        p.line(40, y - 6, w - 40, y - 6)

        y -= 24
        p.setFont('Helvetica', 10)
        for it in quotation.items.all():
            line_total = it.unit_price * it.quantity
            p.drawString(40, y, it.product.name[:45])
            p.drawString(330, y, str(it.quantity))
            p.drawString(400, y, f"Rs.{it.unit_price}")
            p.drawString(490, y, f"Rs.{line_total}")
            y -= 18
            if y < 90:
                p.showPage()
                y = h - 60

        y -= 15
        p.line(40, y + 8, w - 40, y + 8)
        p.setFont('Helvetica-Bold', 11)
        p.drawString(380, y - 10, f"Discount: Rs.{quotation.discount_amount}")
        p.setFillColor(colors.HexColor('#D71656'))
        p.drawString(380, y - 28, f"Grand Total: Rs.{quotation.total_amount}")

        p.showPage()
        p.save()
        pdf_bytes = buf.getvalue()
        buf.close()

        resp = HttpResponse(pdf_bytes, content_type='application/pdf')
        resp['Content-Disposition'] = f'attachment; filename="{quotation.quote_number}.pdf"'
        return resp


class AdminQuotationListView(generics.ListAPIView):
    permission_classes = [permissions.IsAdminUser]
    serializer_class = QuotationSerializer
    queryset = Quotation.objects.prefetch_related('items__product').all()


class AdminQuotationDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAdminUser]
    serializer_class = QuotationSerializer
    queryset = Quotation.objects.prefetch_related('items__product').all()


class QuotationConvertToOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        from orders.models import Order, OrderItem
        if request.user.is_staff:
            quotation = Quotation.objects.filter(id=pk).prefetch_related('items__product').first()
        else:
            quotation = Quotation.objects.filter(id=pk, user=request.user).prefetch_related('items__product').first()

        if not quotation:
            return Response({'error': 'Quotation not found.'}, status=status.HTTP_404_NOT_FOUND)
        if quotation.status == 'CONVERTED':
            return Response({'error': 'Quotation already converted to an order.'}, status=status.HTTP_400_BAD_REQUEST)
        if quotation.status != 'APPROVED':
            return Response({'error': 'Only approved quotations can be converted to an order.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order = Order.objects.create(
                user=quotation.user or request.user,
                total_amount=quotation.total_amount,
                status='PENDING',
            )
            for qi in quotation.items.all():
                OrderItem.objects.create(
                    order=order,
                    product=qi.product,
                    quantity=qi.quantity,
                    price=qi.unit_price,
                    customization_text=qi.notes or '',
                )
            quotation.status = 'CONVERTED'
            quotation.save(update_fields=['status'])

        return Response({'order_id': order.id, 'quote_number': quotation.quote_number, 'status': 'CONVERTED'}, status=status.HTTP_201_CREATED)
