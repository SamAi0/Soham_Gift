import { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import ProductCard from './ProductCard';

/**
 * Mobile-first Best Sellers horizontal carousel.
 * Displays 1.5–2 cards on mobile (touch swipeable), 3 on tablet, 4 on desktop.
 * Hides Prev/Next buttons on mobile where touch swipe is primary.
 */
const BestSellersCarousel = ({ products = [], loading = false }) => {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [announcement, setAnnouncement] = useState('');

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    setCanScrollPrev(scrollLeft > 8);
    setCanScrollNext(scrollLeft + clientWidth < scrollWidth - 8);

    const children = Array.from(track.children);
    if (children.length === 0) return;
    let closestIdx = 0;
    let minDistance = Infinity;
    children.forEach((child, idx) => {
      const dist = Math.abs(child.offsetLeft - scrollLeft);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });
    setActiveIndex(closestIdx);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateScrollState();

    let rafId = null;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        updateScrollState();
        rafId = null;
      });
    };

    const onScrollEnd = () => {
      updateScrollState();
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('scrollend', onScrollEnd);
    window.addEventListener('resize', updateScrollState);

    return () => {
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('resize', updateScrollState);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [products.length, updateScrollState]);

  const scrollByCards = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const firstCard = track.firstElementChild;
    const step = firstCard ? firstCard.getBoundingClientRect().width + 16 : track.clientWidth * 0.75;
    const delta = direction === 'next' ? step * 2 : -step * 2;
    track.scrollBy({ left: delta });
    const nextIdx = Math.max(
      0,
      Math.min(products.length - 1, activeIndex + (direction === 'next' ? 2 : -2))
    );
    setAnnouncement(`Showing best seller ${nextIdx + 1} of ${products.length}`);
  };

  const scrollToSlide = (idx) => {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[idx];
    if (!target) return;
    track.scrollTo({ left: target.offsetLeft });
    setAnnouncement(`Showing best seller ${idx + 1} of ${products.length}`);
  };

  return (
    <section
      className="py-10 sm:py-14 md:py-20 bg-white overflow-x-clip"
      aria-roledescription="carousel"
      aria-label="Best Sellers"
    >
      <div className="container-home">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 mb-6 sm:mb-8 md:mb-10">
          <div>
            <span className="inline-block text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-1.5">
              Customer Favorites
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-secondary flex items-center gap-2">
              <span aria-hidden="true">🔥</span> Best Sellers
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Carousel Prev / Next Controls (hidden on mobile, touch swipe is native) */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollByCards('prev')}
                disabled={!canScrollPrev}
                aria-label="Previous best sellers"
                className="w-10 h-10 md:w-11 md:h-11 rounded-full border border-slate-200 bg-white text-secondary flex items-center justify-center shadow-sm hover:border-primary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => scrollByCards('next')}
                disabled={!canScrollNext}
                aria-label="Next best sellers"
                className="w-10 h-10 md:w-11 md:h-11 rounded-full border border-slate-200 bg-white text-secondary flex items-center justify-center shadow-sm hover:border-primary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            <Link
              to="/products?ordering=-popularity_score"
              className="inline-flex items-center gap-1 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold text-primary bg-primary/5 hover:bg-primary hover:text-white transition-colors"
            >
              <span>View All</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* Horizontal Scroll-Snap Track */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[290px] sm:h-[380px] rounded-2xl bg-slate-100 animate-pulse border border-slate-100"
              />
            ))}
          </div>
        ) : (
          <>
            <div
              ref={trackRef}
              tabIndex={0}
              role="group"
              aria-label="Best selling products"
              className="carousel-track no-scrollbar gap-3 sm:gap-4 md:gap-5 pb-2"
            >
              {products.map((product, idx) => (
                <div
                  key={product.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${products.length}`}
                  className="flex-none w-[58%] min-[375px]:w-[48%] sm:w-[calc(50%-8px)] md:w-[calc(33.333%-13.5px)] lg:w-[calc(25%-15px)] snap-start"
                >
                  <ProductCard product={product} ctaLabel="Order Now" />
                </div>
              ))}
            </div>

            {/* Marker Dots */}
            {products.length > 4 && (
              <nav
                className="flex items-center justify-center gap-1.5 mt-4 sm:mt-6"
                aria-label="Best sellers pagination"
              >
                {products.slice(0, Math.min(products.length, 8)).map((p, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`h-2.5 rounded-full transition-all duration-300 border-4 border-transparent bg-clip-padding touch-manipulation ${
                        isActive
                          ? 'w-7 bg-primary'
                          : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  );
                })}
              </nav>
            )}

            <p className="sr-only" role="status" aria-live="polite">
              {announcement}
            </p>
          </>
        )}
      </div>
    </section>
  );
};

export default BestSellersCarousel;
