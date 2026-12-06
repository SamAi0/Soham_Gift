import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Gift, ShieldCheck, Truck, Clock, ArrowRight, Star, ChevronRight, CheckCircle2, User } from 'lucide-react';
import { fetchProducts, getImageUrl } from '../api';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';

// Import all client logos dynamically using Vite's glob import
const clientLogos = import.meta.glob('../assets/CLINT Logo/*.{jpg,jpeg,png}', { eager: true });
const logosArray = Object.values(clientLogos).map(module => module.default);

const Home = () => {
  const [trendingProducts, setTrendingProducts] = useState([]);


  useEffect(() => {
    const loadData = async () => {
      try {
        const prodRes = await fetchProducts({ page_size: 24 }); // Fetch enough products for variety
        const products = prodRes.data.results || prodRes.data;
        // Randomly shuffle products to show a diverse selection
        const shuffled = [...products].sort(() => 0.5 - Math.random());
        setTrendingProducts(shuffled.slice(0, 12));
      } catch (error) {
        console.error("Error loading home data:", error);
      }
    };
    loadData();
  }, []);

  return (
    <div className="overflow-hidden bg-white">
      <Helmet>
        <title>Soham Gift | Premium Corporate Gifting Solutions India</title>
        <meta name="description" content="Discover premium corporate gifts for employees, clients, and partners. Customizable bulk gifting solutions with exclusive delivery in Maharashtra." />
      </Helmet>

      {/* Hero Section */}
      <section className="relative min-h-[60vh] flex items-center bg-secondary overflow-hidden">
        {/* Abstract Background Elements */}
        <div className="absolute top-0 right-0 w-1/2 h-full z-0 opacity-10 hidden lg:block pointer-events-none" />

        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-r from-secondary via-secondary/95 to-secondary/40 z-10"></div>
          <img
            src="https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&q=80&w=2000"
            className="w-full h-full object-cover"
            alt="Premium Corporate Gifting"
          />
        </div>

        <div className="relative z-20 w-full px-6 md:px-16 lg:px-24 pt-16 pb-12 md:pt-32 md:pb-16">
          <div className="max-w-4xl text-left">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="mb-5">
                <span className="inline-flex items-center gap-2 py-1.5 px-3.5 rounded-full bg-white/10 backdrop-blur-md text-primary-light border border-white/10 text-xs font-semibold tracking-wide w-fit">
                  <Star size={12} className="fill-primary-light" /> #1 Corporate Gifting Partner
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white mb-5 leading-[1.12] tracking-tight">
                Crafting <span className="text-primary italic font-serif">Unforgettable</span> Corporate Moments
              </h1>
              <p className="text-base sm:text-lg text-slate-300 mb-7 max-w-xl leading-relaxed font-light">
                Premium, customizable gifting solutions that transform professional relationships into lasting partnerships.
              </p>
              <div className="flex flex-col sm:flex-row gap-3.5 sm:gap-4">
                <Link to="/products" className="btn-primary py-3.5 px-7 text-base group">
                  Explore Collections <ChevronRight size={18} className="transition-transform group-hover:translate-x-1" />
                </Link>
                <Link to="/contact" className="border-[1.5px] border-white/60 bg-white/10 text-white hover:bg-white hover:text-secondary py-3.5 px-7 text-base rounded-xl font-semibold transition-colors flex items-center justify-center">
                  Get a Free Consultation
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Stats */}
      <section className="relative z-30 -mt-12 mb-6">
        <div className="container-home">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {[
              { label: 'Happy Clients', value: '500+', icon: User },
              { label: 'Gifts Delivered', value: '25k+', icon: Gift },
              { label: 'Success Rate', value: '99.9%', icon: CheckCircle2 },
              { label: 'Custom Designs', value: '1000+', icon: ShieldCheck },
            ].map((stat, idx) => (
              <motion.div
                key={idx}
                whileHover={{ y: -3 }}
                className="glass-card p-5 sm:p-6 h-full text-center flex flex-col items-center justify-center border-t-4 border-t-primary"
              >
                <div className="w-12 h-12 rounded-2xl bg-primary/5 flex items-center justify-center text-primary mb-4">
                  <stat.icon size={24} />
                </div>
                <h4 className="text-3xl font-bold text-slate-900 mb-1">{stat.value}</h4>
                <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Trending Products */}
      <section className="py-6 md:py-8 bg-slate-50/50 bg-pattern">
        <div className="container-home">
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-6">
            <div className="text-center md:text-left">
              <h2 className="text-4xl md:text-5xl font-bold mb-4 text-slate-900">Trending Collections</h2>
              <p className="text-slate-500 text-lg max-w-xl">Curated excellence for modern professionals. Explore our most popular corporate gifts.</p>
            </div>
            <Link to="/products" className="btn-secondary group">
              View All Collections <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {trendingProducts.length > 0 ? (
              trendingProducts.map((product, idx) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  viewport={{ once: true }}
                  className="group"
                >
                  <Link to={`/products/${product.slug}`} className="group block">
                    <div className="relative bg-white rounded-2xl md:rounded-3xl overflow-hidden shadow-premium hover-lift transition-all duration-500">
                      <div className="aspect-square p-4 sm:p-6 overflow-hidden bg-white flex items-center justify-center relative">
                        <img
                          src={getImageUrl(product.image) || "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&q=80&w=1000"}
                          className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105"
                          alt={product.name}
                        />
                        <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300">
                          <span className="bg-white text-slate-900 font-bold px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs transform translate-y-4 group-hover:translate-y-0 transition-all duration-300">View Details</span>
                        </div>
                      </div>

                      {/* Badges */}
                      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-1.5">
                        {product.badge_text && (
                          <span
                            className="text-[8px] sm:text-[10px] font-black px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full uppercase tracking-widest shadow-lg text-white"
                            style={{ backgroundColor: product.badge_color || 'var(--color-primary)' }}
                          >
                            {product.badge_text}
                          </span>
                        )}
                        {product.customization_config && (
                          <span className="bg-white/90 backdrop-blur-md text-primary text-[8px] sm:text-[10px] font-extrabold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full uppercase tracking-widest shadow-sm border border-primary/10">
                            Customizable
                          </span>
                        )}
                      </div>

                      <div className="p-4 sm:p-6">
                        <p className="text-primary text-[8px] sm:text-[10px] font-black uppercase tracking-[0.2em] mb-1.5 sm:mb-2">{product.category_name}</p>
                        <h3 className="text-sm sm:text-base md:text-lg font-bold text-secondary mb-2 sm:mb-3 group-hover:text-primary transition-colors line-clamp-1">{product.name}</h3>
                        <div className="flex justify-between items-center pt-3 sm:pt-4 border-t border-slate-100">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <span className="text-base sm:text-lg md:text-xl font-bold text-secondary">
                              {parseFloat(product.discount_price || product.price) <= 0 ? 'Call for Price' : `₹${product.discount_price || product.price}`}
                            </span>
                            {parseFloat(product.discount_price) > 0 && parseFloat(product.discount_price) < parseFloat(product.price) && (
                              <span className="text-[10px] sm:text-xs text-slate-500 line-through">₹{product.price}</span>
                            )}
                          </div>
                          <div className="text-primary font-black text-[9px] sm:text-[10px] uppercase tracking-widest">
                            Explore
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Excl. GST, branding &amp; shipping (TODO: confirm tax/freight inclusion). Est. landed/unit: Base + GST (TODO: real GST %) + branding (TODO: real branding/pc) + freight (TODO: real freight/pc).
                        </p>
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600 font-medium">
                            MOQ: {product.moq ? `${product.moq} pcs` : 'TODO: set real MOQ'}
                          </span>
                          <Link
                            to={`/bulk-orders?product=${encodeURIComponent(product.name)}&sample=1`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-primary font-semibold hover:underline whitespace-nowrap"
                          >
                            Order sample kit
                          </Link>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))
            ) : (
              [1, 2, 3, 4].map(n => (
                <div key={n} className="h-[320px] sm:h-[400px] bg-slate-200 animate-pulse rounded-2xl md:rounded-3xl"></div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-6 md:py-8 bg-white overflow-hidden">
        <div className="container-home">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl md:text-4xl font-bold mb-6 leading-tight text-slate-900">
                Why Corporate Leaders <span className="text-primary italic">Trust</span> Soham Gift
              </h2>
              <p className="text-lg text-slate-500 mb-8 leading-relaxed">
                We don't just deliver products; we deliver experiences that reinforce your brand values and appreciation.
              </p>

              <div className="space-y-6">
                {[
                  { title: "Custom Branding", desc: "Advanced printing and engraving technology.", icon: ShieldCheck },
                  { title: "Reliable Nationwide Logistics", desc: "Fast, secure delivery across India, with expedited fulfillment throughout Maharashtra. Estimated landed cost = (Unit price × Qty) + GST (TODO: real GST %) + Branding (TODO: real branding/pc) + Freight (TODO: real freight).", icon: Truck },
                  { title: "Personal Concierge", desc: "A dedicated manager to handle your bulk orders.", icon: Clock },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-4 group">
                    <div className="flex-shrink-0 w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all duration-300 shadow-sm">
                      <item.icon size={22} />
                    </div>
                    <div>
                      <h4 className="text-xl font-bold text-slate-900 mb-1">{item.title}</h4>
                      <p className="text-slate-600 text-base leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="relative flex justify-center lg:justify-end"
            >
              <div className="relative z-10 rounded-[2rem] overflow-hidden shadow-xl max-w-md w-full">
                <img
                  src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=1200"
                  alt="Team Collaboration"
                  className="w-full h-full object-cover aspect-square"
                />
              </div>
              {/* Floating elements */}
              <div className="absolute bottom-6 left-6 bg-white p-5 rounded-2xl shadow-lg z-20 hidden md:block">
                <p className="text-3xl font-bold text-primary mb-1">98%</p>
                <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest">Retention Rate</p>
              </div>
              <div className="absolute top-10 -right-5 w-40 h-40 bg-primary/10 rounded-full blur-3xl z-0"></div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Client Logos Section */}
      <section className="py-12 md:py-16 bg-white border-t border-slate-100 overflow-hidden relative">
        <div className="container-home mb-10 text-center">
          <span className="text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-3 inline-block">Voices of Trust</span>
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-slate-900">Our Trusted Corporate Clients</h2>
          <div className="w-16 h-1 bg-primary mx-auto rounded-full mb-4"></div>
          <p className="text-slate-500 text-sm md:text-base max-w-2xl mx-auto">
            We are proud to have delivered premium gifting experiences to over 100+ esteemed organizations.
          </p>
        </div>

        {/* Marquee Animation Styles */}
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes marquee {
            0% { transform: translateX(0%); }
            100% { transform: translateX(-50%); }
          }
          @keyframes marquee-reverse {
            0% { transform: translateX(-50%); }
            100% { transform: translateX(0%); }
          }
          .marquee-container {
            display: flex;
            width: fit-content;
            animation: marquee 60s linear infinite;
          }
          .marquee-container-reverse {
            display: flex;
            width: fit-content;
            animation: marquee-reverse 60s linear infinite;
          }
          .marquee-container:hover, .marquee-container-reverse:hover {
            animation-play-state: paused;
          }
        `}} />

        <div className="relative w-full overflow-hidden flex flex-col gap-6">
          {/* Top fade gradients for smooth edges */}
          <div className="absolute top-0 left-0 w-24 h-full bg-gradient-to-r from-white to-transparent z-10 pointer-events-none"></div>
          <div className="absolute top-0 right-0 w-24 h-full bg-gradient-to-l from-white to-transparent z-10 pointer-events-none"></div>

          {/* Marquee Wrappers */}
          {logosArray.length > 0 ? (
            <div className="flex flex-col gap-6">
              {/* Row 1: Left to Right */}
              <div className="marquee-container items-center">
                {/* Double the array for seamless infinite scroll */}
                {[...logosArray.slice(0, Math.ceil(logosArray.length / 2)), ...logosArray.slice(0, Math.ceil(logosArray.length / 2))].map((logoUrl, idx) => (
                  <div 
                    key={`row1-${idx}`} 
                    className="flex-shrink-0 w-[120px] md:w-[160px] h-[80px] md:h-[100px] mx-4 sm:mx-8 flex items-center justify-center transition-transform duration-300 hover:scale-110"
                  >
                    <img 
                      src={logoUrl} 
                      alt={`Client Logo ${idx}`} 
                      className="max-w-full max-h-full object-contain drop-shadow-sm mix-blend-multiply" 
                    />
                  </div>
                ))}
              </div>

              {/* Row 2: Right to Left */}
              <div className="marquee-container-reverse items-center">
                {[...logosArray.slice(Math.ceil(logosArray.length / 2)), ...logosArray.slice(Math.ceil(logosArray.length / 2))].map((logoUrl, idx) => (
                  <div 
                    key={`row2-${idx}`} 
                    className="flex-shrink-0 w-[120px] md:w-[160px] h-[80px] md:h-[100px] mx-4 sm:mx-8 flex items-center justify-center transition-transform duration-300 hover:scale-110"
                  >
                    <img 
                      src={logoUrl} 
                      alt={`Client Logo ${idx}`} 
                      className="max-w-full max-h-full object-contain drop-shadow-sm mix-blend-multiply" 
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-10 text-slate-500">
              Loading client logos...
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-6 md:py-8 bg-white relative">
        <div className="container-home">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative rounded-[2rem] bg-slate-900 p-8 md:p-12 text-center text-white overflow-hidden shadow-2xl border border-slate-800"
          >
            {/* Enhanced Background Effects */}
            <div className="absolute inset-0 z-0">
              <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5"></div>
              <div className="absolute -top-[50%] -left-[10%] w-[60%] h-[150%] bg-primary/20 rounded-full blur-[120px] mix-blend-screen transform rotate-12"></div>
              <div className="absolute -bottom-[50%] -right-[10%] w-[60%] h-[150%] bg-blue-600/20 rounded-full blur-[120px] mix-blend-screen transform -rotate-12"></div>
            </div>

            <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center">
              <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mb-4 border border-primary/20 backdrop-blur-sm">
                <Gift className="w-7 h-7 text-primary animate-pulse" />
              </div>
              
              <h2 className="text-3xl md:text-4xl font-bold mb-4 leading-tight tracking-tight">
                Ready to <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400">Elevate</span> Your Gifting Experience?
              </h2>
              
              <p className="text-base md:text-lg mb-8 text-slate-300 max-w-2xl mx-auto font-light leading-relaxed">
                Join 100+ top companies that trust us for their premium corporate requirements. Let's create something memorable for your team and clients.
              </p>
              
              <div className="flex flex-col sm:flex-row justify-center gap-4 w-full sm:w-auto">
                <Link to="/products" className="group relative inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-white font-bold px-8 py-3.5 rounded-xl text-base transition-all duration-300 overflow-hidden shadow-[0_0_20px_rgba(var(--color-primary-rgb),0.3)] hover:shadow-[0_0_30px_rgba(var(--color-primary-rgb),0.5)] hover:-translate-y-0.5">
                  <span className="relative z-10 flex items-center gap-2">Browse Catalog <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" /></span>
                </Link>
                
                <Link to="/contact" className="group inline-flex items-center justify-center bg-white/5 backdrop-blur-md hover:bg-white/10 text-white font-bold px-8 py-3.5 rounded-xl text-base transition-all duration-300 border border-white/10 hover:border-white/20 hover:-translate-y-0.5">
                  <span className="flex items-center gap-2">Request Custom Quote</span>
                </Link>
              </div>

              {/* Trust Indicators */}
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 mt-8 pt-6 border-t border-white/10">
                {[
                  { text: 'Custom Branding', icon: Star },
                  { text: 'Pan India Delivery', icon: Truck },
                  { text: 'Dedicated Account Manager', icon: ShieldCheck },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-slate-400 text-xs md:text-sm font-medium">
                    <item.icon size={14} className="text-primary-light" />
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default Home;

