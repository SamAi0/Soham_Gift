import { MapPin, Phone, Mail, Clock } from 'lucide-react';

const Contact = () => {
  return (
    <div className="pt-6 md:pt-10 bg-slate-50 min-h-screen">
      {/* Header Section */}
      <section className="py-10 md:py-14 bg-white border-b border-slate-200">
        <div className="container-custom text-center">
          <span className="inline-block py-1 px-3.5 rounded-full bg-primary/10 text-primary text-xs font-semibold tracking-wide mb-4">
            Connect with Us
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-5 tracking-tight">
            Let&apos;s Discuss Your <span className="text-primary italic">Gifting</span> Goals
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Whether it&apos;s a small team appreciation or a global corporate event, our experts are ready to craft the perfect strategy for you.
          </p>
        </div>
      </section>

      <div className="container-custom py-10 md:py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">Our Information</h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Reach out to us directly or visit our office. Our team is committed to providing premium support for all your corporate requirements.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Office Address */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-primary border border-slate-200 mb-4">
              <MapPin size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Registered Office</h3>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Shop+C,+Jai+Ganesh+Society,+Sector+3,+Airoli,+Navi+Mumbai+-+400708"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-600 hover:text-primary text-sm leading-relaxed transition-colors"
            >
              Shop C, Jai Ganesh Society, Sector 3, Airoli, Navi Mumbai - 400708
            </a>
          </div>

          {/* Phone */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-primary border border-slate-200 mb-4">
              <Phone size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Call Center</h3>
            <div className="flex flex-col gap-1 text-sm text-slate-600">
              <a href="tel:+918169975287" className="hover:text-primary font-medium transition-colors">
                +91 81699 75287
              </a>
              <a href="tel:+917021495439" className="hover:text-primary font-medium transition-colors">
                +91 70214 95439
              </a>
            </div>
          </div>

          {/* Email */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-primary border border-slate-200 mb-4">
              <Mail size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Email Address</h3>
            <a
              href="mailto:corporate@sohamgift.com"
              className="text-slate-600 hover:text-primary text-sm font-medium transition-colors break-all"
            >
              corporate@sohamgift.com
            </a>
          </div>

          {/* Business Hours */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-primary border border-slate-200 mb-4">
              <Clock size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Business Hours</h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Mon - Fri: 10AM - 7PM<br />Sat: 10AM - 3PM
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;
