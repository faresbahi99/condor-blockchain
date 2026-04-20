import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import { Bar, Pie, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
} from 'chart.js';
import ExportButtons from '../../components/common/ExportButtons';
import ManagementSidebar from '../../components/layout/ManagementSidebar';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
);

export default function InvoicesPage() {
  const { socket, isConnected } = useWebSocket();
  const [invoices, setInvoices] = useState([]);
  const [stats, setStats] = useState(null);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  // WebSocket real-time updates
  useEffect(() => {
    if (!socket) return;

    const handlePaymentConfirmed = () => {
      toast.success('Payment confirmed - Analytics updated');
      fetchData();
    };

    const handleOrderDelivered = () => {
      toast.success('New delivery recorded');
      fetchData();
    };

    socket.on('payment_confirmed', handlePaymentConfirmed);
    socket.on('order_delivered', handleOrderDelivered);

    return () => {
      socket.off('payment_confirmed', handlePaymentConfirmed);
      socket.off('order_delivered', handleOrderDelivered);
    };
  }, [socket]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [invRes, statRes] = await Promise.all([
        api.get('/orders?status=PAYMENT_CONFIRMED,SHIPPED,DELIVERED'),
        api.get('/analytics/invoice-stats')
      ]);

      setInvoices(invRes.data || []);
      setStats(statRes.data);
      setFilteredInvoices(invRes.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  // Filtering
  useEffect(() => {
    let result = [...invoices];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (inv) =>
          inv.orderNumber?.toLowerCase().includes(term) ||
          inv.distributorId?.toLowerCase().includes(term)
      );
    }

    if (statusFilter !== 'ALL') {
      result = result.filter((inv) => inv.status === statusFilter);
    }

    setFilteredInvoices(result);
  }, [invoices, searchTerm, statusFilter]);

  const totalRevenue = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
  const avgOrderValue = invoices.length > 0 ? (totalRevenue / invoices.length).toFixed(0) : 0;

  // Charts Data
  const monthlyData = {
    labels: stats?.monthlySales?.map(s => `Month ${s._id}`) || [],
    datasets: [{
      label: 'Monthly Sales (DZD)',
      data: stats?.monthlySales?.map(s => s.total) || [],
      backgroundColor: '#3b82f6',
      borderColor: '#1e40af',
      borderWidth: 2,
    }]
  };

  const topProducts = {
    labels: stats?.topProducts?.map(p => p._id) || [],
    datasets: [{
      label: 'Units Sold',
      data: stats?.topProducts?.map(p => p.count) || [],
      backgroundColor: ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444'],
    }]
  };

  const lineData = {
    labels: stats?.monthlySales?.map(s => `M${s._id}`) || [],
    datasets: [{
      label: 'Revenue Trend',
      data: stats?.monthlySales?.map(s => s.total) || [],
      borderColor: '#10b981',
      tension: 0.4,
      fill: false,
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      tooltip: { mode: 'index', intersect: false }
    }
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['MANAGEMENT']}>
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading analytics...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gray-50 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Invoices & Sales Analytics</h1>
                <p className="text-gray-600 mt-1">Real-time overview of your business performance</p>
              </div>
              <div className="flex gap-3">
                <ExportButtons data={filteredInvoices} filename="condor_invoices" />
                <button onClick={fetchData} className="px-4 py-2 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition flex items-center gap-2">🔄 Refresh</button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow p-6">
                <p className="text-gray-500 text-sm">Total Revenue</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{totalRevenue.toLocaleString()} DZD</p>
                <p className="text-emerald-600 text-sm mt-2">↑ 12.5% from last month</p>
              </div>
              <div className="bg-white rounded-2xl shadow p-6">
                <p className="text-gray-500 text-sm">Total Invoices</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{invoices.length}</p>
                <p className="text-blue-600 text-sm mt-2">Processed this period</p>
              </div>
              <div className="bg-white rounded-2xl shadow p-6">
                <p className="text-gray-500 text-sm">Average Order Value</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{avgOrderValue} DZD</p>
              </div>
              <div className="bg-white rounded-2xl shadow p-6">
                <p className="text-gray-500 text-sm">WebSocket Status</p>
                <p className={`text-xl font-semibold mt-2 ${isConnected ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
                </p>
                <p className="text-xs text-gray-500 mt-1">Real-time updates</p>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow p-6">
                <h3 className="font-semibold text-lg mb-4">Monthly Revenue Trend</h3>
                <div className="h-80"><Line data={lineData} options={chartOptions} /></div>
              </div>
              <div className="bg-white rounded-2xl shadow p-6">
                <h3 className="font-semibold text-lg mb-4">Top Selling Products</h3>
                <div className="h-80"><Pie data={topProducts} options={{ maintainAspectRatio: false }} /></div>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl shadow p-6 mb-6">
              <div className="flex flex-col md:flex-row gap-4">
                <input type="text" placeholder="Search by Order # or Distributor ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="flex-1 border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-gray-300 rounded-xl px-4 py-3 focus:outline-none">
                  <option value="ALL">All Statuses</option>
                  <option value="PAYMENT_CONFIRMED">Payment Confirmed</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="DELIVERED_WITH_ISSUES">Delivered with Issues</option>
                </select>
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-2xl shadow overflow-hidden">
              <div className="p-6 border-b flex justify-between items-center">
                <h3 className="font-semibold text-xl">Recent Invoices</h3>
                <p className="text-sm text-gray-500">Showing {filteredInvoices.length} of {invoices.length} records</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-medium text-gray-600">Order #</th>
                      <th className="px-6 py-4 text-left text-sm font-medium text-gray-600">Distributor</th>
                      <th className="px-6 py-4 text-left text-sm font-medium text-gray-600">Total (DZD)</th>
                      <th className="px-6 py-4 text-left text-sm font-medium text-gray-600">Status</th>
                      <th className="px-6 py-4 text-left text-sm font-medium text-gray-600">Date</th>
                      <th className="px-6 py-4 text-center text-sm font-medium text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredInvoices.length === 0 ? (
                      <tr><td colSpan="6" className="px-6 py-12 text-center text-gray-500">No invoices found matching your criteria</td></tr>
                    ) : (
                      filteredInvoices.map((inv) => (
                        <tr key={inv._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-mono text-sm">{inv.orderNumber}</td>
                          <td className="px-6 py-4">{inv.distributorId}</td>
                          <td className="px-6 py-4 font-semibold">{inv.totalAmount?.toLocaleString() || 0}</td>
                          <td className="px-6 py-4">
                            <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${
                              inv.status === 'PAYMENT_CONFIRMED' ? 'bg-purple-100 text-purple-700' :
                              inv.status === 'SHIPPED' ? 'bg-blue-100 text-blue-700' :
                              inv.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-amber-100 text-amber-700'
                            }`}>
                              {inv.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">{new Date(inv.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                          <td className="px-6 py-4 text-center">
                            <button onClick={() => { const token = localStorage.getItem('token'); window.open(`http://localhost:5000/api/orders/${inv._id}/pdf?token=${encodeURIComponent(token)}`, '_blank'); }} className="text-blue-600 hover:text-blue-700 font-medium">Download PDF</button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}