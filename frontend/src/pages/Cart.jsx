import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, ChevronLeft, ShieldCheck, Truck, Package } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { motion, AnimatePresence } from 'framer-motion';
import api, { getImageUrl } from '../api';

const Cart = () => {
  const { cart, savedItems, loading, removeFromCart, updateQuantity, saveForLater, moveToCart } = useCart();
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [bulkLimitItem, setBulkLimitItem] = useState(null);

  const subtotal = parseFloat(cart?.total_price || 0);
  const freeDeliveryThreshold = 5000;
  const remainingForFreeDelivery = Math.max(0, freeDeliveryThreshold - subtotal);
  const deliveryProgress = Math.min(100, (subtotal / freeDeliveryThreshold) * 100);
  const couponDiscount = parseFloat(appliedCoupon?.discount_amount || 0);
  const estimatedTotal = Math.max(0, subtotal - couponDiscount);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const code = couponCode.trim();
    if (!code) return;
    setCouponLoading(true);
    setCouponError('');
    try {
      const res = await api.get('orders/coupons/validate/', { params: { code } });
      setAppliedCoupon(res.data);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.error || err.response?.data?.detail || 'Invalid or expired coupon code.');
    } finally {
      setCouponLoading(false);
    }
  };

  if (loading && !cart) {
    return (
      <div className="py-20 text-center bg-slate-50 min-h-[70vh] flex flex-col items-center justify-center px-4">
        <div className="w-14 h-14 border-4 border-primary border-t-transparent rounded-full animate-spin mb-5"></div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#0E172D]">Loading Your Selection...</h2>
      </div>
    );
  }

  const isEmpty = (!cart || cart.items.length === 0) && (!savedItems || savedItems.length === 0);

  if (isEmpty) {
    return (
      <div className="py-20 text-center bg-slate-50 min-h-[70vh] flex flex-col items-center justify-center px-4">
        <div className="w-24 h-24 sm:w-32 sm:h-32 bg-white rounded-full shadow-premium flex items-center justify-center text-slate-200 mb-6">
          <ShoppingBag size={48} />
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 mb-3 tracking-tight">Your cart is currently empty</h2>
        <p className="text-slate-500 text-sm sm:text-base mb-8 max-w-sm mx-auto font-light">Explore our curated collections and add some premium gifts to your cart.</p>
        <Link to="/products" className="btn-primary px-8 py-4 text-base">
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-6 md:pt-10 pb-16 bg-slate-50 min-h-screen">
      <div className="container-custom px-3 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-10">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">Your <span className="text-primary">Selection</span></h1>
          <Link to="/products" className="text-slate-500 hover:text-primary font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors">
            <ChevronLeft size={16} /> Continue Shopping
          </Link>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-6">
            {cart && cart.items.length > 0 ? (
              <AnimatePresence>
                {cart.items.map((item, idx) => (
                  <motion.div 
                    key={item.id} 
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="bg-white rounded-2xl md:rounded-[2rem] p-4 sm:p-6 md:p-8 shadow-premium border border-slate-100 flex flex-col sm:flex-row gap-4 sm:gap-6 md:gap-8 relative group overflow-hidden"
                  >
                      <div className="w-full sm:w-36 h-36 sm:h-40 bg-white rounded-2xl overflow-hidden flex-shrink-0 border border-slate-100 p-3 flex items-center justify-center">
                        <img 
                          src={getImageUrl(item.customization_image || item.product_details?.image) || 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=400'} 
                          alt={item.product_details?.name || 'Product'}
                          width={160}
                          height={160}
                          className="max-w-full max-h-full object-contain"
                          loading={idx < 4 ? 'eager' : 'lazy'}
                          fetchPriority={idx < 4 ? 'high' : 'auto'}
                          decoding="async"
                          onError={(e) => {
                            e.target.src = 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=400';
                          }}
                        />
                      </div>
                      <div className="flex-grow flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start gap-2 mb-2">
                            <div className="min-w-0">
                               <span className="text-primary font-black uppercase tracking-[0.2em] text-[10px] mb-1 block">{item.product_details?.category_name}</span>
                               <Link to={`/products/${item.product_details?.slug || ''}`} className="hover:text-primary transition-colors">
                                 <h3 className="text-base sm:text-xl md:text-2xl font-bold text-secondary leading-tight">{item.product_details?.name || 'Loading product...'}</h3>
                               </Link>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button 
                                type="button"
                                onClick={() => saveForLater(item.id)}
                                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-50 text-slate-600 hover:bg-primary/5 hover:text-primary transition-all text-xs font-semibold cursor-pointer"
                                title="Save for later"
                              >
                                Save
                              </button>
                              <button 
                                type="button"
                                onClick={() => removeFromCart(item.id)}
                                aria-label={`Remove ${item.product_details?.name || 'item'} from cart`}
                                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-50 text-slate-500 hover:bg-red-50 hover:text-red-600 transition-all flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                        </div>
                        
                        {item.customization_text && (
                           <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/5 border border-primary/10">
                              <span className="text-[10px] font-black text-primary uppercase tracking-widest">Custom branding:</span>
                              <span className="text-xs font-bold text-slate-600 italic">"{item.customization_text}"</span>
                           </div>
                        )}

                        {((item.logos && item.logos.length > 0) || item.logo_image) && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Uploaded Logo:</span>
                            {(item.logos && item.logos.length > 0 ? item.logos : [{ id: 'legacy', file: item.logo_image }]).map((logoObj, idx) => {
                              const fileUrl = getImageUrl(logoObj.file);
                              const ext = (logoObj.file || '').split('?')[0].split('.').pop()?.toLowerCase() || '';
                              const isPreviewableImage = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext);
                              return (
                                <a
                                  key={logoObj.id || idx}
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
                                >
                                  {isPreviewableImage ? (
                                    <img src={fileUrl} alt={`Logo ${idx + 1}`} className="w-5 h-5 object-contain rounded" />
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-black uppercase">
                                      {ext || 'FILE'}
                                    </span>
                                  )}
                                  <span>Logo {idx + 1}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap justify-between items-end gap-3 mt-5 sm:mt-8">
                        <div className="flex items-center gap-3 sm:gap-5 bg-slate-50 rounded-2xl p-1 border border-slate-100">
                          <button 
                            onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
                            disabled={item.quantity <= 1}
                            aria-label="Decrease quantity"
                            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-slate-500 hover:bg-white hover:text-primary rounded-xl transition-all shadow-sm active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="font-bold text-slate-900 w-6 text-center text-sm sm:text-base">{item.quantity}</span>
                          <button 
                            onClick={() => {
                              if (item.quantity >= 10) {
                                setBulkLimitItem(item);
                                return;
                              }
                              updateQuantity(item.id, item.quantity + 1);
                            }}
                            aria-label="Increase quantity"
                            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-slate-500 hover:bg-white hover:text-primary rounded-xl transition-all shadow-sm active:scale-95"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <div className="text-right ml-auto">
                           <p className="text-xl sm:text-3xl font-black text-secondary tracking-tighter">₹{item.subtotal || '0'}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            ) : (
              <div className="bg-white rounded-2xl p-8 text-center border-2 border-dashed border-slate-100">
                <p className="text-slate-400 font-bold">Your active cart is empty.</p>
              </div>
            )}
            
            {/* Saved for Later Section */}
            {savedItems && savedItems.length > 0 && (
              <div className="mt-20">
                <div className="flex items-center gap-4 mb-8">
                  <div className="h-px flex-grow bg-slate-200"></div>
                  <h2 className="text-2xl font-bold text-slate-400 uppercase tracking-[0.2em] text-center">Saved for Later</h2>
                  <div className="h-px flex-grow bg-slate-200"></div>
                </div>
                <div className="grid sm:grid-cols-2 gap-6">
                  {savedItems.map((item) => (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="bg-white/60 backdrop-blur-sm rounded-[2rem] p-6 border border-slate-100 flex gap-4 items-center group hover:bg-white transition-all shadow-sm hover:shadow-md"
                    >
                      <div className="w-20 h-20 bg-white rounded-2xl border border-slate-100 p-2 overflow-hidden flex-shrink-0">
                        <img src={getImageUrl(item.product_details?.image)} className="w-full h-full object-contain" alt={item.product_details?.name || ''} loading="lazy" decoding="async" />
                      </div>
                      <div className="flex-grow">
                        <h4 className="font-bold text-slate-900 text-sm mb-1">{item.product_details?.name}</h4>
                        <p className="text-primary font-black text-[10px]">₹{item.product_details?.price}</p>
                        <button 
                          onClick={() => moveToCart(item.id)}
                          className="mt-2 text-[9px] font-black uppercase tracking-widest text-primary hover:underline"
                        >
                          Move to Cart
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Trust Badges */}
            <div className="grid md:grid-cols-3 gap-6 pt-10">
               {[
                 { icon: ShieldCheck, title: 'Secure Payment', desc: 'PCI-DSS Compliant' },
                 { icon: Truck, title: 'Tracked Delivery', desc: 'Updates via WhatsApp' },
                 { icon: Package, title: 'Safe Packaging', desc: 'Gift ready condition' },
               ].map((badge, idx) => (
                 <div key={idx} className="flex items-center gap-4 p-4">
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-primary flex-shrink-0">
                       <badge.icon size={20} />
                    </div>
                    <div>
                       <p className="text-xs font-bold text-slate-900">{badge.title}</p>
                       <p className="text-[10px] text-slate-400 font-medium">{badge.desc}</p>
                    </div>
                 </div>
               ))}
            </div>
          </div>

          {/* Summary Card */}
          <div className="lg:col-span-4 lg:sticky lg:top-32">
            <motion.div 
               initial={{ opacity: 0, x: 20 }}
               animate={{ opacity: 1, x: 0 }}
               className="bg-[#0E172D] rounded-2xl p-6 text-white shadow-sm relative overflow-hidden"
            >
              
              <h2 className="text-2xl font-bold mb-6 tracking-tight">Order Summary</h2>

              {/* Free Delivery Progress */}
              <div className="mb-6 p-3.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex justify-between items-center text-xs font-semibold mb-2">
                  <span className="text-slate-300">
                    {remainingForFreeDelivery > 0
                      ? `Add ₹${remainingForFreeDelivery.toLocaleString('en-IN')} more for Free Delivery`
                      : 'You unlocked Free Delivery!'}
                  </span>
                  <span className="text-primary font-bold">{Math.round(deliveryProgress)}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300 rounded-full"
                    style={{ width: `${deliveryProgress}%` }}
                  />
                </div>
              </div>
              
              <div className="space-y-4 mb-8">
                <div className="flex justify-between items-center text-slate-300">
                  <span className="text-sm font-medium">Subtotal ({cart?.items?.length || 0} items)</span>
                  <span className="text-white font-bold">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between items-center text-emerald-400">
                    <span className="text-sm font-medium">Coupon ({appliedCoupon?.code})</span>
                    <span className="font-bold">-₹{couponDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-slate-300">
                  <span className="text-sm font-medium">Shipping &amp; Taxes</span>
                  <span className="text-white font-bold text-xs uppercase tracking-wider">Calculated at Checkout</span>
                </div>
                
                <div className="pt-5 border-t border-white/10 flex justify-between items-end">
                  <div>
                     <p className="text-[10px] font-black text-primary uppercase tracking-[0.25em] mb-1">Estimated Total</p>
                     <span className="text-xs text-slate-300 font-medium">Excl. GST &amp; Shipping</span>
                  </div>
                  <span className="text-3xl sm:text-4xl font-black text-white tracking-tighter">₹{estimatedTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="space-y-4">
                 <Link 
                   to="/checkout" 
                   className={`btn-primary w-full py-4 sm:py-5 text-base font-semibold shadow-sm group ${(!cart || cart.items.length === 0) ? 'opacity-50 pointer-events-none' : ''}`}
                 >
                   Proceed to Checkout <ArrowRight size={20} className="group-hover:translate-x-1.5 transition-transform" />
                 </Link>
                 <p className="text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                   Free Delivery for orders above ₹5,000
                 </p>
              </div>
            </motion.div>
            
            {/* Promo Area */}
            <form onSubmit={handleApplyCoupon} className="mt-6 p-6 bg-white rounded-2xl border border-slate-100 shadow-sm">
               <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Have a corporate code?</p>
               <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Enter coupon code"
                    aria-label="Corporate coupon code"
                    className="flex-grow bg-[#F9FAFB] border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-secondary focus:outline-none focus:border-primary transition-all"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => { setAppliedCoupon(null); setCouponCode(''); setCouponError(''); }}
                      className="bg-slate-200 text-secondary px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-slate-300 transition-colors"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={couponLoading || !couponCode.trim()}
                      className="bg-secondary text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:bg-primary transition-colors disabled:opacity-50"
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  )}
               </div>
               {couponError && <p className="mt-2 text-xs font-medium text-red-600">{couponError}</p>}
               {appliedCoupon && <p className="mt-2 text-xs font-medium text-emerald-600">Coupon {appliedCoupon.code} applied!</p>}
            </form>
          </div>
        </div>
      </div>

      {/* Bulk Order (>10 units) WhatsApp Popup */}
      {bulkLimitItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-100 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto font-black text-xl">
              10+
            </div>
            <h3 className="text-xl font-black text-slate-900">Need More Than 10 Units?</h3>
            <p className="text-sm text-slate-600">
              Online checkout is limited to <strong>10 units</strong> per product. For bulk corporate orders of{' '}
              <strong>{bulkLimitItem.product_details?.name || 'this item'}</strong>, chat with us directly on WhatsApp for special pricing!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBulkLimitItem(null)}
                className="flex-1 px-4 py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50"
              >
                Close
              </button>
              <a
                href={`https://wa.me/918169975287?text=${encodeURIComponent(
                  `Hi Soham Gifting, I want to order more than 10 units of "${bulkLimitItem.product_details?.name || 'Product'}". Please share bulk pricing.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setBulkLimitItem(null)}
                className="flex-1 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm text-center transition-colors"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;

