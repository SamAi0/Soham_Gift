import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  MessageCircle,
  ChevronDown,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import api from '../api';

const OFFICE_ADDRESS = 'Shop C, Jai Ganesh Society, opposite railway station, Sector 3, Airoli, Navi Mumbai, Maharashtra 400708';
const MAPS_QUERY = `Soham Gifting, ${OFFICE_ADDRESS}`;
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAPS_QUERY)}`;
const MAPS_EMBED_URL = `https://maps.google.com/maps?q=${encodeURIComponent(MAPS_QUERY)}&t=&z=17&ie=UTF8&iwloc=B&output=embed`;
const WHATSAPP_URL = `https://wa.me/918169975287?text=${encodeURIComponent('Hi Soham Gift, I would like to discuss corporate gifting requirements.')}`;

const FAQS = [
  {
    q: 'What is the minimum order quantity (MOQ) for corporate gifts?',
    a: 'MOQ depends on the product and customization method. Reach out via the enquiry form or WhatsApp with your product interest and quantity for an exact quote.',
  },
  {
    q: 'Do you provide custom logo branding on gifts and packaging?',
    a: 'Yes, we support custom logo branding across corporate hampers, drinkware, stationery, and packaging.',
  },
  {
    q: 'Do you deliver across India?',
    a: 'Yes, we support pan-India corporate and bulk deliveries.',
  },
  {
    q: 'How quickly will I receive a quote after submitting an enquiry?',
    a: 'Our corporate gifting team typically responds within 1 business day (Mon–Fri: 10AM–7PM, Sat: 10AM–3PM).',
  },
];

