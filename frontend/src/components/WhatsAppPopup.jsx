import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { X, ArrowRight } from 'lucide-react';
import WhatsAppLogo from './WhatsAppLogo';

const WHATSAPP_NUMBER = '918169975287';
const MAX_SHOWS_PER_SESSION = 5;
const INITIAL_DELAY_MS = 10000; // 10 seconds for first 2 popups
const FOLLOWUP_DELAY_MS = 60000; // 1 minute gap after first 2 popups

const EXCLUDED_PATHS = [
  '/login',
  '/register',
  '/reset-password',
  '/auth/callback',
  '/admin-panel',
  '/checkout',
];

const QUICK_TOPICS = [
  'Employee Joining Kits',
  'Festive Gift Hampers',
  'Custom Bottles & Diaries',
  'Bulk Corporate Order',
];

const WhatsAppPopup = () => {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [showCount, setShowCount] = useState(0);
  const [dismissedPermanently, setDismissedPermanently] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState(QUICK_TOPICS[0]);

  const isExcluded = EXCLUDED_PATHS.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (isExcluded) {
      setVisible(false);
      return;
    }

    if (dismissedPermanently || showCount >= MAX_SHOWS_PER_SESSION || visible) {
      return;
    }

    const delay = showCount < 2 ? INITIAL_DELAY_MS : FOLLOWUP_DELAY_MS;
    const timer = setTimeout(() => {
      setVisible(true);
      setShowCount((prev) => prev + 1);
    }, delay);

    return () => clearTimeout(timer);
  }, [isExcluded, visible, showCount, dismissedPermanently]);

  const handleClose = () => {
    setVisible(false);
  };

  const handleWhatsAppRedirect = () => {
    const pageUrl = window.location.href;
    const message = `Hi Soham Gifting, I'm interested in ${selectedTopic}. I was browsing: ${pageUrl}`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setDismissedPermanently(true);
    setVisible(false);
  };

  if (!visible || isExcluded) return null;

  return (
    <div
      role="dialog"
      aria-label="Quick WhatsApp quote"
      className="fixed bottom-24 right-4 sm:bottom-24 sm:right-6 z-[60] w-[calc(100vw-2rem)] max-w-sm bg-white border border-stone-200 rounded-2xl shadow-premium p-5 animate-fade-in-down"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#25D366]/15 text-[#25D366] flex items-center justify-center shrink-0">
            <WhatsAppLogo size={20} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 leading-snug">
              Need bulk corporate pricing?
            </h3>
            <p className="text-xs text-zinc-500">
              Get a quick quote directly on WhatsApp
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close WhatsApp popup"
          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-stone-100 transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setSelectedTopic(topic)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedTopic === topic
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-stone-50 text-zinc-700 border-stone-200 hover:border-zinc-300'
            }`}
          >
            {topic}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={handleWhatsAppRedirect}
        className="w-full py-2.5 px-4 bg-[#25D366] hover:bg-[#128C7E] text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <WhatsAppLogo size={17} />
        <span>Chat on WhatsApp</span>
        <ArrowRight size={15} />
      </button>
    </div>
  );
};

export default WhatsAppPopup;
