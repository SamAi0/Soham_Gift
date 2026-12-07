import { MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useIsCustomizeView } from '../hooks/useIsCustomizeView';

const WhatsAppButton = () => {
  const { pathname } = useLocation();
  const isCustomizeView = useIsCustomizeView();
  if (pathname.startsWith('/checkout') || isCustomizeView) return null;

  const phoneNumber = '918169975287';
  const message = 'Hi Soham Gifting, I am interested in your corporate gifting services.';
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  return (
    <div className="hidden md:block fixed bottom-6 right-6 z-40 group">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative bg-[#25D366] hover:bg-[#20bd5a] text-white w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-md transition-colors duration-200 flex items-center justify-center border border-white/30"
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" />

        {/* Desktop Hover Tooltip */}
        <div className="hidden sm:block absolute right-full mr-3 bg-slate-900 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap">
          Need help? Chat Now
          <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45" />
        </div>
      </a>
    </div>
  );
};

export default WhatsAppButton;
