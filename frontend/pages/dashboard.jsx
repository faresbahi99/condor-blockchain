import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../components/layout/DashboardLayout';

export default function ManagementDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
    if (!loading && user && user.role !== 'MANAGEMENT') {
      router.push('/unauthorized');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3680EE]"></div>
      </div>
    );
  }

  if (!user || user.role !== 'MANAGEMENT') {
    return null;
  }

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <DashboardLayout>
        {/* ==================== MAIN CONTENT ==================== */}
        <main className="max-w-7xl mx-auto px-8 py-10">
          <div className="mb-10">
            <h1 className="text-4xl font-bold text-[#333E48]">Management Dashboard</h1>
            <p className="text-gray-600 mt-2 text-lg">
              Real-time overview of your entire distribution network
            </p>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Link
              href="/management/orders"
              className="group bg-white hover:bg-[#333E48] hover:text-white p-8 rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-transparent hover:border-[#FED700]"
            >
              <div className="text-6xl mb-8 group-hover:scale-110 transition-transform">📦</div>
              <h3 className="text-2xl font-semibold mb-2">Manage Orders</h3>
              <p className="text-gray-500 group-hover:text-gray-300">
                Approve or reject distributor orders
              </p>
            </Link>

            <Link
              href="/management/users"
              className="group bg-white hover:bg-[#333E48] hover:text-white p-8 rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-transparent hover:border-[#FED700]"
            >
              <div className="text-6xl mb-8 group-hover:scale-110 transition-transform">👥</div>
              <h3 className="text-2xl font-semibold mb-2">Manage Users</h3>
              <p className="text-gray-500 group-hover:text-gray-300">
                Create distributors and POS accounts
              </p>
            </Link>

            <Link
              href="/management/invoices"
              className="group bg-white hover:bg-[#333E48] hover:text-white p-8 rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-transparent hover:border-[#FED700]"
            >
              <div className="text-6xl mb-8 group-hover:scale-110 transition-transform">💰</div>
              <h3 className="text-2xl font-semibold mb-2">Invoices & Analytics</h3>
              <p className="text-gray-500 group-hover:text-gray-300">
                View sales reports and export data
              </p>
            </Link>

            <Link
              href="/recall"
              className="group bg-white hover:bg-[#333E48] hover:text-white p-8 rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-transparent hover:border-[#FED700]"
            >
              <div className="text-6xl mb-8 group-hover:scale-110 transition-transform">⚠️</div>
              <h3 className="text-2xl font-semibold mb-2">Recalls & Complaints</h3>
              <p className="text-gray-500 group-hover:text-gray-300">
                View and resolve customer complaints
              </p>
            </Link>

            <Link
              href="/inventory"
              className="group bg-white hover:bg-[#333E48] hover:text-white p-8 rounded-3xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-transparent hover:border-[#FED700]"
            >
              <div className="text-6xl mb-8 group-hover:scale-110 transition-transform">📊</div>
              <h3 className="text-2xl font-semibold mb-2">Inventory</h3>
              <p className="text-gray-500 group-hover:text-gray-300">
                View product inventory levels
              </p>
            </Link>
          </div>
        </main>
      </DashboardLayout>
    </ProtectedRoute>
  );
}