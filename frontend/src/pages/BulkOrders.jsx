import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  CalendarHeart,
  Store,
  UtensilsCrossed,
  PackageCheck,
  Palette,
  Truck,
  Headset,
  ArrowRight,
  MessageCircle,
  CheckCircle2,
} from 'lucide-react';
import BulkOrderForm from '../components/BulkOrderForm';

const INDUSTRIES = [
  {
    title: 'Corporates',
    desc: 'Employee onboarding kits, milestone rewards, and executive gifting tailored to your brand.',
    icon: Building2,
  },
  {
    title: 'Event Planners',
    desc: 'Custom conference kits, speaker mementos, and curated attendee hampers delivered on schedule.',
    icon: CalendarHeart,
  },
  {
    title: 'Retail Stores',
    desc: 'Branded merchandise, seasonal gift packs, and high-margin promotional accessories.',
    icon: Store,
  },
  {
    title: 'Restaurants & Hospitality',
    desc: 'Custom-branded hospitality merchandise, festive hampers, and staff appreciation kits.',
    icon: UtensilsCrossed,
  },
];

const SOLUTIONS = [
  {
    title: 'Employee Welcome Kits',
    query: 'Kit',
    tag: 'Onboarding',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/sr%20294%20hydrox%20black%20bottle%20pen%20keychain.png',
  },
  {
    title: 'Corporate Gift Hampers',
    query: 'Gift',
    tag: 'Executive',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20-%20Ring%20Bottle%20%28500ml%29%20-%201854.png',
  },
  {
    title: 'Customized Merchandise',
    query: 'Bottle',
    tag: 'Branded',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20cup%20923.png',
  },
  {
    title: 'Festive Gift Collections',
    query: 'Box',
    tag: 'Diwali & Events',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20-%20Brown%20Certicate%20Folder%20%28Portrait%29-%201504.png',
  },
  {
    title: 'Executive Desk Organizers',
    query: 'Stand',
    tag: 'Workspace',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20-%20BTC%204269%20Pen%20Stand%20-%201465.png',
  },
  {
    title: 'Branded Drinkware & Mugs',
    query: 'Cup',
    tag: 'Daily Use',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20Cup%20925.png',
  },
  {
    title: 'Event & Conference Giveaways',
    query: 'Pen',
    tag: 'Events',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20Cup%20927.png',
  },
  {
    title: 'Premium Ceramic Collections',
    query: 'Cup',
    tag: 'Hospitality',
    img: 'https://ajxuiirzffiixitbwhdw.supabase.co/storage/v1/object/public/products/RC%20Cup%20929.png',
  },
];

const BENEFITS = [
  {
    title: 'Custom Branding',
    desc: 'Precision logo printing, engraving, and embossing across products.',
    icon: Palette,
  },
  {
    title: 'Quality Products',
    desc: 'Curated, durable corporate gifts inspected for finish and reliability.',
    icon: PackageCheck,
  },
  {
    title: 'Bulk Order Management',
    desc: 'Dedicated coordination for large-volume corporate and event orders.',
    icon: Truck,
  },
  {
    title: 'Dedicated Assistance',
    desc: 'Guidance from product shortlisting to final branding approval.',
    icon: Headset,
  },
];

const STEPS = [
  { step: '01', title: 'Share Your Requirements', desc: 'Tell us your quantity, budget, and occasion.' },
  { step: '02', title: 'Receive Your Quote', desc: 'Get curated options with transparent bulk pricing.' },
  { step: '03', title: 'Approve Your Design', desc: 'Review mockups and confirm your logo placement.' },
  { step: '04', title: 'Production', desc: 'Every unit is branded and quality-checked.' },
  { step: '05', title: 'Delivery', desc: 'Safe, on-time dispatch to your office or event venue.' },
];

