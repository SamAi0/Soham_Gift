import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Gift,
  ShieldCheck,
  Truck,
  Clock,
  ArrowRight,
  Sparkles,
  Award,
  Briefcase,
  Coffee,
  BookOpen,
  PenTool,
  Package,
  Layers,
  Quote,
  CheckCircle2,
  Palette,
} from 'lucide-react';
import {
  fetchProducts,
  fetchCategories,
  fetchTestimonials,
} from '../api';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import ProductCard from '../components/ProductCard';
import BestSellersCarousel from '../components/BestSellersCarousel';

// Import all client logos dynamically using Vite's glob import
const clientLogos = import.meta.glob('../assets/CLINT Logo/*.{jpg,jpeg,png}', { eager: true });
const logosArray = Object.values(clientLogos).map((module) => module.default);

const getCategoryIcon = (name = '') => {
  const lower = name.toLowerCase();
  if (lower.includes('drink') || lower.includes('bottle') || lower.includes('mug')) return Coffee;
  if (lower.includes('diar') || lower.includes('notebook') || lower.includes('stationery')) return BookOpen;
  if (lower.includes('pen') || lower.includes('keychain')) return PenTool;
  if (lower.includes('office')) return Briefcase;
  if (lower.includes('set') || lower.includes('hamper')) return Gift;
  return Package;
};

