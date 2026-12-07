import { Link, useLocation } from 'react-router-dom';
import { Home, Grid, FileText, MessageCircle, User } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useIsCustomizeView } from '../hooks/useIsCustomizeView';

const BottomTabBar = () => {
  const { pathname } = useLocation();
  const isCustomizeView = useIsCustomizeView();
  const { cart } = useCart();
  const { user } = useAuth();

  const isProductDetail = /^\/products\/[^/]+/.test(pathname);
  if (pathname.startsWith('/checkout') || isCustomizeView || isProductDetail) {
    return null;
  }

  const itemCount = cart?.items?.reduce((sum, item) => sum + (item.quantity || 1), 0) || 0;
  const accountPath = user ? '/profile' : '/login';

  const tabs = [
    { label: 'Home', to: '/', icon: Home, active: pathname === '/' },
    { label: 'Products', to: '/products', icon: Grid, active: pathname.startsWith('/products') },
    { label: 'Quote list', to: '/cart', icon: FileText, active: pathname === '/cart', badge: itemCount },
    {
      label: 'WhatsApp',
      href: 'https://wa.me/918169975287?text=' + encodeURIComponent('Hi Soham Gifting, I would like a bulk quote.'),
      icon: MessageCircle,
      external: true,
    },
    { label: 'Account', to: accountPath, icon: User, active: pathname === '/profile' || pathname === '/login' },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[56px]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const baseClass = `relative flex flex-col items-center justify-center min-w-[44px] h-full text-xs transition-colors ${
            tab.active ? 'text-[#d81b5a] font-semibold' : 'text-slate-600 font-medium'
          }`;

          if (tab.external) {
            return (
              <a
                key={tab.label}
                href={tab.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={tab.label}
                className={baseClass}
              >
                <Icon size={20} />
                <span className="mt-0.5 leading-none">{tab.label}</span>
              </a>
            );
          }

          return (
            <Link
              key={tab.label}
              to={tab.to}
              aria-label={tab.label}
              aria-current={tab.active ? 'page' : undefined}
              className={baseClass}
            >
              <div className="relative">
                <Icon size={20} />
                {tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#d81b5a] text-white text-[10px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5 leading-none">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomTabBar;
