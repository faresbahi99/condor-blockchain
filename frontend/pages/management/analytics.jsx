import { useEffect, useState, useCallback, useMemo } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement } from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import ExportButtons from '../../components/common/ExportButtons';
import ManagementSidebar from '../../components/layout/ManagementSidebar';
import { toast } from 'react-hot-toast';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

export default function AnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [mainStats, setMainStats] = useState(null);
  const [invoiceStats, setInvoiceStats] = useState(null);
  const [inventoryStats, setInventoryStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [aiInsights, setAiInsights] = useState({ suspiciousOrders: [], criticalComplaints: [], inventoryAnomalies: [] });
  const [deliveryAnomalies, setDeliveryAnomalies] = useState([]);
  const [complaintSentiments, setComplaintSentiments] = useState([]);
  
  const [hiddenItems, setHiddenItems] = useState({
    suspiciousOrders: [],
    criticalComplaints: [],
    inventoryAnomalies: [],
    deliveryAnomalies: [],
    complaintSentiments: []
  });

  const hideItem = (type, id) => {
    setHiddenItems(prev => ({
      ...prev,
      [type]: [...prev[type], id]
    }));
  };

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      console.log('🔍 Fetching analytics data...');

      const statsRes = await api.get('/analytics/management/stats');
      setMainStats(statsRes.data);

      const invoiceRes = await api.get('/analytics/invoice-stats');
      setInvoiceStats(invoiceRes.data);

      const inventoryRes = await api.get('/inventory');
      const inventory = inventoryRes.data || [];
      const totalUnits = inventory.reduce((sum, p) => sum + (p.totalUnits || 0), 0);
      const availableUnits = inventory.reduce((sum, p) => sum + (p.availableUnits || 0), 0);
      const reservedUnits = inventory.reduce((sum, p) => sum + (p.reservedUnits || 0), 0);
      const defectiveUnits = inventory.reduce((sum, p) => sum + (p.defectiveUnits || 0), 0);
      const recalledUnits = inventory.reduce((sum, p) => sum + (p.recalledUnits || 0), 0);
      setInventoryStats({
        totalUnits,
        availableUnits,
        reservedUnits,
        defectiveUnits,
        recalledUnits,
        productsCount: inventory.length,
        lowStockCount: inventory.filter(p => (p.availableUnits || 0) < (p.minimumThreshold || 10)).length,
      });

      const ordersRes = await api.get('/orders?limit=10');
      setRecentOrders(ordersRes.data || []);

      const aiRes = await api.get('/analytics/ai-insights');
      setAiInsights(aiRes.data);

      // ✅ جلب شذوذ التسليم
      const deliveryRes = await api.get('/analytics/delivery-anomalies');
      setDeliveryAnomalies(deliveryRes.data);

      // ✅ جلب تحليل المشاعر للشكاوى المعلقة
      const sentimentRes = await api.get('/analytics/complaint-sentiment');
      setComplaintSentiments(sentimentRes.data);

      setHiddenItems({ suspiciousOrders: [], criticalComplaints: [], inventoryAnomalies: [], deliveryAnomalies: [], complaintSentiments: [] });
    } catch (err) {
      console.error('❌ Error fetching analytics data:', err);
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const ordersPerMonthData = useMemo(() => {
    const monthly = mainStats?.ordersPerMonth || [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labels = monthly.map(item => monthNames[(item._id || 1) - 1]);
    return {
      labels,
      datasets: [{
        label: 'Number of Orders',
        data: monthly.map(item => item.count || 0),
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderRadius: 6,
      }],
    };
  }, [mainStats]);

  const statusPieData = useMemo(() => {
    if (!mainStats) return { labels: [], datasets: [] };
    return {
      labels: [
        'Pending (Mgmt)', 'Pending (Dist)', 'Confirmed', 'Payment Conf.',
        'Processing', 'Shipped', 'Delivered', 'Delivered (Issues)',
        'Rejected', 'Modification', 'Returned', 'Cancelled'
      ],
      datasets: [{
        data: [
          mainStats.pendingManagement || 0,
          mainStats.pendingDistributor || 0,
          mainStats.confirmed || 0,
          mainStats.paymentConfirmed || 0,
          mainStats.processing || 0,
          mainStats.shipped || 0,
          mainStats.delivered || 0,
          mainStats.deliveredWithIssues || 0,
          mainStats.rejected || 0,
          mainStats.modificationPending || 0,
          mainStats.returned || 0,
          mainStats.cancelled || 0,
        ],
        backgroundColor: [
          '#FFCE56', '#FFA500', '#36A2EB', '#4BC0C0', '#9966FF',
          '#FF9F40', '#00A86B', '#FF6384', '#8B0000', '#C0C0C0',
          '#808080', '#A9A9A9'
        ],
      }],
    };
  }, [mainStats]);

  const monthlySalesData = useMemo(() => {
    const monthly = invoiceStats?.monthlySales || [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const labels = monthly.map(item => monthNames[(item._id || 1) - 1]);
    return {
      labels,
      datasets: [{
        label: 'Total Sales (DZD)',
        data: monthly.map(item => item.total || 0),
        borderColor: 'rgba(75, 192, 192, 1)',
        backgroundColor: 'rgba(75, 192, 192, 0.2)',
        fill: true,
        tension: 0.3,
      }],
    };
  }, [invoiceStats]);

  const topProductsData = useMemo(() => {
    const top = invoiceStats?.topProducts || [];
    return {
      labels: top.map(p => p.name || p.productModel),
      datasets: [{
        label: 'Units Sold',
        data: top.map(p => p.count),
        backgroundColor: 'rgba(153, 102, 255, 0.6)',
      }],
    };
  }, [invoiceStats]);

  const getStatusColor = (status) => {
    const colors = {
      'DELIVERED': 'bg-green-100 text-green-800',
      'DELIVERED_WITH_ISSUES': 'bg-red-100 text-red-800',
      'SHIPPED': 'bg-blue-100 text-blue-800',
      'PROCESSING': 'bg-yellow-100 text-yellow-800',
      'PAYMENT_CONFIRMED': 'bg-indigo-100 text-indigo-800',
      'CONFIRMED': 'bg-purple-100 text-purple-800',
      'PENDING_MANAGEMENT_CONFIRMATION': 'bg-gray-100 text-gray-800',
      'PENDING_DISTRIBUTOR_CONFIRMATION': 'bg-orange-100 text-orange-800',
      'REJECTED': 'bg-red-200 text-red-900',
      'MODIFICATION_PENDING': 'bg-gray-200 text-gray-800',
      'RETURNED': 'bg-rose-100 text-rose-800',
      'CANCELLED': 'bg-gray-300 text-gray-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['MANAGEMENT']}>
        <div className="min-h-screen bg-gray-50 flex">
          <ManagementSidebar />
          <div className="flex-1 ml-64 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const visibleSuspiciousOrders = aiInsights.suspiciousOrders.filter(order => !hiddenItems.suspiciousOrders.includes(order._id));
  const visibleCriticalComplaints = aiInsights.criticalComplaints.filter(complaint => !hiddenItems.criticalComplaints.includes(complaint._id));
  const visibleInventoryAnomalies = aiInsights.inventoryAnomalies.filter((item, idx) => !hiddenItems.inventoryAnomalies.includes(idx));
  const visibleDeliveryAnomalies = deliveryAnomalies.filter(a => !hiddenItems.deliveryAnomalies.includes(a.orderId));
  const visibleSentiments = complaintSentiments.filter(s => !hiddenItems.complaintSentiments.includes(s._id));

  const hasVisibleData = visibleSuspiciousOrders.length > 0 || visibleCriticalComplaints.length > 0 || visibleInventoryAnomalies.length > 0 || visibleDeliveryAnomalies.length > 0 || visibleSentiments.length > 0;

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gray-50 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
              <h1 className="text-2xl font-bold text-gray-800">Analytics Dashboard</h1>
              <div className="flex gap-3">
                <button onClick={fetchAllData} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
                <ExportButtons data={{ mainStats, invoiceStats, inventoryStats, recentOrders, aiInsights, deliveryAnomalies, complaintSentiments }} filename="management_analytics" />
              </div>
            </div>

            {/* KPI Cards - Row 1 (User Statistics) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Distributors</p>
                    <p className="text-3xl font-bold text-purple-600">{mainStats?.distributorsCount || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Points of Sale</p>
                    <p className="text-3xl font-bold text-orange-600">{mainStats?.posCount || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Factories</p>
                    <p className="text-3xl font-bold text-blue-600">{mainStats?.factoriesCount || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Pending Requests</p>
                    <p className="text-3xl font-bold text-yellow-600">{mainStats?.pendingRequests || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* KPI Cards - Row 2 (Orders & Inventory) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <p className="text-gray-500 text-sm">Total Orders</p>
                <p className="text-3xl font-bold text-gray-800">{mainStats?.totalOrders || 0}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <p className="text-gray-500 text-sm">Total Revenue (DZD)</p>
                <p className="text-3xl font-bold text-green-600">{mainStats?.totalRevenue?.toLocaleString() || 0}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <p className="text-gray-500 text-sm">Low Stock Items</p>
                <p className="text-3xl font-bold text-yellow-600">{inventoryStats?.lowStockCount || 0}</p>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <p className="text-gray-500 text-sm">Complaints</p>
                <p className="text-3xl font-bold text-red-600">{mainStats?.complaints || 0}</p>
              </div>
            </div>

            {/* AI Insights Section - يظهر دائماً */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-purple-50">
                <h2 className="text-xl font-semibold text-gray-800">🤖 AI Insights & Anomalies</h2>
              </div>
              <div className="p-6">
                {hasVisibleData ? (
                  <>
                    {/* Suspicious Orders */}
                    {visibleSuspiciousOrders.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-bold text-orange-600 mb-2 flex items-center gap-2">
                          <span>⚠️</span> Suspicious Orders ({visibleSuspiciousOrders.length})
                        </h3>
                        <ul className="list-disc pl-5 space-y-1">
                          {visibleSuspiciousOrders.map(order => (
                            <li key={order._id} className="text-sm border-b border-gray-100 pb-2 last:border-0 flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex flex-wrap justify-between">
                                  <span className="font-mono font-semibold">{order.orderNumber}</span>
                                  <span className="text-gray-600">{order.totalAmount?.toLocaleString()} DZD</span>
                                </div>
                                <div className="text-xs text-gray-500 mt-1">{order.aiAnalysisMessage}</div>
                                <div className="text-xs text-gray-400">Distributor: {order.distributorId}</div>
                              </div>
                              <button onClick={() => hideItem('suspiciousOrders', order._id)} className="ml-3 text-gray-400 hover:text-red-600 transition" title="Hide"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Pending Complaints */}
                    {visibleCriticalComplaints.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-bold text-red-600 mb-2 flex items-center gap-2">
                          <span>📢</span> Pending Complaints ({visibleCriticalComplaints.length})
                        </h3>
                        <ul className="list-disc pl-5 space-y-2">
                          {visibleCriticalComplaints.map(complaint => (
                            <li key={complaint._id} className="text-sm border-b border-gray-100 pb-2 flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex flex-wrap justify-between">
                                  <span className="font-semibold">{complaint.productModel}</span>
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${complaint.severity === 'CRITICAL' ? 'bg-red-100 text-red-800' : complaint.severity === 'HIGH' ? 'bg-orange-100 text-orange-800' : 'bg-yellow-100 text-yellow-800'}`}>{complaint.severity}</span>
                                </div>
                                <div className="text-xs text-gray-600 mt-1">{complaint.description?.substring(0, 100)}</div>
                                <div className="text-xs text-gray-400">Order: {complaint.orderId?.orderNumber}</div>
                              </div>
                              <button onClick={() => hideItem('criticalComplaints', complaint._id)} className="ml-3 text-gray-400 hover:text-red-600 transition" title="Hide"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Inventory Alerts */}
                    {visibleInventoryAnomalies.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-bold text-yellow-600 mb-2 flex items-center gap-2">
                          <span>📦</span> Inventory Alerts ({visibleInventoryAnomalies.length})
                        </h3>
                        <ul className="list-disc pl-5 space-y-1">
                          {visibleInventoryAnomalies.map((item, idx) => (
                            <li key={idx} className="text-sm flex justify-between items-start">
                              <span className="flex-1"><span className="font-medium">{item.name}</span> ({item.productModel}) - {item.message}</span>
                              <button onClick={() => hideItem('inventoryAnomalies', idx)} className="ml-3 text-gray-400 hover:text-red-600 transition" title="Hide"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Delivery Anomalies */}
                    {visibleDeliveryAnomalies.length > 0 && (
                      <div className="mb-6">
                        <h3 className="font-bold text-purple-600 mb-2 flex items-center gap-2">
                          <span>🚚</span> Late Delivery Anomalies ({visibleDeliveryAnomalies.length})
                        </h3>
                        <ul className="list-disc pl-5 space-y-1">
                          {visibleDeliveryAnomalies.map(anomaly => (
                            <li key={anomaly.orderId} className="text-sm border-b border-gray-100 pb-2 flex justify-between items-start">
                              <div className="flex-1">
                                <div className="font-mono">Order {anomaly.orderNumber}</div>
                                <div className="text-xs">{anomaly.currentDeliveryDays} days (avg {anomaly.avgDeliveryDays} days)</div>
                                <div className="text-xs text-gray-500">{anomaly.reason}</div>
                              </div>
                              <button onClick={() => hideItem('deliveryAnomalies', anomaly.orderId)} className="ml-3 text-gray-400 hover:text-red-600 transition" title="Hide"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Complaint Sentiment Analysis */}
                    {visibleSentiments.length > 0 && (
                      <div>
                        <h3 className="font-bold text-indigo-600 mb-2 flex items-center gap-2">
                          <span>💬</span> Complaint Sentiment Analysis ({visibleSentiments.length})
                        </h3>
                        <ul className="list-disc pl-5 space-y-2">
                          {visibleSentiments.map(s => (
                            <li key={s._id} className="text-sm border-b border-gray-100 pb-2 flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex justify-between">
                                  <span className="font-mono text-xs">Order {s.orderNumber}</span>
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${s.sentiment.sentiment === 'negative' ? 'bg-red-100 text-red-800' : s.sentiment.sentiment === 'positive' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>{s.sentiment.sentiment}</span>
                                </div>
                                <p className="text-xs text-gray-600 mt-1">{s.description?.substring(0, 120)}</p>
                              </div>
                              <button onClick={() => hideItem('complaintSentiments', s._id)} className="ml-3 text-gray-400 hover:text-red-600 transition" title="Hide"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-lg font-medium">No anomalies detected</p>
                    <p className="text-sm">All orders, complaints, and inventory levels appear normal.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Orders per Month</h2>
                <div className="h-64"><Bar data={ordersPerMonthData} options={{ maintainAspectRatio: false, responsive: true }} /></div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Order Status Distribution</h2>
                <div className="h-64 flex justify-center"><Pie data={statusPieData} options={{ maintainAspectRatio: false, responsive: true }} /></div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Monthly Sales (DZD)</h2>
                <div className="h-64"><Line data={monthlySalesData} options={{ maintainAspectRatio: false, responsive: true }} /></div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Top 5 Selling Products</h2>
                <div className="h-64"><Bar data={topProductsData} options={{ indexAxis: 'y', maintainAspectRatio: false, responsive: true }} /></div>
              </div>
            </div>

            {/* Recent Orders Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">Recent Orders</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order #</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Distributor ID</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total (DZD)</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {recentOrders.map(order => (
                      <tr key={order._id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 font-mono text-sm">{order.orderNumber}</td>
                        <td className="px-6 py-4 text-sm">{order.distributorId}</td>
                        <td className="px-6 py-4 text-right font-semibold">{order.totalAmount?.toLocaleString()}</td>
                        <td className="px-6 py-4"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(order.status)}`}>{order.status}</span></td>
                        <td className="px-6 py-4 text-gray-500 text-sm">{new Date(order.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {recentOrders.length === 0 && <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No orders found</td></tr>}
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