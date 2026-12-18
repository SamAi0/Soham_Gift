from django.conf import settings
from rest_framework import viewsets, permissions, status, views
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Cart, CartItem, CartItemLogo, Order, OrderItem, OrderItemLogo, Address, Coupon, SaveForLater
from .serializers import CartSerializer, CartItemSerializer, OrderSerializer, AddressSerializer, SaveForLaterSerializer
from products.models import Product
from .utils import is_maharashtra_pincode
from decimal import Decimal

import logging
logger = logging.getLogger(__name__)

def get_razorpay_client():
    import razorpay
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))

class CartView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        session_id = request.headers.get('X-Cart-Session') or request.query_params.get('session_id')
        if request.user.is_authenticated:
            cart, _ = Cart.objects.get_or_create(user=request.user)
        elif session_id:
            cart, _ = Cart.objects.get_or_create(session_id=session_id)
        else:
            return Response({"error": "Session ID or Authentication required"}, status=status.HTTP_400_BAD_REQUEST)
        
        serializer = CartSerializer(cart, context={'request': request})
        return Response(serializer.data)

class MergeCartView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        session_id = request.data.get('session_id')
        if not session_id:
            return Response({"error": "Session ID required"}, status=status.HTTP_400_BAD_REQUEST)
        
        user_cart, _ = Cart.objects.get_or_create(user=request.user)
        try:
            guest_cart = Cart.objects.get(session_id=session_id)
            
            # Move items from guest cart to user cart
            for item in guest_cart.items.all():
                # Check if item with same product and customization already exists in user cart
                existing_item = CartItem.objects.filter(
                    cart=user_cart, 
                    product=item.product,
                    customization_text=item.customization_text,
                    customization_data=item.customization_data
                ).first()

                if existing_item:
                    existing_item.quantity += item.quantity
                    existing_item.save()
                    # Also move logos if any
                    for logo in item.logos.all():
                        logo.cart_item = existing_item
                        logo.save()
                    item.delete()
                else:
                    item.cart = user_cart
                    item.save()
            
            # Move saved items too
            SaveForLater.objects.filter(session_id=session_id).update(user=request.user, session_id=None)
            
            # Delete guest cart after merge
            guest_cart.delete()
            
            return Response({"message": "Cart merged successfully"})
        except Cart.DoesNotExist:
            return Response({"message": "No guest cart found for this session"}, status=status.HTTP_200_OK)

