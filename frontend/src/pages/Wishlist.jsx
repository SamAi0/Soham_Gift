import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2, ArrowRight, ShoppingCart, Share2, Check, ChevronRight, Building2 } from 'lucide-react';
import { fetchWishlist, removeFromWishlist, getImageUrl } from '../api';
import { useCart } from '../context/CartContext';
import { motion, AnimatePresence } from 'framer-motion';

const Wishlist = () => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [addingId, setAddingId] = useState(null);
  const { addToCart } = useCart();

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadWishlist = useCallback(async () => {
    try {
      const res = await fetchWishlist();
      setWishlist(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Error loading wishlist', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (id, name) => {
    try {
      await removeFromWishlist(id);
      setWishlist((prev) => prev.filter((item) => item.id !== id));
      showToast(name ? `Removed "${name}" from wishlist` : 'Removed from wishlist');
    } catch (err) {
      console.error('Error removing from wishlist', err);
      showToast('Could not remove item. Please try again.');
    }
  };

  const handleAddToCart = async (item) => {
    const prod = item.product_details || {};
    const activePrice = parseFloat(prod.discount_price || prod.price || 0);
    if (addingId === item.id || activePrice <= 0 || prod.is_bulk_only) return;
    setAddingId(item.id);
    try {
      await addToCart(prod.id || item.product, 1);
      showToast(`Added "${prod.name || 'item'}" to cart`);
    } catch {
      showToast('Could not add to cart.');
    } finally {
      setAddingId(null);
    }
  };

  const handleShareWishlist = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Soham Gifting Wishlist', url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Wishlist link copied to clipboard!');
    } catch {
      showToast('Copy the page URL from your browser to share.');
    }
  };

  const handleClearWishlist = async () => {
    if (!wishlist.length) return;
    if (!window.confirm('Are you sure you want to clear your entire wishlist?')) return;
    try {
      await Promise.all(wishlist.map((item) => removeFromWishlist(item.id)));
      setWishlist([]);
      showToast('Wishlist cleared.');
    } catch {
      showToast('Some items could not be removed.');
      loadWishlist();
    }
  };

  if (loading) {
    return (
      <div className="pt-32 pb-32 text-center bg-[#F9FAFB] min-h-screen flex flex-col items-center justify-center px-4">
        <div className="w-14 h-14 border-4 border-[#D71656] border-t-transparent rounded-full animate-spin mb-5" />
        <h2 className="text-xl sm:text-2xl font-bold text-[#0E172D]">Loading Your Wishlist...</h2>
      </div>
    );
  }

  return (
    <div className="pt-8 md:pt-12 pb-16 bg-[#F9FAFB] min-h-screen text-[#0E172D]">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0E172D] text-white px-5 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-semibold flex items-center gap-2 border border-white/10"
        >
          <Check size={16} className="text-[#D71656]" />
          <span>{toast}</span>
        </div>
      )}

      <div className="container-custom px-4 sm:px-8 lg:px-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-6">
          <Link to="/" className="hover:text-[#D71656] transition-colors">Home</Link>
          <ChevronRight size={13} />
          <span className="font-semibold text-[#0E172D]">Wishlist</span>
        </nav>

        {/* Wishlist Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-6 pb-8 border-b border-slate-200/80">
          <div>
            <span className="text-[#D71656] font-bold uppercase tracking-widest text-xs mb-2 inline-block">
              Saved Collection
            </span>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl md:text-4xl font-bold text-[#0E172D] tracking-tight">
                Your <span className="text-[#D71656]">Wishlist</span>
              </h1>
              <span className="px-3 py-1 rounded-full bg-[#D71656]/10 text-[#D71656] text-xs font-bold">
                {wishlist.length} {wishlist.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-2 max-w-xl">
              Review your shortlisted corporate gifts, compare options, and move items directly to your cart.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {wishlist.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleShareWishlist}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0E172D] hover:border-[#D71656] hover:text-[#D71656] transition-colors"
                >
                  <Share2 size={14} />
                  Share
                </button>
                <button
                  type="button"
                  onClick={handleClearWishlist}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                >
                  <Trash2 size={14} />
                  Clear Wishlist
                </button>
              </>
            )}
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0E172D] text-white text-xs font-bold hover:bg-[#D71656] transition-colors"
            >
              Continue Shopping
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Wishlist Grid or Empty State */}
        <AnimatePresence mode="wait">
          {wishlist.length > 0 ? (
            <motion.div
              key="wishlist-grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 items-stretch"
            >
              {wishlist.map((item) => {
                const prod = item.product_details || {};
                const regularPrice = parseFloat(prod.price || 0);
                const discPrice = parseFloat(prod.discount_price || 0);
                const activePrice = discPrice > 0 && discPrice < regularPrice ? discPrice : regularPrice;
                const hasDiscount = discPrice > 0 && discPrice < regularPrice;

                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-md transition-all group flex flex-col h-full"
                  >
                    <div className="aspect-square bg-white p-4 sm:p-5 relative overflow-hidden border-b border-slate-100 flex items-center justify-center shrink-0">
                      <Link to={`/products/${prod.slug || item.product}`} className="w-full h-full flex items-center justify-center">
                        <img
                          src={
                            getImageUrl(prod.image) ||
                            'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80'
                          }
                          alt={prod.name || 'Wishlist product'}
                          loading="lazy"
                          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id, prod.name)}
                        aria-label={`Remove ${prod.name || 'item'} from wishlist`}
                        className="absolute top-3 right-3 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 flex items-center justify-center transition-colors shadow-sm"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className="p-3.5 sm:p-5 flex flex-col flex-grow">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#D71656] truncate h-4 mb-1">
                        {prod.category_name || '\u00A0'}
                      </p>
                      <Link to={`/products/${prod.slug || item.product}`}>
                        <h3 className="font-bold text-xs sm:text-base text-[#0E172D] mb-2 line-clamp-2 h-[2.25rem] sm:h-[2.75rem] leading-[1.125rem] sm:leading-[1.375rem] group-hover:text-[#D71656] transition-colors">
                          {prod.name}
                        </h3>
                      </Link>

                      <div className="flex items-baseline gap-2 mb-4 mt-auto">
                        <p className="text-base sm:text-xl font-bold text-[#0E172D]">
                          {activePrice <= 0 ? 'Price on Request' : `₹${activePrice.toLocaleString('en-IN')}`}
                        </p>
                        {hasDiscount && (
                          <span className="text-[11px] text-slate-400 line-through">
                            ₹{regularPrice.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        {activePrice > 0 && !prod.is_bulk_only && (
                          <button
                            type="button"
                            onClick={() => handleAddToCart(item)}
                            disabled={addingId === item.id}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                          >
                            <ShoppingCart size={14} />
                            {addingId === item.id ? 'Adding...' : 'Add to Cart'}
                          </button>
                        )}
                        <Link
                          to={`/products/${prod.slug || item.product}`}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-[#0E172D] hover:bg-[#0E172D]/90 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          View Details
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 sm:py-28 bg-white rounded-3xl border border-slate-100 shadow-sm px-4"
            >
              <div className="w-20 h-20 bg-[#D71656]/10 rounded-full flex items-center justify-center mx-auto mb-6 text-[#D71656]">
                <Heart size={36} />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0E172D] mb-3">
                Your Wishlist is Waiting
              </h2>
              <p className="text-slate-500 text-sm mb-8 max-w-md mx-auto">
                Save your favorite corporate gifts and hampers here to compare options and order when ready.
              </p>
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-sm transition-colors shadow-md"
              >
                Explore Products
                <ArrowRight size={16} />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Corporate Bulk Enquiry CTA */}
        <div className="mt-14 p-6 sm:p-8 rounded-3xl bg-[#0E172D] text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#D71656] flex items-center justify-center shrink-0">
              <Building2 size={22} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold mb-1">Ordering for a Team or Corporate Event?</h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Get custom logo branding, bulk pricing, and dedicated order support.
              </p>
            </div>
          </div>
          <Link
            to="/bulk-orders"
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-xs sm:text-sm transition-colors shrink-0"
          >
            Request Bulk Quote
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Wishlist;
