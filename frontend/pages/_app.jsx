// frontend/pages/_app.jsx
import '../styles/globals.css';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import { WebSocketProvider } from '../components/common/WebSocketProvider';
import { useEffect, useState } from 'react';

import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';

// Polyfill إضافي (للتأكيد)
if (typeof window !== 'undefined') {
  if (!window.crypto) window.crypto = {};
  if (!window.crypto.randomUUID) {
    window.crypto.randomUUID = function() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    };
  }
}

export default function App({ Component, pageProps }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <AuthProvider>
      <WebSocketProvider>
        <Toaster position="top-center" />
        <div style={{ fontFamily: "'Poppins', sans-serif" }}>
          <Component {...pageProps} />
        </div>
      </WebSocketProvider>
    </AuthProvider>
  );
}