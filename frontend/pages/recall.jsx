import { useState, useEffect } from 'react';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import api from '../lib/api';
import { toast } from 'react-hot-toast';
import { useWebSocket } from '../components/common/WebSocketProvider';
import ManagementSidebar from '../components/layout/ManagementSidebar';

export default function RecallPage() {
  const [complaints, setComplaints] = useState([]);
  const [filteredComplaints, setFilteredComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showImageViewer, setShowImageViewer] = useState(false);
  const [currentImage, setCurrentImage] = useState('');
  const [resolvingId, setResolvingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { socket, isConnected } = useWebSocket();

  useEffect(() => {
    fetchComplaints();
  }, []);

  useEffect(() => {
    filterComplaints();
  }, [complaints, searchTerm, statusFilter]);

  useEffect(() => {
    if (!socket) return;
    const handleNewDefect = () => {
      toast('New defect report received!');
      fetchComplaints();
    };
    socket.on('defect_report_received', handleNewDefect);
    return () => socket.off('defect_report_received', handleNewDefect);
  }, [socket]);

  const fetchComplaints = async () => {
    try {
      const res = await api.get('/recall');
      setComplaints(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load complaints');
    } finally {
      setLoading(false);
    }
  };

  const filterComplaints = () => {
    let filtered = [...complaints];
    if (searchTerm) {
      filtered = filtered.filter(c =>
        c.orderId?.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.distributorId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.productModel?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(c => c.status === statusFilter);
    }
    setFilteredComplaints(filtered);
  };

  const resolveComplaint = async (id) => {
    setResolvingId(id);
    try {
      await api.put(`/recall/${id}/resolve`);
      toast.success('Complaint resolved');
      fetchComplaints();
    } catch (err) {
      toast.error('Failed to resolve');
    } finally {
      setResolvingId(null);
    }
  };

  const openDetails = (complaint) => {
    setSelectedComplaint(complaint);
    setShowDetailsModal(true);
  };

  const openImageViewer = (imageUrl) => {
    setCurrentImage(imageUrl);
    setShowImageViewer(true);
  };

  const stats = {
    total: complaints.length,
    pending: complaints.filter(c => c.status === 'PENDING').length,
    resolved: complaints.filter(c => c.status === 'RESOLVED').length,
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['MANAGEMENT']}>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-800">Recalls & Complaints</h1>
              <p className="text-gray-500 mt-1">Manage customer defect reports and product issues</p>
            </div>

            {/* WebSocket Status */}
            {!isConnected && (
              <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded mb-6">
                ⚠️ WebSocket disconnected. Real-time updates may not work.
              </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Total Complaints</p>
                    <p className="text-3xl font-bold text-gray-800">{stats.total}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Pending</p>
                    <p className="text-3xl font-bold text-red-600">{stats.pending}</p>
                  </div>
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Resolved</p>
                    <p className="text-3xl font-bold text-green-600">{stats.resolved}</p>
                  </div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Search and Filter */}
            <div className="bg-white rounded-2xl shadow-sm p-4 mb-6 flex flex-wrap items-center justify-between gap-4 border border-gray-100">
              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by order, distributor, product..."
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
                  <option value="PENDING">Pending</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              </div>
            </div>

            {/* Complaints Table */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Order #</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Distributor</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Product</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-600">Description</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Images</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Status</th>
                      <th className="px-6 py-4 text-center text-sm font-semibold text-gray-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredComplaints.map((c) => (
                      <tr key={c._id} className="hover:bg-gray-50 transition cursor-pointer" onClick={() => openDetails(c)}>
                        <td className="px-6 py-4 font-mono text-sm text-gray-900">{c.orderId?.orderNumber || '-'}</td>
                        <td className="px-6 py-4 text-gray-600">{c.distributorId}</td>
                        <td className="px-6 py-4 text-gray-600">{c.productModel}</td>
                        <td className="px-6 py-4 text-gray-500 max-w-xs truncate">{c.description}</td>
                        <td className="px-6 py-4 text-center">
                          {c.images && c.images.length > 0 ? (
                            <span className="inline-flex items-center gap-1 text-blue-600">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                              {c.images.length}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            c.status === 'PENDING' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                          }`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                          {c.status === 'PENDING' && (
                            <button
                              onClick={() => resolveComplaint(c._id)}
                              disabled={resolvingId === c._id}
                              className="bg-green-600 text-white px-3 py-1 rounded-lg text-sm hover:bg-green-700 transition disabled:opacity-50"
                            >
                              {resolvingId === c._id ? 'Resolving...' : 'Resolve'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredComplaints.length === 0 && (
                      <tr>
                        <td colSpan="7" className="text-center py-12 text-gray-500">No complaints found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Complaint Details Modal */}
      {showDetailsModal && selectedComplaint && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-800">Complaint Details</h2>
              <button onClick={() => setShowDetailsModal(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-gray-500">Order Number</label>
                  <p className="font-mono text-gray-900">{selectedComplaint.orderId?.orderNumber || '-'}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">Distributor ID</label>
                  <p className="text-gray-900">{selectedComplaint.distributorId}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">Product Model</label>
                  <p className="text-gray-900">{selectedComplaint.productModel}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">Status</label>
                  <p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      selectedComplaint.status === 'PENDING' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                    }`}>
                      {selectedComplaint.status}
                    </span>
                  </p>
                </div>
                <div className="col-span-2">
                  <label className="text-sm text-gray-500">Description</label>
                  <p className="text-gray-700 bg-gray-50 p-3 rounded-lg mt-1 whitespace-pre-wrap">{selectedComplaint.description}</p>
                </div>
                <div className="col-span-2">
                  <label className="text-sm text-gray-500 mb-2 block">Attached Images</label>
                  {selectedComplaint.images && selectedComplaint.images.length > 0 ? (
                    <div className="grid grid-cols-3 gap-3">
                      {selectedComplaint.images.map((img, idx) => (
                        <div key={idx} className="relative group">
                          <img
                            src={img}
                            alt={`defect-${idx}`}
                            className="w-full h-32 object-cover rounded-lg cursor-pointer border hover:border-blue-500 transition"
                            onClick={() => openImageViewer(img)}
                          />
                          <button
                            onClick={() => openImageViewer(img)}
                            className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 flex items-center justify-center transition rounded-lg"
                          >
                            <svg className="w-8 h-8 text-white opacity-0 group-hover:opacity-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m-3-3h6" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-400">No images attached</p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button onClick={() => setShowDetailsModal(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Close</button>
                {selectedComplaint.status === 'PENDING' && (
                  <button
                    onClick={() => {
                      resolveComplaint(selectedComplaint._id);
                      setShowDetailsModal(false);
                    }}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                  >
                    Resolve Complaint
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image Viewer Modal */}
      {showImageViewer && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
          <div className="relative max-w-4xl max-h-[90vh]">
            <img src={currentImage} alt="Full size" className="max-w-full max-h-[90vh] object-contain" />
            <button
              onClick={() => setShowImageViewer(false)}
              className="absolute top-4 right-4 text-white bg-black bg-opacity-50 rounded-full p-2 hover:bg-opacity-75"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </ProtectedRoute>
  );
}