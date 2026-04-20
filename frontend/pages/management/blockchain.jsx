import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import ManagementSidebar from '../../components/layout/ManagementSidebar';
import { toast } from 'react-hot-toast';

export default function BlockchainViewer() {
  const [chain, setChain] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState(null);
  const [expandedBlock, setExpandedBlock] = useState(null);

  const fetchBlockchain = async () => {
    setLoading(true);
    try {
      const res = await api.get('/blockchain');
      setChain(res.data.chain);
      const verifyRes = await api.get('/blockchain/verify');
      setVerification(verifyRes.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load blockchain');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlockchain();
  }, []);

  const getEventIcon = (type) => {
    const icons = {
      GENESIS: '🌱',
      ORDER_CREATED: '📦',
      ORDER_CONFIRMED: '✅',
      ORDER_PAYMENT_CONFIRMED: '💰',
      ORDER_SHIPPED: '🚚',
      ORDER_DELIVERED: '🏠',
      COMPLAINT_FILED: '⚠️',
      POS_CREATED: '🏪',
    };
    return icons[type] || '🔹';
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

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gray-50 flex">
        <ManagementSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-800">🔗 Blockchain Explorer</h1>
              <p className="text-gray-500 mt-1">Immutable ledger of all critical events</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Total Blocks</p>
                    <p className="text-3xl font-bold text-gray-800">{chain.length}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Chain Status</p>
                    <p className={`text-3xl font-bold ${verification?.isValid ? 'text-green-600' : 'text-red-600'}`}>
                      {verification?.isValid ? '✅ Valid' : '❌ Invalid'}
                    </p>
                  </div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Last Block Hash</p>
                    <p className="text-sm font-mono text-gray-600 truncate w-40">
                      {chain[chain.length-1]?.hash?.substring(0, 20)}...
                    </p>
                  </div>
                  <button onClick={fetchBlockchain} className="text-blue-600 hover:text-blue-800" title="Refresh">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* Blockchain Timeline */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-indigo-50 to-blue-50">
                <h2 className="text-xl font-semibold text-gray-800">📜 Block Timeline</h2>
              </div>
              <div className="divide-y divide-gray-100">
                {chain.map((block) => (
                  <div key={block._id} className="p-5 hover:bg-gray-50 transition">
                    <div className="flex items-start justify-between flex-wrap gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-2xl">{getEventIcon(block.recordType)}</span>
                          <span className="font-mono text-sm font-semibold bg-gray-100 px-2 py-0.5 rounded">
                            Block #{block.index}
                          </span>
                          <span className="text-xs text-gray-400">
                            {new Date(block.timestamp).toLocaleString()}
                          </span>
                          <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">
                            {block.recordType}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-1">
                          <strong>Hash:</strong> <span className="font-mono text-xs">{block.hash}</span>
                        </p>
                        <p className="text-sm text-gray-600 mb-1">
                          <strong>Previous Hash:</strong> <span className="font-mono text-xs">{block.previousHash}</span>
                        </p>
                        <button
                          onClick={() => setExpandedBlock(expandedBlock === block._id ? null : block._id)}
                          className="text-blue-600 text-sm hover:underline mt-2"
                        >
                          {expandedBlock === block._id ? 'Hide details' : 'View details'}
                        </button>
                        {expandedBlock === block._id && (
                          <div className="mt-3 p-3 bg-gray-100 rounded-lg overflow-x-auto">
                            <pre className="text-xs font-mono whitespace-pre-wrap">
                              {JSON.stringify(block.data, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {chain.length === 0 && (
                  <div className="text-center py-12 text-gray-500">No blocks found in the chain.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}