// frontend/components/layout/Header.jsx
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';

export default function Header() {
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const router = useRouter();
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNavClick = (e, sectionId) => {
    e.preventDefault();
    if (router.pathname === '/') {
      const element = document.getElementById(sectionId);
      if (element) element.scrollIntoView({ behavior: 'smooth' });
    } else {
      router.push(`/#${sectionId}`);
    }
    setIsMenuOpen(false);
  };

  const getDashboardLink = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'MANAGEMENT': return '/dashboard';
      case 'DISTRIBUTOR': return '/distributor';
      case 'FACTORY': return '/factory';
      case 'POS': return '/pos';
      default: return '/';
    }
  };

  const getDashboardLabel = () => {
    if (!user) return 'Dashboard';
    switch (user.role) {
      case 'MANAGEMENT': return 'Management';
      case 'DISTRIBUTOR': return 'Distributor';
      case 'FACTORY': return 'Factory';
      case 'POS': return 'POS';
      default: return 'Dashboard';
    }
  };

  return (
    <header className="bg-white/95 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-6 py-1">
        <div className="flex justify-between items-center">
          {/* الشعار فقط */}
          <Link href="/" className="flex items-center pl-12 pr-12">
            <div className="relative w-24 h-18 overflow-hidden">
              <img
                src="/condor__logo.png"
                alt="Condor Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.parentElement.innerHTML = '<div class="w-full h-full bg-gradient-to-br from-blue-700 to-blue-900 rounded-lg flex items-center justify-center text-white font-bold text-2xl">C</div>';
                }}
              />
            </div>
          </Link>
          <nav className="hidden md:flex space-x-8">
            <a href="#home" onClick={(e) => handleNavClick(e, 'home')} className="text-gray-600 hover:text-blue-700 font-medium transition">Home</a>
            <a href="#features" onClick={(e) => handleNavClick(e, 'features')} className="text-gray-600 hover:text-blue-700 font-medium transition">Features</a>
            <a href="#how-it-works" onClick={(e) => handleNavClick(e, 'how-it-works')} className="text-gray-600 hover:text-blue-700 font-medium transition">How It Works</a>
            <a href="#contact" onClick={(e) => handleNavClick(e, 'contact')} className="text-gray-600 hover:text-blue-700 font-medium transition">Contact</a>
          </nav>

          <div className="flex items-center space-x-4 pr-10 ">
            {user ? (
              <div className="relative" ref={menuRef}>
                <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="flex items-center space-x-3 bg-gray-100 hover:bg-gray-200 rounded-full px-4 py-2 transition shadow-sm">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-700 to-blue-900 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow">
                    {user.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="text-sm font-medium text-gray-700 hidden sm:inline-block">{user.name?.split(' ')[0]}</span>
                  <svg className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isMenuOpen && (
                  <div className="absolute right-0 mt-3 w-64 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                      <p className="text-sm font-semibold text-gray-800">{user.name}</p>
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                      <p className="text-xs text-blue-600 font-medium mt-1">Role: {user.role}</p>
                    </div>
                    <div className="py-2">
                      <Link href={getDashboardLink()} className="flex items-center gap-3 px-5 py-2.5 text-gray-700 hover:bg-gray-50 transition" onClick={() => setIsMenuOpen(false)}>
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                        {getDashboardLabel()} Dashboard
                      </Link>
                      <Link href="/profile" className="flex items-center gap-3 px-5 py-2.5 text-gray-700 hover:bg-gray-50 transition" onClick={() => setIsMenuOpen(false)}>
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                        Profile
                      </Link>
                      {/* ✅ فقط المديرين يرون زر إدارة الموقع */}
                      {user.role === 'MANAGEMENT' && (
                        <Link href="/admin/site-settings" className="flex items-center gap-3 px-5 py-2.5 text-gray-700 hover:bg-gray-50 transition" onClick={() => setIsMenuOpen(false)}>
                          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                          Manage Site
                        </Link>
                      )}
                      <button onClick={() => { setIsMenuOpen(false); logout(); }} className="flex items-center gap-3 w-full text-left px-5 py-2.5 text-red-600 hover:bg-red-50 transition">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="px-5 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition shadow-sm">Sign In</Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}