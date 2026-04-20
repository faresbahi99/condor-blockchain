import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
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
import ManagementSidebar from '../../components/layout/ManagementSidebar';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function InventoryPage() {
  const [inventory, setInventory] = useState([]);
  const [filteredInventory, setFilteredInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [editingCell, setEditingCell] = useState({ productModel: null, field: null });
  const [editValue, setEditValue] = useState('');
  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [addQuantity, setAddQuantity] = useState(1);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsProduct, setDetailsProduct] = useState(null);
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    productModel: '',
    name: '',
    description: '',
    price: '',
    category: 'Other',
    minimumThreshold: 10,
    initialStock: 0,
  });

  // ========== AI Features State ==========
  const [products, setProducts] = useState([]);
  const [selectedAProduct, setSelectedAProduct] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [priceSuggestion, setPriceSuggestion] = useState(null);
  const [allPerformances, setAllPerformances] = useState([]);
  const [loadingAI, setLoadingAI] = useState(false);

  // ========== Fetch Data ==========
  useEffect(() => {
    fetchInventory();
    fetchProducts();
    fetchAllPerformances();
  }, []);

  const fetchInventory = async () => {
    try {
      const res = await api.get('/inventory');
      const data = res.data.map(item => ({
        ...item,
        category: item.category || (item.productModel.includes('TV') ? 'TV' :
                  item.productModel.includes('Refrigerator') ? 'Refrigerator' :
                  item.productModel.includes('Washing') ? 'Washing Machine' :
                  item.productModel.includes('Air') ? 'AC' :
                  item.productModel.includes('Microwave') ? 'Microwave' :
                  item.productModel.includes('Phone') ? 'Phone' :
                  item.productModel.includes('Tablet') ? 'Tablet' : 'Other')
      }));
      setInventory(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await api.get('/products');
      setProducts(res.data);
    } catch (err) { console.error(err); }
  };

  const fetchAllPerformances = async () => {
    try {
      const res = await api.get('/analytics/all-products-performance');
      setAllPerformances(res.data);
    } catch (err) { console.error(err); }
  };

  const updateStock = async (productModel, totalUnits) => {
    try {
      await api.put(`/inventory/${productModel}`, { totalUnits });
      toast.success('Stock updated');
      fetchInventory();
      fetchAllPerformances();
    } catch (err) {
      toast.error('Update failed');
    }
  };

  const handleProductSelect = async (productModel) => {
    setSelectedAProduct(productModel);
    setLoadingAI(true);
    try {
      const [forecastRes, perfRes, priceRes] = await Promise.all([
        api.get(`/analytics/forecast/${productModel}`),
        api.get(`/analytics/product-performance/${productModel}`),
        api.get(`/analytics/suggest-price/${productModel}`)
      ]);
      setForecast(forecastRes.data);
      setPerformance(perfRes.data);
      setPriceSuggestion(priceRes.data);
    } catch (err) {
      toast.error('Failed to load AI insights');
    } finally {
      setLoadingAI(false);
    }
  };

  const applyPriceSuggestion = async (productModel, newPrice) => {
    try {
      await api.put(`/inventory/${productModel}`, { price: newPrice });
      toast.success(`Price updated to ${newPrice} DZD`);
      fetchInventory();
      if (selectedAProduct === productModel) {
        setPriceSuggestion(prev => ({ ...prev, currentPrice: newPrice, applySuggestion: false }));
      }
    } catch (err) {
      toast.error('Failed to update price');
    }
  };

  const getClassificationBadge = (classification) => {
    const classes = {
      hot: 'bg-red-100 text-red-800',
      slow: 'bg-yellow-100 text-yellow-800',
      dead: 'bg-gray-300 text-gray-800',
      normal: 'bg-green-100 text-green-800'
    };
    const labels = {
      hot: '🔥 رائج',
      slow: '🐢 بطيء',
      dead: '💀 ميت',
      normal: '✅ طبيعي'
    };
    return { className: classes[classification] || 'bg-gray-100', label: labels[classification] || classification };
  };

  const handleEdit = (productModel, field, value) => {
    setEditingCell({ productModel, field });
    setEditValue(value);
  };

  const saveEdit = async (productModel, field) => {
    let newValue = field === 'price' ? parseFloat(editValue) : parseInt(editValue);
    if (isNaN(newValue) || newValue < 0) {
      toast.error('Invalid value');
      setEditingCell({ productModel: null, field: null });
      return;
    }
    try {
      await api.put(`/inventory/${productModel}`, { [field]: newValue });
      toast.success(`${field} updated`);
      fetchInventory();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setEditingCell({ productModel: null, field: null });
    }
  };

  const addStock = async () => {
    if (!selectedProduct || addQuantity <= 0) return;
    try {
      await api.put(`/inventory/${selectedProduct.productModel}`, {
        totalUnits: selectedProduct.totalUnits + addQuantity
      });
      toast.success(`Added ${addQuantity} units to ${selectedProduct.name}`);
      setShowAddStockModal(false);
      setSelectedProduct(null);
      setAddQuantity(1);
      fetchInventory();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add stock');
    }
  };

  const createProduct = async (e) => {
    e.preventDefault();
    if (!newProduct.productModel || !newProduct.name || !newProduct.price) {
      toast.error('Please fill all required fields');
      return;
    }
    setLoading(true);
    try {
      await api.post('/products', newProduct);
      toast.success('Product created successfully');
      setShowAddProductModal(false);
      setNewProduct({
        productModel: '',
        name: '',
        description: '',
        price: '',
        category: 'Other',
        minimumThreshold: 10,
        initialStock: 0,
      });
      fetchInventory();
      fetchProducts();
      fetchAllPerformances();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filteredInventory);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
    XLSX.writeFile(wb, `inventory_${new Date().toISOString().slice(0,10)}.xlsx`);
    toast.success('Exported to Excel');
  };

  useEffect(() => {
    let filtered = [...inventory];
    if (searchTerm) {
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.productModel.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(item => item.category === categoryFilter);
    }
    filtered.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      if (sortBy === 'availableUnits' || sortBy === 'totalUnits' || sortBy === 'price') {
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
  }, [inventory, searchTerm, categoryFilter, sortBy, sortOrder]);

  const totalProducts = inventory.length;
  const totalUnits = inventory.reduce((sum, i) => sum + (i.totalUnits || 0), 0);
  const lowStockCount = inventory.filter(i => (i.availableUnits || 0) < (i.minimumThreshold || 10)).length;
  const totalValue = inventory.reduce((sum, i) => sum + (i.price || 0) * (i.totalUnits || 0), 0);

  const chartLabels = inventory.slice(0, 8).map(i => i.name);
  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Available Units',
        data: inventory.slice(0, 8).map(i => i.availableUnits || 0),
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderRadius: 6,
      },
      {
        label: 'Reserved Units',
        data: inventory.slice(0, 8).map(i => i.reservedUnits || 0),
        backgroundColor: 'rgba(255, 206, 86, 0.6)',
        borderRadius: 6,
      },
    ],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: 'Top Products Stock Overview' },
    },
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['MANAGEMENT']}>
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gray-100 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Inventory Management</h1>
                <p className="text-gray-500 mt-1">Monitor and manage your product stock levels</p>
              </div>
              <button onClick={() => setShowAddProductModal(true)} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                Add Product
              </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Total Products</p><p className="text-3xl font-bold text-gray-800">{totalProducts}</p></div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Total Units</p><p className="text-3xl font-bold text-gray-800">{totalUnits}</p></div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Low Stock Items</p><p className="text-3xl font-bold text-red-600">{lowStockCount}</p></div>
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Total Value (DZD)</p><p className="text-3xl font-bold text-gray-800">{totalValue.toLocaleString()}</p></div>
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="bg-white rounded-2xl shadow-sm p-6 mb-8 border border-gray-100">
              <div className="h-80">
                <Bar data={chartData} options={chartOptions} />
              </div>
            </div>

            {/* ========== AI SECTION 1: Product Lifecycle Analysis ========== */}
            <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
              <h2 className="text-xl font-semibold mb-4">📊 Product Lifecycle Analysis</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr><th className="p-2">Product</th><th>Sold (30d)</th><th>Stock</th><th>Classification</th><th>Recommendation</th></tr>
                  </thead>
                  <tbody>
                    {allPerformances.map(p => {
                      const badge = getClassificationBadge(p.classification);
                      return (
                        <tr key={p.productModel} className="border-t">
                          <td className="p-2 font-medium">{p.productModel}</td>
                          <td className="p-2">{p.quantitySoldLast30Days || 0}</td>
                          <td className="p-2">{p.currentStock || 0}</td>
                          <td className="p-2"><span className={`px-2 py-1 rounded-full text-xs ${badge.className}`}>{badge.label}</span></td>
                          <td className="p-2 text-xs text-gray-600">{p.recommendation}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ========== AI SECTION 2: Insights per Product ========== */}
            <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
              <h2 className="text-xl font-semibold mb-4">🤖 AI Insights per Product</h2>
              <div className="flex flex-wrap gap-2 mb-4">
                {products.map(prod => (
                  <button
                    key={prod.productModel}
                    onClick={() => handleProductSelect(prod.productModel)}
                    className={`px-3 py-1 rounded-full text-sm ${selectedAProduct === prod.productModel ? 'bg-blue-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                  >
                    {prod.name}
                  </button>
                ))}
              </div>
              {loadingAI && <div className="text-center py-4">Loading AI insights...</div>}
              {selectedAProduct && forecast && performance && priceSuggestion && !loadingAI && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <div className="border rounded-xl p-4 bg-blue-50">
                    <h3 className="font-bold text-blue-800">📈 Demand Forecast</h3>
                    <p className="text-2xl font-bold">{forecast.forecast} units</p>
                    <p className="text-xs text-gray-600">Confidence: {forecast.confidence}</p>
                    <p className="text-xs">متوقع للشهر القادم</p>
                  </div>
                  <div className="border rounded-xl p-4 bg-purple-50">
                    <h3 className="font-bold text-purple-800">📊 Performance</h3>
                    <p>Sold (30d): <strong>{performance.quantitySoldLast30Days}</strong></p>
                    <p>Current stock: <strong>{performance.currentStock}</strong></p>
                    <p>Status: <span className={`px-2 py-0.5 rounded-full text-xs ${getClassificationBadge(performance.classification).className}`}>{getClassificationBadge(performance.classification).label}</span></p>
                    <p className="text-xs mt-1">{performance.recommendation}</p>
                  </div>
                  <div className="border rounded-xl p-4 bg-green-50">
                    <h3 className="font-bold text-green-800">💰 Dynamic Pricing</h3>
                    <p>Current: <strong>{priceSuggestion.currentPrice?.toLocaleString()} DZD</strong></p>
                    <p>Suggested: <strong className="text-lg">{priceSuggestion.suggestedPrice?.toLocaleString()} DZD</strong></p>
                    <p className="text-xs text-gray-600">{priceSuggestion.reason}</p>
                    {priceSuggestion.applySuggestion && (
                      <button onClick={() => applyPriceSuggestion(selectedAProduct, priceSuggestion.suggestedPrice)} className="mt-2 bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700">Apply Suggestion</button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Controls: Search, Filter, Export */}
            <div className="bg-white rounded-2xl shadow-sm p-4 mb-6 flex flex-wrap items-center justify-between gap-4 border border-gray-100">
              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <input type="text" placeholder="Search by name or model..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 w-64" />
                  <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2">
                  <option value="all">All Categories</option>
                  <option value="TV">TV</option>
                  <option value="Refrigerator">Refrigerator</option>
                  <option value="Washing Machine">Washing Machine</option>
                  <option value="AC">AC</option>
                  <option value="Microwave">Microwave</option>
                  <option value="Phone">Phone</option>
                  <option value="Tablet">Tablet</option>
                  <option value="Other">Other</option>
                </select>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="border border-gray-300 rounded-lg px-4 py-2">
                  <option value="name">Sort by Name</option>
                  <option value="availableUnits">Sort by Available</option>
                  <option value="totalUnits">Sort by Total</option>
                  <option value="price">Sort by Price</option>
                </select>
                <button onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')} className="border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-50">{sortOrder === 'asc' ? '↑ Ascending' : '↓ Descending'}</button>
              </div>
              <button onClick={exportToExcel} className="bg-green-600 text-white px-5 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z" /></svg>
                Export to Excel
              </button>
            </div>

            {/* Main Inventory Table (Advanced) */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Product</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Model</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Total</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Reserved</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Available</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Sold</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Defective</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Recalled</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Min</th>
                      <th className="px-6 py-4 text-right text-sm font-semibold text-gray-600">Price (DZD)</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Status</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredInventory.map((item) => {
                      const isLowStock = (item.availableUnits || 0) < (item.minimumThreshold || 10);
                      return (
                        <tr key={item.productModel} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4"><div className="font-medium text-gray-900">{item.name}</div><div className="text-xs text-gray-400">{item.category}</div></td>
                          <td className="px-6 py-4 text-sm text-gray-500 font-mono">{item.productModel}</td>
                          <td className="px-6 py-4 text-center">{item.totalUnits || 0}</td>
                          <td className="px-6 py-4 text-center">{item.reservedUnits || 0}</td>
                          <td className={`px-6 py-4 text-center font-semibold ${isLowStock ? 'text-red-600' : 'text-green-600'}`}>{item.availableUnits || 0}</td>
                          <td className="px-6 py-4 text-center">{item.soldUnits || 0}</td>
                          <td className="px-6 py-4 text-center">{item.defectiveUnits || 0}</td>
                          <td className="px-6 py-4 text-center">{item.recalledUnits || 0}</td>
                          <td className="px-6 py-4 text-center">{item.minimumThreshold || 10}</td>
                          <td className="px-6 py-4 text-right font-mono">{item.price?.toLocaleString() || 0}</td>
                          <td className="px-6 py-4 text-center">{isLowStock ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">⚠️ Low Stock</span> : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">✅ OK</span>}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => { setSelectedProduct(item); setAddQuantity(1); setShowAddStockModal(true); }} className="text-blue-600 hover:text-blue-800 transition" title="Add Stock">
                              <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                            </button>
                            <button onClick={() => { setDetailsProduct(item); setShowDetailsModal(true); }} className="text-gray-600 hover:text-gray-800 transition" title="Details">
                              <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredInventory.length === 0 && <div className="text-center py-12 text-gray-500">No products found matching your criteria.</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Add Stock Modal */}
      {showAddStockModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Add Stock</h2>
            <p className="text-gray-600 mb-2">Product: <strong>{selectedProduct.name}</strong></p>
            <p className="text-gray-600 mb-4">Current total: <strong>{selectedProduct.totalUnits}</strong> units</p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Quantity to add</label>
              <input type="number" min="1" value={addQuantity} onChange={(e) => setAddQuantity(parseInt(e.target.value) || 1)} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowAddStockModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
              <button onClick={addStock} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Add Stock</button>
            </div>
          </div>
        </div>
      )}

      {/* Product Details Modal */}
      {showDetailsModal && detailsProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg">
            <h2 className="text-xl font-bold mb-4">Product Details</h2>
            <div className="space-y-3">
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Name:</span><span>{detailsProduct.name}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Model:</span><span className="font-mono">{detailsProduct.productModel}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Category:</span><span>{detailsProduct.category}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Price (DZD):</span><span>{detailsProduct.price?.toLocaleString()}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Total Units:</span><span>{detailsProduct.totalUnits}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Reserved:</span><span>{detailsProduct.reservedUnits}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Available:</span><span className={detailsProduct.availableUnits < (detailsProduct.minimumThreshold || 10) ? 'text-red-600 font-semibold' : 'text-green-600'}>{detailsProduct.availableUnits}</span></div>
              <div className="flex justify-between border-b pb-2"><span className="font-medium">Minimum Threshold:</span><span>{detailsProduct.minimumThreshold || 10}</span></div>
              <div className="flex justify-between"><span className="font-medium">Last Updated:</span><span>{detailsProduct.lastUpdated ? new Date(detailsProduct.lastUpdated).toLocaleString() : 'N/A'}</span></div>
            </div>
            <div className="flex justify-end mt-6"><button onClick={() => setShowDetailsModal(false)} className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700">Close</button></div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProductModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Add New Product</h2>
            <form onSubmit={createProduct} className="space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Product Model *</label><input type="text" value={newProduct.productModel} onChange={(e) => setNewProduct({ ...newProduct, productModel: e.target.value.toUpperCase() })} className="w-full border border-gray-300 rounded-lg px-3 py-2" placeholder="e.g., TV55, AC18, PHONE-X" required /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label><input type="text" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2" placeholder='e.g., SMART TV 55" 4K' required /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Description</label><textarea value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2" rows="2" placeholder="Optional description" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Price (DZD) *</label><input type="number" min="0" step="100" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2" required /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Category</label><select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2"><option value="TV">TV</option><option value="Refrigerator">Refrigerator</option><option value="Washing Machine">Washing Machine</option><option value="AC">AC</option><option value="Microwave">Microwave</option><option value="Phone">Phone</option><option value="Tablet">Tablet</option><option value="Other">Other</option></select></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Minimum Threshold</label><input type="number" min="0" value={newProduct.minimumThreshold} onChange={(e) => setNewProduct({ ...newProduct, minimumThreshold: parseInt(e.target.value) || 0 })} className="w-full border border-gray-300 rounded-lg px-3 py-2" /><p className="text-xs text-gray-400 mt-1">Low stock warning when available units fall below this number</p></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Initial Stock (units)</label><input type="number" min="0" value={newProduct.initialStock} onChange={(e) => setNewProduct({ ...newProduct, initialStock: parseInt(e.target.value) || 0 })} className="w-full border border-gray-300 rounded-lg px-3 py-2" /><p className="text-xs text-gray-400 mt-1">Number of units to create initially (with serial numbers)</p></div>
              <div className="flex justify-end gap-3 pt-4"><button type="button" onClick={() => setShowAddProductModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button><button type="submit" className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 transition">Create Product</button></div>
            </form>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}