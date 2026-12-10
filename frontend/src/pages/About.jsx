import { Heart, Target, TrendingUp, ShieldCheck, Award, Zap, Users, Sparkles, Truck, PackageCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const About = () => {
  return (
    <div className="pt-8 md:pt-12 bg-slate-50 min-h-screen">
      <Helmet>
        <title>About Us | Soham Gifting - Corporate Gifting Partner Since 2019</title>
        <meta
          name="description"
          content="Learn about Soham Gifting, a corporate gifting partner in Navi Mumbai serving 500+ enterprise clients with custom-branded hampers and pan-India delivery since 2019."
        />
        <link rel="canonical" href="https://sohamgifting.com/about" />
        <meta property="og:title" content="About Us | Soham Gifting" />
        <meta
          property="og:description"
          content="Serving 500+ enterprise clients with custom-branded corporate gift hampers and pan-India delivery since 2019."
        />
        <meta property="og:url" content="https://sohamgifting.com/about" />
      </Helmet>
      {/* Hero Section */}
      <section className="py-10 md:py-16 container-custom overflow-hidden relative">
         <div className="grid lg:grid-cols-2 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
            >
               <span className="inline-block py-1 px-3 rounded-full bg-primary/10 text-primary text-[10px] font-black uppercase tracking-[0.3em] mb-4">Our Legacy</span>
               <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-6 leading-tight tracking-tight">Redefining <span className="text-primary italic">Excellence</span> in Gifting</h1>
               <p className="text-lg text-slate-500 leading-relaxed mb-8 font-light">
                 Since 2019, Soham Gift has been at the forefront of the corporate gifting revolution in India, transforming simple exchanges into powerful brand statements.
               </p>
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 h-full">
                    <p className="text-3xl font-bold text-slate-900 mb-1 tracking-tight">500+</p>
                    <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Enterprise Clients</p>
                  </div>
                  <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 h-full">
                    <p className="text-3xl font-bold text-slate-900 mb-1 tracking-tight">10k+</p>
                    <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Success Stories</p>
                  </div>
               </div>
            </motion.div>
            <div className="relative">
               <img 
                 src="https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&q=80&w=1200" 
                 className="rounded-2xl shadow-md w-full h-[360px] sm:h-[420px] object-cover"
                 alt="Our Story"
               />
               <div className="absolute bottom-5 left-5 bg-white/95 backdrop-blur-sm rounded-2xl p-5 border border-slate-200 shadow-sm max-w-[240px]">
                  <Award className="text-primary mb-2" size={24} />
                  <p className="text-slate-900 font-bold leading-snug text-sm">Awarded Best Corporate Gifting Partner 2023</p>
               </div>
            </div>
         </div>
      </section>

      {/* Values Section */}
      <section className="bg-slate-900 py-12 md:py-20 relative overflow-hidden">
         <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(217,22,86,0.1),transparent_70%)]"></div>
         
         <div className="container-custom relative z-10">
            <div className="text-center mb-12">
               <span className="text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-3 inline-block">The DNA of Our Service</span>
               <h2 className="text-3xl md:text-5xl font-bold text-white tracking-tight">Our Core <span className="text-primary italic">Values</span></h2>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
               {[
                 { icon: Heart, title: 'Client Centricity', desc: 'We build long-term relationships through empathy.' },
                 { icon: ShieldCheck, title: 'Absolute Quality', desc: 'Rigorous 3-step quality assurance.' },
                 { icon: Zap, title: 'Rapid Execution', desc: 'Ensuring your appreciation arrives precisely on time.' },
                 { icon: Users, title: 'Social Impact', desc: 'Support local artisans in our premium collections.' }
               ].map((item, idx) => (
                 <motion.div 
                   key={idx}
                   initial={{ opacity: 0, y: 20 }}
                   whileInView={{ opacity: 1, y: 0 }}
                   viewport={{ once: true }}
                   transition={{ delay: idx * 0.1 }}
                   className="p-6 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors duration-200 group h-full flex flex-col"
                 >
                    <div className="w-12 h-12 bg-primary/20 text-primary rounded-xl flex items-center justify-center mb-5 group-hover:bg-primary group-hover:text-white transition-colors duration-200">
                       <item.icon size={22} />
                    </div>
                    <h4 className="text-lg font-bold text-white mb-2">{item.title}</h4>
                    <p className="text-slate-300 text-sm leading-relaxed">{item.desc}</p>
                 </motion.div>
               ))}
            </div>
         </div>
      </section>

      {/* Mission Vision */}
      <section className="py-12 md:py-20 container-custom">
         <div className="grid md:grid-cols-2 gap-8">
            <motion.div 
               whileHover={{ y: -5 }}
               className="bg-white p-6 rounded-2xl shadow-premium border border-slate-100 flex flex-col items-center text-center group transition-all duration-500"
            >
               <div className="w-16 h-16 bg-slate-50 rounded-2xl shadow-sm flex items-center justify-center mb-6 text-primary group-hover:bg-primary group-hover:text-white transition-all duration-500">
                  <Target size={32} />
               </div>
               <h3 className="text-2xl font-bold text-slate-900 mb-4 tracking-tight">Our Mission</h3>
               <p className="text-slate-500 text-base font-light leading-relaxed">
                 To empower businesses with a world-class gifting ecosystem that combines human emotion with technological precision.
               </p>
            </motion.div>
            
            <motion.div 
               whileHover={{ y: -5 }}
               className="bg-white p-6 rounded-2xl shadow-premium border border-slate-100 flex flex-col items-center text-center group transition-all duration-500"
            >
               <div className="w-16 h-16 bg-slate-50 rounded-2xl shadow-sm flex items-center justify-center mb-6 text-primary group-hover:bg-primary group-hover:text-white transition-all duration-500">
                  <TrendingUp size={32} />
               </div>
               <h3 className="text-2xl font-bold text-slate-900 mb-4 tracking-tight">Our Vision</h3>
               <p className="text-slate-500 text-base font-light leading-relaxed">
                 To be the global benchmark for corporate gifting, expressing gratitude through curated, impactful gifts.
               </p>
            </motion.div>
         </div>
      </section>

      {/* Why Choose Soham Gifting */}
      <section className="py-12 container-custom">
         <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-primary font-semibold uppercase tracking-widest text-xs mb-2 inline-block">Why Choose Us</span>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900">Why Choose Soham Gifting</h2>
         </div>
         <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Sparkles, title: 'Personalised Solutions', desc: 'Tailored corporate gift hampers and custom branding designed around your brand identity.' },
              { icon: Truck, title: 'Reliable Delivery', desc: 'Dependable pan-India logistics ensuring your corporate gifts arrive safely and on schedule.' },
              { icon: PackageCheck, title: 'Thoughtful Curation', desc: 'Carefully selected products that leave a lasting impression on clients and teams.' },
            ].map((item) => (
              <div key={item.title} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full flex flex-col">
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                  <item.icon size={22} />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
         </div>
      </section>

      {/* CTA Section */}
      <section className="pb-12 container-custom">
         <div className="max-w-3xl mx-auto bg-primary px-6 py-7 md:py-9 rounded-2xl text-white text-center shadow-sm">
            <h2 className="text-2xl md:text-3xl font-bold mb-5 tracking-tight">
              Ready to start your <span className="italic font-serif">gifting journey?</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
               <Link to="/products" className="bg-white text-primary px-6 py-3 rounded-xl font-semibold text-sm sm:text-base hover:bg-slate-900 hover:text-white transition-colors duration-200">View Collections</Link>
               <Link to="/contact" className="bg-slate-900/20 border border-white/25 px-6 py-3 rounded-xl font-semibold text-sm sm:text-base hover:bg-slate-900 transition-colors duration-200">Talk to an Expert</Link>
            </div>
         </div>
      </section>
    </div>
  );
};

export default About;

