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
      interval = setInterval(nextSlide, 5000);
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
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 text-center px-4">
        <div className="text-red-500 text-5xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Network Error</h2>
        <p className="text-gray-600 max-w-md">
          Unable to connect to the backend server. Please check your IP address in <code className="bg-gray-200 px-1 rounded">.env.local</code> and make sure the server is running.
        </p>
      </div>
    );
  }

  if (!settings) {
    return <div className="min-h-screen flex items-center justify-center">No settings found. Please contact administrator.</div>;
  }

  return (
    <div className="min-h-screen bg-white">
      
      <Header />
      <ScrollToTop />

      {/* Hero Section with Slider */}
      <section id="home" className="relative h-screen pt-16 overflow-hidden">
        <div className="absolute inset-0">
          <div className="flex transition-transform duration-700 ease-out h-full" style={{ transform: `translateX(-${currentSlide * 100}%)` }}>
            {slides.map((slide, idx) => (
              <div key={idx} className="w-full flex-shrink-0 relative h-full bg-cover bg-center" style={{ backgroundImage: `url(${slide.image})` }}>
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
                <div className="absolute inset-0 flex items-center justify-center text-center px-4">
                  <div className="max-w-4xl animate-fadeInUp">
                    <h1 className="text-5xl md:text-7xl font-bold text-white mb-4 leading-tight">{slide.title}</h1>
                    <p className="text-xl md:text-2xl text-gray-200 mb-8">{slide.subtitle}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {slides.length > 1 && (
            <>
              <button onClick={prevSlide} className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 backdrop-blur-md text-white w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300 z-20">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button onClick={nextSlide} className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 backdrop-blur-md text-white w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300 z-20">
                <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-20">
                {slides.map((_, idx) => (
                  <button key={idx} onClick={() => { setIsAutoPlaying(false); setCurrentSlide(idx); setTimeout(() => setIsAutoPlaying(true), 10000); }} className={`w-2 h-2 rounded-full transition-all duration-300 ${currentSlide === idx ? 'w-8 bg-white' : 'bg-white/50'}`} />
                ))}
              </div>
            </>
          )}
        </div>
        <div className="relative z-10 h-full flex items-end justify-center pb-20">
          <div className="flex flex-col sm:flex-row gap-4">
            <Link href={user ? (user.role === 'MANAGEMENT' ? '/dashboard' : user.role === 'DISTRIBUTOR' ? '/distributor' : user.role === 'FACTORY' ? '/factory' : '/pos') : '/register'} className="group relative inline-flex items-center justify-center px-8 py-3 text-lg font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
              <span className="relative z-10">Get Started</span>
              <span className="absolute inset-0 bg-gradient-to-r from-blue-700 to-blue-900 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
            </Link>
            <button onClick={handleSignInClick} className="px-8 py-3 text-lg font-semibold text-white border-2 border-white rounded-xl hover:bg-white hover:text-gray-900 transition-all duration-300 backdrop-blur-sm">Sign In</button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
<h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
  Why Choose <span className="text-blue-600 font-mono tracking-wider">CSDS?</span>
</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Experience the future of supply chain management with cutting-edge technology.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {settings.features.map((feature, idx) => (
              <div key={idx} className="group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border border-gray-100 hover:border-blue-200">
                <div className="h-48 bg-gray-200 relative overflow-hidden">
                  <img
                    src={feature.image}
                    alt={feature.alt || feature.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => { e.target.src = 'https://placehold.co/600x400?text=Image+Not+Found'; }}
                  />
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-2">{feature.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 bg-gradient-to-br from-gray-50 to-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">How It Works</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">A seamless end-to-end process from order placement to final delivery.</p>
          </div>
          <div className="relative">
            <div className="hidden md:block absolute left-1/2 transform -translate-x-1/2 w-0.5 h-full bg-blue-200"></div>
            <div className="space-y-12 md:space-y-0 relative">
              {settings.howItWorks.map((item, idx) => (
                <div key={idx} className={`relative flex flex-col md:flex-row items-center md:even:flex-row-reverse gap-8 md:gap-16`}>
                  <div className="flex-1 text-center md:text-right md:even:text-left">
                    <div className="bg-white rounded-xl p-6 shadow-md border-l-4 border-blue-500">
                      <div className="text-3xl mb-2">{item.icon}</div>
                      <h3 className="text-xl font-bold text-gray-800">{item.title}</h3>
                      <p className="text-gray-600 mt-1">{item.description}</p>
                    </div>
                  </div>
                  <div className="relative flex items-center justify-center w-16 h-16 bg-blue-600 text-white rounded-full shadow-lg z-10">
                    <span className="text-lg font-bold">{item.step}</span>
                  </div>
                  <div className="flex-1 hidden md:block"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section with Map */}
      <section id="contact" className="py-24 bg-white">
        <div className="container mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Get In Touch</h2>
            <p className="text-gray-600 max-w-2xl mx-auto">Have questions? Our team is ready to assist you.</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
            <div className="bg-gradient-to-br from-blue-50 to-white rounded-2xl p-8 shadow-md border border-blue-100">
              <h3 className="text-2xl font-bold text-gray-800 mb-6">Contact Information</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-gray-700">
                  <span className="text-blue-600 text-xl">📍</span>
                  <span>{settings.contact.address}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-700">
                  <span className="text-blue-600 text-xl">📧</span>
                  <a href={`mailto:${settings.contact.email}`} className="hover:text-blue-700">{settings.contact.email}</a>
                </div>
                <div className="flex items-center gap-3 text-gray-700">
                  <span className="text-blue-600 text-xl">📞</span>
                  <a href={`tel:${settings.contact.phone.replace(/\s/g, '')}`} className="hover:text-blue-700">{settings.contact.phone}</a>
                </div>
                <div className="flex items-center gap-3 text-gray-700">
                  <span className="text-blue-600 text-xl">🕒</span>
                  <span>{settings.contact.workingHours}</span>
                </div>
              </div>
              <div className="mt-8 pt-6 border-t border-blue-100">
                <p className="text-gray-600 text-sm">For support: <a href={`mailto:${settings.contact.supportEmail}`} className="text-blue-600">{settings.contact.supportEmail}</a></p>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden shadow-md border border-gray-200 h-96 lg:h-auto min-h-[300px]">
              <MapWithNoSSR coordinates={settings.contact.mapCoordinates} />
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12 px-6">
        <div className="container mx-auto text-center">
          <div className="flex justify-center space-x-6 mb-6">
            <a href="#" className="hover:text-white transition">About</a>
            <a href="#" className="hover:text-white transition">Privacy</a>
            <a href="#" className="hover:text-white transition">Terms</a>
            <a href="#" className="hover:text-white transition">Support</a>
          </div>
          <p>&copy; {new Date().getFullYear()} Condor Smart Distribution System. All rights reserved.</p>
          <p className="text-sm mt-2">{settings.footer?.aboutText || 'Empowering supply chains with blockchain and AI.'}</p>
        </div>
      </footer>

      <style jsx>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeInUp { animation: fadeInUp 0.8s ease-out forwards; }
      `}</style>
    </div>
  );
}