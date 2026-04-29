import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import Link from 'next/link';
import api from '../lib/api';
import { toast } from 'react-hot-toast';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();

  useEffect(() => {
    const checkPending = async () => {
      const pendingEmail = localStorage.getItem('pendingEmail');
      if (pendingEmail) {
        try {
          const res = await api.post('/auth/check-request-status', { email: pendingEmail });
          if (res.data.exists && res.data.status === 'PENDING') {
            router.push('/pending');
            return;
          } else {
            // إذا لم يعد الطلب معلقاً (تمت الموافقة أو الرفض)، نزيل المخزن
            localStorage.removeItem('pendingEmail');
          }
        } catch (err) {
          console.error(err);
        }
      }
    };
    checkPending();
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // التحقق من وجود طلب معلق لهذا البريد الإلكتروني
      const statusRes = await api.post('/auth/check-request-status', { email });

      if (statusRes.data.exists) {
        if (statusRes.data.status === 'PENDING') {
          localStorage.setItem('pendingEmail', email);
          toast.info('Your account request is pending approval. Redirecting...');
          router.push('/pending');
          return;
        }
        if (statusRes.data.status === 'REJECTED') {
          toast.error(`Your request was rejected: ${statusRes.data.rejectionReason || 'No reason provided'}`);
          setLoading(false);
          return;
        }
      }

      // محاولة تسجيل الدخول
      await login(email, password);
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.error === 'PENDING_APPROVAL') {
        localStorage.setItem('pendingEmail', email);
        toast.info('Your account request is pending approval. Redirecting...');
        router.push('/pending');
        return;
      }
      const errorMessage = err.response?.data?.error || err.response?.data?.message || 'Invalid email or password';
      setError(errorMessage);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden transform transition-all duration-500 hover:scale-[1.02]">
        <div className="bg-blue-700 py-6 text-center">
          <img src="/condor__logo.png" alt="Condor Logo" className="h-16 mx-auto mb-2 object-contain" />
          <h2 className="text-3xl font-extrabold text-white">Welcome Back</h2>
          <p className="text-blue-100 text-sm mt-1">Sign in to your account</p>
        </div>
        
        <div className="p-8">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="rounded-md bg-red-50 p-4 border border-red-200">
                <div className="text-sm text-red-700">{error}</div>
              </div>
            )}
            
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 appearance-none block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition duration-150"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 appearance-none block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition duration-150"
                placeholder="••••••••"
              />
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-sm">
                <Link href="/forgot-password" className="font-medium text-gray-600 hover:text-gray-900 transition">Forgot password?</Link>
              </div>
              <div className="text-sm">
                <Link href="/request-account" className="font-medium text-gray-600 hover:text-gray-900 transition">Request Account</Link>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center py-2.5 px-4 border border-transparent text-sm font-semibold rounded-lg text-white bg-blue-700 hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
              >
                {loading ? (
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : 'Sign in'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}