const shuffleList = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const BulkOrders = () => {
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('product') || searchParams.get('qty')) {
      const el = document.getElementById('bulk-enquiry-form');
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }
  }, [searchParams]);
  const [solutions] = useState(() => shuffleList(SOLUTIONS));

  const whatsappUrl =
    'https://wa.me/918657631208?text=' +
    encodeURIComponent('Hi, I would like to request a corporate bulk gifting quote.');

  return (
    <div className="bg-[#F9FAFB] min-h-screen text-[#0E172D]">
      <Helmet>
        <title>Bulk Orders & Corporate Gifting | Soham Gifting</title>
        <meta
          name="description"
          content="Contact us for bulk corporate gifting solutions. We offer tailored gifts and special pricing for Corporates, Event Planners, and Retail Stores."
        />
      </Helmet>

      {/* 1. Hero Section */}
      <section className="bg-[#0E172D] text-white pt-28 pb-16 md:pt-36 md:pb-24 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#D71656]/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="container-custom relative z-10 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D71656]/15 border border-[#D71656]/30 text-[#FF4D8D] text-xs font-bold uppercase tracking-widest mb-5">
              CORPORATE GIFTING SOLUTIONS
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight mb-5">
              Corporate Gifting,{' '}
              <span className="text-[#D71656]">Crafted Around Your Brand.</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed mb-8 max-w-xl">
              Premium employee welcome kits, executive hampers, and custom-branded merchandise
              designed for modern enterprises, events, and hospitality brands.
            </p>
            <div className="flex flex-col sm:flex-row gap-3.5">
              <a
                href="#bulk-enquiry-form"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-sm transition-colors shadow-lg"
              >
                Request a Quote
                <ArrowRight size={16} />
              </a>
              <Link
                to="/products"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm transition-colors"
              >
                Explore Collections
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 sm:p-6 backdrop-blur-sm">
              <img
                src="https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80"
                alt="Corporate gifting hampers and branded merchandise"
                className="w-full h-64 sm:h-80 object-cover rounded-2xl"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Industry Selection */}
      <section className="py-14 md:py-20 bg-white border-b border-slate-100">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-[#D71656] text-xs font-bold uppercase tracking-widest">
              Industries We Serve
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0E172D] mt-2">
              Tailored Gifting for Every Sector
            </h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {INDUSTRIES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 rounded-2xl bg-[#F9FAFB] border border-slate-100 hover:border-[#D71656]/30 hover:shadow-md transition-all flex flex-col"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#D71656]/10 text-[#D71656] flex items-center justify-center mb-4">
                    <Icon size={20} />
                  </div>
                  <h3 className="font-bold text-base text-[#0E172D] mb-1.5">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Corporate Gifting Solutions */}
      <section className="py-14 md:py-20 bg-[#F9FAFB]">
        <div className="container-custom">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-[#D71656] text-xs font-bold uppercase tracking-widest">
                Curated Categories
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0E172D] mt-2">
                Corporate Gifting Solutions
              </h2>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#D71656] hover:underline"
            >
              Browse Full Catalog <ArrowRight size={15} />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 items-stretch">
            {solutions.map((sol) => (
              <Link
                key={sol.title}
                to={`/products?search=${encodeURIComponent(sol.query)}`}
                className="group h-full rounded-2xl bg-white border border-slate-100 hover:border-[#D71656]/30 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
              >
                <div className="h-32 sm:h-40 w-full bg-white p-3 sm:p-4 flex items-center justify-center border-b border-slate-100 shrink-0">
                  <img
                    src={sol.img}
                    alt={sol.title}
                    loading="lazy"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3 sm:p-4 flex items-center justify-between gap-2 flex-grow">
                  <div className="min-w-0">
                    <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-[#D71656] bg-[#D71656]/10 px-2 py-0.5 rounded-full mb-1">
                      {sol.tag}
                    </span>
                    <h3 className="text-xs sm:text-sm font-bold text-[#0E172D] group-hover:text-[#D71656] transition-colors line-clamp-2 h-[2.25rem] sm:h-[2.5rem] leading-[1.125rem] sm:leading-[1.25rem] overflow-hidden">
                      {sol.title}
                    </h3>
                  </div>
                  <ArrowRight size={14} className="text-slate-400 group-hover:text-[#D71656] shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Why Choose Soham Gifting */}
      <section className="py-14 md:py-20 bg-[#0E172D] text-white">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-[#FF4D8D] text-xs font-bold uppercase tracking-widest">
              The Soham Advantage
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold mt-2">Why Choose Soham Gifting</h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="p-5 rounded-2xl bg-white/5 border border-white/10 flex flex-col"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#D71656] text-white flex items-center justify-center mb-4">
                    <Icon size={18} />
                  </div>
                  <h3 className="font-bold text-base mb-1.5">{b.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. How It Works */}
      <section className="py-14 md:py-20 bg-white border-b border-slate-100">
        <div className="container-custom">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-[#D71656] text-xs font-bold uppercase tracking-widest">
              Simple Process
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0E172D] mt-2">How It Works</h2>
          </div>
          <div className="relative">
            <div className="hidden lg:block absolute top-8 left-10 right-10 h-0.5 bg-[#D71656]/20 z-0" />
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-5 border-l-2 border-[#D71656]/25 pl-4 lg:border-l-0 lg:pl-0 relative z-10">
              {STEPS.map((s) => (
                <div
                  key={s.step}
                  className="p-5 rounded-2xl bg-[#F9FAFB] border border-slate-100 relative"
                >
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#D71656] text-white text-sm font-black mb-3 shadow-sm">
                    {s.step}
                  </span>
                  <h3 className="font-bold text-sm sm:text-base text-[#0E172D] mb-1.5">{s.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Bulk Enquiry Form */}
      <section id="bulk-enquiry-form" className="py-10 bg-[#F9FAFB]">
        <div className="container-custom text-center max-w-2xl mx-auto mb-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0E172D]">
            Let&apos;s Create Something Special for Your Business.
          </h2>
        </div>
        <BulkOrderForm />
      </section>

      {/* 7. Final CTA */}
      <section className="py-14 md:py-20 bg-[#0E172D] text-white">
        <div className="container-custom text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest bg-[#D71656]/20 text-[#FF4D8D] px-3.5 py-1.5 rounded-full mb-4">
            <CheckCircle2 size={14} /> Ready to Get Started?
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold mb-6 leading-tight">
            Make Every Corporate Gift Memorable.
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#bulk-enquiry-form"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-sm transition-colors shadow-lg"
            >
              Request a Quote
              <ArrowRight size={16} />
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-white text-[#0E172D] hover:bg-slate-100 font-bold text-sm transition-colors shadow-lg"
            >
              <MessageCircle size={16} />
              WhatsApp Us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default BulkOrders;
