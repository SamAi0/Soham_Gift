import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Search, Filter, Package, LayoutGrid, List, X, Star, Heart, ShoppingCart, Eye } from 'lucide-react';
import { fetchProducts, fetchCategories, getImageUrl, addToWishlist, removeFromWishlist, fetchWishlist } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { ProductCardSkeleton } from '../components/Skeleton';
import { motion, AnimatePresence } from 'framer-motion';
import VoiceSearch from '../components/VoiceSearch';
import CategoryChips from '../components/CategoryChips';
import FilterSheet from '../components/FilterSheet';
import { getCachedData, setCachedData, warmImageCache } from '../utils/deviceCache';
import { getAdaptiveBatchConfig, recordLoadTiming } from '../utils/adaptiveLoader';
import { formatINR } from '../utils/formatINR';

const productsCache = new Map();
let categoriesCache = null;
const PAGE_SIZE = 20;

export async function prefetchDefaultProducts() {
  const { initialBatch } = getAdaptiveBatchConfig();
  const params = { ordering: '-created_at', page: 1, page_size: initialBatch };
  const cacheKey = JSON.stringify(params);
  if (productsCache.has(cacheKey)) return;
  try {
    const prodRes = await fetchProducts(params);
    const items = prodRes.data.results || prodRes.data;
    const count = prodRes.data.count || (prodRes.data.results ? prodRes.data.results.length : prodRes.data.length);
    productsCache.set(cacheKey, { items, count, ts: Date.now() });
    setCachedData(`list:${cacheKey}`, { items, count });
    warmImageCache(items.slice(0, initialBatch).map((p) => getImageUrl(p.image)));
  } catch {
    // Ignore background prefetch errors
  }
}

