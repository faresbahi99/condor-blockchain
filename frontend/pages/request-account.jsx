import { useState } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { toast } from 'react-hot-toast';
import Link from 'next/link';

export default function RequestAccount() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'DISTRIBUTOR',
    phone: '',
    companyName: '',
    location: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/request-account', form);
      localStorage.setItem('pendingEmail', form.email);
      toast.success('Request submitted. Redirecting to status page...');
      router.push('/pending');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden transform transition-all duration-500 hover:scale-[1.02]">
        <div className="bg-blue-700 py-6 text-center">
          <img src="/condor__logo.png" alt="Condor Logo" className="h-16 mx-auto mb-2 object-contain" />
          <h2 className="text-3xl font-extrabold text-white">Request Account</h2>
          <p className="text-blue-100 text-sm mt-1">Fill the form to request access</p>
        </div>

        <div className="p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Full Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({...form, name: e.target.value})}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm({...form, email: e.target.value})}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Role *</label>
              <select
                value={form.role}
                onChange={e => setForm({...form, role: e.target.value})}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
              >
                <option value="DISTRIBUTOR">Distributor</option>
                <option value="POS">Point of Sale (POS)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Phone</label>
              <input
                type="tel"
                value={form.phone}
                onChange={e => setForm({...form, phone: e.target.value})}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
              />
            </div>

            {form.role === 'DISTRIBUTOR' && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Company Name</label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={e => setForm({...form, companyName: e.target.value})}
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
                />
              </div>
            )}

            {form.role === 'POS' && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Location (City/Address)</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={e => setForm({...form, location: e.target.value})}
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-gray-500 focus:border-gray-500 transition"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-700 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-800 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Submitting...' : 'Submit Request'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm">
            <Link href="/login" className="text-gray-600 hover:text-gray-900 transition">← Back to Login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}