import { createContext, useState, useEffect, useCallback } from 'react';
import api, { getImageUrl } from '../api';
import { useAuth } from './AuthContext';
import { warmImageCache } from '../utils/deviceCache';

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
    const { user } = useAuth();
    const [cart, setCart] = useState(() => {
        try {
            const cached = localStorage.getItem('soham_cart_cache_v1');
            return cached ? JSON.parse(cached) : null;
        } catch {
            return null;
        }
    });
    const [loading, setLoading] = useState(false);
    const [savedItems, setSavedItems] = useState([]);
    
    // Guest Session Management
    const [sessionId] = useState(() => {
        let sid = localStorage.getItem('cart_session_id');
        if (!sid) {
            sid = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            localStorage.setItem('cart_session_id', sid);
        }
        return sid;
    });

    const fetchCart = useCallback(async (isMounted = { current: true }) => {
        setLoading(true);
        try {
            const res = await api.get('orders/cart/');
            if (isMounted.current) {
                setCart(res.data);
                try {
                    localStorage.setItem('soham_cart_cache_v1', JSON.stringify(res.data));
                } catch { /* ignore storage quota errors */ }
                const imgs = (res.data?.items || []).map((i) => getImageUrl(i.customization_image || i.product_details?.image)).filter(Boolean);
                if (imgs.length) warmImageCache(imgs);
            }
            
            // Also fetch saved items
            const savedRes = await api.get('orders/save-for-later/');
            if (isMounted.current) {
                setSavedItems(savedRes.data.results || savedRes.data);
            }
        } catch (err) {
            console.error("Error fetching cart", err);
        } finally {
            if (isMounted.current) {
                setLoading(false);
            }
        }
    }, [user, sessionId]);

    const mergeGuestCart = useCallback(async () => {
        if (!user || !sessionId) return;
        try {
            // Using the session_id approach on backend is cleaner
            await api.post('orders/merge-cart/', { session_id: sessionId });
            // Rotate guest session ID after merge
            const newSid = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            localStorage.setItem('cart_session_id', newSid);
            fetchCart();
        } catch (err) {
            console.error("Error merging guest cart", err);
        }
    }, [user, sessionId, fetchCart]);

    // Automatically merge cart when user logs in
    useEffect(() => {
        if (user && sessionId) {
            const hasGuestItems = localStorage.getItem('cart_session_id'); // Just a check
            if (hasGuestItems) {
                const runMerge = async () => {
                    await mergeGuestCart();
                };
                runMerge();
            }
        }
    }, [user, sessionId, mergeGuestCart]);

    // Fetch cart on mount and when user changes
    useEffect(() => {
        const isMounted = { current: true };
        
        const runFetch = async () => {
            await fetchCart(isMounted);
        };
        runFetch();
        
        return () => {
            isMounted.current = false;
        };
    }, [fetchCart]);

    const addToCart = async (productId, quantity = 1, customizationText = '', customizationImage = null, customizationData = null, logoImage = null) => {
        const formData = new FormData();
        formData.append('product', productId);
        formData.append('quantity', quantity);
        if (customizationText) formData.append('customization_text', customizationText);
        if (customizationImage) formData.append('customization_image', customizationImage);
        if (customizationData) formData.append('customization_data', JSON.stringify(customizationData));
        
        if (logoImage) {
            if (Array.isArray(logoImage)) {
                logoImage.forEach((file) => formData.append('logo_image', file));
            } else {
                formData.append('logo_image', logoImage);
            }
        }

        try {
            const url = `orders/cart-items/${user ? '' : `?session_id=${sessionId}`}`;
            await api.post(url, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            fetchCart();
        } catch (err) {
            console.error("Error adding to cart", err.response?.data || err);
            throw err;
        }
    };

    const removeFromCart = async (itemId) => {
        setCart((prev) => {
            if (!prev?.items) return prev;
            const next = { ...prev, items: prev.items.filter((i) => i.id !== itemId) };
            try { localStorage.setItem('soham_cart_cache_v1', JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
        try {
            const url = `orders/cart-items/${itemId}/${user ? '' : `?session_id=${sessionId}`}`;
            await api.delete(url);
            fetchCart();
        } catch (err) {
            if (err?.response?.status === 404) {
                fetchCart();
                return;
            }
            console.error("Error removing from cart", err);
            fetchCart();
        }
    };

    const updateQuantity = async (itemId, quantity) => {
        const clampedQty = Math.min(10, Math.max(1, quantity));
        setCart((prev) => {
            if (!prev?.items) return prev;
            const updatedItems = prev.items.map((i) => {
                if (i.id !== itemId) return i;
                const unitPrice = i.quantity > 0 && i.subtotal
                    ? parseFloat(i.subtotal) / i.quantity
                    : parseFloat(i.product_details?.discount_price || i.product_details?.price || 0);
                return {
                    ...i,
                    quantity: clampedQty,
                    subtotal: (unitPrice * clampedQty).toFixed(2),
                };
            });
            const newTotal = updatedItems
                .reduce((sum, i) => sum + (parseFloat(i.subtotal) || 0), 0)
                .toFixed(2);
            const next = {
                ...prev,
                items: updatedItems,
                total_price: newTotal,
            };
            try { localStorage.setItem('soham_cart_cache_v1', JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
        try {
            const url = `orders/cart-items/${itemId}/${user ? '' : `?session_id=${sessionId}`}`;
            await api.patch(url, { quantity: clampedQty });
            fetchCart();
        } catch (err) {
            if (err?.response?.status === 404) {
                fetchCart();
                return;
            }
            console.error("Error updating quantity", err);
            fetchCart();
        }
    };

    const saveForLater = async (itemId) => {
        setCart((prev) => {
            if (!prev?.items) return prev;
            const target = prev.items.find((i) => i.id === itemId);
            if (target) setSavedItems((s) => [target, ...s]);
            const next = { ...prev, items: prev.items.filter((i) => i.id !== itemId) };
            try { localStorage.setItem('soham_cart_cache_v1', JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
        try {
            const url = `orders/cart-items/${itemId}/save_for_later/${user ? '' : `?session_id=${sessionId}`}`;
            await api.post(url);
            fetchCart();
        } catch (err) {
            if (err?.response?.status === 404) {
                fetchCart();
                return;
            }
            console.error("Error saving for later", err);
            fetchCart();
        }
    };

    const moveToCart = async (savedItemId) => {
        setSavedItems((prev) => prev.filter((s) => s.id !== savedItemId));
        try {
            const url = `orders/save-for-later/${savedItemId}/move_to_cart/${user ? '' : `?session_id=${sessionId}`}`;
            await api.post(url);
            fetchCart();
        } catch (err) {
            if (err?.response?.status === 404) {
                fetchCart();
                return;
            }
            console.error("Error moving to cart", err);
            fetchCart();
        }
    };

    return (
        <CartContext.Provider value={{ 
            cart, 
            savedItems,
            loading, 
            addToCart, 
            removeFromCart, 
            updateQuantity, 
            saveForLater,
            moveToCart,
            fetchCart,
            mergeGuestCart
        }}>
            {children}
        </CartContext.Provider>
    );
};

export { useCart } from './useCart';
