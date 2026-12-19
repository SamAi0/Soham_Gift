from rest_framework import serializers
from .models import Cart, CartItem, CartItemLogo, Order, OrderItem, OrderItemLogo, Address, SaveForLater, validate_logo_file
from .utils import is_maharashtra_pincode
from api.serializers import ProductSerializer

class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = '__all__'
        read_only_fields = ('user',)

    def validate_pincode(self, value):
        if not is_maharashtra_pincode(value):
            raise serializers.ValidationError("Delivery available only in Maharashtra.")
        return value

class CartItemLogoSerializer(serializers.ModelSerializer):
    class Meta:
        model = CartItemLogo
        fields = ('id', 'file', 'uploaded_at')

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        request = self.context.get('request')
        owner_id = getattr(getattr(instance, 'cart_item', None), 'cart', None)
        owner_id = getattr(owner_id, 'user_id', None)
        if instance.file and request and getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
            from core.supabase_storage import get_owned_signed_url
            ret['file'] = get_owned_signed_url(instance.file.name, request.user, owner_id)
        elif instance.file:
            ret['file'] = None
        return ret

class CartItemSerializer(serializers.ModelSerializer):
    product_details = ProductSerializer(source='product', read_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    customization_image = serializers.ImageField(required=False, allow_null=True)
    logo_image = serializers.FileField(required=False, allow_null=True, validators=[validate_logo_file])
    logos = CartItemLogoSerializer(many=True, read_only=True)

    class Meta:
        model = CartItem
        fields = ('id', 'product', 'product_details', 'quantity', 'customization_text', 'customization_image', 'customization_data', 'logo_image', 'logos', 'subtotal')

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        request = self.context.get('request')
        owner_obj = getattr(instance, 'cart', None) or getattr(instance, 'order', None)
        owner_id = getattr(owner_obj, 'user_id', None)
        if instance.customization_image and request:
            if getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
                from core.supabase_storage import get_owned_signed_url
                ret['customization_image'] = get_owned_signed_url(instance.customization_image.name, request.user, owner_id)
            else:
                ret['customization_image'] = None
        if instance.logo_image and request:
            if getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
                from core.supabase_storage import get_owned_signed_url
                ret['logo_image'] = get_owned_signed_url(instance.logo_image.name, request.user, owner_id)
            else:
                ret['logo_image'] = None
        return ret

class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Cart
        fields = ('id', 'user', 'session_id', 'items', 'total_price')

class SaveForLaterSerializer(serializers.ModelSerializer):
    product_details = ProductSerializer(source='product', read_only=True)
    class Meta:
        model = SaveForLater
        fields = ('id', 'product', 'product_details', 'quantity', 'added_at')

class OrderItemLogoSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItemLogo
        fields = ('id', 'file')

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        request = self.context.get('request')
        owner_id = getattr(getattr(instance, 'cart_item', None), 'cart', None)
        owner_id = getattr(owner_id, 'user_id', None)
        if instance.file and request and getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
            from core.supabase_storage import get_owned_signed_url
            ret['file'] = get_owned_signed_url(instance.file.name, request.user, owner_id)
        elif instance.file:
            ret['file'] = None
        return ret

class OrderItemSerializer(serializers.ModelSerializer):
    product_details = ProductSerializer(source='product', read_only=True)
    customization_image = serializers.ImageField(required=False, allow_null=True)
    logo_image = serializers.FileField(required=False, allow_null=True, validators=[validate_logo_file])
    logos = OrderItemLogoSerializer(many=True, read_only=True)

    class Meta:
        model = OrderItem
        fields = ('id', 'product', 'product_details', 'quantity', 'price', 'customization_text', 'customization_image', 'customization_data', 'logo_image', 'logos')

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        request = self.context.get('request')
        owner_obj = getattr(instance, 'cart', None) or getattr(instance, 'order', None)
        owner_id = getattr(owner_obj, 'user_id', None)
        if instance.customization_image and request:
            if getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
                from core.supabase_storage import get_owned_signed_url
                ret['customization_image'] = get_owned_signed_url(instance.customization_image.name, request.user, owner_id)
            else:
                ret['customization_image'] = None
        if instance.logo_image and request:
            if getattr(request, 'user', None) and request.user.is_authenticated and owner_id:
                from core.supabase_storage import get_owned_signed_url
                ret['logo_image'] = get_owned_signed_url(instance.logo_image.name, request.user, owner_id)
            else:
                ret['logo_image'] = None
        return ret

class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    user_name = serializers.CharField(source='user.username', read_only=True)
    address_details = AddressSerializer(source='address', read_only=True)

    class Meta:
        model = Order
        fields = (
            'id', 'user', 'user_name', 'address', 'address_details', 'total_amount', 
            'status', 'razorpay_order_id', 'created_at', 'items',
            'business_name', 'gst_number', 'shipping_charges', 'tax_amount', 
            'coupon', 'tracking_number', 'estimated_delivery', 'preferred_delivery_date'
        )
        read_only_fields = ('total_amount', 'razorpay_order_id', 'created_at')
