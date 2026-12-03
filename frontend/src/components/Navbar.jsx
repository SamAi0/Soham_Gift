import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Gift,
  ShoppingCart,
  User,
  LogOut,
  Heart,
  Search,
  ArrowRight,
  Package,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { fetchProducts, getImageUrl } from '../api';
import { motion, AnimatePresence } from 'framer-motion';

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  const cartCount = cart?.items?.length || 0;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close search on Escape or outside click
  useEffect(() => {
    if (!isSearchOpen) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 60);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSearchOpen]);

  // Debounced live product search suggestions
  useEffect(() => {
    if (!isSearchOpen || searchQuery.trim().length < 2) {
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetchProducts({ search: searchQuery.trim(), page_size: 5 });
        const list = res.data.results || res.data || [];
        setSuggestions(list.slice(0, 5));
      } catch (err) {
        console.error('Search suggestion error:', err);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery, isSearchOpen]);

  const handleNavLinkClick = () => {
    setIsMobileMenuOpen(false);
    setIsSearchOpen(false);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearchOpen(false);
    setIsMobileMenuOpen(false);
    navigate(`/products?search=${encodeURIComponent(q)}`);
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Products', path: '/products' },
    { name: 'About Us', path: '/about' },
    { name: 'Contact', path: '/contact' },
  ];

  return (
    <header
      className={`sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b transition-shadow duration-300 ${
        isScrolled
          ? 'border-slate-200/80 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.1)]'
          : 'border-slate-100 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]'
      }`}
    >
      <div className="container-custom">
        <div className="flex items-center justify-between h-16 md:h-20 gap-4">
          {/* Left: Soham Gifting Logo */}
          <Link to="/" onClick={handleNavLinkClick} className="flex items-center shrink-0 py-1 group">
            <img
              src="/logo-transparent.png"
              alt="Soham Gifting"
              className="h-9 md:h-11 w-auto object-contain max-w-[180px] transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </Link>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 lg:gap-9" aria-label="Main navigation">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`relative py-1 text-sm font-semibold tracking-wide transition-colors ${
                    isActive ? 'text-primary' : 'text-slate-700 hover:text-primary'
                  }`}
                >
                  {link.name}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute -bottom-1 left-0 w-full h-0.5 bg-primary rounded-full"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Icons + Bulk Orders + Login / Account */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3">
            {/* Search Toggle */}
            <div ref={searchContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setIsSearchOpen((prev) => !prev)}
                aria-label="Search products"
                aria-expanded={isSearchOpen}
                className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 hover:text-primary hover:bg-primary/5 transition-colors"
              >
                <Search size={19} />
              </button>

              <AnimatePresence>
                {isSearchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-3 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-100 p-3 z-[100]"
                  >
                    <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                      <Search size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search corporate gifts, mugs, diaries..."
                        aria-label="Search gifts"
                        className="w-full pl-10 pr-20 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-primary focus:outline-none transition-colors"
                      />
                      <button
                        type="submit"
                        className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-dark transition-colors"
                      >
                        Go
                      </button>
                    </form>

                    {/* Live Suggestions */}
                    {searchQuery.trim().length >= 2 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 max-h-72 overflow-y-auto">
                        {searching ? (
                          <div className="py-6 text-center text-xs text-slate-400">Searching...</div>
                        ) : suggestions.length > 0 ? (
                          <div className="space-y-1">
                            {suggestions.map((item) => (
                              <Link
                                key={item.id}
                                to={`/products/${item.slug}`}
                                onClick={() => setIsSearchOpen(false)}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors group"
                              >
                                <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                  <img
                                    src={getImageUrl(item.image)}
                                    alt=""
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                                <div className="min-w-0 flex-grow">
                                  <p className="text-xs font-semibold text-secondary group-hover:text-primary truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {parseFloat(item.discount_price || item.price) === 0
                                      ? 'Price on Request'
                                      : `₹${parseFloat(item.discount_price || item.price).toLocaleString('en-IN')}`}
                                    {item.category_name ? ` • ${item.category_name}` : ''}
                                  </p>
                                </div>
                                <ArrowRight size={14} className="text-slate-300 group-hover:text-primary shrink-0" />
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <div className="py-5 text-center text-xs text-slate-400">
                            No products matched "{searchQuery.trim()}"
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Wishlist Icon */}
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 hover:text-primary hover:bg-primary/5 transition-colors"
            >
              <Heart size={19} />
            </Link>

            {/* Cart Icon */}
            <Link
              to="/cart"
              aria-label={`Shopping cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-600 hover:text-primary hover:bg-primary/5 transition-colors"
            >
              <ShoppingCart size={19} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-primary text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                  {cartCount}
                </span>
              )}
            </Link>

            <div className="h-5 w-px bg-slate-200 mx-1" aria-hidden="true" />

            {/* Bulk Orders Button */}
            <Link
              to="/bulk-orders"
              onClick={handleNavLinkClick}
              className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-secondary/20 text-secondary hover:border-primary hover:text-primary hover:bg-primary/5 transition-all"
            >
              <Package size={14} />
              <span>Bulk Orders</span>
            </Link>

            {/* Account / Login */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onMouseEnter={() => setIsUserDropdownOpen(true)}
                  onClick={() => setIsUserDropdownOpen((prev) => !prev)}
                  aria-label="Account menu"
                  aria-expanded={isUserDropdownOpen}
                  className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center shadow-sm">
                    <User size={16} />
                  </div>
                  <span className="hidden xl:inline text-xs font-bold text-secondary max-w-[96px] truncate">
                    {user.username}
                  </span>
                </button>

                <AnimatePresence>
                  {isUserDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      onMouseLeave={() => setIsUserDropdownOpen(false)}
                      className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100]"
                    >
                      <div className="p-4 bg-slate-50 border-b border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                          Signed in as
                        </p>
                        <p className="text-sm font-bold text-secondary truncate">
                          {user.email || user.username}
                        </p>
                      </div>

                      <div className="p-2">
                        <Link
                          to="/orders"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-primary/5 hover:text-primary transition-colors"
                        >
                          <Gift size={16} />
                          My Orders
                        </Link>
                        <Link
                          to="/wishlist"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-primary/5 hover:text-primary transition-colors"
                        >
                          <Heart size={16} className="text-primary" />
                          Wishlist
                        </Link>
                        {user.is_staff && (
                          <Link
                            to="/admin-panel"
                            onClick={() => setIsUserDropdownOpen(false)}
                            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-primary hover:bg-primary/5 transition-colors"
                          >
                            <User size={16} />
                            Admin Dashboard
                          </Link>
                        )}
                      </div>

                      <div className="p-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            logout();
                            navigate('/login');
                            setIsUserDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <LogOut size={16} />
                          Logout
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  aria-label="Account login"
                  className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center text-slate-600 hover:text-primary hover:bg-primary/5 transition-colors"
                >
                  <User size={19} />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm shadow-primary/20 transition-all active:scale-95"
                >
                  Login
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Actions */}
          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(true);
              }}
              aria-label="Search"
              className="p-2 rounded-lg text-slate-600 hover:text-primary"
            >
              <Search size={21} />
            </button>
            <Link to="/wishlist" aria-label="Wishlist" className="p-2 rounded-lg text-slate-600 hover:text-primary">
              <Heart size={21} />
            </Link>
            <Link to="/cart" aria-label="Shopping cart" className="relative p-2 rounded-lg text-slate-600 hover:text-primary">
              <ShoppingCart size={21} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-primary text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white">
                  {cartCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
              className="p-2 rounded-lg text-secondary bg-slate-100 hover:bg-slate-200 transition-colors"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            >
              {isMobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-slate-100 overflow-hidden shadow-2xl"
          >
            <div className="flex flex-col p-5 space-y-4">
              {/* Mobile Search */}
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search size={16} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search corporate gifts..."
                  aria-label="Search gifts"
                  className="w-full pl-10 pr-20 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold"
                >
                  Search
                </button>
              </form>

              <div className="flex flex-col space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={handleNavLinkClick}
                    className={`px-3 py-2.5 rounded-xl text-base font-semibold transition-colors ${
                      location.pathname === link.path
                        ? 'text-primary bg-primary/5'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}
                <Link
                  to="/bulk-orders"
                  onClick={handleNavLinkClick}
                  className={`px-3 py-2.5 rounded-xl text-base font-semibold flex items-center gap-2.5 ${
                    location.pathname === '/bulk-orders'
                      ? 'text-primary bg-primary/5'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Package size={18} /> Bulk Orders
                </Link>
                <Link
                  to="/orders"
                  onClick={handleNavLinkClick}
                  className="px-3 py-2.5 rounded-xl text-base font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                >
                  <Gift size={18} /> My Orders
                </Link>
                <Link
                  to="/wishlist"
                  onClick={handleNavLinkClick}
                  className="px-3 py-2.5 rounded-xl text-base font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                >
                  <Heart size={18} className="text-primary" /> Wishlist
                </Link>
                {user?.is_staff && (
                  <Link
                    to="/admin-panel"
                    onClick={handleNavLinkClick}
                    className="px-3 py-2.5 rounded-xl text-base font-semibold text-primary hover:bg-primary/5"
                  >
                    Admin Dashboard
                  </Link>
                )}
              </div>

              {user ? (
                <div className="border-t border-slate-100 pt-4 flex justify-between items-center">
                  <div className="flex items-center gap-2.5 text-secondary font-bold text-sm">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <User size={18} />
                    </div>
                    <span>{user.username}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/login');
                      handleNavLinkClick();
                    }}
                    className="text-red-600 font-bold text-sm flex items-center gap-1.5 px-3.5 py-2 bg-red-50 rounded-xl"
                  >
                    <LogOut size={16} /> Logout
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={handleNavLinkClick}
                  className="btn-primary w-full text-center py-3 text-sm"
                >
                  Login to Account
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
