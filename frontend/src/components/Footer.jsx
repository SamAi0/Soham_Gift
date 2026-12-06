import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, ArrowUpRight, ChevronDown } from 'lucide-react';

const InstagramIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
);

const Footer = () => {
  const [openSection, setOpenSection] = useState(null);

  const toggleSection = (key) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  return (
    <footer className="bg-secondary text-white pt-10 pb-10 sm:py-12 overflow-hidden relative border-t border-white/5">
      <div className="container-custom relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-10 mb-8">
          {/* Company Info */}
          <div className="space-y-4">
            <Link to="/" className="inline-block group">
              <div className="bg-white px-3.5 py-2 rounded-2xl inline-flex items-center shadow-lg transition-transform group-hover:scale-105">
                <img
                  src="/logo-transparent.png"
                  alt="Soham Gifting"
                  className="h-8 sm:h-9 w-auto object-contain"
                />
              </div>
            </Link>
            <p className="text-slate-300 leading-relaxed font-normal text-sm max-w-xs">
              Elevating corporate gifting with personalized, premium solutions from Mumbai.
            </p>
            <p className="text-slate-300 text-xs font-medium">
              GSTIN: Available on tax invoice • Pan-India B2B delivery
            </p>
            <div className="flex items-center gap-3">
              {[
                { Icon: InstagramIcon, url: 'https://www.instagram.com/sohamdigitalpress', label: 'Instagram' },
              ].map(({ Icon, url, label }) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-primary transition-all duration-300 group"
                >
                  <Icon className="w-4 h-4 text-slate-400 group-hover:text-white" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links (Collapsible on mobile) */}
          <div className="border-t border-white/10 pt-4 md:border-none md:pt-0">
            <button
              type="button"
              onClick={() => toggleSection('explore')}
              aria-expanded={openSection === 'explore'}
              className="w-full flex items-center justify-between md:pointer-events-none mb-2 md:mb-4 text-left"
            >
              <h4 className="text-white font-bold uppercase tracking-widest text-xs">Explore</h4>
              <ChevronDown
                size={16}
                className={`text-slate-400 md:hidden transition-transform duration-200 ${
                  openSection === 'explore' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul className={`space-y-2.5 ${openSection === 'explore' ? 'block pb-2' : 'hidden md:block'}`}>
              {[
                { name: 'Home', path: '/' },
                { name: 'Our Catalog', path: '/products' },
                { name: 'Bulk Orders', path: '/bulk-orders' },
                { name: 'Contact Us', path: '/contact' },
                { name: 'Our Story', path: '/about' },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.path}
                    className="text-slate-400 hover:text-white transition-colors flex items-center gap-2 group text-sm font-medium py-0.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-primary/40 group-hover:bg-primary transition-colors" />
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Collections (Collapsible on mobile) */}
          <div className="border-t border-white/10 pt-4 md:border-none md:pt-0">
            <button
              type="button"
              onClick={() => toggleSection('collections')}
              aria-expanded={openSection === 'collections'}
              className="w-full flex items-center justify-between md:pointer-events-none mb-2 md:mb-4 text-left"
            >
              <h4 className="text-white font-bold uppercase tracking-widest text-xs">Collections</h4>
              <ChevronDown
                size={16}
                className={`text-slate-400 md:hidden transition-transform duration-200 ${
                  openSection === 'collections' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul className={`space-y-2.5 ${openSection === 'collections' ? 'block pb-2' : 'hidden md:block'}`}>
              {[
                { name: 'Corporate Gift Sets', search: 'Gift Set' },
                { name: 'Drinkware & Bottles', search: 'Bottle' },
                { name: 'Diaries & Stationery', search: 'Diary' },
                { name: 'Pen & Keychain Sets', search: 'Pen' },
              ].map((cat) => (
                <li key={cat.name}>
                  <Link
                    to={`/products?search=${encodeURIComponent(cat.search)}`}
                    className="text-slate-400 hover:text-white transition-colors flex items-center justify-between group text-sm font-medium py-0.5"
                  >
                    <span>{cat.name}</span>
                    <ArrowUpRight
                      size={14}
                      className="opacity-0 group-hover:opacity-100 transition-all -translate-x-1 group-hover:translate-x-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div className="border-t border-white/10 pt-4 md:border-none md:pt-0">
            <h4 className="text-white font-bold mb-4 uppercase tracking-widest text-xs">Get In Touch</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-primary shrink-0 border border-white/5">
                  <MapPin size={16} />
                </div>
                <span className="text-slate-400 text-sm leading-relaxed">Airoli, Navi Mumbai, India</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-primary shrink-0 border border-white/5">
                  <Phone size={16} />
                </div>
                <a href="tel:+918169975287" className="text-slate-300 hover:text-white text-sm font-bold transition-colors">
                  +91 81699 75287
                </a>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-primary shrink-0 border border-white/5">
                  <Mail size={16} />
                </div>
                <a
                  href="mailto:corporate@sohamgift.com"
                  className="text-slate-300 hover:text-white text-sm font-medium break-all transition-colors"
                >
                  corporate@sohamgift.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-4 text-center sm:text-left">
          <p className="text-slate-500 text-xs sm:text-sm">
            © {new Date().getFullYear()} <span className="text-white font-bold">Soham Gift</span>. India.
          </p>
          <div className="flex items-center gap-6 sm:gap-10">
            <Link to="/privacy-policy" className="text-slate-400 hover:text-white text-xs font-bold transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-of-service" className="text-slate-400 hover:text-white text-xs font-bold transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
