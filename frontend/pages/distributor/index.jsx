import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import { useAuth } from '../../context/AuthContext';
import DistributorSidebar from '../../components/layout/DistributorSidebar';

export default function DistributorDashboard() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [posList, setPosList] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [showDefectModal, setShowDefectModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [defectDescription, setDefectDescription] = useState('');
  const [defectImages, setDefectImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [orderItems, setOrderItems] = useState([{ productModel: '', quantity: 1 }]);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [editItems, setEditItems] = useState([]);
  const [editReason, setEditReason] = useState('');
  const [posSaleModal, setPosSaleModal] = useState(false);
  const [selectedPos, setSelectedPos] = useState('');
  const [saleItems, setSaleItems] = useState([]);
  const { socket, isConnected } = useWebSocket();

  const safeDate = (date) => {
    if (!date) return 'N/A';
    try {
      const d = new Date(date);
      if (isNaN(d.getTime())) return 'Invalid Date';
      return d.toLocaleDateString('en-GB');
    } catch {
      return 'Invalid Date';
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchPOS();
    fetchAvailableProducts();
    fetchInventory();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNewOrder = () => { toast('📦 New order received!'); fetchOrders(); };
    const handleOrderConfirmed = () => { toast.success('✅ Order confirmed by management!'); fetchOrders(); };
    const handlePaymentConfirmed = () => { toast.success('💰 Payment confirmed! Your order is being processed.'); fetchOrders(); fetchInventory(); };
    const handleStatusUpdate = () => { fetchOrders(); };
    const handleOrderRejected = (data) => { toast.error(`❌ Order ${data.orderNumber} rejected: ${data.reason}`); fetchOrders(); };
    const handleModificationRequest = () => { toast('✏️ Modification request received from management'); fetchOrders(); };
    const handleModificationApproved = () => { toast.success('✅ Modification request approved by management'); fetchOrders(); };
    const handleModificationRejected = () => { toast.error('❌ Modification request rejected by management'); fetchOrders(); };
    const handleNewPosCreated = (data) => { toast.success(`🏪 New POS "${data.name}" has been assigned to you`); fetchPOS(); };
    const handlePosDeleted = (data) => { toast.error(`🗑️ POS "${data.name}" has been removed`); fetchPOS(); };
    const handlePosUpdated = (data) => { toast.success(`📝 POS "${data.name}" information updated`); fetchPOS(); };
    const handleDefectResolved = (data) => { toast.success(`🛠️ Defect for order ${data.orderNumber} has been resolved by management.`); fetchOrders(); fetchInventory(); };

    socket.on('new_order_for_distributor', handleNewOrder);
    socket.on('order_confirmed_by_management', handleOrderConfirmed);
    socket.on('payment_confirmed', handlePaymentConfirmed);
    socket.on('order_status_updated', handleStatusUpdate);
    socket.on('order_rejected', handleOrderRejected);
    socket.on('modification_requested', handleModificationRequest);
    socket.on('modification_approved', handleModificationApproved);
    socket.on('modification_rejected', handleModificationRejected);
    socket.on('new_pos_created', handleNewPosCreated);
    socket.on('pos_deleted', handlePosDeleted);
    socket.on('pos_updated', handlePosUpdated);
    socket.on('defect_resolved', handleDefectResolved);

    return () => {
      socket.off('new_order_for_distributor', handleNewOrder);
      socket.off('order_confirmed_by_management', handleOrderConfirmed);
      socket.off('payment_confirmed', handlePaymentConfirmed);
      socket.off('order_status_updated', handleStatusUpdate);
      socket.off('order_rejected', handleOrderRejected);
      socket.off('modification_requested', handleModificationRequest);
      socket.off('modification_approved', handleModificationApproved);
      socket.off('modification_rejected', handleModificationRejected);
      socket.off('new_pos_created', handleNewPosCreated);
      socket.off('pos_deleted', handlePosDeleted);
      socket.off('pos_updated', handlePosUpdated);
      socket.off('defect_resolved', handleDefectResolved);
    };
  }, [socket]);

  const fetchOrders = async () => {
    try { const res = await api.get('/orders/my-orders'); setOrders(res.data || []); } catch (err) { console.error(err); setOrders([]); }
  };
  const fetchPOS = async () => {
    try { const res = await api.get('/users/my-pos'); setPosList(res.data || []); } catch (err) { console.error(err); }
  };
  const fetchAvailableProducts = async () => {
    try { const res = await api.get('/inventory/available'); setAvailableProducts(res.data || []); } catch (err) { console.error(err); }
  };
  const fetchInventory = async () => {
    try { const res = await api.get('/inventory/distributor'); setInventory(res.data || []); } catch (err) { console.error(err); }
  };

  const handleConfirmOrder = async (orderId, action) => {
    if (confirming) return;
    if (action === 'reject' && !rejectionReason.trim()) { toast.error('Please provide a reason for rejection'); return; }
    setConfirming(true);
    try {
      const response = await api.put(`/orders/${orderId}/confirm`, { action, rejectionReason: action === 'reject' ? rejectionReason : undefined });
      toast.success(response.data.message);
      setShowRejectModal(false); setRejectionReason(''); setSelectedOrder(null); fetchOrders();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setConfirming(false); }
  };

  const respondToModification = async (orderId, modificationId, action) => {
    try { await api.put(`/orders/${orderId}/respond-modification`, { modificationId, action }); toast.success(`Modification ${action === 'approve' ? 'approved' : 'rejected'}`); fetchOrders(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const uploadImages = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const uploadedUrls = [];
    for (const file of files) {
      const formData = new FormData(); formData.append('images', file);
      try { const res = await api.post('/upload/defect-images', formData, { headers: { 'Content-Type': 'multipart/form-data' } }); if (res.data.imageUrls) uploadedUrls.push(...res.data.imageUrls); }
      catch (err) { console.error('Upload error:', err); toast.error('Failed to upload image'); }
    }
    setDefectImages([...defectImages, ...uploadedUrls]); setUploading(false);
  };

  const submitDefectReport = async () => {
    if (!defectDescription.trim()) return toast.error('Please provide a description');
    try { await api.post('/recall/report-defect', { orderId: selectedOrder._id, description: defectDescription, images: defectImages }); toast.success('Defect report submitted'); setShowDefectModal(false); setSelectedOrder(null); setDefectDescription(''); setDefectImages([]); fetchOrders(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const confirmReceiptGood = async (orderId) => {
    try { await api.put(`/orders/${orderId}/confirm-receipt`, { received完好: true }); toast.success('Delivery confirmed'); fetchOrders(); fetchInventory(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const downloadPDF = (orderId) => {
    const token = localStorage.getItem('token');
    window.open(`http://localhost:5000/api/orders/${orderId}/pdf?token=${encodeURIComponent(token)}`, '_blank');
  };

  const addOrderItem = () => setOrderItems([...orderItems, { productModel: '', quantity: 1 }]);
  const removeOrderItem = (idx) => setOrderItems(orderItems.filter((_, i) => i !== idx));
  const updateOrderItem = (idx, field, value) => { const newItems = [...orderItems]; newItems[idx][field] = value; setOrderItems(newItems); };

  const submitOwnOrder = async (e) => {
    e.preventDefault();
    const validItems = orderItems.filter((item) => item.productModel && item.quantity > 0);
    if (validItems.length === 0) { toast.error('Add at least one product'); return; }
    setCreatingOrder(true);
    try { await api.post('/orders', { distributorId: user?.distributorId, items: validItems }); toast.success('Order created, waiting for management approval'); setShowOrderForm(false); setOrderItems([{ productModel: '', quantity: 1 }]); fetchOrders(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed to create order'); }
    finally { setCreatingOrder(false); }
  };

  const openEditModal = (order) => { setEditingOrder(order); setEditItems(order.items.map((i) => ({ productModel: i.productModel, quantity: i.quantity }))); setEditReason(''); setEditModalOpen(true); };
  const requestModification = async () => { if (!editReason) return toast.error('Please provide a reason for modification'); try { await api.put(`/orders/${editingOrder._id}/request-modification`, { items: editItems, reason: editReason }); toast.success('Modification request sent to management'); setEditModalOpen(false); fetchOrders(); } catch (err) { toast.error(err.response?.data?.error || 'Failed'); } };

  const openPosSaleModal = () => { setSaleItems([{ productModel: '', quantity: 1 }]); setPosSaleModal(true); };
  const addSaleItem = () => setSaleItems([...saleItems, { productModel: '', quantity: 1 }]);
  const removeSaleItem = (idx) => setSaleItems(saleItems.filter((_, i) => i !== idx));
  const updateSaleItem = (idx, field, value) => { const newItems = [...saleItems]; newItems[idx][field] = value; setSaleItems(newItems); };

  const submitSaleToPos = async () => {
    if (!selectedPos) return toast.error('Select POS');
    const validItems = saleItems.filter((item) => item.productModel && item.quantity > 0);
    if (validItems.length === 0) return toast.error('Add at least one product');
    try { await api.post('/orders/sell-to-pos', { posId: selectedPos, items: validItems }); toast.success('Products sold to POS with 2% markup'); setPosSaleModal(false); setSelectedPos(''); setSaleItems([]); fetchInventory(); }
    catch (err) { toast.error(err.response?.data?.error || 'Sale failed'); }
  };

  const pendingManagementApproval = orders.filter((o) => o.status === 'PENDING_MANAGEMENT_CONFIRMATION').length;
  const pendingDistributorApproval = orders.filter((o) => o.status === 'PENDING_DISTRIBUTOR_CONFIRMATION').length;
  const shipped = orders.filter((o) => o.status === 'SHIPPED').length;

  return (
    <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <DistributorSidebar />
        <div className="flex-1 ml-64"> {/* ml-64 matches sidebar width */}
          <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900">Distributor Dashboard</h1>
              <p className="text-gray-500 mt-1">Welcome back, {user?.name}</p>
            </div>

            {!isConnected && (<div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded-md mb-6">⚠️ WebSocket disconnected. Real-time updates may not work.</div>)}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total Orders</p><p className="text-3xl font-bold text-gray-800">{orders.length}</p></div><div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Waiting Your Approval</p><p className="text-3xl font-bold text-orange-600">{pendingDistributorApproval}</p></div><div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Waiting Management</p><p className="text-3xl font-bold text-yellow-600">{pendingManagementApproval}</p></div><div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div></div></div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Shipped</p><p className="text-3xl font-bold text-green-600">{shipped}</p></div><div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></div></div></div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 mb-6">
              <button onClick={() => setShowOrderForm(!showOrderForm)} className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition shadow-sm"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>New Order</button>
              <button onClick={openPosSaleModal} className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition shadow-sm"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>Sell to POS (+2%)</button>
            </div>

            {/* Create Order Form */}
            {showOrderForm && (
              <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6 mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Create New Order (will be approved by Management)</h3>
                <form onSubmit={submitOwnOrder} className="space-y-4">
                  {orderItems.map((item, idx) => (
                    <div key={idx} className="flex flex-wrap gap-2 items-center">
                      <select value={item.productModel} onChange={(e) => updateOrderItem(idx, 'productModel', e.target.value)} className="flex-1 border border-gray-300 rounded-lg px-3 py-2" required><option value="">Select Product</option>{availableProducts.map((p) => (<option key={p.productModel} value={p.productModel}>{p.name} - {p.available ? '✅ Available' : '❌ Out of stock'}</option>))}</select>
                      <input type="number" min="1" value={item.quantity} onChange={(e) => updateOrderItem(idx, 'quantity', parseInt(e.target.value) || 1)} className="w-24 border border-gray-300 rounded-lg px-3 py-2 text-center" required />
                      <button type="button" onClick={() => removeOrderItem(idx)} className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-lg">✕</button>
                    </div>
                  ))}
                  <button type="button" onClick={addOrderItem} className="text-blue-600 text-sm hover:underline">+ Add another product</button>
                  <div className="flex justify-end gap-3 pt-2">
                    <button type="button" onClick={() => setShowOrderForm(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
                    <button type="submit" disabled={creatingOrder} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">{creatingOrder ? 'Submitting...' : 'Submit Order'}</button>
                  </div>
                </form>
              </div>
            )}

            {/* Orders List */}
            <div className="space-y-4">
              {orders.length === 0 ? (<div className="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-500">No orders yet.</div>) : (
                orders.map((order) => {
                  const pendingMod = order.modifications?.find((m) => m.status === 'PENDING');
                  return (
                    <div key={order._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 transition hover:shadow-md">
                      <div className="flex flex-wrap justify-between items-start gap-4">
                        <div className="space-y-1">
                          <p className="font-mono text-sm text-gray-500">{order.orderNumber}</p>
                          <p className="font-semibold text-gray-800">Products: <span className="font-normal">{order.items?.map((i) => `${i.productModel} x${i.quantity}`).join(', ') || '-'}</span></p>
                          <p className="text-sm text-gray-600">Total: <span className="font-semibold">{order.totalAmount?.toLocaleString()} DZD</span></p>
                          <p className="text-sm">Status: <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${order.status === 'PENDING_MANAGEMENT_CONFIRMATION' ? 'bg-yellow-100 text-yellow-800' : order.status === 'PENDING_DISTRIBUTOR_CONFIRMATION' ? 'bg-orange-100 text-orange-800' : order.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-800' : order.status === 'PAYMENT_CONFIRMED' ? 'bg-purple-100 text-purple-800' : order.status === 'PROCESSING' ? 'bg-indigo-100 text-indigo-800' : order.status === 'SHIPPED' ? 'bg-green-100 text-green-800' : order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : order.status === 'DELIVERED_WITH_ISSUES' ? 'bg-red-100 text-red-800' : order.status === 'REJECTED' ? 'bg-red-100 text-red-800' : order.status === 'MODIFICATION_PENDING' ? 'bg-gray-200 text-gray-800' : 'bg-gray-100 text-gray-800'}`}>{order.status}</span></p>
                          <p className="text-xs text-gray-400">Created: {safeDate(order.createdAt)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {order.status === 'PENDING_DISTRIBUTOR_CONFIRMATION' && order.createdBy === 'MANAGEMENT' && (<><button onClick={() => handleConfirmOrder(order._id, 'confirm')} disabled={confirming} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-sm">Approve</button><button onClick={() => { setSelectedOrder(order); setShowRejectModal(true); }} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-sm">Reject</button><button onClick={() => openEditModal(order)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1.5 rounded-lg text-sm">Edit</button></>)}
                          {order.status === 'CONFIRMED' && (<button onClick={() => openEditModal(order)} className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1.5 rounded-lg text-sm">Edit</button>)}
                          {pendingMod && order.createdBy === 'DISTRIBUTOR' && (<div className="flex gap-1"><button onClick={() => respondToModification(order._id, pendingMod._id, 'approve')} className="bg-green-500 hover:bg-green-600 text-white px-2 py-1 rounded text-xs">Accept Modif</button><button onClick={() => respondToModification(order._id, pendingMod._id, 'reject')} className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs">Reject Modif</button></div>)}
                          {order.status === 'SHIPPED' && (<><button onClick={() => confirmReceiptGood(order._id)} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-sm">Received Good</button><button onClick={() => { setSelectedOrder(order); setShowDefectModal(true); }} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-sm">Report Issue</button></>)}
                          <button onClick={() => downloadPDF(order._id)} className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg text-sm">PDF</button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals (same as before) */}
      {showRejectModal && (<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl"><h3 className="text-xl font-bold mb-4">Reject Order</h3><p className="text-gray-600 mb-2">Order: <span className="font-medium">{selectedOrder?.orderNumber}</span></p><textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Reason for rejection..." className="w-full border border-gray-300 rounded-lg p-3 h-24 mb-4" /><div className="flex justify-end gap-3"><button onClick={() => setShowRejectModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button><button onClick={() => handleConfirmOrder(selectedOrder?._id, 'reject')} disabled={confirming} className="bg-red-600 text-white px-4 py-2 rounded-lg">Confirm Rejection</button></div></div></div>)}
      {editModalOpen && (<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl"><h3 className="text-xl font-bold mb-4">Modify Order</h3><p className="text-gray-600 mb-4">Order: {editingOrder?.orderNumber}</p><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-2">Products</label>{editItems.map((item, idx) => (<div key={idx} className="flex gap-2 mb-2"><select value={item.productModel} onChange={(e) => { const newItems = [...editItems]; newItems[idx].productModel = e.target.value; setEditItems(newItems); }} className="flex-1 border border-gray-300 rounded-lg p-2"><option value="">Select Product</option>{availableProducts.map((p) => (<option key={p.productModel} value={p.productModel}>{p.name}</option>))}</select><input type="number" min="1" value={item.quantity} onChange={(e) => { const newItems = [...editItems]; newItems[idx].quantity = parseInt(e.target.value); setEditItems(newItems); }} className="w-24 border border-gray-300 rounded-lg p-2 text-center" /><button type="button" onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))} className="bg-red-500 text-white px-3 rounded-lg">✕</button></div>))}<button type="button" onClick={() => setEditItems([...editItems, { productModel: '', quantity: 1 }])} className="text-blue-600 text-sm hover:underline mt-2">+ Add product</button></div><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-2">Reason for modification</label><textarea value={editReason} onChange={(e) => setEditReason(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2" rows="3" required /></div><div className="flex justify-end gap-3"><button onClick={() => setEditModalOpen(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button><button onClick={requestModification} className="bg-blue-600 text-white px-4 py-2 rounded-lg">Send Modification Request</button></div></div></div>)}
      {posSaleModal && (<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl"><h3 className="text-xl font-bold mb-4">Sell Products to POS (2% markup)</h3><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-2">Select POS</label><select value={selectedPos} onChange={(e) => setSelectedPos(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2 mb-4" required><option value="">Select POS</option>{posList.map((pos) => (<option key={pos.posId} value={pos.posId}>{pos.name} ({pos.posId})</option>))}</select></div><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-2">Products</label>{saleItems.map((item, idx) => (<div key={idx} className="flex gap-2 mb-2"><select value={item.productModel} onChange={(e) => { const newItems = [...saleItems]; newItems[idx].productModel = e.target.value; setSaleItems(newItems); }} className="flex-1 border border-gray-300 rounded-lg p-2"><option value="">Select Product</option>{inventory.map((p) => (<option key={p.productModel} value={p.productModel}>{p.name} (Owned: {p.quantity})</option>))}</select><input type="number" min="1" max={inventory.find((i) => i.productModel === item.productModel)?.quantity || 0} value={item.quantity} onChange={(e) => { const newItems = [...saleItems]; newItems[idx].quantity = parseInt(e.target.value); setSaleItems(newItems); }} className="w-24 border border-gray-300 rounded-lg p-2 text-center" /><button type="button" onClick={() => removeSaleItem(idx)} className="bg-red-500 text-white px-3 rounded-lg">✕</button></div>))}<button type="button" onClick={addSaleItem} className="text-blue-600 text-sm hover:underline mt-2">+ Add product</button></div><div className="flex justify-end gap-3"><button onClick={() => setPosSaleModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button><button onClick={submitSaleToPos} className="bg-green-600 text-white px-4 py-2 rounded-lg">Sell</button></div></div></div>)}
      {showDefectModal && (<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl"><h3 className="text-xl font-bold mb-4">Report Defect</h3><p className="text-gray-600 mb-4">Order: {selectedOrder?.orderNumber}</p><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-1">Description *</label><textarea value={defectDescription} onChange={(e) => setDefectDescription(e.target.value)} className="w-full border border-gray-300 rounded-lg p-3 h-32" required /></div><div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-1">Upload Images (max 5)</label><input type="file" multiple accept="image/*" onChange={(e) => uploadImages(Array.from(e.target.files || []))} disabled={uploading} className="w-full border border-gray-300 rounded-lg p-2" />{uploading && <p className="text-sm text-gray-500 mt-1">Uploading...</p>}<div className="flex flex-wrap gap-2 mt-3">{defectImages.map((img, idx) => (<div key={idx} className="relative"><img src={img} className="w-20 h-20 object-cover rounded-lg border" /><button onClick={() => setDefectImages(defectImages.filter((_, i) => i !== idx))} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">✕</button></div>))}</div><p className="text-xs text-gray-400 mt-1">Supported: JPG, PNG, GIF (max 5MB each)</p></div><div className="flex justify-end gap-3"><button onClick={() => setShowDefectModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button><button onClick={submitDefectReport} className="bg-red-600 text-white px-4 py-2 rounded-lg">Submit Report</button></div></div></div>)}
    </ProtectedRoute>
  );
}