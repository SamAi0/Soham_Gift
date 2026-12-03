import { MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';

const WhatsAppButton = () => {
  const phoneNumber = '918169975287';
  const message = 'Hi Soham Gift, I am interested in your corporate gifting services.';
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 lg:bottom-8 lg:right-8 z-40 group"
    >
      <div className="hidden sm:block absolute inset-0 bg-[#25D366] rounded-full animate-ping opacity-20 group-hover:opacity-0 transition-opacity pointer-events-none" />
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative bg-[#25D366] text-white p-3.5 sm:p-4 rounded-full shadow-xl transition-transform duration-300 group-hover:scale-110 flex items-center justify-center border-2 border-white/40"
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" />

        {/* Desktop Hover Tooltip */}
        <div className="hidden sm:block absolute right-full mr-4 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap translate-x-3 group-hover:translate-x-0">
          Need help? Chat Now
          <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45" />
        </div>
      </a>
    </motion.div>
  );
};

export default WhatsAppButton;
