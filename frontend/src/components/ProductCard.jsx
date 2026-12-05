import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ShoppingCart, ArrowRight, Check } from 'lucide-react';
import { getImageUrl } from '../api';
import { useCart } from '../context/CartContext';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=800';

/**
 * Reusable, mobile-first e-commerce ProductCard.
 * Optimized for 2-column mobile grids (320px+) and 4-column desktop grids.
 */
const ProductCard = ({ product, ctaLabel = 'Explore' }) => {
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const regularPrice = parseFloat(product.price) || 0;
  const discountPrice = product.discount_price ? parseFloat(product.discount_price) : null;
  const hasDiscount = discountPrice !== null && discountPrice > 0 && discountPrice < regularPrice;
  const displayPrice = hasDiscount ? discountPrice : regularPrice;
  const discountPercent = hasDiscount
    ? Math.round(((regularPrice - discountPrice) / regularPrice) * 100)
    : 0;

  const avgRating = parseFloat(product.average_rating) || 0;
  const reviewCount = parseInt(product.review_count, 10) || 0;
  const hasGenuineRating = avgRating > 0 && reviewCount > 0;

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (adding || added || displayPrice === 0 || product.is_bulk_only) return;
    setAdding(true);
    try {
      await addToCart(product.id, 1);
      setAdded(true);
      setTimeout(() => setAdded(false), 1800);
    } catch (err) {
      console.error('Quick add to cart failed:', err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="group bg-white rounded-2xl border border-slate-100 hover:border-primary/25 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)] transition-all duration-300 sm:hover:-translate-y-1 flex flex-col h-full overflow-hidden">
      {/* Product Image Area */}
      <Link
        to={`/products/${product.slug}`}
        className="relative block aspect-[4/3] bg-slate-50/70 p-2 sm:p-3 overflow-hidden"
        aria-label={`View ${product.name}`}
      >
        <img
          src={getImageUrl(product.image) || FALLBACK_IMAGE}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain transition-transform duration-500 ease-out sm:group-hover:scale-105"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_IMAGE) {
              e.currentTarget.src = FALLBACK_IMAGE;
            }
          }}
        />

        {/* Top-left Badges */}
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col gap-1 z-10">
          {hasDiscount && discountPercent > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider bg-primary text-white shadow-sm">
              {discountPercent}% OFF
            </span>
          )}
          {product.badge_text && (
            <span
              className="inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white shadow-sm max-w-[110px] truncate"
              style={{ backgroundColor: product.badge_color || '#0F172A' }}
            >
              {product.badge_text}
            </span>
          )}
        </div>

        {/* Quick Add to Cart button */}
        {displayPrice > 0 && !product.is_bulk_only && (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={adding}
            aria-label={`Add ${product.name} to cart`}
            className={`absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shadow-md transition-all duration-200 touch-manipulation ${
              added
                ? 'bg-emerald-600 text-white opacity-100'
                : 'bg-white text-secondary hover:bg-primary hover:text-white border border-slate-200/80 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
            }`}
          >
            {added ? <Check size={15} /> : <ShoppingCart size={15} />}
          </button>
        )}
      </Link>

      {/* Card Body */}
      <div className="p-2.5 sm:p-4 md:p-5 flex flex-col flex-grow min-w-0">
        {/* Category Label */}
        {product.category_name && (
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-primary mb-1 truncate">
            {product.category_name}
          </span>
        )}

        {/* Product Title */}
        <Link to={`/products/${product.slug}`} className="block mb-1.5 sm:mb-2">
          <h3 className="font-display font-semibold text-xs sm:text-sm md:text-base text-secondary group-hover:text-primary transition-colors line-clamp-2 min-h-[2.1rem] sm:min-h-[2.6rem] leading-snug">
            {product.name}
          </h3>
        </Link>

        {/* Rating & Reviews (only when genuine data exists) */}
        {hasGenuineRating && (
          <div className="flex items-center gap-1 mb-2 sm:mb-3">
            <div className="flex items-center gap-0.5 text-amber-400" aria-label={`Rated ${avgRating.toFixed(1)} out of 5`}>
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={11}
                  className={i < Math.round(avgRating) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}
                />
              ))}
            </div>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700">{avgRating.toFixed(1)}</span>
            <span className="text-[11px] sm:text-xs text-slate-400">({reviewCount})</span>
          </div>
        )}

        {/* Price + Action Footer (stacks cleanly on narrow 2-col mobile cards) */}
        <div className="mt-auto pt-2.5 sm:pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
            <span className="text-sm sm:text-base md:text-lg font-bold text-secondary whitespace-nowrap">
              {displayPrice <= 0 ? 'Call for Price' : `₹${displayPrice.toLocaleString('en-IN')}`}
            </span>
            {hasDiscount && (
              <span className="text-[11px] sm:text-xs text-slate-400 line-through whitespace-nowrap">
                ₹{regularPrice.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <Link
            to={`/products/${product.slug}`}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-secondary text-white hover:bg-primary transition-colors shrink-0 w-full sm:w-auto"
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
