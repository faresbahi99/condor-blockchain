import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import * as XLSX from 'xlsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function FactoryDashboard() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ processing: 0, confirmed: 0, shippedToday: 0 });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const { socket, isConnected } = useWebSocket();

  useEffect(() => {
    fetchOrders();
    fetchStats();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handlePaymentConfirmed = () => {
      toast.success('New payment confirmed! Order ready for processing.');
      fetchOrders();
      fetchStats();
    };
    const handleOrderStatusUpdated = () => {
      toast.info('Order status updated by another user');
      fetchOrders();
      fetchStats();
    };
    socket.on('payment_confirmed', handlePaymentConfirmed);
    socket.on('order_status_updated', handleOrderStatusUpdated);
    return () => {
      socket.off('payment_confirmed', handlePaymentConfirmed);
      socket.off('order_status_updated', handleOrderStatusUpdated);
    };
  }, [socket]);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders/factory-orders');
      setOrders(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load orders');
    }
  };
  const fetchStats = async () => {
    try {
      const res = await api.get('/analytics/factory/stats');
      setStats(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const updateStatus = async (orderId, newStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await api.put(`/orders/${orderId}/status`, {
        status: newStatus,
        notes: `Status changed to ${newStatus} by factory`,
      });
      toast.success(`Order ${newStatus === 'PROCESSING' ? 'started processing' : 'marked as shipped'}`);
      fetchOrders();
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const exportToExcel = () => {
    const exportData = filteredOrders.map(order => ({
      'Order #': order.orderNumber,
      'Distributor': order.distributorId,
      'Products': order.items?.map(i => `${i.productModel} x${i.quantity}`).join(', '),
      'Total (DZD)': order.totalAmount,
      'Status': order.status,
      'Created': new Date(order.createdAt).toLocaleString(),
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Factory Orders');
    XLSX.writeFile(wb, `factory_orders_${new Date().toISOString().slice(0,10)}.xlsx`);
    toast.success('Exported to Excel');
  };

  // Filtering and sorting
  let filteredOrders = [...orders];
  if (searchTerm) {
    filteredOrders = filteredOrders.filter(o =>
      o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.distributorId.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }
  if (statusFilter !== 'all') {
    filteredOrders = filteredOrders.filter(o => o.status === statusFilter);
  }
  // Sort by createdAt descending (newest first)
  filteredOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // Prepare chart data (last 7 days orders count)
  const last7Days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().slice(0,10);
  }).reverse();
  const dailyOrders = last7Days.map(date => {
    return orders.filter(o => o.createdAt?.slice(0,10) === date).length;
  });
  const chartData = {
    labels: last7Days.map(d => new Date(d).toLocaleDateString()),
    datasets: [{
      label: 'Orders Received',
      data: dailyOrders,
      backgroundColor: 'rgba(59, 130, 246, 0.6)',
      borderRadius: 6,
    }],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: 'Daily Orders (Last 7 Days)' },
    },
  };

  return (
    <ProtectedRoute allowedRoles={['FACTORY']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-800">Factory Dashboard</h1>
            <p className="text-gray-500 mt-1">Manage production and shipping of confirmed orders</p>
          </div>

          {/* WebSocket Status */}
          {!isConnected && (
            <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded mb-6">
              ⚠️ WebSocket disconnected. Real-time updates may not work.
            </div>
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Confirmed (Paid)</p>
                  <p className="text-3xl font-bold text-blue-600">{stats.confirmed || 0}</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Processing</p>
                  <p className="text-3xl font-bold text-yellow-600">{stats.processing || 0}</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Shipped Today</p>
                  <p className="text-3xl font-bold text-green-600">{stats.shippedToday || 0}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-500 text-sm">Total Orders</p>
                  <p className="text-3xl font-bold text-gray-800">{orders.length}</p>
                </div>
                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Chart Section */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-gray-100">
            <div className="h-80">
              <Bar data={chartData} options={chartOptions} />
            </div>
          </div>

          {/* Search, Filter, Export */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap gap-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by order # or distributor..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 w-64"
                />
                <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Statuses</option>
                <option value="PAYMENT_CONFIRMED">Confirmed (Paid)</option>
                <option value="PROCESSING">Processing</option>
                <option value="SHIPPED">Shipped</option>
              </select>
            </div>
            <button
              onClick={exportToExcel}
              className="bg-green-600 text-white px-5 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z" />
              </svg>
              Export to Excel
            </button>
          </div>

          {/* Orders Table */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Order #</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Distributor</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Products</th>
                    <th className="px-6 py-4 text-right text-sm font-semibold text-gray-600">Total (DZD)</th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Status</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Created</th>
                    <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.map((order) => (
                    <tr key={order._id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 font-mono text-sm font-medium text-gray-900">{order.orderNumber}</td>
                      <td className="px-6 py-4 text-gray-600">{order.distributorId}</td>
                      <td className="px-6 py-4 text-gray-600">
                        {order.items?.map((i) => `${i.productModel} x${i.quantity}`).join(', ')}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold">{order.totalAmount.toLocaleString()} DZD</td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          order.status === 'PAYMENT_CONFIRMED' ? 'bg-blue-100 text-blue-800' :
                          order.status === 'PROCESSING' ? 'bg-yellow-100 text-yellow-800' :
                          order.status === 'SHIPPED' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-500 text-sm">{new Date(order.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4 text-center space-x-2">
                        {order.status === 'PAYMENT_CONFIRMED' && (
                          <button
                            onClick={() => updateStatus(order._id, 'PROCESSING')}
                            disabled={updatingOrderId === order._id}
                            className="inline-flex items-center gap-1 bg-yellow-500 text-white px-3 py-1 rounded-lg text-sm hover:bg-yellow-600 transition disabled:opacity-50"
                          >
                            {updatingOrderId === order._id ? (
                              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            ) : (
                              <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Start Processing
                              </>
                            )}
                          </button>
                        )}
                        {order.status === 'PROCESSING' && (
                          <button
                            onClick={() => updateStatus(order._id, 'SHIPPED')}
                            disabled={updatingOrderId === order._id}
                            className="inline-flex items-center gap-1 bg-blue-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-blue-700 transition disabled:opacity-50"
                          >
                            {updatingOrderId === order._id ? (
                              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                            ) : (
                              <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Mark Shipped
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredOrders.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                No orders found matching your criteria.
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}