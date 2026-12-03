import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, ChevronLeft, ShieldCheck, Truck, Package } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { motion, AnimatePresence } from 'framer-motion';
import { getImageUrl } from '../api';

const Cart = () => {
  const { cart, savedItems, loading, removeFromCart, updateQuantity, saveForLater, moveToCart } = useCart();

  if (loading && !cart) {
    return (
      <div className="py-20 text-center bg-slate-50 min-h-[70vh] flex flex-col items-center justify-center px-4">
        <div className="w-14 h-14 border-4 border-primary border-t-transparent rounded-full animate-spin mb-5"></div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 animate-pulse">Loading Your Selection...</h2>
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
                {cart.items.map((item) => (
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
                          className="max-w-full max-h-full object-contain"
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
                               <h3 className="text-base sm:text-xl md:text-2xl font-bold text-slate-900 leading-tight">{item.product_details?.name || 'Loading product...'}</h3>
                            </div>
                            <div className="flex gap-1.5 shrink-0">
                              <button 
                                onClick={() => saveForLater(item.id)}
                                className="px-4 py-2 rounded-xl bg-slate-50 text-slate-500 hover:bg-primary/5 hover:text-primary transition-all text-[10px] font-black uppercase tracking-widest"
                                title="Save for later"
                              >
                                Save
                              </button>
                              <button 
                                onClick={() => removeFromCart(item.id)}
                                className="w-10 h-10 rounded-xl bg-slate-50 text-slate-300 hover:bg-red-50 hover:text-red-500 transition-all flex items-center justify-center"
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
                      </div>

                      <div className="flex flex-wrap justify-between items-end gap-3 mt-5 sm:mt-8">
                        <div className="flex items-center gap-3 sm:gap-5 bg-slate-50 rounded-2xl p-1 border border-slate-100">
                          <button 
                            onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
                            aria-label="Decrease quantity"
                            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-slate-500 hover:bg-white hover:text-primary rounded-xl transition-all shadow-sm active:scale-95"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="font-bold text-slate-900 w-6 text-center text-sm sm:text-base">{item.quantity}</span>
                          <button 
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-slate-500 hover:bg-white hover:text-primary rounded-xl transition-all shadow-sm active:scale-95"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <div className="text-right ml-auto">
                           <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Unit: ₹{item.product_details?.price || '0'}</p>
                           <p className="text-xl sm:text-3xl font-black text-slate-900 tracking-tighter">₹{item.subtotal || '0'}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            ) : (
              <div className="bg-white rounded-[2.5rem] p-12 text-center border-2 border-dashed border-slate-100">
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
                        <img src={getImageUrl(item.product_details?.image)} className="w-full h-full object-contain" alt="" />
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
               className="bg-slate-900 rounded-[3rem] p-10 text-white shadow-3xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl"></div>
              
              <h2 className="text-2xl font-bold mb-10 tracking-tight">Order Summary</h2>
              
              <div className="space-y-6 mb-10">
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">Subtotal ({cart?.items?.length || 0} units)</span>
                  <span className="text-white font-bold">₹{cart?.total_price || 0}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">Bulk Discount</span>
                  <span className="text-green-400 font-bold">-₹0.00</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">Estimated Delivery</span>
                  <span className="text-white font-bold text-xs uppercase tracking-widest">Calculated Next</span>
                </div>
                
                <div className="pt-6 border-t border-white/10 flex justify-between items-end">
                  <div>
                     <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mb-1">Total to Pay</p>
                     <span className="text-lg font-bold">Inc. Taxes</span>
                  </div>
                  <span className="text-5xl font-black text-white tracking-tighter">₹{cart?.total_price || 0}</span>
                </div>
              </div>

              <div className="space-y-4">
                 <Link 
                   to="/checkout" 
                   className={`btn-primary w-full py-6 text-xl shadow-2xl shadow-primary/30 group ${(!cart || cart.items.length === 0) ? 'opacity-50 pointer-events-none' : ''}`}
                 >
                   Process Checkout <ArrowRight size={22} className="group-hover:translate-x-2 transition-transform" />
                 </Link>
                 <p className="text-center text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                   Free Delivery for orders above ₹5,000
                 </p>
              </div>
            </motion.div>
            
            {/* Promo Area */}
            <div className="mt-8 p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
               <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Have a corporate code?</p>
               <div className="flex gap-2">
                  <input type="text" placeholder="GIFT20" className="flex-grow bg-slate-50 border border-slate-100 rounded-xl px-4 text-xs font-bold focus:outline-none focus:border-primary transition-all" />
                  <button className="bg-slate-900 text-white px-6 py-3 rounded-xl text-xs font-bold hover:bg-primary transition-colors">Apply</button>
               </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;