const Home = () => {
  const [allProducts, setAllProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFeaturedTab, setActiveFeaturedTab] = useState('all');

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes, testRes] = await Promise.allSettled([
          fetchProducts({ page_size: 48 }),
          fetchCategories(),
          fetchTestimonials(),
        ]);

        if (!isMounted) return;

        if (prodRes.status === 'fulfilled') {
          const prods = prodRes.value.data?.results || prodRes.value.data || [];
          setAllProducts(prods);
        }
        if (catRes.status === 'fulfilled') {
          const cats = catRes.value.data?.results || catRes.value.data || [];
          setCategories(cats);
        }
        if (testRes.status === 'fulfilled') {
          const tests = testRes.value.data?.results || testRes.value.data || [];
          setTestimonials(Array.isArray(tests) ? tests : []);
        }
      } catch (error) {
        console.error('Error loading home data:', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Best Sellers: prioritize trending & high popularity
  const bestSellers = useMemo(() => {
    if (!allProducts.length) return [];
    const sorted = [...allProducts].sort((a, b) => {
      if (a.is_trending !== b.is_trending) return a.is_trending ? -1 : 1;
      return (b.popularity_score || 0) - (a.popularity_score || 0);
    });
    return sorted.slice(0, 10);
  }, [allProducts]);

  // Corporate Gifting Collection: prioritize gift sets & office gifts
  const corporateProducts = useMemo(() => {
    if (!allProducts.length) return [];
    const corp = allProducts.filter((p) => {
      const cat = (p.category_name || '').toLowerCase();
      return cat.includes('corporate') || cat.includes('set') || cat.includes('office') || cat.includes('hamper');
    });
    return (corp.length >= 4 ? corp : allProducts).slice(0, 4);
  }, [allProducts]);

  // Featured Products filtered by selected category tab
  const featuredProducts = useMemo(() => {
    if (!allProducts.length) return [];
    if (activeFeaturedTab === 'all') return allProducts.slice(0, 8);
    const filtered = allProducts.filter((p) => p.category_name === activeFeaturedTab);
    return filtered.slice(0, 8);
  }, [allProducts, activeFeaturedTab]);

  // Customized Gifts showcase
  const customizedProducts = useMemo(() => {
    if (!allProducts.length) return [];
    return allProducts.slice(0, 4);
  }, [allProducts]);

  const featuredTabs = useMemo(() => {
    const uniqueNames = Array.from(
      new Set(allProducts.map((p) => p.category_name).filter(Boolean))
    );
    return ['all', ...uniqueNames.slice(0, 4)];
  }, [allProducts]);

  return (
    <div className="bg-white overflow-x-clip">
      <Helmet>
        <title>Soham Gifting | Thoughtful Corporate & Customized Gifts</title>
        <meta
          name="description"
          content="Thoughtful gifts and memorable connections. Discover premium corporate gifting, custom-branded merchandise, and bulk gifting solutions across India."
        />
        <link rel="canonical" href="https://sohamgifting.com/" />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Soham Gifting',
            url: 'https://sohamgifting.com',
            logo: 'https://sohamgifting.com/logo.png',
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'Soham Gifting',
            url: 'https://sohamgifting.com',
            potentialAction: {
              '@type': 'SearchAction',
              target: 'https://sohamgifting.com/products?search={search_term_string}',
              'query-input': 'required name=search_term_string',
            },
          })}
        </script>
      </Helmet>

      {/* 1. PREMIUM HERO BANNER */}
      <section className="relative bg-gradient-to-br from-slate-50 via-white to-rose-50/60 border-b border-slate-100 overflow-hidden">
        {/* Subtle decorative background accents */}
        <div
          className="hidden sm:block absolute -top-24 -right-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="hidden sm:block absolute -bottom-24 -left-24 w-80 h-80 bg-secondary/5 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="container-home py-8 sm:py-14 md:py-20 lg:py-24 relative z-10">
          <div className="grid lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-12 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 text-left"
            >
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-3.5 sm:mb-5">
                <Sparkles size={13} />
                Premium Corporate & Custom Gifting
              </span>

              <h1 className="text-[1.75rem] min-[375px]:text-[2rem] sm:text-5xl lg:text-[3.5rem] font-bold text-secondary leading-[1.12] tracking-tight mb-3.5 sm:mb-5">
                Thoughtful Gifts.{' '}
                <span className="text-primary">Memorable Connections.</span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-6 sm:mb-8">
                Elevate employee onboarding, client appreciation, and festive milestones with
                curated corporate gift hampers, custom-branded merchandise, and seamless
                pan-India bulk delivery.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-7 sm:mb-10">
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-bold px-6 py-3.5 rounded-xl shadow-lg shadow-primary/25 transition-all sm:hover:-translate-y-0.5 active:scale-95 text-sm sm:text-base w-full sm:w-auto"
                >
                  <span>Explore Collection</span>
                  <ArrowRight size={18} />
                </Link>
                <Link
                  to="/bulk-orders"
                  className="inline-flex items-center justify-center gap-2 bg-white hover:bg-secondary text-secondary hover:text-white font-bold px-6 py-3.5 rounded-xl border border-slate-200 hover:border-secondary shadow-sm transition-all text-sm sm:text-base w-full sm:w-auto"
                >
                  <Package size={18} />
                  <span>Bulk Orders</span>
                </Link>
              </div>

              {/* Quick Trust Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 border-t border-slate-200/70 text-xs sm:text-sm font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-primary shrink-0" /> Custom Logo Branding
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-primary shrink-0" /> Low MOQ & Bulk Pricing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-primary shrink-0" /> Pan-India Delivery
                </span>
              </div>
            </motion.div>

            {/* Hero Imagery */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="lg:col-span-6 relative"
            >
              <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-white p-2 sm:p-3 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.14)] border border-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=1200"
                  alt="Soham Gifting premium corporate gift box and customized merchandise"
                  className="w-full h-[210px] min-[375px]:h-[240px] sm:h-[360px] lg:h-[430px] object-cover rounded-xl sm:rounded-2xl"
                />

                {/* Floating Stat Card */}
                <div className="hidden sm:flex items-center gap-3 bg-white/95 backdrop-blur-md px-4 py-3 rounded-2xl shadow-lg border border-slate-100 absolute bottom-7 left-7">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Award size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-secondary">500+ Corporate Clients</p>
                    <p className="text-xs text-slate-500">Trusted across India</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. BEST SELLERS CAROUSEL */}
      <BestSellersCarousel products={bestSellers} loading={loading} />

      {/* 3. SHOP BY CATEGORY */}
      <section className="py-14 md:py-20 bg-slate-50/70 border-y border-slate-100">
        <div className="container-home">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-10">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
                Curated Aisles
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-secondary">
                Shop By Category
              </h2>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary-dark transition-colors"
            >
              <span>Browse All Categories</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {categories.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {categories.slice(0, 6).map((cat) => {
                const Icon = getCategoryIcon(cat.name);
                return (
                  <Link
                    key={cat.id}
                    to={`/products?category=${cat.id}`}
                    className="group bg-white rounded-2xl p-5 border border-slate-100 hover:border-primary/30 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col items-center text-center"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-rose-50 text-primary group-hover:bg-primary group-hover:text-white flex items-center justify-center mb-3.5 transition-colors duration-300">
                      <Icon size={26} />
                    </div>
                    <h3 className="font-display font-semibold text-sm text-secondary group-hover:text-primary transition-colors line-clamp-2">
                      {cat.name}
                    </h3>
                    {typeof cat.product_count === 'number' && cat.product_count > 0 && (
                      <span className="text-[11px] text-slate-400 mt-1">
                        {cat.product_count} {cat.product_count === 1 ? 'item' : 'items'}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. CORPORATE GIFTING COLLECTION */}
      <section className="py-14 md:py-20 bg-white">
        <div className="container-home">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-10">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
                Executive & Onboarding
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-secondary">
                Corporate Gifting Collection
              </h2>
              <p className="text-slate-500 text-sm sm:text-base mt-1.5 max-w-xl">
                Ready-to-brand executive gift sets, welcome kits, and desk essentials crafted for lasting brand recall.
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-secondary text-white hover:bg-primary transition-colors shrink-0 self-start sm:self-auto"
            >
              <span>Explore All</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {loading
              ? [1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-[290px] sm:h-[380px] rounded-2xl bg-slate-100 animate-pulse" />
                ))
              : corporateProducts.map((product) => (
                  <ProductCard key={product.id} product={product} ctaLabel="Explore" />
                ))}
          </div>
        </div>
      </section>

      {/* 5. FEATURED PRODUCTS (WITH CATEGORY FILTER TABS) */}
      <section className="py-14 md:py-20 bg-slate-50/70 border-y border-slate-100">
        <div className="container-home">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8 md:mb-10">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
                Handpicked Selection
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-secondary">
                Featured Products
              </h2>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter featured products">
              {featuredTabs.map((tab) => {
                const isActive = activeFeaturedTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFeaturedTab(tab)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-secondary text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200 hover:border-primary hover:text-primary'
                    }`}
                  >
                    {tab === 'all' ? 'All Gifts' : tab}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {loading
              ? [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="h-[290px] sm:h-[380px] rounded-2xl bg-slate-200/70 animate-pulse" />
                ))
              : featuredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} ctaLabel="Explore" />
                ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white border border-slate-200 hover:border-primary text-secondary hover:text-primary font-bold text-sm shadow-sm transition-all"
            >
              <span>View Full Catalog</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. CUSTOMIZED GIFTS */}
      <section className="py-14 md:py-20 bg-white">
        <div className="container-home">
          <div className="rounded-3xl bg-gradient-to-br from-rose-50/80 via-white to-slate-50 border border-rose-100/80 p-6 sm:p-10 lg:p-12 mb-10">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-3">
                  <Palette size={14} /> Personalization Studio
                </span>
                <h2 className="text-3xl md:text-4xl font-bold text-secondary mb-4">
                  Customized Gifts That Carry Your Brand
                </h2>
                <p className="text-slate-600 text-base leading-relaxed max-w-2xl mb-6">
                  Upload your company logo, add recipient names, and preview your branding live before ordering. We offer precision laser engraving, UV printing, and custom gift box packaging.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md shadow-primary/20 transition-all"
                  >
                    <span>Customize Products</span>
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/bulk-orders"
                    className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-secondary font-bold px-6 py-3 rounded-xl text-sm border border-slate-200 transition-all"
                  >
                    <span>Request Free Mockup</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
                {[
                  { title: 'Laser Engraving', desc: 'Crisp metallic & wood finish', icon: Sparkles },
                  { title: 'UV Color Print', desc: 'Vibrant full-color logos', icon: Palette },
                  { title: 'Custom Packaging', desc: 'Branded sleeves & boxes', icon: Layers },
                  { title: 'Digital Proofing', desc: 'Preview before production', icon: CheckCircle2 },
                ].map((feat) => (
                  <div
                    key={feat.title}
                    className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm"
                  >
                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2.5">
                      <feat.icon size={18} />
                    </div>
                    <h3 className="font-display font-bold text-sm text-secondary mb-0.5">
                      {feat.title}
                    </h3>
                    <p className="text-xs text-slate-500">{feat.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {loading
              ? [1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-[290px] sm:h-[380px] rounded-2xl bg-slate-100 animate-pulse" />
                ))
              : customizedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} ctaLabel="Customize" />
                ))}
          </div>
        </div>
      </section>

      {/* 7. WHY CHOOSE SOHAM GIFTING? + CLIENT LOGOS */}
      <section className="py-14 md:py-20 bg-slate-50/70 border-t border-slate-100">
        <div className="container-home">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
              The Soham Advantage
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-secondary mb-3">
              Why Choose Soham Gifting?
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Built for HR teams, procurement leaders, and founders who value quality, reliability, and effortless execution.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-14">
            {[
              {
                title: 'Precision Branding',
                desc: 'In-house UV printing, laser engraving, and embossing tailored to your brand guidelines.',
                icon: ShieldCheck,
              },
              {
                title: 'Pan-India Delivery',
                desc: 'Reliable, tracked doorstep shipping to offices and remote employees across India.',
                icon: Truck,
              },
              {
                title: 'Dedicated Concierge',
                desc: 'A single point of contact from product curation and mockups to final dispatch.',
                icon: Clock,
              },
              {
                title: 'Bulk Value Pricing',
                desc: 'Transparent tiered discounts and GST-compliant invoicing for corporate orders.',
                icon: Award,
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <item.icon size={22} />
                </div>
                <h3 className="font-display font-bold text-lg text-secondary mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Trusted Corporate Clients Marquee */}
          {logosArray.length > 0 && (
            <div className="pt-10 border-t border-slate-200/70">
              <p className="text-center text-xs font-extrabold uppercase tracking-[0.25em] text-slate-400 mb-6">
                Trusted by 100+ Leading Organizations
              </p>
              <style
                dangerouslySetInnerHTML={{
                  __html: `
                  @keyframes marquee-scroll {
                    0% { transform: translateX(0%); }
                    100% { transform: translateX(-50%); }
                  }
                  .sg-marquee {
                    display: flex;
                    width: fit-content;
                    animation: marquee-scroll 55s linear infinite;
                  }
                  .sg-marquee:hover {
                    animation-play-state: paused;
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .sg-marquee { animation: none; flex-wrap: wrap; justify-content: center; width: 100%; }
                  }
                `,
                }}
              />
              <div className="relative w-full overflow-hidden">
                <div className="absolute top-0 left-0 w-16 h-full bg-gradient-to-r from-slate-50 to-transparent z-10 pointer-events-none" />
                <div className="absolute top-0 right-0 w-16 h-full bg-gradient-to-l from-slate-50 to-transparent z-10 pointer-events-none" />
                <div className="sg-marquee items-center">
                  {[...logosArray.slice(0, 24), ...logosArray.slice(0, 24)].map((logoUrl, idx) => (
                    <div
                      key={`client-${idx}`}
                      className="shrink-0 w-[110px] md:w-[140px] h-[64px] mx-4 md:mx-6 flex items-center justify-center grayscale hover:grayscale-0 opacity-75 hover:opacity-100 transition-all"
                    >
                      <img
                        src={logoUrl}
                        alt={`Corporate client ${idx + 1}`}
                        loading="lazy"
                        className="max-w-full max-h-full object-contain mix-blend-multiply"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 8. BULK ORDER PROMOTION BANNER */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container-home">
          <div className="relative rounded-3xl bg-secondary text-white p-8 sm:p-12 lg:p-14 overflow-hidden shadow-2xl">
            <div
              className="absolute -top-24 -right-24 w-80 h-80 bg-primary/30 rounded-full blur-[100px] pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-500/20 rounded-full blur-[100px] pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-primary-light text-xs font-bold uppercase tracking-wider mb-4">
                  <Gift size={14} /> Corporate & Festive Bulk Orders
                </span>
                <h2 className="text-3xl sm:text-4xl font-bold leading-tight mb-3">
                  Planning Bulk Gifting for Your Team or Event?
                </h2>
                <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                  Unlock volume discounts, complimentary digital logo mockups, custom packaging, and priority dispatch for orders of 25+ units.
                </p>
              </div>

              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
                <Link
                  to="/bulk-orders"
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-bold px-7 py-3.5 rounded-xl shadow-lg shadow-primary/30 transition-all w-full sm:w-auto lg:w-full"
                >
                  <span>Request Bulk Quote</span>
                  <ArrowRight size={18} />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold px-7 py-3.5 rounded-xl border border-white/15 transition-all w-full sm:w-auto lg:w-full"
                >
                  <span>Talk to Our Team</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. CUSTOMER TESTIMONIALS (ONLY IF GENUINE DATA EXISTS) */}
      {testimonials.length > 0 && (
        <section className="py-14 md:py-20 bg-slate-50/70 border-t border-slate-100">
          <div className="container-home">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block text-xs font-extrabold uppercase tracking-[0.2em] text-primary mb-2">
                Client Stories
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-secondary">
                What Our Clients Say
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-100 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <Quote size={24} className="text-primary/30 mb-3" />
                    <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-6">
                      "{t.message}"
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100">
                    <p className="font-display font-bold text-secondary text-sm">{t.name}</p>
                    <p className="text-xs text-slate-500">
                      {[t.designation, t.company].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default Home;