const Contact = () => {
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    enquiryType: 'Corporate Gifting',
    quantity: '',
    budget: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError('Please fill in your name, email address, and message.');
      return;
    }

    setSubmitting(true);
    try {
      const subjectParts = [
        formData.enquiryType,
        formData.company ? `Company: ${formData.company}` : null,
        formData.quantity ? `Qty: ${formData.quantity}` : null,
        formData.budget ? `Budget: ${formData.budget}` : null,
      ].filter(Boolean);

      const fullMessage = formData.phone
        ? `Phone: ${formData.phone}\n\n${formData.message}`
        : formData.message;

      await api.post('contact/', {
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: subjectParts.join(' | ').slice(0, 200),
        message: fullMessage,
      });

      setSuccess('Thank you! Your enquiry has been submitted. Our team will contact you shortly.');
      setFormData({
        name: '',
        company: '',
        email: '',
        phone: '',
        enquiryType: 'Corporate Gifting',
        quantity: '',
        budget: '',
        message: '',
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit enquiry. Please try again or reach us via WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-6 md:pt-10 bg-slate-50 min-h-screen">
      <Helmet>
        <title>Contact Us | Soham Gifting - Corporate Gifting Enquiries</title>
        <meta
          name="description"
          content="Contact Soham Gifting in Airoli, Navi Mumbai for custom corporate gift hampers, bulk merchandise quotes, and pan-India delivery."
        />
        <link rel="canonical" href="https://sohamgifting.com/contact" />
        <meta property="og:title" content="Contact Us | Soham Gifting" />
        <meta
          property="og:description"
          content="Reach out to Soham Gifting for custom corporate gift hampers and bulk order quotes."
        />
        <meta property="og:url" content="https://sohamgifting.com/contact" />
      </Helmet>
      {/* Hero Section */}
      <section className="py-10 md:py-14 bg-white border-b border-slate-200">
        <div className="container-custom text-center">
          <span className="inline-block py-1 px-3.5 rounded-full bg-primary/10 text-primary text-xs font-semibold tracking-wide mb-4">
            Connect with Us
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-5 tracking-tight">
            Let&apos;s Discuss Your <span className="text-primary italic">Gifting</span> Goals
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed mb-7">
            Whether it&apos;s a small team appreciation or a global corporate event, our experts are ready to craft the perfect strategy for you.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href="#enquiry-form" className="btn-primary px-6 py-3 text-sm sm:text-base">
              Send an Enquiry <ArrowRight size={16} />
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline px-6 py-3 text-sm sm:text-base"
            >
              <MessageCircle size={16} /> Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Contact Information Cards */}
      <section className="container-custom py-10 md:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Registered Office */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <MapPin size={22} />
            </div>
            <h2 className="text-base font-bold text-slate-900 mb-2">Registered Office</h2>
            <p className="text-slate-600 text-sm leading-relaxed mb-4 flex-1">{OFFICE_ADDRESS}</p>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Get Directions &rarr;
            </a>
          </div>

          {/* Call Center */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <Phone size={22} />
            </div>
            <h2 className="text-base font-bold text-slate-900 mb-2">Call Center</h2>
            <div className="flex flex-col gap-1 text-sm text-slate-600 mb-4 flex-1">
              <a href="tel:+918169975287" className="hover:text-primary font-medium">+91 81699 75287</a>
              <a href="tel:+917021495439" className="hover:text-primary font-medium">+91 70214 95439</a>
            </div>
            <a href="tel:+918169975287" className="text-xs font-semibold text-primary hover:underline">
              Call Now &rarr;
            </a>
          </div>

          {/* Email Address */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <Mail size={22} />
            </div>
            <h2 className="text-base font-bold text-slate-900 mb-2">Email Address</h2>
            <p className="text-slate-600 text-sm font-medium break-all mb-4 flex-1">corporate@sohamgift.com</p>
            <a href="mailto:corporate@sohamgift.com" className="text-xs font-semibold text-primary hover:underline">
              Send Email &rarr;
            </a>
          </div>

          {/* Business Hours */}
          <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl border border-slate-200 shadow-sm h-full">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-4">
              <Clock size={22} />
            </div>
            <h2 className="text-base font-bold text-slate-900 mb-2">Business Hours</h2>
            <p className="text-slate-600 text-sm leading-relaxed mb-4 flex-1">
              Mon - Fri: 10AM - 7PM<br />Sat: 10AM - 3PM
            </p>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-primary hover:underline"
            >
              WhatsApp Chat &rarr;
            </a>
          </div>
        </div>
      </section>

      {/* Enquiry Form & Map */}
      <section id="enquiry-form" className="container-custom pb-12">
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Form */}
          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Corporate Enquiry Form</h2>
            <p className="text-sm text-slate-600 mb-6">
              Share your requirements and our team will get back to you with tailored options.
            </p>

            {success && (
              <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 size={18} /> {success}
              </div>
            )}
            {error && (
              <div role="alert" className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name <span className="text-primary">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Your full name"
                    className="input-standard"
                  />
                </div>
                <div>
                  <label htmlFor="contact-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Company Name
                  </label>
                  <input
                    id="contact-company"
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="Your organization"
                    className="input-standard"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address <span className="text-primary">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="name@company.com"
                    className="input-standard"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="input-standard"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="contact-type" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Enquiry Type
                  </label>
                  <select
                    id="contact-type"
                    value={formData.enquiryType}
                    onChange={(e) => setFormData({ ...formData, enquiryType: e.target.value })}
                    className="input-standard"
                  >
                    <option value="Corporate Gifting">Corporate Gifting</option>
                    <option value="Employee Onboarding">Employee Onboarding</option>
                    <option value="Festive Hampers">Festive Hampers</option>
                    <option value="Custom Branding">Custom Branding</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-qty" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Approximate Quantity
                  </label>
                  <input
                    id="contact-qty"
                    type="text"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="e.g. 100 units"
                    className="input-standard"
                  />
                </div>
                <div>
                  <label htmlFor="contact-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Budget Range
                  </label>
                  <input
                    id="contact-budget"
                    type="text"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                    placeholder="e.g. ₹500–₹1,500"
                    className="input-standard"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Message / Requirements <span className="text-primary">*</span>
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Tell us about your gifting requirements, customization, and delivery timeline..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full sm:w-auto px-8 py-3 text-sm sm:text-base disabled:opacity-60"
              >
                <Send size={16} /> {submitting ? 'Sending...' : 'Submit Enquiry'}
              </button>
            </form>
          </div>

          {/* Map & FAQ */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900">Office Location</span>
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open in Maps
                </a>
              </div>
              <iframe
                title="Soham Gifting Registered Office Map"
                src={MAPS_EMBED_URL}
                className="w-full h-64 border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4">Frequently Asked Questions</h2>
              <div className="space-y-3">
                {FAQS.map((item, idx) => (
                  <div key={item.q} className="border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={openFaq === idx}
                      onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 text-slate-500 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {openFaq === idx && (
                      <div className="px-4 pb-3 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-2">
                        {item.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Contact;
