import { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import ProductCard from './ProductCard';

/**
 * PrintMine-inspired Best Sellers horizontal carousel.
 * Uses native scroll-snap, 4 visible cards on desktop, accessible Prev/Next controls,
 * and polite live-region announcements.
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
    const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : track.clientWidth * 0.75;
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
      className="py-14 md:py-20 bg-white"
      aria-roledescription="carousel"
      aria-label="Best Sellers"
    >
      <div className="container-home">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-10">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
              Customer Favorites
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-secondary flex items-center gap-2.5">
              <span aria-hidden="true">🔥</span> Best Sellers
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Carousel Prev / Next Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollByCards('prev')}
                disabled={!canScrollPrev}
                aria-label="Previous best sellers"
                className="w-11 h-11 rounded-full border border-slate-200 bg-white text-secondary flex items-center justify-center shadow-sm hover:border-primary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => scrollByCards('next')}
                disabled={!canScrollNext}
                aria-label="Next best sellers"
                className="w-11 h-11 rounded-full border border-slate-200 bg-white text-secondary flex items-center justify-center shadow-sm hover:border-primary hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            <Link
              to="/products?ordering=-popularity_score"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-primary bg-primary/5 hover:bg-primary hover:text-white transition-colors"
            >
              <span>View All</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Horizontal Scroll-Snap Track */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[380px] rounded-2xl bg-slate-100 animate-pulse border border-slate-100"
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
              className="carousel-track no-scrollbar gap-5 pb-3"
            >
              {products.map((product, idx) => (
                <div
                  key={product.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${products.length}`}
                  className="flex-none w-[82%] sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)] snap-start"
                >
                  <ProductCard product={product} ctaLabel="Order Now" />
                </div>
              ))}
            </div>

            {/* Marker Dots (desktop/tablet/mobile quick jump) */}
            {products.length > 4 && (
              <nav
                className="flex items-center justify-center gap-1.5 mt-6"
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
