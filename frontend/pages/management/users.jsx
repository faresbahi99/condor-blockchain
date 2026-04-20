import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import dynamic from 'next/dynamic';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import ManagementSidebar from '../../components/layout/ManagementSidebar';

const MapPicker = dynamic(() => import('../../components/common/MapPicker'), { ssr: false });

export default function ManageUsers() {
  const { socket, isConnected } = useWebSocket();

  const [distributors, setDistributors] = useState([]);
  const [posList, setPosList] = useState([]);
  const [factories, setFactories] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [distributorScores, setDistributorScores] = useState([]); // ✅ AI Scores
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('userManagementTab') || 'distributors';
    return 'distributors';
  });

  const [searchTerm, setSearchTerm] = useState('');

  const [showDistributorModal, setShowDistributorModal] = useState(false);
  const [showPosModal, setShowPosModal] = useState(false);
  const [showFactoryModal, setShowFactoryModal] = useState(false);
  const [editingDistributor, setEditingDistributor] = useState(null);
  const [editingPos, setEditingPos] = useState(null);
  const [editingFactory, setEditingFactory] = useState(null);
  const [viewUser, setViewUser] = useState(null);
  const [newDistributor, setNewDistributor] = useState({ name: '', email: '', phone: '', companyName: '' });
  const [newPos, setNewPos] = useState({ name: '', email: '', contactPhone: '', distributorId: '', location: '', lat: 36.7538, lng: 3.0588 });
  const [newFactory, setNewFactory] = useState({ name: '', email: '', password: '', factoryLine: 'LINE-A', phone: '' });

  const [deleteModal, setDeleteModal] = useState({ show: false, type: '', id: null, name: '' });
  const [rejectModal, setRejectModal] = useState({ show: false, requestId: null, requestName: '' });
  const [rejectReason, setRejectReason] = useState('');

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    localStorage.setItem('userManagementTab', tab);
  };

  useEffect(() => {
    fetchDistributors();
    fetchPosList();
    fetchFactories();
    fetchPendingRequests();
    fetchDistributorScores(); // ✅ جلب تصنيفات الموزعين
  }, []);

  useEffect(() => {
    if (activeTab === 'distributors') fetchDistributors();
    if (activeTab === 'pos') fetchPosList();
    if (activeTab === 'factories') fetchFactories();
    if (activeTab === 'requests') fetchPendingRequests();
  }, [activeTab]);

  useEffect(() => {
    if (!socket) return;
    const handleNewRequest = () => {
      toast.success('📋 New registration request received!');
      fetchPendingRequests();
    };
    socket.on('new_registration_request', handleNewRequest);
    return () => socket.off('new_registration_request', handleNewRequest);
  }, [socket]);

  const fetchDistributors = async () => {
    try { const res = await api.get('/users/distributors'); setDistributors(res.data); } catch (err) { console.error(err); }
  };
  const fetchPosList = async () => {
    try { const res = await api.get('/users/pos'); setPosList(res.data); } catch (err) { console.error(err); }
  };
  const fetchFactories = async () => {
    try { const res = await api.get('/users/factories'); setFactories(res.data); } catch (err) { console.error(err); }
  };
  const fetchPendingRequests = async () => {
    try {
      const res = await api.get('/users/admin/registration-requests');
      setPendingRequests(res.data);
    } catch (err) {
      console.error('Failed to fetch registration requests:', err);
      setPendingRequests([]);
    }
  };
  // ✅ جلب تصنيفات الموزعين من الذكاء الاصطناعي
  const fetchDistributorScores = async () => {
    try {
      const res = await api.get('/users/distributor-scores');
      setDistributorScores(res.data);
    } catch (err) {
      console.error('Failed to fetch distributor scores:', err);
    }
  };

  const downloadCredentials = (email, password) => {
    const content = `Email: ${email}\nPassword: ${password}\n\nPlease change your password after first login.\n\nCondor Platform`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credentials_${email}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const createDistributor = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/users/distributors', newDistributor);
      toast.success(`Distributor created. Email: ${res.data.email}, Password: ${res.data.password}`);
      downloadCredentials(res.data.email, res.data.password);
      setShowDistributorModal(false);
      setNewDistributor({ name: '', email: '', phone: '', companyName: '' });
      fetchDistributors();
      fetchDistributorScores();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally { setLoading(false); }
  };
  const updateDistributor = async (id, data) => {
    try {
      await api.put(`/users/distributors/${id}`, data);
      toast.success('Distributor updated');
      fetchDistributors();
      fetchDistributorScores();
      setEditingDistributor(null);
    } catch (err) { toast.error(err.response?.data?.error); }
  };
  const deleteDistributor = async () => {
    const { id } = deleteModal;
    try {
      await api.delete(`/users/distributors/${id}`);
      toast.success('Distributor and associated POS deleted');
      setDeleteModal({ show: false, type: '', id: null, name: '' });
      fetchDistributors();
      fetchPosList();
      fetchDistributorScores();
    } catch (err) { toast.error(err.response?.data?.error); }
  };

  const createPos = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/users/pos', newPos);
      toast.success(`POS created. Email: ${res.data.email}, Password: ${res.data.password}`);
      downloadCredentials(res.data.email, res.data.password);
      setShowPosModal(false);
      setNewPos({ name: '', email: '', contactPhone: '', distributorId: '', location: '', lat: 36.7538, lng: 3.0588 });
      fetchPosList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally { setLoading(false); }
  };
  const updatePos = async (id, data) => {
    try {
      await api.put(`/users/pos/${id}`, data);
      toast.success('POS updated');
      fetchPosList();
      setEditingPos(null);
    } catch (err) { toast.error(err.response?.data?.error); }
  };
  const deletePos = async () => {
    const { id } = deleteModal;
    try {
      await api.delete(`/users/pos/${id}`);
      toast.success('POS deleted');
      setDeleteModal({ show: false, type: '', id: null, name: '' });
      fetchPosList();
    } catch (err) { toast.error(err.response?.data?.error); }
  };

  const createFactory = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/users/factories', newFactory);
      toast.success(`Factory user created. Email: ${res.data.email}`);
      if (res.data.password) downloadCredentials(res.data.email, res.data.password);
      setShowFactoryModal(false);
      setNewFactory({ name: '', email: '', password: '', factoryLine: 'LINE-A', phone: '' });
      fetchFactories();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    } finally { setLoading(false); }
  };
  const updateFactory = async (id, data) => {
    try {
      await api.put(`/users/factories/${id}`, data);
      toast.success('Factory user updated');
      fetchFactories();
      setEditingFactory(null);
    } catch (err) { toast.error(err.response?.data?.error); }
  };
  const deleteFactory = async () => {
    const { id } = deleteModal;
    try {
      await api.delete(`/users/factories/${id}`);
      toast.success('Factory user deleted');
      setDeleteModal({ show: false, type: '', id: null, name: '' });
      fetchFactories();
    } catch (err) { toast.error(err.response?.data?.error); }
  };

  const approveRequest = async (requestId) => {
    try {
      const res = await api.put(`/users/admin/registration-requests/${requestId}/approve`);
      toast.success(`Account created. Email: ${res.data.email}, Password: ${res.data.password}`);
      downloadCredentials(res.data.email, res.data.password);
      fetchPendingRequests();
      fetchDistributors();
      fetchPosList();
      fetchDistributorScores();
    } catch (err) {
      toast.error(err.response?.data?.error);
    }
  };
  const confirmReject = async () => {
    const { requestId } = rejectModal;
    try {
      await api.delete(`/users/admin/registration-requests/${requestId}/reject`, {
        data: { reason: rejectReason }
      });
      toast.success('Request rejected');
      setRejectModal({ show: false, requestId: null, requestName: '' });
      setRejectReason('');
      fetchPendingRequests();
    } catch (err) {
      toast.error(err.response?.data?.error);
    }
  };

  const safeValue = (val) => val === undefined || val === null ? '' : val;

  const handleLocationSelect = (lat, lng) => {
    setNewPos({ ...newPos, location: `${lat}, ${lng}`, lat, lng });
  };
  const handleEditLocationSelect = (lat, lng) => {
    if (editingPos) setEditingPos({ ...editingPos, location: `${lat}, ${lng}` });
  };

  const getFilteredData = (data) => {
    if (!searchTerm) return data;
    return data.filter(item =>
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.distributorId && item.distributorId.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.posId && item.posId.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  };

  const filteredDistributors = getFilteredData(distributors);
  const filteredPos = getFilteredData(posList);
  const filteredFactories = getFilteredData(factories);
  const filteredRequests = getFilteredData(pendingRequests);

  const totalDistributors = distributors.length;
  const totalPOS = posList.length;
  const totalFactories = factories.length;
  const totalPending = pendingRequests.length;

  // دالة لون النتيجة
  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-blue-600';
    if (score >= 40) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-800">User Management</h1>
              <p className="text-gray-500 mt-1">Manage distributors, points of sale, factories, and registration requests</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Distributors</p><p className="text-3xl font-bold text-gray-800">{totalDistributors}</p></div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg></div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Points of Sale</p><p className="text-3xl font-bold text-gray-800">{totalPOS}</p></div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6.5M17 13l1.5 6.5M9 21h6M12 17v4" /></svg></div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Factories</p><p className="text-3xl font-bold text-gray-800">{totalFactories}</p></div>
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg></div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div><p className="text-gray-500 text-sm">Pending Requests</p><p className="text-3xl font-bold text-yellow-600">{totalPending}</p></div>
                  <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center"><svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
                </div>
              </div>
            </div>

            {/* ✅ AI Distributor Scoring Section */}
            {distributorScores.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
                <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-indigo-50 to-blue-50">
                  <h2 className="text-xl font-semibold text-gray-800">🤖 AI Distributor Performance Scores</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left">Name</th>
                        <th className="px-4 py-3 text-left">Distributor ID</th>
                        <th className="px-4 py-3 text-center">Score</th>
                        <th className="px-4 py-3 text-left">Level</th>
                        <th className="px-4 py-3 text-center">Total Orders</th>
                        <th className="px-4 py-3 text-center">Rejected</th>
                        <th className="px-4 py-3 text-center">Complaints</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {distributorScores.map(d => (
                        <tr key={d.distributorId} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium">{d.name}</td>
                          <td className="px-4 py-3 font-mono text-xs">{d.distributorId}</td>
                          <td className={`px-4 py-3 text-center font-bold ${getScoreColor(d.score)}`}>{d.score}</td>
                          <td className="px-4 py-3">{d.level}</td>
                          <td className="px-4 py-3 text-center">{d.totalOrders}</td>
                          <td className="px-4 py-3 text-center text-red-600">{d.rejectedOrders}</td>
                          <td className="px-4 py-3 text-center text-orange-600">{d.complaints}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* WebSocket Status */}
            {!isConnected && (
              <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded mb-6">
                ⚠️ WebSocket disconnected. Real-time updates may not work.
              </div>
            )}

            {/* Tabs */}
            <div className="bg-white rounded-2xl shadow-sm mb-6">
              <div className="border-b border-gray-200">
                <nav className="flex -mb-px">
                  <button onClick={() => handleTabChange('distributors')} className={`px-6 py-3 text-sm font-medium transition ${activeTab === 'distributors' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>Distributors</button>
                  <button onClick={() => handleTabChange('pos')} className={`px-6 py-3 text-sm font-medium transition ${activeTab === 'pos' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>Points of Sale</button>
                  <button onClick={() => handleTabChange('factories')} className={`px-6 py-3 text-sm font-medium transition ${activeTab === 'factories' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>Factories</button>
                  <button onClick={() => handleTabChange('requests')} className={`px-6 py-3 text-sm font-medium transition ${activeTab === 'requests' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}>Registration Requests</button>
                </nav>
              </div>
            </div>

            {/* Search and Add Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="relative">
                <input type="text" placeholder="Search by name, email, or ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 w-80" />
                <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
              <div>
                {activeTab === 'distributors' && <button onClick={() => setShowDistributorModal(true)} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>New Distributor</button>}
                {activeTab === 'pos' && <button onClick={() => setShowPosModal(true)} className="bg-green-600 text-white px-5 py-2 rounded-lg hover:bg-green-700 transition flex items-center gap-2"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>New POS</button>}
                {activeTab === 'factories' && <button onClick={() => setShowFactoryModal(true)} className="bg-purple-600 text-white px-5 py-2 rounded-lg hover:bg-purple-700 transition flex items-center gap-2"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>New Factory</button>}
              </div>
            </div>

            {/* Distributors Tab */}
            {activeTab === 'distributors' && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Name</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Email</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Phone</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Distributor ID</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Company</th>
                        <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">POS Count</th>
                        <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredDistributors.map((d) => (
                        <tr key={d._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-medium text-gray-900">{d.name}</td>
                          <td className="px-6 py-4 text-gray-600">{d.email}</td>
                          <td className="px-6 py-4 text-gray-500">{d.phone || '-'}</td>
                          <td className="px-6 py-4 font-mono text-sm text-gray-500">{d.distributorId}</td>
                          <td className="px-6 py-4 text-gray-600">{d.companyName || '-'}</td>
                          <td className="px-6 py-4 text-center font-semibold text-blue-600">{posList.filter(p => p.assignedDistributorId === d.distributorId).length}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => setViewUser(d)} className="text-gray-500 hover:text-gray-700" title="View"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></button>
                            <button onClick={() => setEditingDistributor(d)} className="text-blue-600 hover:text-blue-800" title="Edit"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                            <button onClick={() => setDeleteModal({ show: true, type: 'distributor', id: d._id, name: d.name })} className="text-red-600 hover:text-red-800" title="Delete"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredDistributors.length === 0 && <div className="text-center py-8 text-gray-500">No distributors found</div>}
              </div>
            )}

            {/* POS Tab */}
            {activeTab === 'pos' && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Name</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Email</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Phone</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">POS ID</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Distributor</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Location</th>
                        <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredPos.map((p) => (
                        <tr key={p._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-medium text-gray-900">{p.name}</td>
                          <td className="px-6 py-4 text-gray-600">{p.email}</td>
                          <td className="px-6 py-4 text-gray-500">{p.phone || '-'}</td>
                          <td className="px-6 py-4 font-mono text-sm text-gray-500">{p.posId}</td>
                          <td className="px-6 py-4 text-gray-600">{p.assignedDistributorId || '-'}</td>
                          <td className="px-6 py-4 text-gray-500">{p.location || '-'}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => setViewUser(p)} className="text-gray-500 hover:text-gray-700" title="View"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></button>
                            <button onClick={() => setEditingPos(p)} className="text-blue-600 hover:text-blue-800" title="Edit"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                            <button onClick={() => setDeleteModal({ show: true, type: 'pos', id: p._id, name: p.name })} className="text-red-600 hover:text-red-800" title="Delete"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredPos.length === 0 && <div className="text-center py-8 text-gray-500">No POS found</div>}
              </div>
            )}

            {/* Factories Tab */}
            {activeTab === 'factories' && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Name</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Email</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Phone</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Factory Line</th>
                        <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredFactories.map((f) => (
                        <tr key={f._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-medium text-gray-900">{f.name}</td>
                          <td className="px-6 py-4 text-gray-600">{f.email}</td>
                          <td className="px-6 py-4 text-gray-500">{f.phone || '-'}</td>
                          <td className="px-6 py-4 text-gray-600">{f.factoryLine}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => setViewUser(f)} className="text-gray-500 hover:text-gray-700" title="View"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></button>
                            <button onClick={() => setEditingFactory(f)} className="text-blue-600 hover:text-blue-800" title="Edit"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                            <button onClick={() => setDeleteModal({ show: true, type: 'factory', id: f._id, name: f.name })} className="text-red-600 hover:text-red-800" title="Delete"><svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredFactories.length === 0 && <div className="text-center py-8 text-gray-500">No factories found</div>}
              </div>
            )}

            {/* Registration Requests Tab */}
            {activeTab === 'requests' && (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Name</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Email</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Role</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Phone</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Company/Location</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Date</th>
                        <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredRequests.map((req) => (
                        <tr key={req._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-medium text-gray-900">{req.name}</td>
                          <td className="px-6 py-4 text-gray-600">{req.email}</td>
                          <td className="px-6 py-4"><span className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">{req.role}</span></td>
                          <td className="px-6 py-4 text-gray-500">{req.phone || '-'}</td>
                          <td className="px-6 py-4 text-gray-500">{req.companyName || req.location || '-'}</td>
                          <td className="px-6 py-4 text-gray-500">{new Date(req.createdAt).toLocaleDateString()}</td>
                          <td className="px-6 py-4 text-center space-x-2">
                            <button onClick={() => approveRequest(req._id)} className="bg-green-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-green-700 transition">Approve</button>
                            <button onClick={() => setRejectModal({ show: true, requestId: req._id, requestName: req.name })} className="bg-red-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-red-700 transition">Reject</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredRequests.length === 0 && <div className="text-center py-8 text-gray-500">No pending requests</div>}
              </div>
            )}

            {/* Create Distributor Modal */}
            {showDistributorModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                  <h2 className="text-xl font-bold mb-4">Create New Distributor</h2>
                  <form onSubmit={createDistributor} className="space-y-4">
                    <input type="text" placeholder="Full Name *" value={newDistributor.name} onChange={e => setNewDistributor({...newDistributor, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="email" placeholder="Email *" value={newDistributor.email} onChange={e => setNewDistributor({...newDistributor, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="tel" placeholder="Phone" value={newDistributor.phone} onChange={e => setNewDistributor({...newDistributor, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2" />
                    <input type="text" placeholder="Company Name" value={newDistributor.companyName} onChange={e => setNewDistributor({...newDistributor, companyName: e.target.value})} className="w-full border rounded-lg px-3 py-2" />
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button" onClick={() => setShowDistributorModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button type="submit" disabled={loading} className="bg-blue-600 text-white px-4 py-2 rounded-lg">Create</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Create POS Modal with Map */}
            {showPosModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                  <h2 className="text-xl font-bold mb-4">Create New POS</h2>
                  <form onSubmit={createPos} className="space-y-4">
                    <input type="text" placeholder="POS Name *" value={newPos.name} onChange={e => setNewPos({...newPos, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="email" placeholder="Email *" value={newPos.email} onChange={e => setNewPos({...newPos, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="tel" placeholder="Phone" value={newPos.contactPhone} onChange={e => setNewPos({...newPos, contactPhone: e.target.value})} className="w-full border rounded-lg px-3 py-2" />
                    <select value={newPos.distributorId} onChange={e => setNewPos({...newPos, distributorId: e.target.value})} className="w-full border rounded-lg px-3 py-2" required>
                      <option value="">Select Distributor</option>
                      {distributors.map(d => <option key={d.distributorId} value={d.distributorId}>{d.name} ({d.distributorId})</option>)}
                    </select>
                    <div className="border rounded-lg p-2">
                      <p className="text-sm text-gray-500 mb-1">Select Location on Map (drag marker)</p>
                      <MapPicker onSelectLocation={handleLocationSelect} />
                      <input type="text" placeholder="Or enter manually" value={newPos.location} onChange={e => setNewPos({...newPos, location: e.target.value})} className="w-full border rounded p-1 mt-2 text-sm" />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button" onClick={() => setShowPosModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button type="submit" disabled={loading} className="bg-green-600 text-white px-4 py-2 rounded-lg">Create</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Create Factory Modal */}
            {showFactoryModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <h2 className="text-xl font-bold mb-4">Create Factory User</h2>
                  <form onSubmit={createFactory} className="space-y-4">
                    <input type="text" placeholder="Name *" value={newFactory.name} onChange={e => setNewFactory({...newFactory, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="email" placeholder="Email *" value={newFactory.email} onChange={e => setNewFactory({...newFactory, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" required />
                    <input type="password" placeholder="Password (optional)" value={newFactory.password} onChange={e => setNewFactory({...newFactory, password: e.target.value})} className="w-full border rounded-lg px-3 py-2" />
                    <select value={newFactory.factoryLine} onChange={e => setNewFactory({...newFactory, factoryLine: e.target.value})} className="w-full border rounded-lg px-3 py-2">
                      <option value="LINE-A">LINE-A</option><option value="LINE-B">LINE-B</option><option value="LINE-C">LINE-C</option>
                    </select>
                    <input type="tel" placeholder="Phone" value={newFactory.phone} onChange={e => setNewFactory({...newFactory, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2" />
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button" onClick={() => setShowFactoryModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button type="submit" disabled={loading} className="bg-purple-600 text-white px-4 py-2 rounded-lg">Create</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Edit Distributor Modal */}
            {editingDistributor && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <h2 className="text-xl font-bold mb-4">Edit Distributor</h2>
                  <div className="space-y-4">
                    <input type="text" value={safeValue(editingDistributor.name)} onChange={e => setEditingDistributor({...editingDistributor, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Name" />
                    <input type="email" value={safeValue(editingDistributor.email)} onChange={e => setEditingDistributor({...editingDistributor, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Email" />
                    <input type="tel" value={safeValue(editingDistributor.phone)} onChange={e => setEditingDistributor({...editingDistributor, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Phone" />
                    <input type="text" value={safeValue(editingDistributor.companyName)} onChange={e => setEditingDistributor({...editingDistributor, companyName: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Company Name" />
                    <div className="flex justify-end gap-3 pt-2">
                      <button onClick={() => setEditingDistributor(null)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button onClick={() => updateDistributor(editingDistributor._id, editingDistributor)} className="bg-blue-600 text-white px-4 py-2 rounded-lg">Save Changes</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Edit POS Modal with Map */}
            {editingPos && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                  <h2 className="text-xl font-bold mb-4">Edit POS</h2>
                  <div className="space-y-4">
                    <input type="text" value={safeValue(editingPos.name)} onChange={e => setEditingPos({...editingPos, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Name" />
                    <input type="email" value={safeValue(editingPos.email)} onChange={e => setEditingPos({...editingPos, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Email" />
                    <input type="tel" value={safeValue(editingPos.phone)} onChange={e => setEditingPos({...editingPos, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Phone" />
                    <select value={safeValue(editingPos.assignedDistributorId)} onChange={e => setEditingPos({...editingPos, assignedDistributorId: e.target.value})} className="w-full border rounded-lg px-3 py-2">
                      <option value="">Select Distributor</option>
                      {distributors.map(d => <option key={d.distributorId} value={d.distributorId}>{d.name}</option>)}
                    </select>
                    <div className="border rounded-lg p-2">
                      <p className="text-sm text-gray-500 mb-1">Location (drag marker to update)</p>
                      <MapPicker onSelectLocation={handleEditLocationSelect} initialLat={36.7538} initialLng={3.0588} />
                      <input type="text" value={safeValue(editingPos.location)} onChange={e => setEditingPos({...editingPos, location: e.target.value})} className="w-full border rounded p-1 mt-2 text-sm" placeholder="Location" />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button onClick={() => setEditingPos(null)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button onClick={() => updatePos(editingPos._id, editingPos)} className="bg-green-600 text-white px-4 py-2 rounded-lg">Save Changes</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Edit Factory Modal */}
            {editingFactory && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <h2 className="text-xl font-bold mb-4">Edit Factory User</h2>
                  <div className="space-y-4">
                    <input type="text" value={safeValue(editingFactory.name)} onChange={e => setEditingFactory({...editingFactory, name: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Name" />
                    <input type="email" value={safeValue(editingFactory.email)} onChange={e => setEditingFactory({...editingFactory, email: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Email" />
                    <input type="tel" value={safeValue(editingFactory.phone)} onChange={e => setEditingFactory({...editingFactory, phone: e.target.value})} className="w-full border rounded-lg px-3 py-2" placeholder="Phone" />
                    <select value={safeValue(editingFactory.factoryLine)} onChange={e => setEditingFactory({...editingFactory, factoryLine: e.target.value})} className="w-full border rounded-lg px-3 py-2">
                      <option value="LINE-A">LINE-A</option><option value="LINE-B">LINE-B</option><option value="LINE-C">LINE-C</option>
                    </select>
                    <div className="flex justify-end gap-3 pt-2">
                      <button onClick={() => setEditingFactory(null)} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                      <button onClick={() => updateFactory(editingFactory._id, editingFactory)} className="bg-purple-600 text-white px-4 py-2 rounded-lg">Save Changes</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* View User Modal */}
            {viewUser && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <h2 className="text-xl font-bold mb-4">User Details</h2>
                  <div className="space-y-2">
                    <p><strong>Name:</strong> {viewUser.name}</p>
                    <p><strong>Email:</strong> {viewUser.email}</p>
                    <p><strong>Phone:</strong> {viewUser.phone || 'Not provided'}</p>
                    <p><strong>Role:</strong> {viewUser.role}</p>
                    {viewUser.role === 'DISTRIBUTOR' && (
                      <>
                        <p><strong>Distributor ID:</strong> {viewUser.distributorId}</p>
                        <p><strong>Company:</strong> {viewUser.companyName || 'Not provided'}</p>
                        <p><strong>POS Count:</strong> {posList.filter(p => p.assignedDistributorId === viewUser.distributorId).length}</p>
                      </>
                    )}
                    {viewUser.role === 'POS' && (
                      <>
                        <p><strong>POS ID:</strong> {viewUser.posId}</p>
                        <p><strong>Assigned Distributor:</strong> {viewUser.assignedDistributorId}</p>
                        <p><strong>Location:</strong> {viewUser.location || 'Not provided'}</p>
                      </>
                    )}
                    {viewUser.role === 'FACTORY' && (
                      <>
                        <p><strong>Factory Line:</strong> {viewUser.factoryLine}</p>
                      </>
                    )}
                    <p><strong>Active:</strong> {viewUser.isActive ? 'Yes' : 'No'}</p>
                    <p><strong>Created At:</strong> {new Date(viewUser.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex justify-end mt-4">
                    <button onClick={() => setViewUser(null)} className="bg-gray-600 text-white px-4 py-2 rounded-lg">Close</button>
                  </div>
                </div>
              </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.show && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <h2 className="text-xl font-bold mb-4">Confirm Delete</h2>
                  <p className="mb-4">Are you sure you want to delete <strong>{deleteModal.name}</strong>? {deleteModal.type === 'distributor' && 'All associated POS will also be deleted.'}</p>
                  <div className="flex justify-end gap-3">
                    <button onClick={() => setDeleteModal({ show: false, type: '', id: null, name: '' })} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                    <button onClick={() => {
                      if (deleteModal.type === 'distributor') deleteDistributor();
                      else if (deleteModal.type === 'pos') deletePos();
                      else if (deleteModal.type === 'factory') deleteFactory();
                    }} className="bg-red-600 text-white px-4 py-2 rounded-lg">Delete</button>
                  </div>
                </div>
              </div>
            )}

            {/* Reject Request Modal */}
            {rejectModal.show && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
                  <div className="text-center mb-4">
                    <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </div>
                    <h2 className="text-xl font-bold mt-2">Reject Request</h2>
                    <p className="text-gray-600 mt-1">Are you sure you want to reject the request from <strong>{rejectModal.requestName}</strong>?</p>
                  </div>
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Reason (optional)</label>
                    <textarea
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-red-500"
                      rows="3"
                      placeholder="Enter reason for rejection..."
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <button onClick={() => setRejectModal({ show: false, requestId: null, requestName: '' })} className="border border-gray-300 px-4 py-2 rounded-lg">Cancel</button>
                    <button onClick={confirmReject} className="bg-red-600 text-white px-4 py-2 rounded-lg">Reject Request</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}