class PincodeCheckView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        pincode = request.query_params.get('pincode')
        if not pincode:
            return Response({"error": "Pincode is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        is_valid = is_maharashtra_pincode(pincode)
        return Response({
            "pincode": pincode,
            "is_serviceable": is_valid,
            "message": "Delivery available!" if is_valid else "Delivery available only in Maharashtra."
        })

class CartItemViewSet(viewsets.ModelViewSet):
    serializer_class = CartItemSerializer
    permission_classes = [permissions.AllowAny]

    def _get_valid_session_id(self):
        import uuid
        raw = self.request.headers.get('X-Cart-Session') or self.request.query_params.get('session_id')
        if not raw:
            return None
        try:
            return str(uuid.UUID(str(raw)))
        except (ValueError, TypeError):
            return None

    def get_queryset(self):
        session_id = self._get_valid_session_id()
        if self.request.user.is_authenticated:
            return CartItem.objects.filter(cart__user=self.request.user)
        elif session_id:
            return CartItem.objects.filter(cart__session_id=session_id)
        return CartItem.objects.none()

    def perform_create(self, serializer):
        session_id = self._get_valid_session_id()
        if self.request.user.is_authenticated:
            cart, _ = Cart.objects.get_or_create(user=self.request.user)
        elif session_id:
            cart, _ = Cart.objects.get_or_create(session_id=session_id)
        else:
            raise serializers.ValidationError("Session ID or Authentication required")
        
        # Check if item with same product and customization already exists
        product = serializer.validated_data.get('product')
        effective_price = product.discount_price if (product.discount_price is not None and product.discount_price > 0) else product.price
        if effective_price is None or effective_price <= 0:
            raise serializers.ValidationError("This product is available on call for price only and cannot be ordered online.")
        customization_text = serializer.validated_data.get('customization_text', '')
        customization_data = serializer.validated_data.get('customization_data', '')
        
        existing_item = CartItem.objects.filter(
            cart=cart, 
            product=product,
            customization_text=customization_text,
            customization_data=customization_data
        ).first()

        if existing_item:
            existing_item.quantity += serializer.validated_data.get('quantity', 1)
            existing_item.save()
            instance = existing_item
        else:
            instance = serializer.save(cart=cart)
        
        # Handle multiple logo images with explicit extension & size validation
        allowed_logo_exts = {'png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif', 'pdf', 'ai', 'psd', 'cdr'}
        max_logo_size = 10 * 1024 * 1024
        logos = self.request.FILES.getlist('logo_image')
        for logo in logos:
            ext = logo.name.rsplit('.', 1)[-1].lower() if '.' in logo.name else ''
            if ext not in allowed_logo_exts or logo.size > max_logo_size:
                continue
            CartItemLogo.objects.create(cart_item=instance, file=logo)

    @action(detail=True, methods=['post'])
    def save_for_later(self, request, pk=None):
        item = self.get_object()
        session_id = request.headers.get('X-Cart-Session') or request.query_params.get('session_id')
        
        SaveForLater.objects.create(
            user=request.user if request.user.is_authenticated else None,
            session_id=session_id if not request.user.is_authenticated else None,
            product=item.product,
            quantity=item.quantity
        )
        item.delete()
        return Response({"message": "Moved to Save for Later"})

class SaveForLaterViewSet(viewsets.ModelViewSet):
    serializer_class = SaveForLaterSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        session_id = self.request.headers.get('X-Cart-Session') or self.request.query_params.get('session_id')
        if self.request.user.is_authenticated:
            return SaveForLater.objects.filter(user=self.request.user)
        elif session_id:
            return SaveForLater.objects.filter(session_id=session_id)
        return SaveForLater.objects.none()

    def perform_create(self, serializer):
        session_id = self.request.headers.get('X-Cart-Session') or self.request.query_params.get('session_id')
        if self.request.user.is_authenticated:
            serializer.save(user=self.request.user)
        else:
            serializer.save(session_id=session_id)

    @action(detail=True, methods=['post'])
    def move_to_cart(self, request, pk=None):
        item = self.get_object()
        session_id = request.headers.get('X-Cart-Session') or request.query_params.get('session_id')
        if request.user.is_authenticated:
            cart, _ = Cart.objects.get_or_create(user=request.user)
        else:
            cart, _ = Cart.objects.get_or_create(session_id=session_id)
        
        CartItem.objects.create(
            cart=cart,
            product=item.product,
            quantity=item.quantity
        )
        item.delete()
        return Response({"message": "Moved to Cart"})

class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

from django.db import transaction
from django.db.models import F

class CreateOrderView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Use get_or_create to avoid RelatedObjectDoesNotExist if cart hasn't been initialized
        cart, _ = Cart.objects.get_or_create(user=request.user)
        
        if not cart.items.exists():
            return Response({"error": "Cart is empty"}, status=status.HTTP_400_BAD_REQUEST)

        # Pre-check stock, quantity, and active status for all items
        for item in cart.items.select_related('product').all():
            if item.quantity < 1:
                return Response({"error": f"Invalid quantity for {item.product.name}."}, status=status.HTTP_400_BAD_REQUEST)
            if not item.product.is_active:
                return Response({"error": f"{item.product.name} is no longer available."}, status=status.HTTP_400_BAD_REQUEST)
            if item.product.stock < item.quantity:
                return Response({
                    "error": f"Insufficient stock for {item.product.name}. Available: {item.product.stock}"
                }, status=status.HTTP_400_BAD_REQUEST)

        address_id = request.data.get('address_id')
        payment_method = request.data.get('payment_method', 'ONLINE')
        if payment_method != 'ONLINE':
            return Response({"error": "Only online payment is supported."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            address = Address.objects.get(id=address_id, user=request.user)
            if not is_maharashtra_pincode(address.pincode):
                return Response({"error": "Selected address is outside Maharashtra. Delivery not available."}, status=status.HTTP_400_BAD_REQUEST)
        except Address.DoesNotExist:
            return Response({"error": "Invalid address"}, status=status.HTTP_400_BAD_REQUEST)

        business_name = request.data.get('business_name')
        gst_number = request.data.get('gst_number')
        coupon_code = request.data.get('coupon_code')
        preferred_delivery_date = request.data.get('preferred_delivery_date')
        
        cart_snapshot = list(cart.items.values_list('id', 'product_id', 'quantity'))
        subtotal = cart.total_price
        
        coupon = None
        discount = Decimal('0.00')
        if coupon_code:
            coupon = Coupon.objects.filter(
                code=coupon_code, 
                active=True, 
                valid_from__lte=timezone.now(), 
                valid_to__gte=timezone.now()
            ).first()

            if coupon:
                discount = (subtotal * Decimal(coupon.discount_percent) / Decimal('100.00')).quantize(Decimal('0.01'))

        # Standard GST: Calculate tax on net taxable subtotal (post-discount)
        taxable_subtotal = subtotal - discount
        tax_amount = (taxable_subtotal * Decimal('0.18')).quantize(Decimal('0.01'))
        shipping_charges = Decimal('0.00') if subtotal > Decimal('5000.00') else Decimal('250.00')
        
        total_amount = taxable_subtotal + shipping_charges + tax_amount

        razorpay_order_id = None
        
        if payment_method == 'ONLINE':
            amount_paise = int(total_amount * 100)
            if amount_paise < 100:
                return Response({"error": "Minimum order amount for online payment is ₹1.00 (100 paise)."}, status=status.HTTP_400_BAD_REQUEST)
            try:
                client = get_razorpay_client()
                razorpay_order = client.order.create({
                    "amount": amount_paise,
                    "currency": "INR",
                    "payment_capture": "1"
                })
                razorpay_order_id = razorpay_order['id']
            except Exception as e:
                logger.error(f"Razorpay Error: {str(e)}")
                return Response({"error": "Failed to create Razorpay order"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            with transaction.atomic():
                locked_cart = Cart.objects.select_for_update().get(id=cart.id)
                if list(locked_cart.items.values_list('id', 'product_id', 'quantity')) != cart_snapshot:
                    raise Exception("Cart was modified during checkout. Please retry.")

                # Create local Order
                order = Order.objects.create(
                    user=request.user,
                    address=address,
                    total_amount=total_amount,
                    payment_method=payment_method,
                    razorpay_order_id=razorpay_order_id,
                    business_name=business_name,
                    gst_number=gst_number,
                    shipping_charges=shipping_charges,
                    tax_amount=tax_amount,
                    coupon=coupon,
                    preferred_delivery_date=preferred_delivery_date,
                    status='CONFIRMED' if payment_method == 'COD' else 'PENDING'
                )

                for item in cart.items.all():
                    if payment_method == 'COD':
                        # Atomic stock decrement for immediate COD confirmation
                        updated = Product.objects.filter(id=item.product.id, stock__gte=item.quantity).update(stock=F('stock') - item.quantity)
                        if not updated:
                            raise Exception(f"Insufficient stock for {item.product.name} during final processing.")

                    order_item = OrderItem.objects.create(
                        order=order,
                        product=item.product,
                        quantity=item.quantity,
                        price=item.product.get_price_for_quantity(item.quantity),
                        customization_text=item.customization_text,
                        customization_image=item.customization_image,
                        customization_data=item.customization_data,
                        logo_image=item.logo_image
                    )
                    
                    for logo in item.logos.all():
                        OrderItemLogo.objects.create(order_item=order_item, file=logo.file)
                
                if payment_method == 'COD':
                    cart.items.all().delete()

                from core.email_utils import send_order_receipt_email
                transaction.on_commit(lambda o=order: send_order_receipt_email(o))

            return Response({
                "order_id": order.id,
                "razorpay_order_id": razorpay_order_id,
                "amount": total_amount,
                "payment_method": payment_method,
                "key": settings.RAZORPAY_KEY_ID if payment_method == 'ONLINE' else None
            })
        except Exception as e:
            logger.error(f"Order Creation Error: {str(e)}")
            return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)


class VerifyPaymentView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        razorpay_order_id = request.data.get('razorpay_order_id')
        razorpay_payment_id = request.data.get('razorpay_payment_id')
        razorpay_signature = request.data.get('razorpay_signature')

        if not razorpay_order_id or not razorpay_payment_id or not razorpay_signature:
            return Response({"error": "Missing required Razorpay payment verification fields."}, status=status.HTTP_400_BAD_REQUEST)

        params_dict = {
            'razorpay_order_id': razorpay_order_id,
            'razorpay_payment_id': razorpay_payment_id,
            'razorpay_signature': razorpay_signature
        }

        try:
            client = get_razorpay_client()
            client.utility.verify_payment_signature(params_dict)
            payment_info = client.payment.fetch(razorpay_payment_id)
            with transaction.atomic():
                order = Order.objects.select_for_update().get(
                    razorpay_order_id=razorpay_order_id,
                    user=request.user,
                    payment_method='ONLINE',
                    status='PENDING',
                    razorpay_payment_id__isnull=True,
                )
                if (
                    payment_info.get('status') != 'captured'
                    or payment_info.get('currency') != 'INR'
                    or int(payment_info.get('amount', -1)) != int(order.total_amount * 100)
                ):
                    return Response({"error": "Payment capture or amount mismatch."}, status=status.HTTP_400_BAD_REQUEST)
                for order_item in order.items.select_related('product').all():
                    updated = Product.objects.filter(id=order_item.product.id, stock__gte=order_item.quantity).update(
                        stock=F('stock') - order_item.quantity
                    )
                    if not updated:
                        raise Exception(f"Insufficient stock for {order_item.product.name} during payment verification.")
                user_cart = Cart.objects.filter(user=request.user).first()
                if user_cart:
                    user_cart.items.all().delete()
                order.status = 'CONFIRMED'
                order.razorpay_payment_id = razorpay_payment_id
                order.save()
                from core.email_utils import send_payment_confirmation_email
                transaction.on_commit(lambda o=order: send_payment_confirmation_email(o))
            return Response({"message": "Payment successful"})
        except Exception as e:
            logger.error(f"Payment Verification Error: {str(e)}")
            return Response({"error": "Payment verification failed"}, status=status.HTTP_400_BAD_REQUEST)


class UserOrderListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(user=request.user).prefetch_related('items', 'items__product').order_by('-created_at')
        serializer = OrderSerializer(orders, many=True, context={'request': request})
        return Response(serializer.data)

from django.http import FileResponse
from .utils import generate_invoice_pdf

class OrderViewSet(viewsets.ModelViewSet):
    """
    ViewSet for admins to manage orders, and users to view/download invoices.
    """
    serializer_class = OrderSerializer
    queryset = Order.objects.all().order_by('-created_at')

    def get_permissions(self):
        if self.action == 'invoice':
            return [permissions.IsAuthenticated()]
        return [permissions.IsAdminUser()]

    @action(detail=True, methods=['get'])
    def invoice(self, request, pk=None):
        order = self.get_object()
        # Security: Only admin or the order owner can download the invoice
        if not request.user.is_staff and order.user != request.user:
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)
        if order.status in ('PENDING', 'CANCELLED'):
            return Response({"error": "Invoice is only available for confirmed orders."}, status=status.HTTP_400_BAD_REQUEST)
        
        pdf_buffer = generate_invoice_pdf(order)
        return FileResponse(pdf_buffer, as_attachment=True, filename=f"Invoice_Order_{order.id}.pdf")

class ValidateCouponView(views.APIView):
    permission_classes = [permissions.AllowAny] # Allow guests to check coupons too

    def get(self, request):
        code = request.query_params.get('code')
        if not code:
            return Response({"error": "Coupon code is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        from django.utils import timezone
        coupon = Coupon.objects.filter(
            code=code, 
            active=True, 
            valid_from__lte=timezone.now(), 
            valid_to__gte=timezone.now()
        ).first()
        
        if not coupon:
            return Response({"error": "Invalid or expired coupon"}, status=status.HTTP_404_NOT_FOUND)
            
        return Response({
            "id": coupon.id,
            "code": coupon.code,
            "discount_percent": coupon.discount_percent,
        })


class PreviewLogoView(views.APIView):
    """Convert uploaded design/raster formats (.pdf, .ai, .psd, .tiff, .tif, etc.) into a PNG data URL for live canvas preview."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)

        max_upload_size = 10 * 1024 * 1024
        if file_obj.size and file_obj.size > max_upload_size:
            return Response({"error": "File exceeds 10 MB limit"}, status=status.HTTP_400_BAD_REQUEST)

        import base64
        import io
        from PIL import Image
        Image.MAX_IMAGE_PIXELS = 25_000_000

        ext = file_obj.name.rsplit('.', 1)[-1].lower() if '.' in file_obj.name else ''
        raw_bytes = file_obj.read(max_upload_size + 1)
        if len(raw_bytes) > max_upload_size:
            return Response({"error": "File exceeds 10 MB limit"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            png_bytes = None
            if ext in ('png', 'jpg', 'jpeg', 'bmp', 'tiff', 'tif'):
                im = Image.open(io.BytesIO(raw_bytes))
                im.thumbnail((2048, 2048))
                if im.mode not in ('RGB', 'RGBA'):
                    im = im.convert('RGBA')
                out = io.BytesIO()
                im.save(out, format='PNG')
                png_bytes = out.getvalue()
            elif ext in ('pdf', 'ai'):
                import fitz
                with fitz.open(stream=raw_bytes, filetype='pdf') as doc:
                    if len(doc) == 0:
                        return Response({"error": "Empty PDF/AI document"}, status=status.HTTP_400_BAD_REQUEST)
                    page = doc.load_page(0)
                    rect = page.rect
                    max_dim = max(rect.width, rect.height, 1)
                    scale = min(150.0 / 72.0, 2048.0 / max_dim)
                    pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=True)
                    png_bytes = pix.tobytes("png")
            elif ext == 'psd':
                from psd_tools import PSDImage
                psd = PSDImage.open(io.BytesIO(raw_bytes))
                if psd.width * psd.height > 25_000_000:
                    return Response({"error": "PSD dimensions exceed safe limit"}, status=status.HTTP_400_BAD_REQUEST)
                im = psd.composite()
                im.thumbnail((2048, 2048))
                out = io.BytesIO()
                im.save(out, format='PNG')
                png_bytes = out.getvalue()
            elif ext == 'cdr':
                return Response({
                    "preview_available": False,
                    "message": "CorelDRAW (.cdr) live preview is not available in browser, but your file is saved for printing."
                }, status=status.HTTP_200_OK)
            else:
                return Response({"error": f"Unsupported format: .{ext}"}, status=status.HTTP_400_BAD_REQUEST)

            encoded = base64.b64encode(png_bytes).decode('ascii')
            return Response({
                "preview_available": True,
                "preview_url": f"data:image/png;base64,{encoded}"
            })
        except Exception as e:
            return Response({
                "preview_available": False,
                "error": f"Could not generate preview for .{ext}: {str(e)}"
            }, status=status.HTTP_422_UNPROCESSABLE_ENTITY)