const ProductList = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialKey = JSON.stringify({
    ordering: searchParams.get('ordering') || '',
    page: parseInt(searchParams.get('page')) || 1,
    page_size: PAGE_SIZE,
    ...(searchParams.get('category') ? { category: searchParams.get('category') } : {}),
    ...(searchParams.get('search') ? { search: searchParams.get('search') } : {}),
  });
  const initialCached = productsCache.get(initialKey);
  const [products, setProducts] = useState(() => initialCached?.items || []);
  const [categories, setCategories] = useState(() => categoriesCache || []);
  const [loading, setLoading] = useState(() => !initialCached);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || "");
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || "");
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState(searchParams.get('ordering') || '');
  const [currentPage, setCurrentPage] = useState(parseInt(searchParams.get('page')) || 1);
  const [totalCount, setTotalCount] = useState(() => initialCached?.count || 0);
  const [visibleCount, setVisibleCount] = useState(() => initialCached?.items?.length || PAGE_SIZE);
  const [loadedPage, setLoadedPage] = useState(() => parseInt(searchParams.get('page')) || 1);
  const [hasMore, setHasMore] = useState(() => (initialCached ? initialCached.items.length < initialCached.count : true));
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef(null);
  const filterBtnRef = useRef(null);
  const activeFilterCount = (sortBy ? 1 : 0) + (minPrice || maxPrice ? 1 : 0);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [addingId, setAddingId] = useState(null);
  const [addedId, setAddedId] = useState(null);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const { addToCart } = useCart();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    fetchWishlist()
      .then((res) => {
        const items = res.data?.results || res.data || [];
        setWishlistIds(new Set(items.map((w) => w.product || w.product_details?.id)));
      })
      .catch(() => {});
  }, [user]);

  const handleQuickAdd = async (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    const price = parseFloat(product.discount_price || product.price || 0);
    if (addingId === product.id || price <= 0 || product.is_bulk_only) return;
    setAddingId(product.id);
    try {
      await addToCart(product.id, 1);
      setAddedId(product.id);
      setTimeout(() => setAddedId(null), 1500);
    } finally {
      setAddingId(null);
    }
  };

  const handleToggleWishlist = async (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;
    const isSaved = wishlistIds.has(product.id);
    try {
      if (isSaved) {
        await removeFromWishlist(product.id);
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(product.id);
          return next;
        });
      } else {
        await addToWishlist(product.id);
        setWishlistIds((prev) => new Set(prev).add(product.id));
      }
    } catch {
      // ignore
    }
  };
  
  // Advanced Filter States
  const [isAvailable, setIsAvailable] = useState(searchParams.get('is_available') === 'true');
  const [onSale, setOnSale] = useState(searchParams.get('on_sale') === 'true');
  const [minRating, setMinRating] = useState(searchParams.get('min_rating') || "");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  
  // Search Suggestion States
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const updateURL = () => {
      const params = {};
      if (selectedCategory) params.category = selectedCategory;
      if (searchQuery) params.search = searchQuery;
      if (minPrice) params.min_price = minPrice;
      if (maxPrice) params.max_price = maxPrice;
      if (isAvailable) params.is_available = 'true';
      if (onSale) params.on_sale = 'true';
      if (minRating) params.min_rating = minRating;
      if (sortBy) params.ordering = sortBy;
      if (currentPage > 1) params.page = currentPage;
      setSearchParams(params);
    };

    const loadData = async () => {
      try {
        const params = {};
        if (selectedCategory) params.category = selectedCategory;
        if (searchQuery) params.search = searchQuery;
        if (minPrice) params.min_price = minPrice;
        if (maxPrice) params.max_price = maxPrice;
        if (isAvailable) params.is_available = 'true';
        if (onSale) params.on_sale = 'true';
        if (minRating) params.min_rating = minRating;
        if (sortBy) params.ordering = sortBy;
        params.page = currentPage;
        params.page_size = PAGE_SIZE;
        
        const cacheKey = JSON.stringify(params);
        const cached = productsCache.get(cacheKey);
        if (cached && Date.now() - cached.ts < 300000) {
          setProducts(cached.items);
          setTotalCount(cached.count);
          setVisibleCount(cached.items.length);
          setLoadedPage(currentPage);
          setHasMore(cached.items.length < cached.count);
          setLoading(false);
          if (!categoriesCache) {
            fetchCategories().then((catRes) => {
              categoriesCache = catRes.data;
              setCategories(catRes.data);
            }).catch(() => {});
          }
          return;
        }
        setLoading(true);
        if (!categoriesCache) {
          const catRes = await fetchCategories();
          categoriesCache = catRes.data;
          setCategories(catRes.data);
        }
        const idbCached = await getCachedData(`list:${cacheKey}`);
        if (idbCached?.items?.length) {
          productsCache.set(cacheKey, { items: idbCached.items, count: idbCached.count, ts: Date.now() });
          setProducts(idbCached.items);
          setTotalCount(idbCached.count);
          setVisibleCount(idbCached.items.length);
          setLoadedPage(currentPage);
          setHasMore(idbCached.items.length < idbCached.count);
          setLoading(false);
          return;
        }
        const t0 = performance.now();
        const prodRes = await fetchProducts(params);
        recordLoadTiming(performance.now() - t0);
        const items = prodRes.data.results || prodRes.data;
        const count = prodRes.data.count || (prodRes.data.results ? prodRes.data.results.length : prodRes.data.length);
        const nextExists = Boolean(prodRes.data?.next) || items.length < count;
        productsCache.set(cacheKey, { items, count, ts: Date.now() });
        setCachedData(`list:${cacheKey}`, { items, count });
        const batchCfg = getAdaptiveBatchConfig();
        warmImageCache(items.slice(0, batchCfg.initialBatch).map((p) => getImageUrl(p.image)));
        setProducts(items);
        setTotalCount(count);
        setVisibleCount(items.length);
        setLoadedPage(currentPage);
        setHasMore(nextExists);
        // Prefetch next page in background
        const nextParams = { ...params, page: currentPage + 1 };
        const nextKey = JSON.stringify(nextParams);
        if (!productsCache.has(nextKey) && items.length >= batchCfg.initialBatch) {
          fetchProducts(nextParams)
            .then((nextRes) => {
              const nextItems = nextRes.data.results || nextRes.data;
              const nextCount = nextRes.data.count || (nextRes.data.results ? nextRes.data.results.length : nextRes.data.length);
              productsCache.set(nextKey, { items: nextItems, count: nextCount, ts: Date.now() });
            })
            .catch(() => {});
        }
      } catch (error) {
        console.error("Error loading products:", error);
      } finally {
        setLoading(false);
      }
    };

    const fetchSuggestions = async () => {
      if (searchQuery.length < 2) {
        setSuggestions([]);
        return;
      }
      setIsSearching(true);
      try {
        const res = await fetchProducts({ search: searchQuery, page_size: 5 });
        setSuggestions(res.data.results || res.data);
      } catch (err) {
        console.error("Suggestion error", err);
      } finally {
        setIsSearching(false);
      }
    };

    const timer = setTimeout(() => {
      loadData();
      updateURL();
      if (searchQuery) fetchSuggestions();
    }, searchQuery ? 350 : 0);

    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery, sortBy, minPrice, maxPrice, isAvailable, onSale, minRating, currentPage, setSearchParams]);

  const loadNextPage = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = loadedPage + 1;
      const nextParams = {};
      if (selectedCategory) nextParams.category = selectedCategory;
      if (searchQuery) nextParams.search = searchQuery;
      if (minPrice) nextParams.min_price = minPrice;
      if (maxPrice) nextParams.max_price = maxPrice;
      if (isAvailable) nextParams.is_available = 'true';
      if (onSale) nextParams.on_sale = 'true';
      if (minRating) nextParams.min_rating = minRating;
      if (sortBy) nextParams.ordering = sortBy;
      nextParams.page = nextPage;
      nextParams.page_size = PAGE_SIZE;

      const nextKey = JSON.stringify(nextParams);
      let nextItems = [];
      let nextCount = totalCount;
      let hasNextFromApi = false;

      const cachedNext = productsCache.get(nextKey);
      if (cachedNext && Date.now() - cachedNext.ts < 300000) {
        nextItems = cachedNext.items;
        nextCount = cachedNext.count;
        hasNextFromApi = nextItems.length >= nextParams.page_size;
      } else {
        const t0 = performance.now();
        const res = await fetchProducts(nextParams);
        recordLoadTiming(performance.now() - t0);
        nextItems = res.data.results || res.data;
        nextCount = res.data.count || nextCount;
        hasNextFromApi = Boolean(res.data?.next);
        productsCache.set(nextKey, { items: nextItems, count: nextCount, ts: Date.now() });
      }

      setProducts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const uniqueNew = nextItems.filter((p) => !existingIds.has(p.id));
        const merged = [...prev, ...uniqueNew];
        setVisibleCount(merged.length);
        setHasMore(hasNextFromApi && merged.length < nextCount);
        warmImageCache(uniqueNew.map((p) => getImageUrl(p.image)));
        return merged;
      });
      setTotalCount(nextCount);
      setLoadedPage(nextPage);

      const prefetchParams = { ...nextParams, page: nextPage + 1 };
      const prefetchKey = JSON.stringify(prefetchParams);
      if (hasNextFromApi && !productsCache.has(prefetchKey)) {
        fetchProducts(prefetchParams)
          .then((prefRes) => {
            const prefItems = prefRes.data.results || prefRes.data;
            const prefCount = prefRes.data.count || nextCount;
            productsCache.set(prefetchKey, { items: prefItems, count: prefCount, ts: Date.now() });
          })
          .catch(() => {});
      }
    } catch (err) {
      console.error('Error loading next page:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [loading, loadingMore, hasMore, loadedPage, selectedCategory, searchQuery, minPrice, maxPrice, isAvailable, onSale, minRating, sortBy, totalCount]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadNextPage();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadNextPage]);

  const filterContentJsx = (
    <>
      {/* Category Filter */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-2 mb-6 font-bold text-slate-900 text-sm uppercase tracking-widest">
          <LayoutGrid size={16} className="text-primary" />
          Categories
        </div>
        <div className="space-y-1 max-h-[400px] overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
          <button 
            onClick={() => {
              setSelectedCategory("");
              setSearchQuery("");
              setCurrentPage(1);
            }}
            aria-label="All Collections"
            className={`w-full text-left px-4 py-2.5 rounded-xl transition-all duration-300 ease-in-out font-bold text-xs flex items-center justify-between group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
              selectedCategory === "" 
              ? 'bg-primary text-white shadow-md shadow-primary/20' 
              : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
            }`}
          >
            All Collections
          </button>
          {categories.filter(cat => cat.product_count > 0).map((cat) => (
            <button 
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id.toString());
                setSearchQuery("");
                setCurrentPage(1);
              }}
              aria-label={`Filter by ${cat.name}`}
              className={`w-full text-left px-4 py-2.5 rounded-xl transition-all duration-300 ease-in-out font-bold text-xs flex justify-between items-center group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                selectedCategory === cat.id.toString() 
                ? 'bg-primary text-white shadow-md shadow-primary/20' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
              }`}
            >
              <span className="truncate pr-2">{cat.name}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                selectedCategory === cat.id.toString() ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-primary/10 group-hover:text-primary'
              }`}>
                {cat.product_count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Advanced Toggles */}
      <div className="p-6 border-b border-slate-100 space-y-4">
        <button 
          className="w-full flex items-center justify-between group cursor-pointer focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none rounded-lg" 
          onClick={() => setIsAvailable(!isAvailable)}
          aria-checked={isAvailable}
          role="switch"
        >
           <span className="text-xs font-bold text-slate-700 group-hover:text-primary transition-colors">In Stock Only</span>
           <div className={`w-10 h-6 rounded-full transition-colors duration-300 relative ${isAvailable ? 'bg-primary' : 'bg-slate-200'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 shadow-sm ${isAvailable ? 'translate-x-5' : 'translate-x-1'}`}></div>
           </div>
        </button>
        <button 
          className="w-full flex items-center justify-between group cursor-pointer focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none rounded-lg" 
          onClick={() => setOnSale(!onSale)}
          aria-checked={onSale}
          role="switch"
        >
           <span className="text-xs font-bold text-slate-700 group-hover:text-primary transition-colors">On Sale</span>
           <div className={`w-10 h-6 rounded-full transition-colors duration-300 relative ${onSale ? 'bg-primary' : 'bg-slate-200'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 shadow-sm ${onSale ? 'translate-x-5' : 'translate-x-1'}`}></div>
           </div>
        </button>
      </div>

      {/* Rating Filter */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-2 mb-6 font-bold text-slate-900 text-sm uppercase tracking-widest">
          <Star size={16} className="text-primary" />
          Minimum Rating
        </div>
        <div className="grid grid-cols-5 gap-2">
           {[4, 3, 2, 1, 0].map((rating) => (
             <button 
               key={rating}
               onClick={() => setMinRating(rating === 0 ? "" : rating.toString())}
               className={`py-2 rounded-xl border text-[10px] font-black flex items-center justify-center gap-1 transition-all ${
                 (minRating === rating.toString() || (rating === 0 && minRating === "")) 
                   ? 'border-primary bg-primary text-white shadow-sm' 
                   : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'
               }`}
             >
               {rating === 0 ? 'ANY' : <>{rating}<Star size={10} fill="currentColor" /></>}
             </button>
           ))}
        </div>
      </div>

      {/* Price Filter */}
      <div className="p-6">
        <div className="flex items-center gap-2 mb-6 font-bold text-slate-900 text-sm uppercase tracking-widest">
          <Filter size={16} className="text-primary" />
          Price Range
        </div>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex-grow relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">₹</span>
              <input 
                type="number" 
                placeholder="Min"
                className="w-full pl-6 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-100 focus:outline-none focus:border-primary text-xs font-bold"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
            <div className="w-2 h-px bg-slate-300"></div>
            <div className="flex-grow relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">₹</span>
              <input 
                type="number" 
                placeholder="Max"
                className="w-full pl-6 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-100 focus:outline-none focus:border-primary text-xs font-bold"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
          {(minPrice || maxPrice || selectedCategory || isAvailable || onSale || minRating) && (
            <button 
              onClick={() => {
                setMinPrice(""); 
                setMaxPrice("");
                setSelectedCategory("");
              setSearchQuery("");
                setIsAvailable(false);
                setOnSale(false);
                setMinRating("");
                setCurrentPage(1);
              }}
              className="w-full py-2 text-[10px] font-black text-primary hover:bg-primary/5 rounded-lg transition-all uppercase tracking-widest"
            >
              Clear All Filters
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="pt-6 md:pt-10 pb-16 bg-slate-50 min-h-screen">
      <Helmet>
        <title>Corporate Gift Catalog | Soham Gifting</title>
        <meta
          name="description"
          content="Browse curated corporate gift hampers, custom-branded drinkware, diaries, pen sets, and employee onboarding kits with pan-India delivery."
        />
        <link rel="canonical" href="https://sohamgifting.com/products" />
        <meta property="og:title" content="Corporate Gift Catalog | Soham Gifting" />
        <meta
          property="og:description"
          content="Explore custom-branded corporate gifts, onboarding kits, and bulk hampers."
        />
        <meta property="og:url" content="https://sohamgifting.com/products" />
      </Helmet>
      <div className="max-w-screen-2xl mx-auto w-full px-3 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-4">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <h1 className="text-3xl md:text-4xl font-bold text-[#14183a] mb-2 tracking-tight">
                Corporate Gift <span className="text-primary">Catalog</span>
              </h1>
              <p className="text-sm md:text-base text-slate-500 leading-relaxed font-light">
                Discover curated corporate gifts designed for impact and quality.
              </p>
            </motion.div>
          </div>
          <div className="mb-4 min-w-0 w-full">
            <CategoryChips
              categories={categories}
              loading={loading}
              selectedCategory={selectedCategory}
              onSelectCategory={(val) => {
                setSelectedCategory(val);
                setSearchQuery('');
                setCurrentPage(1);
              }}
            />
          </div>
          
          <div className="sticky top-14 sm:top-16 md:top-20 z-30 bg-white border-b border-slate-200 py-3 flex items-center gap-2">
            {/* Mobile Filter Toggle */}
            <button 
              ref={filterBtnRef}
              onClick={() => setIsMobileFilterOpen(true)}
              aria-label="Open Filters"
              className="lg:hidden w-full md:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-sm shadow-sm hover:border-primary/30 hover:bg-slate-50 transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none min-h-[44px]"
            >
              <Filter size={18} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ml-1 px-2 py-0.5 rounded-full bg-[#d81b5a] text-white text-xs font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Filter Drawer */}
        <AnimatePresence>
           {isMobileFilterOpen && (
             <>
               <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 exit={{ opacity: 0 }}
                 onClick={() => setIsMobileFilterOpen(false)}
                 className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] lg:hidden"
               />
                <motion.div 
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="fixed top-0 right-0 bottom-0 w-full sm:max-w-xs md:max-w-sm bg-white z-[160] lg:hidden shadow-2xl flex flex-col"
                >
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                     <h3 className="text-xl font-bold text-slate-900">Filters</h3>
                     <button onClick={() => setIsMobileFilterOpen(false)} className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400"><X size={20} /></button>
                  </div>
                  <div className="flex-grow overflow-y-auto">
                     {filterContentJsx}
                  </div>
                  <div className="p-6 border-t border-slate-100">
                     <button onClick={() => setIsMobileFilterOpen(false)} className="btn-primary w-full py-4 text-sm uppercase tracking-widest font-black">Show Results</button>
                  </div>
               </motion.div>
             </>
           )}
        </AnimatePresence>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Filters (Desktop) */}
          <aside className="hidden lg:block w-72 flex-shrink-0 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden lg:sticky lg:top-32">
               {filterContentJsx}
            </div>
          </aside>

          {/* Product Grid Area */}
          <main className="flex-grow">
            {/* Unified Toolbar */}
            <div className="flex flex-col md:flex-row justify-between items-center bg-white p-3 sm:pl-5 rounded-2xl border border-slate-200 shadow-sm mb-6 gap-3 relative z-40">
               <div className="flex items-center justify-between w-full md:w-auto gap-4">
                 <span className="text-slate-500 font-bold text-xs uppercase tracking-widest whitespace-nowrap">
                    {totalCount} Products
                 </span>
                 <div className="hidden md:block h-6 w-px bg-slate-200"></div>
                 <div className="flex gap-1.5">
                    <button 
                      onClick={() => setViewMode('grid')}
                      aria-label="Grid View"
                      className={`p-2 rounded-xl transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${viewMode === 'grid' ? 'bg-primary text-white shadow-sm' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}
                    >
                      <LayoutGrid size={16} />
                    </button>
                    <button 
                      onClick={() => setViewMode('list')}
                      aria-label="List View"
                      className={`p-2 rounded-xl transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${viewMode === 'list' ? 'bg-primary text-white shadow-sm' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}
                    >
                      <List size={16} />
                    </button>
                 </div>
               </div>
               
               <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto flex-grow justify-end max-w-2xl">
                  {/* Search Bar Moved Here */}
                  <div className="relative w-full sm:w-64 sm:max-w-xs group">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors">
                      <Search size={16} />
                    </div>
                    <input 
                      type="text" 
                      placeholder="Search gifts..."
                      aria-label="Search products"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-100 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-inner transition-all text-sm"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                        setShowSuggestions(true);
                      }}
                      onFocus={() => setShowSuggestions(true)}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
                      <VoiceSearch onSearch={(val) => {
                        setSearchQuery(val);
                        setCurrentPage(1);
                        setShowSuggestions(true);
                      }} />
                    </div>
                    
                    {/* Search Suggestions Dropdown */}
                    <AnimatePresence>
                      {showSuggestions && (searchQuery.length >= 2) && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute top-full right-0 mt-2 w-full sm:w-72 bg-white rounded-2xl shadow-2xl border border-slate-100 z-[100] overflow-hidden"
                        >
                          <div className="p-3 border-b border-slate-50 flex justify-between items-center">
                             <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Suggestions</span>
                             <button onClick={() => setShowSuggestions(false)}><X size={14} className="text-slate-300 hover:text-primary" /></button>
                          </div>
                          {isSearching ? (
                            <div className="p-8 text-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
                          ) : suggestions.length > 0 ? (
                            <div className="py-2">
                              {suggestions.map((item) => (
                                <Link 
                                  key={item.id} 
                                  to={`/products/${item.slug}`}
                                  className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50 transition-colors group"
                                  onClick={() => setShowSuggestions(false)}
                                >
                                   <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden flex-shrink-0">
                                      <img src={getImageUrl(item.image)} className="w-full h-full object-cover" alt="" />
                                   </div>
                                   <div className="flex-grow">
                                      <p className="text-xs font-bold text-slate-900 group-hover:text-primary transition-colors">{item.name}</p>
                                      <p className="text-[10px] text-slate-400">{parseFloat(item.price) <= 0 ? "Call for Price" : `₹${item.price}`} • {item.category_name || item.type}</p>
                                   </div>
                                </Link>
                              ))}
                              <button 
                                onClick={() => setShowSuggestions(false)}
                                className="w-full py-3 text-center text-[10px] font-black text-primary hover:bg-primary/5 transition-all uppercase tracking-widest border-t border-slate-50"
                              >
                                View All Results
                              </button>
                            </div>
                          ) : (
                            <div className="p-8 text-center text-xs text-slate-400 font-medium">No matches found for "{searchQuery}"</div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden sm:inline">Sort:</span>
                    <select 
                      value={sortBy}
                      aria-label="Sort products"
                      onChange={(e) => {
                        setSortBy(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 outline-none focus:bg-white focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none transition-all cursor-pointer shadow-inner w-full sm:w-auto"
                    >
                      <option value="-created_at">Newest First</option>
                      <option value="created_at">Oldest First</option>
                      <option value="price">Price: Low to High</option>
                      <option value="-price">Price: High to Low</option>
                      <option value="-popularity_score">Popularity</option>
                      <option value="-average_rating">Top Rated</option>
                      <option value="name">Name: A-Z</option>
                      <option value="-name">Name: Z-A</option>
                    </select>
                  </div>
               </div>
            </div>

            {loading ? (
                <div
                  key="loading"
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5"
                >
                   {[1,2,3,4,5,6,7,8,9,10,11,12].map(n => <ProductCardSkeleton key={n} />)}
                </div>
              ) : products.length > 0 ? (
                <div
                  key="content"
                  className={`${
                    viewMode === 'grid' 
                      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5' 
                      : 'flex flex-col gap-4 sm:gap-6'
                  }`}
                >
                  {products.slice(0, visibleCount).map((product, idx) => {
                    const regularPrice = parseFloat(product.price || 0);
                    const discPrice = parseFloat(product.discount_price || 0);
                    const activePrice = discPrice > 0 && discPrice < regularPrice ? discPrice : regularPrice;
                    const discountPct = discPrice > 0 && discPrice < regularPrice
                      ? Math.round(((regularPrice - discPrice) / regularPrice) * 100)
                      : 0;
                    const isWishlisted = wishlistIds.has(product.id);
                    return (
                    <Link 
                      key={product.id}
                      to={`/products/${product.slug}`}
                      className="group flex flex-col h-full"
                    >
                      <div
                        className={`bg-white rounded-2xl md:rounded-3xl border border-slate-100 hover:border-primary/20 transition-all duration-300 ease-out overflow-hidden shadow-sm hover:shadow-premium-hover hover:-translate-y-1 flex flex-col focus-within:ring-2 focus-within:ring-primary focus-within:outline-none ${viewMode === 'list' ? 'md:flex-row' : 'h-full'}`}
                      >
                        <div className={`relative overflow-hidden bg-white flex items-center justify-center ${viewMode === 'list' ? 'md:w-64 flex-shrink-0 p-4 aspect-square md:aspect-auto' : 'aspect-square p-4 sm:p-5'}`}>
                          <img 
                            src={getImageUrl(product.image) || `https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80`} 
                            className="w-full h-full object-contain transition-all duration-500 ease-in-out group-hover:scale-105"
                            alt={product.name}
                            width={600}
                            height={600}
                            loading={idx < 8 ? 'eager' : 'lazy'}
                            fetchPriority={idx < 8 ? 'high' : 'auto'}
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80';
                            }}
                          />
                          
                          {/* Badges */}
                          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10">
                            {product.badge_text && (
                              <div 
                                className="text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-widest shadow-sm text-white"
                                style={{ backgroundColor: product.badge_color || 'var(--color-primary)' }}
                              >
                                {product.badge_text}
                              </div>
                            )}
                            {discountPct > 0 && (
                              <div className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider bg-primary text-white shadow-sm">
                                {discountPct}% OFF
                              </div>
                            )}
                          </div>

                          {/* Top-right Actions: Wishlist & Quick View */}
                          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5 z-10">
                            {user && (
                              <button
                                type="button"
                                onClick={(e) => handleToggleWishlist(e, product)}
                                aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                                className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shadow-sm border transition-colors ${
                                  isWishlisted ? 'bg-primary text-white border-primary' : 'bg-white/95 text-secondary hover:text-primary border-slate-200'
                                }`}
                              >
                                <Heart size={14} className={isWishlisted ? 'fill-current' : ''} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setQuickViewProduct(product);
                              }}
                              aria-label={`Quick view ${product.name}`}
                              className="w-8 h-8 rounded-full bg-white/95 text-secondary hover:bg-secondary hover:text-white border border-slate-200 flex items-center justify-center shadow-sm transition-colors"
                            >
                              <Eye size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="p-3.5 sm:p-4 flex flex-col flex-grow">
                          <div className="flex justify-between items-start mb-1">
                            <p className="text-primary text-xs font-semibold truncate h-4">{product.category_name || '\u00A0'}</p>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-secondary mb-2 group-hover:text-primary transition-colors line-clamp-2 h-[2.5rem] leading-[1.25rem] overflow-hidden">
                            {product.name}
                          </h3>
                          
                          <div className="mt-auto pt-2.5 border-t border-slate-100">
                            <div className="flex items-center gap-1 mb-1.5 h-4">
                              {product.review_count > 0 && (
                                <>
                                  <div className="flex text-amber-400 gap-0.5">
                                    {[...Array(5)].map((_, i) => (
                                      <Star key={i} size={12} fill={i < Math.round(product.average_rating) ? "currentColor" : "none"} className={i < Math.round(product.average_rating) ? "text-amber-400" : "text-slate-200"} />
                                    ))}
                                  </div>
                                  <span className="text-[11px] font-semibold text-slate-500">({product.review_count})</span>
                                </>
                              )}
                            </div>
                            
                            <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
                              <p className="text-base sm:text-lg font-bold text-[#14183a] tracking-tight">
                                {activePrice <= 0 ? "Call for Price" : formatINR(activePrice, 0)}
                              </p>
                              {activePrice > 0 && (
                                <span className="text-xs font-medium text-slate-500">+ GST</span>
                              )}
                              {discountPct > 0 && (
                                <p className="text-[11px] text-slate-400 line-through">{formatINR(regularPrice, 0)}</p>
                              )}
                            </div>
                            <span className="mt-2.5 w-full min-h-[44px] rounded-xl border border-[#14183a] text-[#14183a] group-hover:border-[#d81b5a] group-hover:text-[#d81b5a] font-semibold text-sm flex items-center justify-center transition-colors">
                              Get quote
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                    );
                  })}
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-32 bg-white rounded-3xl border border-slate-100 shadow-sm"
                >
                   <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-200">
                      <Package size={40} />
                   </div>
                   <h3 className="text-xl font-bold text-slate-900 mb-2">No gifts found</h3>
                   <p className="text-slate-400 text-sm mb-8 max-w-xs mx-auto">Try adjusting your filters to find what you're looking for.</p>
                   <button 
                    onClick={() => {setSelectedCategory(""); setSearchQuery(""); setMinPrice(""); setMaxPrice("");}} 
                    className="btn-primary py-2.5 px-6 text-xs"
                   >
                     Clear Filters
                   </button>
                </motion.div>
              )}

            {/* Load More Pagination */}
            {!loading && products.length > 0 && hasMore && (
              <div className="mt-10 flex flex-col items-center gap-3">
                <p className="text-sm font-medium text-slate-600">
                  Showing {products.length} of {totalCount || products.length}
                </p>
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={loadNextPage}
                  className="min-h-[48px] px-8 py-3 rounded-xl bg-[#14183a] text-white font-semibold text-sm hover:bg-[#d81b5a] transition-colors disabled:opacity-60"
                >
                  {loadingMore ? 'Loading...' : 'Load more'}
                </button>
              </div>
            )}

          </main>
        </div>
      </div>

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view ${quickViewProduct.name}`}
          className="fixed inset-0 z-50 bg-secondary/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQuickViewProduct(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-100 grid grid-cols-1 sm:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-white p-6 flex items-center justify-center aspect-square border-b sm:border-b-0 sm:border-r border-slate-100">
              <img
                src={getImageUrl(quickViewProduct.image) || `https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=800&q=80`}
                alt={quickViewProduct.name}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {quickViewProduct.category_name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    aria-label="Close quick view"
                    className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                  >
                    <X size={18} />
                  </button>
                </div>
                <h3 className="text-xl font-bold text-secondary mb-3 leading-snug">
                  {quickViewProduct.name}
                </h3>
                <p className="text-2xl font-bold text-secondary mb-4">
                  {parseFloat(quickViewProduct.discount_price || quickViewProduct.price || 0) <= 0
                    ? 'Call for Price'
                    : `₹${parseFloat(quickViewProduct.discount_price || quickViewProduct.price).toLocaleString('en-IN')}`}
                </p>
              </div>
              <div className="flex flex-col gap-2.5 pt-4 border-t border-slate-100">
                {parseFloat(quickViewProduct.discount_price || quickViewProduct.price || 0) > 0 && !quickViewProduct.is_bulk_only && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickAdd(e, quickViewProduct)}
                    className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary-dark transition-colors flex items-center justify-center gap-2"
                  >
                    <ShoppingCart size={16} />
                    {addedId === quickViewProduct.id ? 'Added to Cart' : 'Add to Cart'}
                  </button>
                )}
                <Link
                  to={`/products/${quickViewProduct.slug}`}
                  onClick={() => setQuickViewProduct(null)}
                  className="w-full py-3 rounded-xl bg-secondary text-white font-bold text-sm hover:bg-secondary/90 transition-colors text-center"
                >
                  View Full Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
      <FilterSheet
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        returnFocusRef={filterBtnRef}
        initialSort={sortBy}
        initialMinPrice={minPrice}
        initialMaxPrice={maxPrice}
        onApply={({ sort, minPrice: minP, maxPrice: maxP }) => {
          setSortBy(sort);
          setMinPrice(minP);
          setMaxPrice(maxP);
          setCurrentPage(1);
        }}
        onClearAll={() => {
          setSortBy('');
          setMinPrice('');
          setMaxPrice('');
          setCurrentPage(1);
        }}
      />
    </div>
  );
};

export default ProductList;

