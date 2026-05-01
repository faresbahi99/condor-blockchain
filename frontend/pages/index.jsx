import { useEffect, useState, useCallback } from 'react';
import Header from '../components/layout/Header';
import ScrollToTop from '../components/common/ScrollToTop';
import Link from 'next/link';
import { useRouter } from 'next/router';
import api from '../lib/api';
import dynamic from 'next/dynamic';

const MapWithNoSSR = dynamic(() => import('../components/common/MapComponent'), { ssr: false });

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [apiError, setApiError] = useState(false);

  // جلب الإعدادات من الخادم
  useEffect(() => {
    api.get('/site-settings')
      .then(res => {
        setSettings(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load site settings:', err);
        setApiError(true);
        setLoading(false);
      });
  }, []);

  // جلب المستخدم من localStorage
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  const slides = settings?.heroSlides || [];
  const nextSlide = useCallback(() => {
    if (slides.length) {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }
  }, [slides.length]);

  const prevSlide = () => {
    setIsAutoPlaying(false);
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
    setTimeout(() => setIsAutoPlaying(true), 10000);
  };

  useEffect(() => {
    let interval;
    if (isAutoPlaying && slides.length > 0) {
      interval = setInterval(nextSlide, 6000);
    }
    return () => clearInterval(interval);
  }, [isAutoPlaying, nextSlide, slides.length]);

  const handleSignInClick = async (e) => {
    e.preventDefault();
    const pendingEmail = localStorage.getItem('pendingEmail');
    if (pendingEmail) {
      try {
        const res = await api.post('/auth/check-request-status', { email: pendingEmail });
        if (res.data.exists && res.data.status === 'PENDING') {
          router.push('/pending');
          return;
        } else if (res.data.exists && (res.data.status === 'REJECTED' || res.data.status === 'APPROVED')) {
          localStorage.removeItem('pendingEmail');
          router.push('/login');
          return;
        }
      } catch (err) {
        console.error(err);
      }
    }
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-center px-4">
        <div className="text-red-500 text-5xl mb-6">⚠️</div>
        <h2 className="text-2xl font-bold text-slate-900 mb-3">System Offline</h2>
        <p className="text-slate-600 max-w-md">
          Unable to establish a secure connection to the blockchain network. Please check your system configuration.
        </p>
      </div>
    );
  }

  if (!settings) {
    return <div className="min-h-screen flex items-center justify-center text-slate-600">System configuration not found. Please contact administration.</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans selection:bg-blue-600 selection:text-white">
      
      <Header />
      <ScrollToTop />

      {/* Hero Section */}
      <section id="home" className="relative h-screen pt-16 overflow-hidden bg-slate-900">
        <div className="absolute inset-0">
          <div className="flex transition-transform duration-1000 ease-[cubic-bezier(0.25,1,0.5,1)] h-full" style={{ transform: `translateX(-${currentSlide * 100}%)` }}>
            {slides.map((slide, idx) => (
              <div key={idx} className="w-full flex-shrink-0 relative h-full bg-cover bg-center" style={{ backgroundImage: `url(${slide.image})` }}>
                <div className="absolute inset-0 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-900/90 backdrop-blur-[2px]"></div>
                <div className="absolute inset-0 flex items-center justify-center text-center px-4 sm:px-6 lg:px-8">
                  <div className="max-w-5xl animate-fadeInUp">
                    <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold text-white tracking-tight mb-6 leading-tight">
                      {slide.title}
                    </h1>
                    <p className="text-lg sm:text-2xl text-slate-300 font-light max-w-3xl mx-auto mb-10">
                      {slide.subtitle}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {slides.length > 1 && (
            <>
              <button onClick={prevSlide} className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md text-white w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 z-20 group">
                <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button onClick={nextSlide} className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md text-white w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 z-20 group">
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
              <div className="absolute bottom-32 left-1/2 -translate-x-1/2 flex gap-3 z-20">
                {slides.map((_, idx) => (
                  <button key={idx} onClick={() => { setIsAutoPlaying(false); setCurrentSlide(idx); setTimeout(() => setIsAutoPlaying(true), 10000); }} className={`h-1.5 rounded-full transition-all duration-500 ${currentSlide === idx ? 'w-10 bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]' : 'w-4 bg-white/40 hover:bg-white/60'}`} />
                ))}
              </div>
            </>
          )}
        </div>
        
        <div className="relative z-10 h-full flex flex-col items-center justify-end pb-16 px-4">
          <div className="flex flex-col sm:flex-row gap-5 w-full sm:w-auto animate-fadeInUp" style={{ animationDelay: '0.2s' }}>
            <Link href={user ? (user.role === 'MANAGEMENT' ? '/dashboard' : user.role === 'DISTRIBUTOR' ? '/distributor' : user.role === 'FACTORY' ? '/factory' : '/pos') : '/register'} className="group relative w-full sm:w-auto inline-flex items-center justify-center px-10 py-4 text-base font-semibold text-white bg-blue-600 rounded-full overflow-hidden shadow-[0_0_30px_rgba(37,99,235,0.3)] hover:shadow-[0_0_50px_rgba(37,99,235,0.5)] transition-all duration-300">
              <span className="relative z-10 flex items-center gap-2">
                Access System
                <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </Link>
            <button onClick={handleSignInClick} className="w-full sm:w-auto px-10 py-4 text-base font-semibold text-white border border-slate-500/50 rounded-full hover:bg-slate-800/80 hover:border-slate-400 backdrop-blur-md transition-all duration-300">
              Authenticate
            </button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-32 bg-slate-50">
        <div className="container mx-auto px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-20">
            <h2 className="text-sm font-bold text-blue-600 tracking-widest uppercase mb-3">Enterprise Solutions</h2>
            <h3 className="text-3xl md:text-5xl font-bold text-slate-900 mb-6 tracking-tight">
              Why Choose <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 font-mono">CSDS?</span>
            </h3>
            <p className="text-lg text-slate-600">
              Experience the future of supply chain management with our decentralized, immutable, and scalable blockchain infrastructure.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {settings.features.map((feature, idx) => (
              <div key={idx} className="group bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-500 border border-slate-100">
                <div className="h-56 relative overflow-hidden bg-slate-100">
                  <img
                    src={feature.image}
                    alt={feature.alt || feature.title}
                    className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700 ease-out"
                    onError={(e) => { e.target.src = 'https://placehold.co/600x400/1e293b/ffffff?text=System+Asset'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent opacity-60"></div>
                </div>
                <div className="p-8">
                  <h4 className="text-2xl font-bold text-slate-900 mb-3">{feature.title}</h4>
                  <p className="text-slate-600 leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-32 bg-white relative overflow-hidden border-y border-slate-100">
        <div className="absolute top-0 right-0 -mr-32 -mt-32 w-96 h-96 rounded-full bg-blue-50 blur-3xl opacity-60"></div>
        <div className="absolute bottom-0 left-0 -ml-32 -mb-32 w-96 h-96 rounded-full bg-indigo-50 blur-3xl opacity-60"></div>
        
        <div className="container mx-auto px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-24">
            <h2 className="text-sm font-bold text-blue-600 tracking-widest uppercase mb-3">Protocol Flow</h2>
            <h3 className="text-3xl md:text-5xl font-bold text-slate-900 mb-6 tracking-tight">System Architecture</h3>
            <p className="text-lg text-slate-600">A verifiable end-to-end operational sequence from initial provisioning to final node delivery.</p>
          </div>
          
          <div className="relative max-w-5xl mx-auto">
            <div className="hidden md:block absolute left-1/2 transform -translate-x-1/2 w-px h-full bg-gradient-to-b from-transparent via-slate-300 to-transparent"></div>
            <div className="space-y-16 md:space-y-0 relative">
              {settings.howItWorks.map((item, idx) => (
                <div key={idx} className={`relative flex flex-col md:flex-row items-center md:even:flex-row-reverse gap-8 md:gap-20 ${idx !== 0 ? 'md:-mt-8' : ''}`}>
                  <div className="flex-1 w-full text-center md:text-right md:even:text-left">
                    <div className="bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 hover:border-blue-200 hover:shadow-[0_8px_30px_rgba(37,99,235,0.08)] transition-all duration-300">
                      <div className="text-4xl mb-4 inline-block p-4 bg-slate-50 rounded-2xl text-blue-600">{item.icon}</div>
                      <h4 className="text-2xl font-bold text-slate-900 mb-3">{item.title}</h4>
                      <p className="text-slate-600">{item.description}</p>
                    </div>
                  </div>
                  <div className="relative flex items-center justify-center w-16 h-16 bg-white border-4 border-slate-50 text-blue-600 rounded-full shadow-[0_0_20px_rgba(0,0,0,0.1)] z-10 flex-shrink-0">
                    <span className="text-xl font-bold">{item.step}</span>
                  </div>
                  <div className="flex-1 hidden md:block"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-32 bg-slate-900 text-white relative">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-500 via-slate-900 to-slate-900"></div>
        <div className="container mx-auto px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-16 items-center max-w-7xl mx-auto">
            <div className="lg:col-span-2">
              <h2 className="text-sm font-bold text-blue-400 tracking-widest uppercase mb-3">Network Support</h2>
              <h3 className="text-3xl md:text-5xl font-bold mb-6 tracking-tight">Global Node</h3>
              <p className="text-slate-400 text-lg mb-10">Connect with our engineering team for enterprise integration, node setup, and network compliance inquiries.</p>
              
              <div className="space-y-8">
                <div className="flex items-start gap-5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center flex-shrink-0 text-blue-400 text-2xl backdrop-blur-sm">📍</div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-300 mb-1 uppercase tracking-wider">Headquarters</h5>
                    <p className="text-slate-400 text-lg">{settings.contact.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center flex-shrink-0 text-blue-400 text-2xl backdrop-blur-sm">✉️</div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-300 mb-1 uppercase tracking-wider">Secure Comms</h5>
                    <a href={`mailto:${settings.contact.email}`} className="text-slate-400 text-lg hover:text-blue-400 transition-colors">{settings.contact.email}</a>
                  </div>
                </div>
                <div className="flex items-start gap-5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center flex-shrink-0 text-blue-400 text-2xl backdrop-blur-sm">📞</div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-300 mb-1 uppercase tracking-wider">Direct Line</h5>
                    <a href={`tel:${settings.contact.phone.replace(/\s/g, '')}`} className="text-slate-400 text-lg hover:text-blue-400 transition-colors">{settings.contact.phone}</a>
                  </div>
                </div>
                <div className="flex items-start gap-5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center flex-shrink-0 text-blue-400 text-2xl backdrop-blur-sm">🕒</div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-300 mb-1 uppercase tracking-wider">Uptime / Operations</h5>
                    <p className="text-slate-400 text-lg">{settings.contact.workingHours}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="lg:col-span-3">
              <div className="rounded-[2.5rem] overflow-hidden shadow-2xl border border-slate-700/50 h-[500px] relative bg-slate-800">
                <div className="absolute inset-0 bg-slate-800 animate-pulse"></div>
                <MapWithNoSSR coordinates={settings.contact.mapCoordinates} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-900">
        <div className="container mx-auto px-6 lg:px-8 text-center">
          <div className="flex justify-center space-x-8 mb-8">
            <a href="#" className="text-sm font-semibold hover:text-blue-400 transition-colors uppercase tracking-wider">Documentation</a>
            <a href="#" className="text-sm font-semibold hover:text-blue-400 transition-colors uppercase tracking-wider">Privacy Policy</a>
            <a href="#" className="text-sm font-semibold hover:text-blue-400 transition-colors uppercase tracking-wider">Terms of Service</a>
            <a href="#" className="text-sm font-semibold hover:text-blue-400 transition-colors uppercase tracking-wider">System Status</a>
          </div>
          <div className="w-24 h-px bg-slate-800 mx-auto mb-8"></div>
          <p className="mb-2 font-mono text-sm">
            &copy; {new Date().getFullYear()} Condor Smart Distribution System.
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {settings.footer?.aboutText || 'Securing global supply chains with decentralized ledger technology.'}
          </p>
        </div>
      </footer>

      <style jsx>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeInUp { animation: fadeInUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards; opacity: 0; }
      `}</style>
    </div>
  );
}