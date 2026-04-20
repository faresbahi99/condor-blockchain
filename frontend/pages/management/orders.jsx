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
import ManagementSidebar from '../../components/layout/ManagementSidebar';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function ManageOrders() {
  const [orders, setOrders] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventoryMap, setInventoryMap] = useState({});
  const [items, setItems] = useState([{ productModel: '', quantity: 1 }]);
  const [selectedDistributor, setSelectedDistributor] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [editItems, setEditItems] = useState([]);
  const [editReason, setEditReason] = useState('');
  const { socket, isConnected } = useWebSocket();

  // Filtering & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const safeDate = (date) => {
    if (!date) return 'N/A';
    try {
      const d = new Date(date);
      if (isNaN(d.getTime())) return 'Invalid Date';
      return d.toLocaleDateString();
    } catch (e) {
      return 'Invalid Date';
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchDistributors();
    fetchProductsAndInventory();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleNewOrder = () => {
      toast('New order received from distributor!');
      fetchOrders();
    };
    const handleOrderConfirmed = () => {
      toast.success('Order confirmed by distributor');
      fetchOrders();
    };
    const handleModificationRequest = () => {
      toast('Modification request received');
      fetchOrders();
    };
    const handleOrderRejected = (data) => {
      toast.error(`Order ${data.orderNumber} rejected: ${data.reason}`);
      fetchOrders();
    };
    const handleOrderStatusUpdated = () => {
      toast('Order status updated by factory');
      fetchOrders();
    };
    const handlePaymentConfirmed = () => {
      toast.success('Payment confirmed');
      fetchOrders();
    };
    const handleDefectReport = () => {
      toast('New defect report received');
      fetchOrders();
    };
    const handleOrderDelivered = () => {
      toast.success('Order delivered');
      fetchOrders();
    };
    const handleModificationApproved = () => {
      toast.success('Modification request approved by distributor');
      fetchOrders();
    };
    const handleModificationRejected = () => {
      toast.error('Modification request rejected by distributor');
      fetchOrders();
    };

    socket.on('new_order_for_management', handleNewOrder);
    socket.on('order_confirmed_by_distributor', handleOrderConfirmed);
    socket.on('modification_requested', handleModificationRequest);
    socket.on('order_rejected', handleOrderRejected);
    socket.on('order_status_updated', handleOrderStatusUpdated);
    socket.on('payment_confirmed', handlePaymentConfirmed);
    socket.on('defect_report_received', handleDefectReport);
    socket.on('order_delivered', handleOrderDelivered);
    socket.on('modification_approved', handleModificationApproved);
    socket.on('modification_rejected', handleModificationRejected);

    return () => {
      socket.off('new_order_for_management', handleNewOrder);
      socket.off('order_confirmed_by_distributor', handleOrderConfirmed);
      socket.off('modification_requested', handleModificationRequest);
      socket.off('order_rejected', handleOrderRejected);
      socket.off('order_status_updated', handleOrderStatusUpdated);
      socket.off('payment_confirmed', handlePaymentConfirmed);
      socket.off('defect_report_received', handleDefectReport);
      socket.off('order_delivered', handleOrderDelivered);
      socket.off('modification_approved', handleModificationApproved);
      socket.off('modification_rejected', handleModificationRejected);
    };
  }, [socket]);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders');
      setOrders(res.data || []);
    } catch (err) { console.error(err); }
  };
  const fetchDistributors = async () => {
    try {
      const res = await api.get('/users/distributors');
      setDistributors(res.data || []);
    } catch (err) { console.error(err); }
  };
  const fetchProductsAndInventory = async () => {
    try {
      const [productsRes, inventoryRes] = await Promise.all([
        api.get('/products'),
        api.get('/inventory'),
      ]);
      setProducts(productsRes.data || []);
      const map = {};
      (inventoryRes.data || []).forEach((inv) => {
        map[inv.productModel] = inv.availableUnits;
      });
      setInventoryMap(map);
    } catch (err) { console.error(err); }
  };

  const addItem = () => setItems([...items, { productModel: '', quantity: 1 }]);
  const removeItem = (index) => setItems(items.filter((_, i) => i !== index));
  const updateItem = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const createOrder = async (e) => {
    e.preventDefault();
    if (!selectedDistributor) return toast.error('Select distributor');
    const validItems = items.filter((item) => item.productModel && item.quantity > 0);
    if (validItems.length === 0) return toast.error('Add at least one product');
    for (const item of validItems) {
      const available = inventoryMap[item.productModel] || 0;
      if (item.quantity > available)
        return toast.error(`Insufficient stock for ${item.productModel}`);
    }
    setLoading(true);
    try {
      await api.post('/orders', { distributorId: selectedDistributor, items: validItems });
      toast.success('Order created, waiting for distributor confirmation');
      fetchOrders();
      fetchProductsAndInventory();
      setItems([{ productModel: '', quantity: 1 }]);
      setSelectedDistributor('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOrder = async (orderId, action) => {
    if (confirming) return;
    if (action === 'reject' && !rejectionReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }
    setConfirming(true);
    try {
      const response = await api.put(`/orders/${orderId}/confirm`, {
        action,
        rejectionReason: action === 'reject' ? rejectionReason : undefined,
      });
      toast.success(response.data.message);
      setShowRejectModal(false);
      setRejectionReason('');
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally {
      setConfirming(false);
    }
  };

  const confirmPayment = async (orderId) => {
    try {
      await api.put(`/orders/${orderId}/confirm-payment`, { paymentMethod: 'BANK_TRANSFER' });
      toast.success('Payment confirmed');
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  };

  const downloadPDF = (orderId) => {
    const token = localStorage.getItem('token');
    window.open(`http://localhost:5000/api/orders/${orderId}/pdf?token=${encodeURIComponent(token)}`, '_blank');
  };

  const openEditModal = (order) => {
    setEditingOrder(order);
    setEditItems(order.items.map((i) => ({ productModel: i.productModel, quantity: i.quantity })));
    setEditReason('');
    setEditModalOpen(true);
  };

  const requestModification = async () => {
    if (!editReason) return toast.error('Please provide a reason for modification');
    try {
      await api.put(`/orders/${editingOrder._id}/request-modification`, {
        items: editItems,
        reason: editReason,
      });
      toast.success('Modification request sent to distributor');
      setEditModalOpen(false);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  };

  const respondToModification = async (orderId, modificationId, action) => {
    try {
      await api.put(`/orders/${orderId}/respond-modification`, { modificationId, action });
      toast.success(`Modification ${action === 'approve' ? 'approved' : 'rejected'}`);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  };

  // Filter and sort orders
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
  filteredOrders.sort((a, b) => {
    let valA = a[sortBy];
    let valB = b[sortBy];
    if (sortBy === 'createdAt') {
      valA = new Date(valA);
      valB = new Date(valB);
    }
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  // Statistics
  const totalOrders = orders.length;
  const pendingCount = orders.filter(o => o.status === 'PENDING_MANAGEMENT_CONFIRMATION').length;
  const confirmedCount = orders.filter(o => o.status === 'CONFIRMED').length;
  const shippedCount = orders.filter(o => o.status === 'SHIPPED').length;

  // Chart data for monthly orders
  const monthlyOrders = {};
  orders.forEach(order => {
    const month = new Date(order.createdAt).toLocaleString('default', { month: 'short' });
    monthlyOrders[month] = (monthlyOrders[month] || 0) + 1;
  });
  const chartLabels = Object.keys(monthlyOrders).slice(-6);
  const chartDataValues = chartLabels.map(l => monthlyOrders[l]);
  const chartData = {
    labels: chartLabels,
    datasets: [{
      label: 'Orders',
      data: chartDataValues,
      backgroundColor: 'rgba(59, 130, 246, 0.6)',
      borderRadius: 6,
    }],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top' }, title: { display: true, text: 'Monthly Orders Trend' } },
  };

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-800">Manage Orders</h1>
              <p className="text-gray-500 mt-1">Track, approve, and manage all orders in one place</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Total Orders</p>
                    <p className="text-3xl font-bold text-gray-800">{totalOrders}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Pending Approval</p>
                    <p className="text-3xl font-bold text-yellow-600">{pendingCount}</p>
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
                    <p className="text-gray-500 text-sm">Confirmed</p>
                    <p className="text-3xl font-bold text-blue-600">{confirmedCount}</p>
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
                    <p className="text-gray-500 text-sm">Shipped</p>
                    <p className="text-3xl font-bold text-green-600">{shippedCount}</p>
                  </div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Section */}
            <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-gray-100">
              <div className="h-72">
                <Bar data={chartData} options={chartOptions} />
              </div>
            </div>

            {/* WebSocket Status */}
            {!isConnected && (
              <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded mb-6">
                ⚠️ WebSocket disconnected. Real-time updates may not work.
              </div>
            )}

            {/* Create Order Section */}
            <div className="bg-white rounded-2xl shadow-sm mb-8 overflow-hidden border border-gray-100">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
                <h2 className="text-xl font-semibold text-white">Create New Order</h2>
                <p className="text-blue-100 text-sm">Assign order to a distributor</p>
              </div>
              <div className="p-6">
                <form onSubmit={createOrder}>
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Distributor</label>
                    <select
                      value={selectedDistributor}
                      onChange={(e) => setSelectedDistributor(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    >
                      <option value="">-- Select Distributor --</option>
                      {distributors.map((d) => (
                        <option key={d.distributorId} value={d.distributorId}>
                          {d.name} ({d.distributorId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Products</label>
                    {items.map((item, idx) => {
                      const available = inventoryMap[item.productModel] || 0;
                      return (
                        <div key={idx} className="flex gap-3 mb-3 items-center">
                          <select
                            value={item.productModel}
                            onChange={(e) => updateItem(idx, 'productModel', e.target.value)}
                            className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500"
                            required
                          >
                            <option value="">Select Product</option>
                            {products.map((prod) => (
                              <option key={prod.productModel} value={prod.productModel}>
                                {prod.name} ({prod.productModel}) - Stock: {inventoryMap[prod.productModel] || 0} | Price: {prod.price} DZD
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="1"
                            max={available}
                            value={item.quantity}
                            onChange={(e) => updateItem(idx, 'quantity', parseInt(e.target.value))}
                            className="w-24 border border-gray-300 rounded-lg px-3 py-2 text-center"
                            required
                          />
                          <span className="text-sm text-gray-500 w-16">Max: {available}</span>
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="bg-red-500 text-white rounded-lg px-3 py-2 hover:bg-red-600 transition"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                    <button type="button" onClick={addItem} className="text-blue-600 text-sm hover:underline mt-2">
                      + Add another product
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                  >
                    {loading ? 'Creating...' : 'Create Order'}
                  </button>
                </form>
              </div>
            </div>

            {/* Filters and Search */}
            <div className="bg-white rounded-2xl shadow-sm p-4 mb-6 flex flex-wrap items-center justify-between gap-4 border border-gray-100">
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
                  <option value="PENDING_MANAGEMENT_CONFIRMATION">Pending Management</option>
                  <option value="PENDING_DISTRIBUTOR_CONFIRMATION">Pending Distributor</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PAYMENT_CONFIRMED">Payment Confirmed</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="MODIFICATION_PENDING">Modification Pending</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="border border-gray-300 rounded-lg px-4 py-2"
                >
                  <option value="createdAt">Sort by Date</option>
                  <option value="orderNumber">Sort by Order #</option>
                  <option value="totalAmount">Sort by Amount</option>
                </select>
                <button
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-50"
                >
                  {sortOrder === 'asc' ? '↑ Ascending' : '↓ Descending'}
                </button>
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Order #</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Distributor</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Created By</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Products</th>
                      <th className="px-6 py-4 text-right text-sm font-semibold text-gray-600">Total (DZD)</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Status</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Created</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredOrders.map((order) => {
                      const pendingMod = order.modifications?.find((m) => m.status === 'PENDING');
                      return (
                        <tr key={order._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-mono text-sm font-medium text-gray-900">{order.orderNumber}</td>
                          <td className="px-6 py-4 text-sm text-gray-600">{order.distributorId}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${order.createdBy === 'MANAGEMENT' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                              {order.createdBy === 'MANAGEMENT' ? '📋 Management' : '🏪 Distributor'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">
                            {order.items?.map((i) => `${i.productModel} x${i.quantity}`).join(', ')}
                          </td>
                          <td className="px-6 py-4 text-right font-semibold">{order.totalAmount.toLocaleString()} DZD</td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              order.status === 'PENDING_MANAGEMENT_CONFIRMATION' ? 'bg-yellow-100 text-yellow-800' :
                              order.status === 'PENDING_DISTRIBUTOR_CONFIRMATION' ? 'bg-orange-100 text-orange-800' :
                              order.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-800' :
                              order.status === 'PAYMENT_CONFIRMED' ? 'bg-purple-100 text-purple-800' :
                              order.status === 'PROCESSING' ? 'bg-indigo-100 text-indigo-800' :
                              order.status === 'SHIPPED' ? 'bg-green-100 text-green-800' :
                              order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' :
                              order.status === 'DELIVERED_WITH_ISSUES' ? 'bg-red-100 text-red-800' :
                              order.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                              order.status === 'MODIFICATION_PENDING' ? 'bg-gray-200 text-gray-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-500">{safeDate(order.createdAt)}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            {order.status === 'PENDING_MANAGEMENT_CONFIRMATION' && order.createdBy === 'DISTRIBUTOR' && (
                              <>
                                <button
                                  onClick={() => handleConfirmOrder(order._id, 'confirm')}
                                  disabled={confirming}
                                  className="inline-flex items-center gap-1 bg-green-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-green-700 transition"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                  Approve
                                </button>
                                <button
                                  onClick={() => { setSelectedOrder(order); setShowRejectModal(true); }}
                                  className="inline-flex items-center gap-1 bg-red-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-red-700 transition"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                  Reject
                                </button>
                                <button
                                  onClick={() => openEditModal(order)}
                                  className="inline-flex items-center gap-1 bg-yellow-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-yellow-700 transition"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                  Edit
                                </button>
                              </>
                            )}
                            {order.status === 'CONFIRMED' && (
                              <>
                                <button
                                  onClick={() => openEditModal(order)}
                                  className="inline-flex items-center gap-1 bg-yellow-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-yellow-700 transition"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => confirmPayment(order._id)}
                                  className="inline-flex items-center gap-1 bg-green-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-green-700 transition"
                                >
                                  Confirm Payment
                                </button>
                              </>
                            )}
                            {pendingMod && order.createdBy === 'MANAGEMENT' && (
                              <div className="inline-flex gap-1">
                                <button
                                  onClick={() => respondToModification(order._id, pendingMod._id, 'approve')}
                                  className="bg-green-500 text-white px-2 py-1 rounded text-xs"
                                >
                                  Accept Modif
                                </button>
                                <button
                                  onClick={() => respondToModification(order._id, pendingMod._id, 'reject')}
                                  className="bg-red-500 text-white px-2 py-1 rounded text-xs"
                                >
                                  Reject Modif
                                </button>
                              </div>
                            )}
                            <button
                              onClick={() => downloadPDF(order._id)}
                              className="inline-flex items-center gap-1 bg-gray-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-gray-700 transition"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                              PDF
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredOrders.length === 0 && (
                <div className="text-center py-12 text-gray-500">No orders found matching your criteria.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-xl font-bold mb-4">Reject Order</h3>
            <p className="text-gray-600 mb-2">Order: <strong>{selectedOrder?.orderNumber}</strong></p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Reason for rejection..."
              className="w-full border border-gray-300 rounded-lg p-3 mb-4 h-24 focus:ring-2 focus:ring-red-500"
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowRejectModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
              <button onClick={() => handleConfirmOrder(selectedOrder?._id, 'reject')} disabled={confirming} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700">Confirm Rejection</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Order Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Modify Order - {editingOrder?.orderNumber}</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Products</label>
              {editItems.map((item, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <select
                    value={item.productModel}
                    onChange={(e) => {
                      const newItems = [...editItems];
                      newItems[idx].productModel = e.target.value;
                      setEditItems(newItems);
                    }}
                    className="flex-1 border rounded-lg p-2"
                  >
                    <option value="">Select Product</option>
                    {products.map((p) => (
                      <option key={p.productModel} value={p.productModel}>{p.name} ({p.productModel})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => {
                      const newItems = [...editItems];
                      newItems[idx].quantity = parseInt(e.target.value);
                      setEditItems(newItems);
                    }}
                    className="w-24 border rounded-lg p-2 text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}
                    className="bg-red-500 text-white px-3 rounded-lg"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setEditItems([...editItems, { productModel: '', quantity: 1 }])}
                className="text-blue-600 text-sm hover:underline mt-2"
              >
                + Add product
              </button>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Reason for modification</label>
              <textarea
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="w-full border rounded-lg p-2"
                rows="3"
                placeholder="Explain why you want to modify this order..."
                required
              />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setEditModalOpen(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
              <button onClick={requestModification} className="bg-blue-600 text-white px-4 py-2 rounded-lg">Send Modification Request</button>
            </div>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}