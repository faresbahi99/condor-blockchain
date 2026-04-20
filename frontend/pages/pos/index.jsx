import { useState, useEffect, useMemo } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import { useRouter } from 'next/router';
import { useAuth } from '../../context/AuthContext';
import PosSidebar from '../../components/layout/PosSidebar';

export default function PosDashboard() {
  const router = useRouter();
  const { logout } = useAuth();
  const [posStock, setPosStock] = useState([]);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showFullReturnConfirm, setShowFullReturnConfirm] = useState(false);
  const [returnQuantity, setReturnQuantity] = useState({});
  const [isReturning, setIsReturning] = useState(false);
  const [inventoryStats, setInventoryStats] = useState({
    totalProducts: 0,
    totalValue: 0,
    lowStockCount: 0,
    topProduct: null,
  });
  const { socket, isConnected } = useWebSocket();

  // جلب مخزون نقطة البيع
  const fetchPosStock = async () => {
    try {
      const res = await api.get('/inventory/pos-stock');
      setPosStock(res.data || []);
      calculateInventoryStats(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load POS stock');
    }
  };

  // جلب المنتجات المتاحة للشراء من الموزع
  const fetchAvailableProducts = async () => {
    try {
      const res = await api.get('/inventory/pos-available');
      setAvailableProducts(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load products');
    }
  };

  // جلب طلبات الـ POS
  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders/pos-orders');
      setOrders(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load orders');
    }
  };

  // حساب إحصائيات المخزون
  const calculateInventoryStats = (stockList) => {
    const totalValue = stockList.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
    const lowStock = stockList.filter(item => item.quantity > 0 && item.quantity < 5).length;
    const topProduct = stockList.length ? [...stockList].sort((a, b) => b.quantity - a.quantity)[0] : null;
    setInventoryStats({
      totalProducts: stockList.length,
      totalValue,
      lowStockCount: lowStock,
      topProduct: topProduct?.name || 'None',
    });
  };

  useEffect(() => {
    fetchPosStock();
    fetchAvailableProducts();
    fetchOrders();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNewOrder = () => {
      toast.success('🛒 New order placed!');
      fetchOrders();
      fetchPosStock();
      fetchAvailableProducts();
    };
    const handleOrderStatusUpdate = () => {
      fetchOrders();
    };
    const handleInventoryUpdate = () => {
      fetchAvailableProducts();
      fetchPosStock();
    };
    socket.on('pos_order_created', handleNewOrder);
    socket.on('order_status_updated', handleOrderStatusUpdate);
    socket.on('inventory_updated', handleInventoryUpdate);
    return () => {
      socket.off('pos_order_created', handleNewOrder);
      socket.off('order_status_updated', handleOrderStatusUpdate);
      socket.off('inventory_updated', handleInventoryUpdate);
    };
  }, [socket]);

  // فلترة المنتجات المتاحة للشراء
  const filteredProducts = useMemo(() => {
    let filtered = availableProducts;
    if (searchTerm) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.productModel.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(p => p.category === categoryFilter);
    }
    return filtered;
  }, [availableProducts, searchTerm, categoryFilter]);

  // السلة
  const addToCart = (product) => {
    if (product.available <= 0) {
      toast.error('Out of stock');
      return;
    }
    setCart(prevCart => {
      const existing = prevCart.find(item => item.productModel === product.productModel);
      if (existing) {
        if (existing.quantity + 1 > product.available) {
          toast.error(`Only ${product.available} units available`);
          return prevCart;
        }
        return prevCart.map(item =>
          item.productModel === product.productModel
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        return [...prevCart, {
          productModel: product.productModel,
          name: product.name,
          unitPrice: product.price,
          quantity: 1,
          maxAvailable: product.available,
        }];
      }
    });
    toast.success(`${product.name} added to cart`);
  };

  const removeFromCart = (productModel) => {
    setCart(prev => prev.filter(item => item.productModel !== productModel));
  };

  const updateQuantity = (productModel, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productModel);
      return;
    }
    setCart(prev =>
      prev.map(item =>
        item.productModel === productModel
          ? { ...item, quantity: Math.min(quantity, item.maxAvailable) }
          : item
      )
    );
  };

  const submitOrder = async () => {
    if (cart.length === 0) return toast.error('Cart is empty');
    setLoading(true);
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      const distributorId = user?.assignedDistributorId;
      if (!distributorId) {
        toast.error('No distributor assigned to this POS');
        return;
      }
      await api.post('/orders/sell-to-pos', {
        posId: user?.posId,
        items: cart.map(item => ({ productModel: item.productModel, quantity: item.quantity })),
      });
      toast.success('Order placed successfully with 2% markup');
      setCart([]);
      fetchPosStock();
      fetchAvailableProducts();
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  const totalAmount = cart.reduce((sum, item) => sum + item.unitPrice * 1.02 * item.quantity, 0);

  // فتح تفاصيل الطلبية
  const openOrderDetails = (order) => {
    setSelectedOrder(order);
    const initialReturn = {};
    order.items.forEach(item => {
      initialReturn[item.productModel] = 0;
    });
    setReturnQuantity(initialReturn);
    setShowOrderModal(true);
  };

  const updateReturnQty = (productModel, qty, maxQty) => {
    let newQty = parseInt(qty) || 0;
    if (newQty > maxQty) newQty = maxQty;
    if (newQty < 0) newQty = 0;
    setReturnQuantity(prev => ({ ...prev, [productModel]: newQty }));
  };

  const handleReturn = async () => {
    const totalReturn = Object.values(returnQuantity).reduce((sum, qty) => sum + qty, 0);
    if (totalReturn === 0) {
      toast.error('Please select at least one product to return');
      return;
    }
    setIsReturning(true);
    try {
      const itemsToReturn = selectedOrder.items
        .filter(item => returnQuantity[item.productModel] > 0)
        .map(item => ({
          productModel: item.productModel,
          quantity: returnQuantity[item.productModel],
        }));
      await api.post(`/orders/${selectedOrder._id}/return`, { items: itemsToReturn });
      toast.success('Return processed successfully');
      setShowOrderModal(false);
      fetchOrders();
      fetchPosStock();
      fetchAvailableProducts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Return failed');
    } finally {
      setIsReturning(false);
    }
  };

  const handleFullReturn = () => setShowFullReturnConfirm(true);
  const confirmFullReturn = async () => {
    setShowFullReturnConfirm(false);
    setIsReturning(true);
    try {
      const fullItems = selectedOrder.items.map(item => ({
        productModel: item.productModel,
        quantity: item.quantity,
      }));
      await api.post(`/orders/${selectedOrder._id}/return`, { items: fullItems });
      toast.success('Full order returned successfully');
      setShowOrderModal(false);
      fetchOrders();
      fetchPosStock();
      fetchAvailableProducts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Return failed');
    } finally {
      setIsReturning(false);
    }
  };

  const returnedOrders = orders.filter(order => order.returns && order.returns.length > 0);
  const stats = {
    totalOrders: orders.length,
    completedOrders: orders.filter(o => o.status === 'DELIVERED').length,
    totalSpent: orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    lowStockCount: availableProducts.filter(p => p.available > 0 && p.available < 5).length,
  };

  return (
    <ProtectedRoute allowedRoles={['POS']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <PosSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900">Point of Sale Dashboard</h1>
              <p className="text-gray-500 mt-1">Sell products from your distributor with 2% markup</p>
            </div>

            {!isConnected && (<div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded-md mb-6">⚠️ Real-time updates disconnected. Check your connection.</div>)}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Orders</p><p className="text-3xl font-bold text-gray-800">{stats.totalOrders}</p></div><div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Completed</p><p className="text-3xl font-bold text-green-600">{stats.completedOrders}</p></div><div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Spent</p><p className="text-3xl font-bold text-purple-600">{stats.totalSpent.toLocaleString()} DZD</p></div><div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Low Stock (Supplier)</p><p className="text-3xl font-bold text-orange-600">{stats.lowStockCount}</p></div><div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg></div></div></div>
            </div>
            {/* Products Available from Distributor and Cart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white rounded-2xl shadow-sm p-4 border border-gray-100">
                  <div className="flex flex-wrap gap-4">
                    <div className="relative flex-1"><input type="text" placeholder="Search by name or model..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg" /><svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></div>
                    <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2"><option value="all">All Categories</option><option value="TV">TV</option><option value="Refrigerator">Refrigerator</option><option value="Washing Machine">Washing Machine</option><option value="AC">AC</option><option value="Microwave">Microwave</option><option value="Phone">Phone</option><option value="Tablet">Tablet</option><option value="Other">Other</option></select>
                    <button onClick={() => { setSearchTerm(''); setCategoryFilter('all'); }} className="text-gray-500 hover:text-gray-700 px-3">Reset</button>
                  </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">Products Available from Distributor</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredProducts.map((product) => (
                      <div key={product.productModel} className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition">
                        <div className="flex justify-between items-start">
                          <div><h3 className="font-bold text-gray-800">{product.name}</h3><p className="text-xs text-gray-400 font-mono">{product.productModel}</p><p className="text-sm text-gray-500 mt-1">{product.category || 'General'}</p></div>
                          <span className={`text-xs px-2 py-1 rounded-full ${product.available > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{product.available > 0 ? `Stock: ${product.available}` : 'Out of stock'}</span>
                        </div>
                        <div className="mt-3 flex justify-between items-center">
                          <div><p className="text-lg font-bold text-gray-900">{product.price.toLocaleString()} DZD</p><p className="text-xs text-gray-400">+2% markup = {(product.price * 1.02).toLocaleString()} DZD</p></div>
                          <button onClick={() => addToCart(product)} disabled={product.available === 0} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm transition disabled:opacity-50"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>Add</button>
                        </div>
                      </div>
                    ))}
                    {filteredProducts.length === 0 && <div className="col-span-full text-center py-12 text-gray-500">No products available from your distributor.</div>}
                  </div>
                </div>
              </div>

              {/* Cart Sidebar */}
              <div className="lg:col-span-1">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-6">
                  <div className="flex justify-between items-center mb-4"><h2 className="text-xl font-semibold text-gray-800">Your Cart</h2><span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded-full">{cart.length} items</span></div>
                  {cart.length === 0 ? (
                    <div className="text-center py-8 text-gray-400"><svg className="w-16 h-16 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6M17 13l1.5 6M9 21h6M12 15v6" /></svg><p className="mt-2">Cart is empty</p><p className="text-sm">Add products to get started</p></div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {cart.map((item) => (
                        <div key={item.productModel} className="flex justify-between items-center border-b border-gray-100 pb-3">
                          <div className="flex-1"><p className="font-medium text-gray-800">{item.name}</p><p className="text-xs text-gray-500">{item.unitPrice.toLocaleString()} DZD × {item.quantity}</p><p className="text-sm font-semibold text-green-600">{(item.unitPrice * 1.02 * item.quantity).toLocaleString()} DZD</p></div>
                          <div className="flex items-center gap-2"><input type="number" min="1" max={item.maxAvailable} value={item.quantity} onChange={(e) => updateQuantity(item.productModel, parseInt(e.target.value) || 1)} className="w-16 border border-gray-300 rounded-lg p-1 text-center text-sm" /><button onClick={() => removeFromCart(item.productModel)} className="text-red-500 hover:text-red-700"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></div>
                        </div>
                      ))}
                    </div>
                  )}
                  {cart.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-gray-200">
                      <div className="flex justify-between text-lg font-bold"><span>Total (inc. 2% markup)</span><span>{totalAmount.toLocaleString()} DZD</span></div>
                      <button onClick={submitOrder} disabled={loading} className="mt-4 w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl transition disabled:opacity-50 flex items-center justify-center gap-2">
                        {loading ? <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>}
                        {loading ? 'Processing...' : 'Place Order'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Order History Table */}
            <div className="mt-10">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
                  <h2 className="text-xl font-semibold text-gray-800">Order History</h2>
                  <button onClick={fetchOrders} className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>Refresh</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50"><tr><th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Order #</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Date</th><th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Items</th><th className="px-6 py-3 text-right text-xs font-medium text-gray-500">Total (DZD)</th><th className="px-6 py-3 text-center text-xs font-medium text-gray-500">Status</th><th className="px-6 py-3 text-center text-xs font-medium text-gray-500">Actions</th></tr></thead>
                    <tbody className="divide-y divide-gray-100">
                      {orders.map((order) => (
                        <tr key={order._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-mono text-sm text-gray-600">{order.orderNumber}</td>
                          <td className="px-6 py-4 text-sm text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td className="px-6 py-4 text-sm text-gray-600">{order.items?.map(i => `${i.productModel} x${i.quantity}`).join(', ')}</td>
                          <td className="px-6 py-4 text-right font-semibold text-gray-800">{order.totalAmount?.toLocaleString()}</td>
                          <td className="px-6 py-4 text-center"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : order.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' : order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'}`}>{order.status}</span></td>
                          <td className="px-6 py-4 text-center"><button onClick={() => openOrderDetails(order)} className="text-blue-600 hover:text-blue-800 transition text-sm flex items-center gap-1 mx-auto"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>Details</button></td>
                        </tr>
                      ))}
                      {orders.length === 0 && <tr><td colSpan="6" className="px-6 py-12 text-center text-gray-500">No orders placed yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {showOrderModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-800">Order Details</h2>
              <button onClick={() => setShowOrderModal(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            <div className="p-6">
              <div className="mb-4"><p className="text-sm text-gray-500">Order Number</p><p className="font-mono text-gray-800">{selectedOrder.orderNumber}</p></div>
              <div className="mb-4"><p className="text-sm text-gray-500">Date</p><p className="text-gray-800">{new Date(selectedOrder.createdAt).toLocaleString()}</p></div>
              <div className="mb-4"><p className="text-sm text-gray-500">Status</p><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${selectedOrder.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : selectedOrder.status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' : selectedOrder.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'}`}>{selectedOrder.status}</span></div>
              <div className="mb-4"><p className="text-sm text-gray-500 mb-2">Items</p>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50"><tr><th className="px-4 py-2 text-left">Product</th><th className="px-4 py-2 text-center">Quantity</th><th className="px-4 py-2 text-right">Unit Price (DZD)</th><th className="px-4 py-2 text-right">Subtotal</th>{selectedOrder.status === 'DELIVERED' && <th className="px-4 py-2 text-center">Return Qty</th>}</tr></thead>
                    <tbody className="divide-y">
                      {selectedOrder.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2">{item.productModel}</td>
                          <td className="px-4 py-2 text-center">{item.quantity}</td>
                          <td className="px-4 py-2 text-right">{item.unitPrice?.toLocaleString()}</td>
                          <td className="px-4 py-2 text-right">{(item.unitPrice * item.quantity).toLocaleString()}</td>
                          {selectedOrder.status === 'DELIVERED' && (
                            <td className="px-4 py-2 text-center">
                              <input type="number" min="0" max={item.quantity} value={returnQuantity[item.productModel] || 0} onChange={(e) => updateReturnQty(item.productModel, e.target.value, item.quantity)} className="w-20 border rounded px-2 py-1 text-center" />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="mb-4 text-right border-t pt-4"><p className="text-lg font-bold">Total Amount: {selectedOrder.totalAmount?.toLocaleString()} DZD</p></div>
              {selectedOrder.status === 'DELIVERED' && (
                <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                  <button onClick={handleFullReturn} disabled={isReturning} className="border border-red-300 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50 transition">Return All</button>
                  <button onClick={handleReturn} disabled={isReturning} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition disabled:opacity-50">{isReturning ? 'Processing...' : 'Return Selected'}</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full Return Confirm Modal */}
      {showFullReturnConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="text-center mb-4">
              <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">Confirm Full Return</h3>
              <p className="text-gray-500 mt-1">Are you sure you want to return all items from this order?</p>
              <p className="text-sm text-gray-400 mt-2">This action cannot be undone.</p>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowFullReturnConfirm(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition">Cancel</button>
              <button onClick={confirmFullReturn} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition">Yes, Return All</button>
            </div>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}