import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../../components/common/WebSocketProvider';
import DistributorSidebar from '../../components/layout/DistributorSidebar';

export default function DistributorPOSList() {
  const [posList, setPosList] = useState([]);
  const [filteredPosList, setFilteredPosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [selectedPOS, setSelectedPOS] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const { socket, isConnected } = useWebSocket();

  useEffect(() => {
    fetchPOS();
  }, []);

  useEffect(() => {
    const filtered = posList.filter(pos =>
      pos.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pos.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pos.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pos.posId?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredPosList(filtered);
  }, [searchTerm, posList]);

  useEffect(() => {
    if (!socket) return;
    const handleNewPos = (data) => { toast.success(`🏪 New POS "${data.name}" assigned to you`); fetchPOS(); };
    const handlePosDeleted = (data) => { toast.error(`🗑️ POS "${data.name}" has been removed`); fetchPOS(); };
    const handlePosUpdated = (data) => { toast.success(`📝 POS "${data.name}" information updated`); fetchPOS(); };
    socket.on('new_pos_created', handleNewPos);
    socket.on('pos_deleted', handlePosDeleted);
    socket.on('pos_updated', handlePosUpdated);
    return () => {
      socket.off('new_pos_created', handleNewPos);
      socket.off('pos_deleted', handlePosDeleted);
      socket.off('pos_updated', handlePosUpdated);
    };
  }, [socket]);

  const fetchPOS = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users/my-pos');
      setPosList(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load POS list');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, label) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied to clipboard`)).catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  };

  const fallbackCopy = (text, label) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      const successful = document.execCommand('copy');
      if (successful) toast.success(`${label} copied to clipboard`);
      else toast.error('Failed to copy. Please copy manually.');
    } catch (err) {
      toast.error('Failed to copy. Please copy manually.');
    }
    document.body.removeChild(textarea);
  };

  const exportToCSV = () => {
    const headers = ['POS Name', 'Location', 'Phone', 'Email', 'POS ID'];
    const rows = filteredPosList.map(pos => [pos.name, pos.location || '', pos.phone || '', pos.email || '', pos.posId]);
    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute('download', `pos_list_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Exported to CSV');
  };

  const openDetails = (pos) => {
    setSelectedPOS(pos);
    setShowDetailsModal(true);
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
        <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900"></div></div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <DistributorSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">My Points of Sale</h1>
                <p className="text-gray-500 text-sm mt-1">Manage and monitor your assigned POS locations</p>
              </div>
            </div>

            {!isConnected && (<div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded-md mb-6">⚠️ WebSocket disconnected. Real-time updates may not work.</div>)}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">Total POS</p><p className="text-2xl font-bold text-gray-800">{posList.length}</p></div><div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center"><svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg></div></div></div>
              <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">With Phone</p><p className="text-2xl font-bold text-gray-800">{posList.filter(p => p.phone).length}</p></div><div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center"><svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg></div></div></div>
              <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">With Email</p><p className="text-2xl font-bold text-gray-800">{posList.filter(p => p.email).length}</p></div><div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center"><svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg></div></div></div>
              <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100"><div className="flex items-center justify-between"><div><p className="text-gray-500 text-sm">With Location</p><p className="text-2xl font-bold text-gray-800">{posList.filter(p => p.location).length}</p></div><div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center"><svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg></div></div></div>
            </div>

            {/* Search & Actions Bar */}
            <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
              <div className="relative flex-1 max-w-md">
                <input type="text" placeholder="Search by name, location, email, or POS ID..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
              <div className="flex gap-2">
                <button onClick={exportToCSV} className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z" /></svg>Export CSV</button>
                <button onClick={() => fetchPOS()} className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm transition" title="Refresh"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>Refresh</button>
                <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                  <button onClick={() => setViewMode('table')} className={`px-3 py-2 text-sm transition ${viewMode === 'table' ? 'bg-gray-200 text-gray-800' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>📋 Table</button>
                  <button onClick={() => setViewMode('cards')} className={`px-3 py-2 text-sm transition ${viewMode === 'cards' ? 'bg-gray-200 text-gray-800' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>🃏 Cards</button>
                </div>
              </div>
            </div>

            {/* Table View */}
            {viewMode === 'table' && (
              <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50"><tr><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">POS Name</th><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Location</th><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Phone</th><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Email</th><th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">POS ID</th><th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th></tr></thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredPosList.map((pos) => (
                        <tr key={pos._id} className="hover:bg-gray-50 transition">
                          <td className="px-6 py-4 font-medium text-gray-900">{pos.name}</td>
                          <td className="px-6 py-4 text-gray-500">{pos.location || '-'}</td>
                          <td className="px-6 py-4 text-gray-500">{pos.phone || '-'}</td>
                          <td className="px-6 py-4 text-gray-500">{pos.email || '-'}</td>
                          <td className="px-6 py-4 font-mono text-sm text-gray-500">{pos.posId}</td>
                          <td className="px-6 py-4 text-center">
                            <button onClick={() => copyToClipboard(pos.posId, 'POS ID')} className="text-blue-600 hover:text-blue-800 mr-2" title="Copy POS ID">📋</button>
                            <button onClick={() => openDetails(pos)} className="text-gray-600 hover:text-gray-800" title="View Details">👁️</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredPosList.length === 0 && <div className="text-center py-12 text-gray-500">No POS found matching your search.</div>}
              </div>
            )}

            {/* Cards View */}
            {viewMode === 'cards' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredPosList.map((pos) => (
                  <div key={pos._id} className="bg-white rounded-2xl shadow-md border border-gray-100 p-5 hover:shadow-lg transition">
                    <div className="flex justify-between items-start"><h3 className="text-lg font-semibold text-gray-800">{pos.name}</h3><button onClick={() => copyToClipboard(pos.posId, 'POS ID')} className="text-blue-500 hover:text-blue-700" title="Copy POS ID">📋</button></div>
                    <div className="mt-2 space-y-1 text-sm text-gray-600">{pos.location && <p>📍 {pos.location}</p>}{pos.phone && <p>📞 {pos.phone}</p>}{pos.email && <p>✉️ {pos.email}</p>}<p className="font-mono text-xs text-gray-400 mt-2">ID: {pos.posId}</p></div>
                    <div className="mt-4 flex justify-end"><button onClick={() => openDetails(pos)} className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1">View Details →</button></div>
                  </div>
                ))}
                {filteredPosList.length === 0 && <div className="col-span-full text-center py-12 text-gray-500">No POS found matching your search.</div>}
              </div>
            )}

            {/* Details Modal */}
            {showDetailsModal && selectedPOS && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
                  <div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-gray-800">POS Details</h3><button onClick={() => setShowDetailsModal(false)} className="text-gray-500 hover:text-gray-700">✕</button></div>
                  <div className="space-y-3"><div><p className="text-sm text-gray-500">POS Name</p><p className="font-medium">{selectedPOS.name}</p></div><div><p className="text-sm text-gray-500">POS ID</p><p className="font-mono text-sm">{selectedPOS.posId}</p></div><div><p className="text-sm text-gray-500">Location</p><p>{selectedPOS.location || 'Not provided'}</p></div><div><p className="text-sm text-gray-500">Phone</p><p>{selectedPOS.phone || 'Not provided'}</p></div><div><p className="text-sm text-gray-500">Email</p><p>{selectedPOS.email || 'Not provided'}</p></div><div><p className="text-sm text-gray-500">Assigned Distributor</p><p>{selectedPOS.assignedDistributorId || 'N/A'}</p></div><div><p className="text-sm text-gray-500">Created At</p><p>{new Date(selectedPOS.createdAt).toLocaleDateString()}</p></div></div>
                  <div className="flex justify-end mt-6"><button onClick={() => setShowDetailsModal(false)} className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700">Close</button></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}