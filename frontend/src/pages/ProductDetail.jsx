import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ShieldCheck, Truck, ArrowLeft, Wand2, Star, ChevronRight, CheckCircle2, Share2, Heart, Package, Phone, MapPin, AlertCircle } from 'lucide-react';
import { fetchProductById, getImageUrl, fetchReviews, submitReview, updateReview, addToWishlist, removeFromWishlist, fetchWishlist } from '../api';
import api from '../api';
import CanvasCustomizer from '../components/CanvasCustomizer';
import CustomizerControls from '../components/CustomizerControls';
import StarRating from '../components/StarRating';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence, animate } from 'framer-motion';

// Animated Price Component for the "Rolling" effect
const AnimatedPrice = ({ value, prefix = "₹" }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValue = useRef(value);

  useEffect(() => {
    const controls = animate(prevValue.current, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (latest) => setDisplayValue(latest)
    });
    prevValue.current = value;
    return () => controls.stop();
  }, [value]);

  return (
    <span>
      {parseFloat(value) === 0 ? "Rs. Call" : `${prefix}${Math.round(displayValue).toLocaleString()}`}
    </span>
  );
};

const productDetailCache = new Map();

const ProductDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  // Review States
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [newReview, setNewReview] = useState({ rating: 5, comment: '', image: null });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [userReview, setUserReview] = useState(null);
  const [isEditingReview, setIsEditingReview] = useState(false);
  const [hasAlreadyReviewed, setHasAlreadyReviewed] = useState(false);

  // Wishlist States
  const [isInWishlist, setIsInWishlist] = useState(false);
  const [wishlistItemId, setWishlistItemId] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);

  // Customization State
  const [textEntries, setTextEntries] = useState(() => [{ id: Date.now(), text: '' }]);
  const [textColor, setTextColor] = useState('#000000');
  const [logoFiles, setLogoFiles] = useState([]);
  const [logoPreviews, setLogoPreviews] = useState([]); // Array of preview URLs
  const [mockupImage, setMockupImage] = useState(null);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [dynamicHeader, setDynamicHeader] = useState({ title: 'Popular Picks', subtitle: 'Other Trending Gifts' });
  const [warningMessage, setWarningMessage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState("");
  const [pincodeStatus, setPincodeStatus] = useState(null); // 'checking', 'success', 'error', null
  const [selectedVariant, setSelectedVariant] = useState(null);

  const handlePincodeCheck = async () => {
    if (pincode.length !== 6) {
      setPincodeStatus('error');
      return;
    }
    setPincodeStatus('checking');
    try {
      const res = await api.get(`orders/check-pincode/?pincode=${pincode}`);
      const serviceable = res.data.is_serviceable;
      setPincodeStatus(serviceable ? 'success' : 'not_serviceable');
    } catch (err) {
      console.error("Error checking pincode", err);
      setPincodeStatus('error');
    }
  };
  const [showBulkDetails, setShowBulkDetails] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const mainCtaRef = useRef(null);

  useEffect(() => {
    const el = mainCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product?.id]);
  const [activeImage] = useState(null);
  const [, setIsZoomed] = useState(false);

  // UX Flow States
  const [designInstructions, setDesignInstructions] = useState('');

  const loadReviews = useCallback(async (productId) => {
    if (!productId) return;
    setReviewsLoading(true);
    setUserReview(null);
    setIsEditingReview(false);
    try {
      const res = await fetchReviews({ product: productId });
      const reviewsData = res.data.results || res.data;
      setReviews(reviewsData);

      if (user) {
        const existingReview = reviewsData.find(r => r.user_name === user.username);
        if (existingReview) {
          setHasAlreadyReviewed(true);
          // Check if within 4 minute editing window
          const createdAt = new Date(existingReview.created_at);
          const now = new Date();
          const diffInMinutes = (now - createdAt) / (1000 * 60);

          if (diffInMinutes <= 4) {
            setUserReview(existingReview);
            setNewReview({ rating: existingReview.rating, comment: existingReview.comment, image: null });
          } else {
            // Review exists but window expired
            setUserReview(null);
          }
        } else {
          setHasAlreadyReviewed(false);
        }
      }
    } catch (err) {
      console.error("Error fetching reviews", err);
    } finally {
      setReviewsLoading(false);
    }
  }, [user]);

  const checkWishlist = useCallback(async (productId) => {
    if (!productId) return;
    try {
      const res = await fetchWishlist();
      const item = res.data.find(w => w.product === parseInt(productId));
      if (item) {
        setIsInWishlist(true);
        setWishlistItemId(item.id);
      } else {
        setIsInWishlist(false);
      }
    } catch (err) {
      console.error("Wishlist check error", err);
    }
  }, []);

  const loadProduct = useCallback(async () => {
    if (!slug) return;
    const cached = productDetailCache.get(slug);
    if (cached && Date.now() - cached.ts < 300000) {
      setProduct(cached.product);
      if (cached.product.variants?.length > 0) {
        setSelectedVariant(cached.product.variants[0]);
      }
      const shuffleList = (arr) => {
        const copy = [...(arr || [])];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };
      setRelatedProducts(shuffleList(cached.related));
      setTrendingProducts(shuffleList(cached.trending));
      setLoading(false);
      loadReviews(cached.product.id);
      if (user) checkWishlist(cached.product.id);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchProductById(slug);
      const productData = res.data;
      setProduct(productData);

      if (productData.variants && productData.variants.length > 0) {
        setSelectedVariant(productData.variants[0]);
      }

      setLoading(false);

      // Fetch Related Products (try related endpoint first)
      let relatedRes = await api.get(`/products/${productData.slug}/related/`);
      let relatedData = relatedRes.data.results || relatedRes.data;
      
      // If no related products in same category, try searching by first word of name
      if (relatedData.length === 0) {
        const firstWord = productData.name.split(' ')[0];
        relatedRes = await api.get('/products/', { params: { search: firstWord } });
        relatedData = relatedRes.data.results || relatedRes.data;
      }

      // Fetch Reviews & Wishlist in parallel
      loadReviews(productData.id);
      if (user) {
        checkWishlist(productData.id);
      }

      // Fetch Related & Trending in background without blocking main product render
      if (relatedData.length <= 1) {
        relatedRes = await api.get('/products/', { params: { is_trending: 'true' } });
        relatedData = relatedRes.data.results || relatedRes.data;
      }

      const shuffleList = (arr) => {
        const copy = [...(arr || [])];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };

      const filteredRelated = shuffleList(relatedData.filter((p) => p.id !== productData.id));
      const pickedRelated = filteredRelated.slice(0, 4);
      const relatedIds = new Set(pickedRelated.map((p) => p.id));

      // Fetch distinct trending/catalog products for "Customers Loved / Handpicked For You"
      let trendingPool = [];
      try {
        const trendingRes = await api.get('/products/', { params: { is_trending: 'true' } });
        trendingPool = trendingRes.data.results || trendingRes.data || [];
      } catch {
        trendingPool = [];
      }
      let distinctTrending = shuffleList(
        trendingPool.filter((p) => p.id !== productData.id && !relatedIds.has(p.id))
      );
      if (distinctTrending.length < 4) {
        const fallbackPool = filteredRelated.filter((p) => !relatedIds.has(p.id));
        distinctTrending = [...distinctTrending, ...fallbackPool];
      }
      const pickedTrending = distinctTrending.slice(0, 8);

      setRelatedProducts(pickedRelated);
      setTrendingProducts(pickedTrending);
      productDetailCache.set(slug, {
        product: productData,
        related: pickedRelated,
        trending: pickedTrending,
        ts: Date.now(),
      });

      // Set random header for variety
      const titles = ['Popular Picks', 'Top Rated Gifts', 'Customers Loved', 'Trending Now'];
      const subtitles = ['Other Trending Gifts', 'Handpicked For You', 'Most Wanted Items', 'Gift Ideas For You'];
      setDynamicHeader({
        title: titles[Math.floor(Math.random() * titles.length)],
        subtitle: subtitles[Math.floor(Math.random() * subtitles.length)]
      });

    } catch (error) {
      console.error("Error loading product:", error);
    } finally {
      setLoading(false);
    }
  }, [slug, user, loadReviews, checkWishlist]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadProduct();
    window.scrollTo(0, 0);

    // Check for setup mode in URL
    const params = new URLSearchParams(window.location.search);
    if (params.get('setup') === 'true') {
      setIsCustomizing(true);
      // Populate textEntries to match max possible zones (usually 7) to show all placeholders
      setTextEntries(Array.from({ length: 7 }, (_, i) => ({ id: Date.now() + i, text: '' })));
    }
  }, [loadProduct]);

  // Update SEO Metadata
  useEffect(() => {
    if (product) {
      document.title = product.meta_title || `${product.name} | Soham Gift`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', product.meta_description || product.description.substring(0, 160));
      }
    }
  }, [product]);

  const handleToggleWishlist = async () => {
    if (!user) {
      navigate('/login?redirect=' + window.location.pathname);
      return;
    }

    try {
      if (isInWishlist) {
        await removeFromWishlist(wishlistItemId);
        setIsInWishlist(false);
        setWishlistItemId(null);
      } else {
        const res = await addToWishlist(product.id);
        setIsInWishlist(true);
        setWishlistItemId(res.data.id);
      }
    } catch (err) {
      console.error("Wishlist toggle error", err);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    if (!user) {
      navigate('/login?redirect=' + window.location.pathname);
      return;
    }

    if (!newReview.comment.trim()) {
      setReviewError("Please enter a comment for your review.");
      setSubmittingReview(false);
      return;
    }

    const formData = new FormData();
    formData.append('product', product.id);
    formData.append('rating', newReview.rating);
    formData.append('comment', newReview.comment);
    if (newReview.image) formData.append('image', newReview.image);

    try {
      if (isEditingReview && userReview) {
        await updateReview(userReview.id, formData);
        setToastMessage("Review updated successfully!");
      } else {
        await submitReview(formData);
        setToastMessage("Review posted successfully!");
      }

      setNewReview({ rating: 5, comment: '', image: null });
      setShowReviewForm(false);
      setIsEditingReview(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);

      // Reload reviews and product
      loadReviews(product.id);
      const prodRes = await fetchProductById(slug);
      setProduct(prodRes.data);
    } catch (err) {
      console.error("Review submit error", err);
      // Handle Django Rest Framework validation errors (400)
      const errorData = err.response?.data;
      let errorMessage = "Failed to submit review.";

      if (errorData) {
        if (typeof errorData === 'string') errorMessage = errorData;
        else if (errorData.detail) errorMessage = errorData.detail;
        else if (errorData.non_field_errors) errorMessage = errorData.non_field_errors[0];
        else {
          // Join all field errors
          errorMessage = Object.entries(errorData)
            .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
            .join('\n');
        }
      }
      setReviewError(errorMessage);
    } finally {
      setSubmittingReview(false);
    }
  };

  const customizationConfig = useMemo(() => {
    if (!product?.customization_zones?.length) return null;
    return {
      baseImage: getImageUrl(selectedVariant ? selectedVariant.image : product.image, true),
      zones: product.customization_zones
    };
  }, [product, selectedVariant]);


  const bulkPricing = useMemo(() => {
    if (!product) return { unitPrice: 0, total: 0, savings: 0, discount: 0 };
    const basePrice = parseFloat(product.discount_price) || parseFloat(product.price) || 0;
    let discount = 0;
    if (quantity >= 500) discount = 0.15;
    else if (quantity >= 250) discount = 0.10;
    else if (quantity >= 100) discount = 0.05;

    const unitPrice = basePrice * (1 - discount);
    const total = unitPrice * quantity;
    const savings = (basePrice * quantity) - total;

    return { unitPrice, total, savings, discount: Math.round(discount * 100) };
  }, [product, quantity]);

  const [showToast, setShowToast] = useState(false);

  const handleAddToCart = async () => {
    if (quantity > 10) {
      const productUrl = `${window.location.origin}/products/${product.slug}`;
      const customTexts = textEntries.map((t) => t.text?.trim()).filter(Boolean).join(', ');
      const parts = [
        `Hi Soham Gifting, I'd like a bulk quote for "${product.name}" (Quantity: ${quantity} pcs).`,
        customTexts ? `Custom text: ${customTexts}` : null,
        designInstructions?.trim() ? `Instructions: ${designInstructions.trim()}` : null,
        logoFiles?.length > 0 ? `Logo: Uploaded (${logoFiles.length} file${logoFiles.length > 1 ? 's' : ''} — will share here)` : null,
        `Product link: ${productUrl}`,
      ].filter(Boolean);
      window.open(`https://wa.me/918169975287?text=${encodeURIComponent(parts.join('\n'))}`, '_blank', 'noopener,noreferrer');
      return;
    }
    if (bulkPricing.unitPrice <= 0) {
      setToastMessage('Call for Price: Please call +91 81699 75287 to order this product.');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 5000);
      return;
    }
    let imageFile = null;
    if (mockupImage) {
      try {
        const response = await fetch(mockupImage);
        if (!response.ok) throw new Error('Failed to fetch mockup');
        const blob = await response.blob();
        imageFile = new File([blob], `custom-${product.name}.png`, { type: 'image/png' });
      } catch (err) {
        console.error('Failed to create custom image:', err);
      }
    }

    const customizationData = {
      texts: textEntries,
      color: textColor,
      instructions: designInstructions,
      timestamp: new Date().toISOString()
    };

    addToCart(product.id, quantity, textEntries[0]?.text || '', imageFile, customizationData, logoFiles);

    // Show Premium Toast
    setToastMessage(`Added ${product.name} to collection`);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const [toastMessage, setToastMessage] = useState("");

  const handleShare = async () => {
    const shareData = {
      title: product.name,
      text: `Check out this amazing gift: ${product.name}`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setToastMessage("Link copied to clipboard!");
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (err) {
      console.error("Share failed", err);
    }
  };

  const handleWhatsAppBulkOrder = () => {
    const message = `Hi, I am interested in placing a bulk order for: *${product.name}*.%0A%0A*Link:* ${window.location.href}%0A*Quantity Needed:* ${quantity}%0A%0APlease share the best pricing!`;
    const whatsappUrl = `https://wa.me/918657631208?text=${message}`;
    window.open(whatsappUrl, '_blank');
  };

  if (loading) {
    return (
      <div className="pt-40 pb-40 text-center bg-slate-50 min-h-screen flex flex-col items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-6"></div>
        <h2 className="text-2xl font-bold text-slate-900 animate-pulse">Preparing Your Premium Gift...</h2>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="pt-40 pb-40 text-center bg-slate-50 min-h-screen flex flex-col items-center justify-center">
        <Package className="mx-auto text-slate-300 mb-6" size={64} />
        <h2 className="text-3xl font-bold text-slate-900 mb-4">Gift Not Found</h2>
        <Link to="/products" className="btn-primary">Back to Catalog</Link>
      </div>
    );
  }

  const canonicalUrl = `https://sohamgifting.com/products/${product.slug}`;
  const productImage = getImageUrl(product.image) || 'https://sohamgifting.com/logo.png';
  const productDescription =
    (product.description && product.description.replace(/\s+/g, ' ').trim().slice(0, 155)) ||
    `Order ${product.name} with custom corporate branding and pan-India delivery from Soham Gifting.`;
  const offerPrice = parseFloat(product.discount_price || product.price) || 0;

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: productImage,
    description: productDescription,
    brand: {
      '@type': 'Brand',
      name: 'Soham Gifting',
    },
    ...(offerPrice > 0 && {
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'INR',
        price: offerPrice,
        availability: 'https://schema.org/InStock',
      },
    }),
    ...(parseFloat(product.average_rating) > 0 &&
      parseInt(product.review_count, 10) > 0 && {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: parseFloat(product.average_rating).toFixed(1),
          reviewCount: parseInt(product.review_count, 10),
        },
      }),
  };

  return (
    <>
      <Helmet>
        <title>{`${product.name} | Soham Gifting`}</title>
        <meta name="description" content={productDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={`${product.name} | Soham Gifting`} />
        <meta property="og:description" content={productDescription} />
        <meta property="og:image" content={productImage} />
        <meta property="og:url" content={canonicalUrl} />
        <script type="application/ld+json">{JSON.stringify(productSchema)}</script>
      </Helmet>
      <div className="pt-6 md:pt-10 pb-24 lg:pb-12 bg-slate-50 min-h-screen">
        <div className="container-product px-3 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-2 sm:gap-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4 sm:mb-6 overflow-x-auto whitespace-nowrap no-scrollbar">
            <Link to="/" className="hover:text-primary transition-colors">Home</Link>
            <ChevronRight size={12} />
            <Link to="/products" className="hover:text-primary transition-colors">Catalog</Link>
            <ChevronRight size={12} />
            <Link to={`/products?category=${product.category}`} className="hover:text-primary transition-colors">{product.category_name}</Link>
            <ChevronRight size={12} />
            <span className="text-slate-900 truncate">{product.name}</span>
          </nav>

          <div className="grid lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] gap-6 lg:gap-12 items-start">
            {/* Visual Area */}
            <div className={isCustomizing ? "sticky top-16 z-30 lg:top-24 min-w-0 bg-slate-50 pb-2 lg:pb-0" : "lg:sticky lg:top-24 min-w-0"}>
              <motion.div
                layout
                className="glass-card overflow-hidden relative border-slate-200/50 bg-white min-h-[260px] sm:min-h-[360px] lg:min-h-[480px] flex items-center justify-center rounded-2xl sm:rounded-3xl"
              >
                {isCustomizing && customizationConfig ? (
                  <CanvasCustomizer
                    productConfig={customizationConfig}
                    textEntries={textEntries}
                    textColor={textColor}
                    logoPreviews={logoPreviews}
                    onImageExport={setMockupImage}
                    onWarning={setWarningMessage}
                  />
                ) : activeVideo ? (
                  <div className="w-full h-full max-h-[450px] p-4 flex items-center justify-center">
                    {activeVideo.includes('youtube.com') || activeVideo.includes('youtu.be') ? (
                      <iframe
                        src={activeVideo.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
                        title={`${product.name} video`}
                        className="w-full aspect-video max-h-[420px] rounded-xl border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        key={activeVideo}
                        src={activeVideo}
                        controls
                        autoPlay
                        playsInline
                        className="w-full max-h-[420px] rounded-xl object-contain bg-black/5"
                      />
                    )}
                  </div>
                ) : (
                  <motion.img
                    key="static-image"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    onClick={() => setIsZoomed(true)}
                    src={getImageUrl(activeImage || (selectedVariant?.image ? selectedVariant.image : product.image)) || "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=1000"}
                    className="w-full h-full max-h-[450px] object-contain p-8 transition-transform duration-700 hover:scale-105 cursor-zoom-in"
                    alt={product.name}
                  />
                )}

                {/* Status Badges */}
                <div className="absolute top-3 left-3 sm:top-6 sm:left-6 flex flex-col gap-2">
                  {product.is_bulk_only && (
                    <span className="bg-slate-900 text-white text-[9px] sm:text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest shadow-xl">Bulk Exclusive</span>
                  )}
                  {customizationConfig && (
                    <span className="bg-primary/10 backdrop-blur-md text-primary text-[9px] sm:text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest border border-primary/20 shadow-sm">Customizable</span>
                  )}
                </div>

                {/* Floating Actions */}
                <div className="absolute top-3 right-3 sm:top-6 sm:right-6 flex flex-col gap-2">
                  <button
                    onClick={handleToggleWishlist}
                    aria-label="Toggle wishlist"
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border flex items-center justify-center transition-all shadow-sm ${isInWishlist
                      ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-primary hover:border-primary/30'
                      }`}
                  >
                    <Heart size={18} fill={isInWishlist ? "currentColor" : "none"} />
                  </button>
                  <button
                    onClick={handleShare}
                    aria-label="Share product"
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-primary hover:border-primary/20 transition-all shadow-sm"
                  >
                    <Share2 size={18} />
                  </button>
                </div>
              </motion.div>

              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}

              {customizationConfig && !isCustomizing && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsCustomizing(true)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline py-2 px-3 rounded-lg min-h-[44px]"
                  >
                    <Wand2 size={16} /> Visualize Your Logo
                  </button>
                </div>
              )}

              {/* Desktop-only Suggestions Teaser below image */}
              {relatedProducts.length > 0 && (
                <div className="hidden lg:block mt-10">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">Curated Suggestions</span>
                    <button
                      onClick={() => document.getElementById('related-products-section')?.scrollIntoView({ behavior: 'smooth' })}
                      className="text-xs font-bold text-primary hover:underline uppercase tracking-widest"
                    >
                      View All
                    </button>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                    {relatedProducts.slice(0, 4).map((rel) => (
                      <Link
                        key={rel.id}
                        to={`/products/${rel.slug}`}
                        className="group relative flex-shrink-0 w-44 h-44 rounded-[2rem] overflow-hidden border border-slate-200 bg-white hover:border-primary/30 transition-all shadow-sm flex items-center justify-center p-2"
                      >
                        <img
                          src={getImageUrl(rel.image)}
                          className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                          alt={rel.name}
                        />
                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/40 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100 rounded-[2rem]">
                          <span className="text-[8px] font-black text-white uppercase tracking-tighter">View</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Details Section */}
            <div className="flex flex-col">
              <AnimatePresence mode="wait">
                {isCustomizing && customizationConfig ? (
                  <motion.div
                    key="custom-controls"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-8"
                  >
                    <div>
                      <div className="flex justify-end items-center mb-6">
                        <button
                          onClick={() => setIsCustomizing(false)}
                          className="text-slate-400 hover:text-red-500 font-bold text-xs uppercase tracking-widest flex items-center gap-2"
                        >
                          <ArrowLeft size={14} /> Back
                        </button>
                      </div>
                      <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
                        Customize Your Design
                      </h2>
                      <p className="text-gray-600 mt-1 text-sm font-normal">
                        Upload your logos, add text, and finalize your corporate gift.
                      </p>
                    </div>

                    <div className="bg-white p-6 rounded-[2rem] border border-slate-200/50 shadow-premium">
                      <CustomizerControls
                        textEntries={textEntries}
                        setTextEntries={setTextEntries}
                        textColor={textColor}
                        setTextColor={setTextColor}
                        logoFiles={logoFiles}
                        setLogoFiles={setLogoFiles}
                        setLogoPreviews={setLogoPreviews}
                        designInstructions={designInstructions}
                        setDesignInstructions={setDesignInstructions}
                        maxZones={customizationConfig.zones.length}
                        onReset={() => {
                          setTextEntries([{ id: Date.now(), text: '' }]);
                          setTextColor('#000000');
                          setLogoFiles([]);
                          setLogoPreviews([]);
                          setDesignInstructions('');
                          setWarningMessage('');
                        }}
                        warningMessage={warningMessage}
                      />
                    </div>

                    <button
                      id="add-to-cart-btn"
                      onClick={handleAddToCart}
                      className="hidden"
                    >
                      Save & Add to Cart
                    </button>
                    <p className="text-center text-gray-600 text-xs font-medium flex items-center justify-center gap-2 mt-4">
                      <ShieldCheck size={14} /> Your customization details will be verified by our designers.
                    </p>
                  </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                ) : (
                  <motion.div
                    key="product-details"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="space-y-6"
                  >
                    {/* Basic Info */}
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <span className="text-primary font-semibold text-sm">{product.category_name}</span>
                        {product.review_count > 0 ? (
                          <>
                            <StarRating rating={parseFloat(product.average_rating)} />
                            <span className="text-slate-600 text-sm font-medium">({product.review_count} Reviews)</span>
                          </>
                        ) : (
                          <span className="text-slate-500 text-sm font-medium">No reviews yet</span>
                        )}
                      </div>
                      <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mb-4 leading-tight tracking-tight">{product.name}</h1>

                      {/* Pricing */}
                      <div className="flex flex-col gap-1 mb-6">
                        <div className="flex items-center gap-4 mb-4">
                          {parseFloat(product.discount_price) > 0 && parseFloat(product.discount_price) < parseFloat(product.price) && (
                            <span className="text-slate-400 line-through font-medium mr-2">₹{product.price}</span>
                          )}
                          <span className="text-4xl sm:text-5xl font-bold text-slate-900 tracking-tighter">
                            {bulkPricing.unitPrice <= 0 ? 'Call for Price' : <AnimatedPrice value={bulkPricing.unitPrice} />}
                          </span>
                          {bulkPricing.unitPrice > 0 && (
                            <span className="text-sm font-semibold text-slate-600">+ GST</span>
                          )}
                          {bulkPricing.discount > 0 && (
                            <span className="text-green-600 font-bold text-sm bg-green-50 px-2 py-1 rounded-lg">-{bulkPricing.discount}% Bulk Discount</span>
                          )}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>

                      {/* Bulk Quantity Tiers (1-49, 50-99, 100-499, 500+) */}
                      {bulkPricing.unitPrice > 0 && (
                        <div className="mb-6 rounded-2xl border border-stone-200 bg-white overflow-hidden">
                          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                            <span className="text-sm font-semibold text-zinc-900">Bulk quantity tiers</span>
                            <span className="text-xs text-zinc-500">Select quantity for WhatsApp quote</span>
                          </div>
                          <div className="grid grid-cols-4 divide-x divide-stone-200 text-center">
                            {[
                              { label: '1–49', min: 1, max: 49 },
                              { label: '50–99', min: 50, max: 99 },
                              { label: '100–499', min: 100, max: 499 },
                              { label: '500+', min: 500, max: Infinity },
                            ].map((tier) => {
                              const isActive = quantity >= tier.min && quantity <= tier.max;
                              return (
                                <button
                                  key={tier.label}
                                  type="button"
                                  onClick={() => setQuantity(tier.min)}
                                  className={`p-3 transition-colors text-center ${
                                    isActive ? 'bg-primary/10 ring-1 ring-inset ring-primary' : 'hover:bg-stone-50'
                                  }`}
                                >
                                  <div className={`text-xs font-medium ${isActive ? 'text-primary font-semibold' : 'text-zinc-600'}`}>
                                    {tier.label} pcs
                                  </div>
                                  <div className="text-xs font-medium text-zinc-500 mt-0.5">Get quote</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Color Variant Selection */}
                      {product.variants && product.variants.length > 0 && (
                        <div className="mb-8">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-4">
                            Available Colors
                          </label>
                          <div className="flex flex-wrap gap-4">
                            {product.variants.map((variant) => (
                              <button
                                key={variant.id}
                                onClick={() => setSelectedVariant(variant)}
                                className={`group relative flex flex-col items-center gap-2 transition-all ${selectedVariant?.id === variant.id ? 'scale-110' : 'opacity-60 hover:opacity-100'
                                  }`}
                              >
                                <div
                                  className={`w-10 h-10 rounded-full border-2 p-0.5 transition-all ${selectedVariant?.id === variant.id ? 'border-primary shadow-lg shadow-primary/20' : 'border-transparent'
                                    }`}
                                >
                                  <div
                                    className="w-full h-full rounded-full border border-slate-200"
                                    style={{
                                      backgroundColor: {
                                        'golden': '#FFD700',
                                        'metallic golden': '#FFD700',
                                        'silver': '#C0C0C0',
                                        'tan': '#D2B48C',
                                        'crock': '#C2B280',
                                        'wooden': '#8B4513'
                                      }[variant.color_name.toLowerCase()] || variant.color_name.toLowerCase(),
                                      backgroundImage: (variant.color_name.toLowerCase() === 'wooden' || variant.color_name.toLowerCase() === 'crock')
                                        ? 'url(https://www.transparenttextures.com/patterns/wood-pattern.png)'
                                        : 'none'
                                    }}
                                  ></div>
                                </div>
                                <span className={`text-[9px] font-bold uppercase tracking-widest ${selectedVariant?.id === variant.id ? 'text-primary' : 'text-slate-400'
                                  }`}>
                                  {variant.color_name}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Description Moved Below for better Mobile Hierarchy */}
                      <div className="hidden lg:block">
                        <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      {/* Quantity Selector & Bulk Info */}
                      <div className="pt-4 space-y-4">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                              Select Quantity
                              <div className="relative">
                                <button
                                  onClick={() => setShowBulkDetails(!showBulkDetails)}
                                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${showBulkDetails ? 'bg-primary text-white shadow-lg' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                    }`}
                                >
                                  <span className="text-[10px] font-black italic">i</span>
                                </button>

                                {/* Popover */}
                                <AnimatePresence>
                                  {showBulkDetails && (
                                    <motion.div
                                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                      className="absolute top-full left-0 mt-3 w-64 p-5 bg-slate-900 text-white rounded-[2rem] shadow-3xl z-50 origin-top-left"
                                    >
                                      <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
                                        <h4 className="text-[10px] font-black uppercase tracking-widest">Bulk Pricing Tiers</h4>
                                        <button onClick={() => setShowBulkDetails(false)} className="text-white/40 hover:text-white">✕</button>
                                      </div>
                                      <div className="space-y-3">
                                        {[
                                          { range: '1-99 Units', disc: 'Base Price', active: quantity < 100 },
                                          { range: '100+ Units', disc: '5% Discount', active: quantity >= 100 && quantity < 250 },
                                          { range: '250+ Units', disc: '10% Discount', active: quantity >= 250 && quantity < 500 },
                                          { range: '500+ Units', disc: '15% Discount', active: quantity >= 500 },
                                        ].map((tier, i) => (
                                          <div key={i} className={`flex justify-between items-center p-2 rounded-xl transition-colors ${tier.active ? 'bg-primary/20 border border-primary/30' : 'bg-white/5'}`}>
                                            <span className={`text-[10px] font-bold ${tier.active ? 'text-white' : 'text-slate-400'}`}>{tier.range}</span>
                                            <span className={`text-[10px] font-black ${tier.active ? 'text-primary' : 'text-white'}`}>{tier.disc}</span>
                                          </div>
                                        ))}
                                      </div>
                                      <div className="absolute bottom-full left-2 border-8 border-transparent border-b-slate-900"></div>
                                    </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                                  )}
                                </AnimatePresence>
                              </div>
                            </label>
                            <button
                              onClick={() => setShowBulkDetails(!showBulkDetails)}
                              className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline"
                            >
                              {showBulkDetails ? 'Hide Details' : 'View Bulk Tiers'}
                            </button>
                          </div>

                          <div className="flex items-center gap-6">
                            <div className="flex items-center p-1 bg-white border border-slate-200 rounded-2xl shadow-sm">
                              <button
                                onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                                className="w-12 h-12 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all"
                              >
                                <span className="text-2xl font-light">−</span>
                              </button>
                              <input
                                type="number"
                                value={quantity}
                                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                                className="w-20 text-center font-bold text-xl text-slate-900 bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                onClick={() => setQuantity(prev => prev + 1)}
                                className="w-12 h-12 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all"
                              >
                                <span className="text-2xl font-light">+</span>
                              </button>
                            </div>
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-slate-800">Bulk ordering</span>
                                {quantity >= 100 && (
                                  <span className="text-[8px] font-black bg-green-500 text-white px-1.5 py-0.5 rounded uppercase">Level {quantity >= 500 ? 3 : quantity >= 250 ? 2 : 1} Savings</span>
                                )}
                              </div>
                              <span className="text-xs text-slate-400">Up to 1,000 units</span>
                            </div>
                          </div>
                        </div>

                        {/* 3-Tier Quote-First CTA Hierarchy */}
                        <div ref={mainCtaRef} className="space-y-3 mt-4">
                          {customizationConfig && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomizing(true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-6 bg-primary text-white rounded-xl font-semibold text-base shadow-sm hover:bg-primary-dark transition-colors"
                            >
                              Personalise with your logo
                            </button>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Link
                              to={`/bulk-orders?product=${encodeURIComponent(product.name)}&qty=${quantity}`}
                              className="h-12 flex items-center justify-center gap-2 px-4 border-[1.5px] border-gray-400 text-gray-800 bg-white rounded-xl font-semibold text-sm hover:border-[#14183a] hover:bg-slate-50 transition-colors"
                            >
                              Get a bulk quote
                            </Link>
                            <button
                              type="button"
                              onClick={handleWhatsAppBulkOrder}
                              className="h-12 flex items-center justify-center gap-2 px-4 border-[1.5px] border-gray-400 text-gray-800 bg-white rounded-xl font-semibold text-sm hover:border-[#25D366] hover:text-[#128C7E] transition-colors"
                            >
                              <Phone size={16} />
                              WhatsApp quote
                            </button>
                          </div>
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="lg:hidden">
                      <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    {/* Highlights Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-white p-6 rounded-3xl border border-slate-100 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-primary shadow-sm">
                          <Truck size={24} />
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-medium">Delivery</p>
                          <p className="text-sm font-semibold text-slate-900">Ships from Mumbai, 7-10 days after logo approval.</p>
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                      <div className="bg-white p-6 rounded-3xl border border-slate-100 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-primary shadow-sm">
                          <ShieldCheck size={24} />
                        </div>
                        <div>
                          <p className="text-xs text-gray-600 font-bold uppercase tracking-widest">Warranty</p>
                          <p className="text-sm font-bold text-slate-900">12 Months</p>
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Pincode Checker */}
                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                      <div className="flex items-center gap-2 mb-4">
                        <MapPin size={16} className="text-primary" />
                        <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Check Delivery Availability</span>
                      </div>
                      <div className="flex h-12 rounded-xl overflow-hidden border border-gray-300 bg-white focus-within:border-primary">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="Enter 6-digit pincode"
                          className="flex-1 min-w-0 px-4 bg-transparent focus:outline-none text-base font-medium text-slate-900 placeholder:text-slate-400"
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                        />
                        <button
                          onClick={handlePincodeCheck}
                          disabled={pincodeStatus === 'checking'}
                          className="bg-[#14183a] text-white px-5 h-full text-sm font-semibold hover:bg-primary transition-colors disabled:bg-slate-400 shrink-0"
                        >
                          {pincodeStatus === 'checking' ? 'Checking...' : 'Check'}
                        </button>
                      </div>

                      <AnimatePresence mode="wait">
                        {pincodeStatus === 'success' && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 mt-4 text-green-600 font-bold text-xs"
                          >
                            <CheckCircle2 size={14} /> Delivery available in your area
                          </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                        )}
                        {pincodeStatus === 'not_serviceable' && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 mt-4 text-red-500 font-bold text-xs"
                          >
                            <AlertCircle size={14} /> Sorry, we do not deliver to this area currently.
                          </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                        )}
                        {pincodeStatus === 'error' && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 mt-4 text-orange-500 font-bold text-xs"
                          >
                            <AlertCircle size={14} /> Please enter a valid 6-digit pincode.
                          </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Stock Badge & Specs Table */}
                    <div className="space-y-4">
                      <div>
                        {product.stock > 0 ? (
                          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-green-50 text-green-800 border border-green-200 text-sm font-semibold">
                            <CheckCircle2 size={16} className="text-green-600" /> In stock, ships from Mumbai
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-sm font-semibold">
                            Currently out of stock
                          </span>
                        )}
                      </div>

                      {[
                        ['Capacity', product.capacity],
                        ['Material', product.material],
                        ['Insulation duration', product.insulation],
                        ['Size', product.dimensions],
                        ['Print method', product.print_method],
                        ['Branding area', product.branding_area],
                        ['Minimum order quantity', product.moq ? `${product.moq} pcs` : null],
                      ].filter(([, val]) => Boolean(val)).length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-900">
                            Product specifications
                          </div>
                          <dl className="divide-y divide-slate-100 text-sm">
                            {[
                              ['Capacity', product.capacity],
                              ['Material', product.material],
                              ['Insulation duration', product.insulation],
                              ['Size', product.dimensions],
                              ['Print method', product.print_method],
                              ['Branding area', product.branding_area],
                              ['Minimum order quantity', product.moq ? `${product.moq} pcs` : null],
                            ]
                              .filter(([, val]) => Boolean(val))
                              .map(([label, val]) => (
                                <div key={label} className="grid grid-cols-2 px-4 py-2.5 gap-2">
                                  <dt className="text-slate-600 font-medium">{label}</dt>
                                  <dd className="text-slate-900 font-semibold text-right">{val}</dd>
                                </div>
                              ))}
                          </dl>
                        </div>
                      )}
                    </div>

                    {/* Sample order text link */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => { setQuantity(1); addToCart(product.id, 1); }}
                        disabled={product.stock <= 0}
                        className="text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-dark transition-colors disabled:opacity-50"
                      >
                        Order 1 sample
                      </button>
                    </div>

                    {/* Key Features List */}
                    {(product.key_features && product.key_features.length > 0) ? (
                      <div className="pt-8 border-t border-slate-200">
                        <h4 className="text-base font-black text-slate-900 mb-6 uppercase tracking-widest">Key Features</h4>
                        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
                          {product.key_features.map((feat, idx) => (
                            <motion.div
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.1 }}
                              key={idx}
                              className="flex items-start gap-3 text-sm text-slate-600 font-medium"
                            >
                              <div className="mt-1 w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                                <CheckCircle2 size={12} />
                              </div>
                              <span>{feat}</span>
                            </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                          ))}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="pt-6 border-t border-slate-200">
                        <h4 className="text-base font-bold text-slate-900 mb-4">Why Choose This Gift?</h4>
                        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
                          {[
                            'Premium Quality Materials',
                            'Eco-friendly Packaging',
                            'Corporate Branding Ready',
                            'Individually Quality Checked',
                            'Doorstep Delivery in Maharashtra',
                            'Dedicated Account Support'
                          ].map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-3 text-sm text-slate-600 font-medium">
                              <div className="w-5 h-5 rounded-full bg-green-500/10 flex items-center justify-center text-green-500">
                                <CheckCircle2 size={12} />
                              </div>
                              {feat}
                            </div>
                          ))}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    )}

                    {/* Specifications Table */}
                    {product.specifications && Object.keys(product.specifications).length > 0 && (
                      <div className="pt-8 mt-4">
                        <h4 className="text-base font-black text-slate-900 mb-6 uppercase tracking-widest">Technical Specifications</h4>
                        <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
                          <table className="w-full text-sm">
                            <tbody>
                              {Object.entries(product.specifications).map(([key, value], idx) => (
                                <tr key={key} className={idx % 2 === 0 ? 'bg-slate-50/50' : 'bg-white'}>
                                  <td className="px-6 py-4 font-bold text-slate-400 uppercase text-[10px] tracking-wider w-1/3">{key}</td>
                                  <td className="px-6 py-4 text-slate-900 font-medium">{value}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Trending Products (Bottom Section) */}
          {!isCustomizing && trendingProducts.length > 0 && (
            <div id="related-products-section" className="mt-12">
              <div className="flex justify-between items-end mb-6 gap-4">
                <div>
                  <span className="text-primary font-black uppercase tracking-[0.3em] text-xs mb-2 inline-block">{dynamicHeader.title}</span>
                  <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">{dynamicHeader.subtitle.split(' ').slice(0, -1).join(' ')} <span className="text-primary italic">{dynamicHeader.subtitle.split(' ').slice(-1)}</span></h2>
                </div>
                <Link to="/products" className="btn-secondary py-2.5 px-4 text-xs sm:text-sm shrink-0">View Full Catalog</Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {trendingProducts.map((rel) => (
                  <Link
                    key={rel.id}
                    to={`/products/${rel.slug}`}
                    className="group min-w-0"
                  >
                    <div className="bg-white rounded-2xl overflow-hidden shadow-premium hover-lift transition-all duration-500 border border-slate-100">
                      <div className="aspect-[4/3] bg-gray-50 p-3 overflow-hidden flex items-center justify-center">
                        <img src={getImageUrl(rel.image)} alt={rel.name} className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105" />
                      </div>
                      <div className="p-4">
                        <h4 className="font-bold text-slate-900 mb-2 group-hover:text-primary transition-colors truncate">{rel.name}</h4>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-lg font-bold text-slate-900">{parseFloat(rel.price) <= 0 ? "Call for Price" : `₹${rel.price}`}</p>
                          {rel.review_count > 0 && (
                            <StarRating rating={parseFloat(rel.average_rating) || 0} size={14} />
                          )}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="mt-12 flex justify-center">
                <Link to="/products" className="btn-outline border-slate-200 text-slate-900 hover:bg-primary hover:text-white hover:border-primary py-4 px-10 rounded-full font-bold transition-all shadow-sm flex items-center gap-2">
                  View More Gifts <ChevronRight size={18} />
                </Link>
              </div>
            </div>
          )}

          {/* Reviews Section */}
          {!isCustomizing && (
          <div className="mt-12">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 gap-6">
              <div>
                <span className="text-primary font-black uppercase tracking-[0.3em] text-xs mb-4 inline-block">Customer Voice</span>
                <h2 className="text-4xl font-bold text-slate-900 tracking-tight">Product <span className="text-primary italic">Reviews</span></h2>
                <div className="flex items-center gap-4 mt-6">
                  <div className="text-5xl font-black text-slate-900">{parseFloat(product.average_rating).toFixed(1)}</div>
                  <div>
                    <StarRating rating={parseFloat(product.average_rating)} size={20} />
                    <p className="text-xs text-slate-400 font-bold mt-1">Based on {product.review_count} verified reviews</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-start md:items-end gap-3">
                {hasAlreadyReviewed && !userReview && !showReviewForm && (
                  <div className="flex items-center gap-2 text-green-600 bg-green-50 px-4 py-2 rounded-xl text-xs font-bold border border-green-100">
                    <CheckCircle2 size={14} /> You have already reviewed this product
                  </div>
                )}
                {(!hasAlreadyReviewed || userReview) && (
                  <button
                    onClick={() => {
                      if (!showReviewForm && userReview) {
                        setIsEditingReview(true);
                        setNewReview({ rating: userReview.rating, comment: userReview.comment, image: null });
                      } else if (!showReviewForm) {
                        setIsEditingReview(false);
                        setNewReview({ rating: 5, comment: '', image: null });
                      }
                      setShowReviewForm(!showReviewForm);
                    }}
                    className="btn-primary py-4 px-10 text-sm shadow-xl"
                  >
                    {showReviewForm ? 'Cancel' : (userReview ? 'Edit Your Review' : 'Write a Review')}
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence>
              {showReviewForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden mb-20"
                >
                  <form onSubmit={handleReviewSubmit} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium max-w-2xl mx-auto">
                    <h3 className="text-xl font-bold text-slate-900 mb-8">
                      {isEditingReview ? 'Update your experience' : 'How was your experience?'}
                    </h3>

                    <div className="space-y-8">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">Your Rating</label>
                        <div className="flex gap-4">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setNewReview({ ...newReview, rating: star })}
                              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-all ${newReview.rating >= star
                                ? 'bg-accent/10 border-accent text-accent shadow-sm'
                                : 'bg-slate-50 border-slate-100 text-slate-300 hover:border-slate-200'
                                }`}
                            >
                              <Star size={24} fill={newReview.rating >= star ? "currentColor" : "none"} />
                            </button>
                          ))}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">Your Feedback</label>
                        <textarea
                          required
                          rows={4}
                          placeholder="Tell us what you liked or didn't like..."
                          className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 focus:outline-none focus:border-primary text-sm font-medium"
                          value={newReview.comment}
                          onChange={(e) => {
                            if (reviewError) setReviewError('');
                            setNewReview({ ...newReview, comment: e.target.value });
                          }}
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">Upload Images (Optional)</label>
                        <div className="flex items-center gap-4">
                          <label className="cursor-pointer flex flex-col items-center justify-center w-32 h-32 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-primary/30 transition-all overflow-hidden group">
                            {newReview.image ? (
                              <img
                                src={URL.createObjectURL(newReview.image)}
                                className="w-full h-full object-cover"
                                alt="Preview"
                              />
                            ) : (
                              <>
                                <Package size={24} className="text-slate-400 group-hover:text-primary transition-colors mb-2" />
                                <span className="text-[10px] font-bold text-slate-400 group-hover:text-primary uppercase tracking-wider">Add Image</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => setNewReview({ ...newReview, image: e.target.files[0] })}
                            />
                          </label>
                          {newReview.image && (
                            <button
                              type="button"
                              onClick={() => setNewReview({ ...newReview, image: null })}
                              className="text-[10px] font-black text-red-500 uppercase tracking-widest hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>

                      {reviewError && (
                        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium whitespace-pre-line" role="alert">
                          {reviewError}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submittingReview}
                          className="btn-primary py-4 px-12 text-sm shadow-2xl"
                        >
                          {submittingReview ? 'Submitting...' : (isEditingReview ? 'Update Review' : 'Post Review')}
                        </button>
                      </div>
                    </div>
                  </form>
                </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
              )}
            </AnimatePresence>

            <div className="grid md:grid-cols-2 gap-5">
              {reviewsLoading ? (
                [1, 2].map(n => <div key={n} className="h-48 bg-slate-200 animate-pulse rounded-[2rem]"></div>)
              ) : reviews.length > 0 ? (
                reviews.map((review) => (
                  <motion.div
                    key={review.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary font-black text-base">
                          {review.user_name[0].toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900">{review.user_name}</h4>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Verified Purchase</p>
                        </div>
                        {quantity > 1 && quantity <= 10 && bulkPricing.unitPrice > 0 && (
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600 text-sm font-medium">
                              Estimated total: <span className="text-slate-900 font-bold"><AnimatedPrice value={bulkPricing.total} /></span>
                            </span>
                          </div>
                        )}
                        {quantity > 10 && (
                          <div className="text-xs font-medium text-[#128C7E] bg-[#25D366]/10 px-3 py-1.5 rounded-lg inline-block">
                            Bulk order (10+ pcs) — get custom pricing on WhatsApp
                          </div>
                        )}
                      </div>
                      <StarRating rating={review.rating} size={14} />
                    </div>
                    <p className="text-slate-600 text-sm leading-relaxed mb-3">"{review.comment}"</p>

                    {review.image && (
                      <div className="mb-4 rounded-2xl overflow-hidden border border-slate-100 shadow-sm inline-block">
                        <img
                          src={getImageUrl(review.image)}
                          alt="Review"
                          className="max-h-64 object-contain cursor-zoom-in"
                          onClick={() => window.open(getImageUrl(review.image), '_blank')}
                        />
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-4 border-t border-slate-50">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{new Date(review.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                      <button className="text-[10px] font-black text-slate-400 hover:text-primary transition-colors flex items-center gap-2">
                        Helpful? ({review.helpful_votes})
                      </button>
                    </div>
                  </motion.div>


              {/* Media Thumbnail Strip (Images + Videos) */}
              {((product.images && product.images.length > 0) || product.video_url_1 || product.video_url_2) && (
                <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {product.image && (
                    <button
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(product.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && (!activeImage || activeImage === product.image)
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(product.image)} alt={product.name} className="w-full h-full object-contain" />
                    </button>
                  )}
                  {(product.images || []).map((imgObj) => (
                    <button
                      key={imgObj.id}
                      type="button"
                      onClick={() => { setActiveVideo(null); setActiveImage(imgObj.image); }}
                      className={`w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0 bg-white p-1 transition-colors ${
                        !activeVideo && activeImage === imgObj.image
                          ? 'border-primary'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <img src={getImageUrl(imgObj.image)} alt={imgObj.alt_text || product.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                  {[product.video_url_1, product.video_url_2].filter(Boolean).map((vUrl, idx) => (
                    <button
                      key={vUrl}
                      type="button"
                      onClick={() => setActiveVideo(vUrl)}
                      className={`w-16 h-16 rounded-xl border-2 shrink-0 bg-zinc-900 text-white flex flex-col items-center justify-center gap-1 transition-colors ${
                        activeVideo === vUrl ? 'border-primary' : 'border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <span className="text-xs font-semibold">▶</span>
                      <span className="text-[10px] font-medium">Video {idx + 1}</span>
                    </button>
                  ))}
                </div>
              )}
                ))
              ) : (
                <div className="md:col-span-2 text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200">
                  <p className="text-gray-600 font-medium">No reviews yet. Be the first to share your experience!</p>
                </div>
              )}
            </div>
          </div>
          )}
        </div>
      </div>
      {/* Premium Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -50, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className="fixed top-24 right-8 z-[100] flex items-center gap-4 bg-white/90 backdrop-blur-xl border border-primary/20 p-5 rounded-[2rem] shadow-[0_20px_50px_-12px_rgba(217,22,86,0.2)]"
          >
            <div className={`w-12 h-12 ${toastMessage.includes('Link') ? 'bg-blue-500' : toastMessage.includes('Review') ? 'bg-emerald-500' : toastMessage.includes('Call for Price') ? 'bg-amber-500' : 'bg-primary'} text-white rounded-2xl flex items-center justify-center shadow-lg shadow-primary/20`}>
              {toastMessage.includes('Link') ? <Share2 size={24} /> : toastMessage.includes('Call for Price') ? <Phone size={24} /> : <CheckCircle2 size={24} />}
            </div>
            <div className="pr-4">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                {toastMessage.includes('Link') ? 'Shared' : toastMessage.includes('Review') ? 'Success' : toastMessage.includes('Call for Price') ? 'Call for Price' : 'Added to Cart'}
              </h3>
              <p className="text-[10px] text-slate-500 font-medium">{toastMessage}</p>
            </div>
            {toastMessage.includes('Call for Price') ? (
              <a
                href="tel:+918169975287"
                className="px-4 py-2 bg-primary text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
              >
                Call Now
              </a>
            ) : !toastMessage.includes('Link') && !toastMessage.includes('Review') && (
              <button
                onClick={() => navigate('/cart')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
              >
                View Cart
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Bottom Bar for Mobile */}
      {!isCustomizing && showStickyBar && (
        <motion.div
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] z-[60] flex items-center justify-between gap-3 shadow-[0_-10px_30px_rgba(0,0,0,0.08)]"
        >
          <div className="flex flex-col">
            <span className="text-xs font-medium text-slate-600 leading-none mb-1">
              {bulkPricing.unitPrice <= 0 ? 'Pricing on request' : `Price per piece (₹${bulkPricing.unitPrice})`}
            </span>
            <span className="text-xl font-bold text-secondary tracking-tight">
              {bulkPricing.total <= 0 ? 'Call for Price' : <AnimatedPrice value={bulkPricing.total} />}
            </span>
          </div>
          {bulkPricing.unitPrice <= 0 ? (
            <a
              href="tel:+918169975287"
              className="btn-primary py-3.5 px-8 text-sm shadow-xl shadow-primary/20 inline-flex items-center justify-center gap-2"
            >
              <Phone size={16} />
              Call Now
            </a>
          ) : (
            <button
              disabled={!customizationConfig && product.stock <= 0}
              onClick={() => {
                if (customizationConfig) {
                  const el = document.getElementById('add-to-cart-btn');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    setIsCustomizing(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                } else {
                  handleAddToCart();
                }
              }}
              className="btn-primary py-3.5 px-8 text-sm shadow-xl shadow-primary/20 disabled:opacity-50 disabled:pointer-events-none"
            >
              {customizationConfig && !isCustomizing ? 'Personalise' : 'Add to quote list'}
            </button>
          )}
          <a
            href={`https://wa.me/918169975287?text=${encodeURIComponent(`Hi Soham Gift, I would like a bulk quote for ${product?.name || 'this product'}.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline py-3 px-4 text-xs sm:text-sm whitespace-nowrap"
          >
            Bulk Quote
          </a>
        </motion.div>
      )}
    </>
  );
};

export default ProductDetail;
