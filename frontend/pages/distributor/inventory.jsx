import { useState, useEffect, useMemo } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import DistributorSidebar from '../../components/layout/DistributorSidebar';

export default function DistributorInventory() {
  const [inventory, setInventory] = useState([]);
  const [filteredInventory, setFilteredInventory] = useState([]);
  const [returns, setReturns] = useState([]);
  const [filteredReturns, setFilteredReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [returnSearchTerm, setReturnSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [returnQuantity, setReturnQuantity] = useState(1);
  const [isReturning, setIsReturning] = useState(false);
  const { socket, isConnected } = useWebSocket();

  const fetchInventory = async () => {
    try {
      const res = await api.get('/inventory/distributor');
      setInventory(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load inventory');
    }
  };

  const fetchReturns = async () => {
    try {
      const res = await api.get('/inventory/returns');
      setReturns(res.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load returns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([fetchInventory(), fetchReturns()]);
  }, []);

  useEffect(() => {
    let filtered = [...inventory];
    if (searchTerm) {
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.productModel.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    filtered.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      if (sortBy === 'quantity' || sortBy === 'unitPrice') {
        valA = Number(valA);
        valB = Number(valB);
      } else {
        valA = String(valA).toLowerCase();
        valB = String(valB).toLowerCase();
      }
      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    setFilteredInventory(filtered);
  }, [inventory, searchTerm, sortBy, sortOrder]);

  useEffect(() => {
    if (!returnSearchTerm) {
      setFilteredReturns(returns);
    } else {
      const filtered = returns.filter(r =>
        r.productName.toLowerCase().includes(returnSearchTerm.toLowerCase()) ||
        r.productModel.toLowerCase().includes(returnSearchTerm.toLowerCase())
      );
      setFilteredReturns(filtered);
    }
  }, [returns, returnSearchTerm]);

  const handleReturnToManagement = async () => {
    if (!selectedProduct) return;
    if (returnQuantity <= 0 || returnQuantity > selectedProduct.quantity) {
      toast.error('Invalid quantity');
      return;
    }
    setIsReturning(true);
    try {
      await api.post('/inventory/return-to-management', {
        productModel: selectedProduct.productModel,
        quantity: returnQuantity,
      });
      toast.success(`${returnQuantity} units of ${selectedProduct.name} returned to management`);
      setShowReturnModal(false);
      fetchInventory();
      fetchReturns(); // تحديث قائمة المرتجعات
    } catch (err) {
      toast.error(err.response?.data?.error || 'Return failed');
    } finally {
      setIsReturning(false);
    }
  };

  const stats = {
    totalProducts: inventory.length,
    totalUnits: inventory.reduce((sum, item) => sum + item.quantity, 0),
    totalValue: inventory.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0),
    lowStockCount: inventory.filter(item => item.quantity > 0 && item.quantity < 5).length,
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
        <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <DistributorSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900">My Inventory</h1>
              <p className="text-gray-500 mt-1">Manage your stock and return products to management</p>
            </div>

            {!isConnected && (<div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded-md mb-6">⚠️ WebSocket disconnected. Real-time updates may not work.</div>)}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Products</p><p className="text-3xl font-bold text-gray-800">{stats.totalProducts}</p></div><div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Units</p><p className="text-3xl font-bold text-gray-800">{stats.totalUnits}</p></div><div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Value</p><p className="text-3xl font-bold text-purple-600">{stats.totalValue.toLocaleString()} DZD</p></div><div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Low Stock Alerts</p><p className="text-3xl font-bold text-orange-600">{stats.lowStockCount}</p></div><div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg></div></div></div>
            </div>

            {/* قسم المخزون الحالي (جدول) */}
            <div className="mb-10">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">📦 Current Stock</h2>
              <div className="bg-white rounded-2xl shadow-sm p-4 border border-gray-100 mb-6">
                <div className="flex flex-wrap gap-4 items-center justify-between">
                  <div className="relative flex-1 max-w-md">
                    <input type="text" placeholder="Search by name or model..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg" />
                    <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>
                  <div className="flex gap-2">
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2"><option value="name">Sort by Name</option><option value="quantity">Sort by Quantity</option><option value="unitPrice">Sort by Price</option></select>
                    <button onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')} className="border border-gray-300 rounded-lg px-3 py-2 hover:bg-gray-50">{sortOrder === 'asc' ? '↑ Asc' : '↓ Desc'}</button>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b">
                      <tr><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Product</th><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Model</th><th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Quantity</th><th className="px-6 py-4 text-right text-sm font-semibold text-gray-600">Unit Price (DZD)</th><th className="px-6 py-4 text-right text-sm font-semibold text-gray-600">Total Value</th><th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredInventory.map((item) => (
                        <tr key={item.productModel} className="hover:bg-gray-50">
                          <td className="px-6 py-4 font-medium">{item.name}</td>
                          <td className="px-6 py-4 text-gray-500 font-mono">{item.productModel}</td>
                          <td className="px-6 py-4 text-center font-semibold">{item.quantity} <span className={item.quantity < 5 ? 'text-red-500 text-xs ml-1' : ''}>{item.quantity < 5 && item.quantity > 0 ? '(Low stock)' : ''}</span></td>
                          <td className="px-6 py-4 text-right">{item.unitPrice?.toLocaleString()} DZD</td>
                          <td className="px-6 py-4 text-right font-semibold">{(item.unitPrice * item.quantity).toLocaleString()} DZD</td>
                          <td className="px-6 py-4 text-center">
                            <button onClick={() => { setSelectedProduct(item); setReturnQuantity(1); setShowReturnModal(true); }} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded-lg text-sm transition">Return to Management</button>
                          </td>
                        </tr>
                      ))}
                      {filteredInventory.length === 0 && <tr><td colSpan="6" className="text-center py-12 text-gray-500">No products in your inventory.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* قسم المنتجات المرتجعة (بطاقات مع بحث) */}
            <div>
              <h2 className="text-xl font-semibold text-gray-800 mb-4">🔄 Returned Products to Management</h2>
              <div className="bg-white rounded-2xl shadow-sm p-4 border border-gray-100 mb-6">
                <div className="relative max-w-md">
                  <input type="text" placeholder="Search returned products..." value={returnSearchTerm} onChange={(e) => setReturnSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg" />
                  <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
              </div>
              {filteredReturns.length === 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center text-gray-500">
                  <svg className="w-16 h-16 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  <p>No returned products yet.</p>
                  <p className="text-sm mt-1">Products you return to management will appear here.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredReturns.map((ret) => (
                    <div key={ret._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition">
                      <div className="bg-gradient-to-r from-red-50 to-orange-50 px-4 py-3 border-b border-red-100">
                        <div className="flex justify-between items-center">
                          <h3 className="font-bold text-gray-800">{ret.productName}</h3>
                          <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">Returned</span>
                        </div>
                        <p className="text-xs text-gray-500 font-mono mt-1">{ret.productModel}</p>
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Quantity:</span>
                          <span className="font-semibold text-gray-800">{ret.quantity} units</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Unit Price:</span>
                          <span className="font-semibold text-gray-800">{ret.unitPrice?.toLocaleString()} DZD</span>
                        </div>
                        <div className="flex justify-between text-sm border-t pt-2 mt-1">
                          <span className="text-gray-500">Total Value:</span>
                          <span className="font-bold text-red-600">{ret.totalValue?.toLocaleString()} DZD</span>
                        </div>
                        <div className="flex justify-between text-xs text-gray-400 pt-1">
                          <span>Returned on:</span>
                          <span>{new Date(ret.returnedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Return Modal */}
      {showReturnModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-800">Return to Management</h3>
              <button onClick={() => setShowReturnModal(false)} className="text-gray-400 hover:text-gray-600"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
            </div>
            <div className="mb-4">
              <p className="text-gray-600">Product: <span className="font-semibold">{selectedProduct.name}</span></p>
              <p className="text-gray-600 mt-1">Available quantity: <span className="font-semibold">{selectedProduct.quantity}</span></p>
              <label className="block text-sm font-medium text-gray-700 mt-4">Quantity to return</label>
              <input type="number" min="1" max={selectedProduct.quantity} value={returnQuantity} onChange={(e) => setReturnQuantity(Math.min(parseInt(e.target.value) || 1, selectedProduct.quantity))} className="w-full border border-gray-300 rounded-lg px-3 py-2 mt-1" />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowReturnModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
              <button onClick={handleReturnToManagement} disabled={isReturning} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50">{isReturning ? 'Processing...' : 'Confirm Return'}</button>
            </div>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}