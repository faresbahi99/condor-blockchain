import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import ManagementSidebar from '../../components/layout/ManagementSidebar';
import { toast } from 'react-hot-toast';

export default function BlockchainViewer() {
  const [chain, setChain] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState(null);
  const [expandedBlock, setExpandedBlock] = useState(null);
  const [expandedTx, setExpandedTx] = useState(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderHistory, setOrderHistory] = useState(null);
  const [activeTab, setActiveTab] = useState('chain');
  const [mining, setMining] = useState(false);
  const [networkStatus, setNetworkStatus] = useState(null);
  const [peerAddress, setPeerAddress] = useState('');

  const fetchBlockchain = async () => {
    setLoading(true);
    try {
      const res = await api.get('/blockchain');
      setChain(res.data.chain);
      setStats(res.data.stats);

      const verifyRes = await api.get('/blockchain/verify');
      setVerification(verifyRes.data);

      try {
        const netRes = await api.get('/blockchain/network/status');
        setNetworkStatus(netRes.data);
      } catch { setNetworkStatus(null); }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load blockchain');
    } finally {
      setLoading(false);
    }
  };

  const connectPeer = async () => {
    if (!peerAddress.trim()) return;
    try {
      const res = await api.post('/blockchain/network/connect', { peerAddress: peerAddress.trim() });
      toast.success(res.data.message);
      setPeerAddress('');
      setTimeout(async () => {
        const netRes = await api.get('/blockchain/network/status');
        setNetworkStatus(netRes.data);
      }, 2000);
    } catch (err) {
      toast.error('Failed to connect to peer');
    }
  };

  useEffect(() => {
    fetchBlockchain();
  }, []);

  const searchOrderHistory = async () => {
    if (!orderSearch.trim()) return;
    try {
      const res = await api.get(`/blockchain/order/${orderSearch.trim()}`);
      setOrderHistory(res.data);
      toast.success(`Found ${res.data.totalEvents} events`);
    } catch (err) {
      toast.error('No blockchain records found for this order');
      setOrderHistory(null);
    }
  };

  const handleMine = async () => {
    setMining(true);
    try {
      const res = await api.post('/blockchain/mine');
      if (res.data.block) {
        toast.success(res.data.message);
        fetchBlockchain();
      } else {
        toast.info(res.data.message);
      }
    } catch (err) {
      toast.error('Mining failed');
    } finally {
      setMining(false);
    }
  };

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
      OWNERSHIP_TRANSFER: '🔄',
      PRODUCT_REGISTERED: '🏭',
      RECALL_INITIATED: '🚨',
    };
    return icons[type] || '🔹';
  };

  const getEventColor = (type) => {
    const colors = {
      GENESIS: 'bg-purple-100 text-purple-700 border-purple-200',
      ORDER_CREATED: 'bg-blue-100 text-blue-700 border-blue-200',
      ORDER_CONFIRMED: 'bg-green-100 text-green-700 border-green-200',
      ORDER_PAYMENT_CONFIRMED: 'bg-emerald-100 text-emerald-700 border-emerald-200',
      ORDER_SHIPPED: 'bg-orange-100 text-orange-700 border-orange-200',
      ORDER_DELIVERED: 'bg-teal-100 text-teal-700 border-teal-200',
      COMPLAINT_FILED: 'bg-red-100 text-red-700 border-red-200',
      POS_CREATED: 'bg-indigo-100 text-indigo-700 border-indigo-200',
      OWNERSHIP_TRANSFER: 'bg-yellow-100 text-yellow-700 border-yellow-200',
      PRODUCT_REGISTERED: 'bg-cyan-100 text-cyan-700 border-cyan-200',
      RECALL_INITIATED: 'bg-rose-100 text-rose-700 border-rose-200',
    };
    return colors[type] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['MANAGEMENT']}>
        <div className="min-h-screen bg-gray-50 flex">
          <ManagementSidebar />
          <div className="flex-1 ml-64 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-500">Loading Blockchain Engine...</p>
            </div>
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
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-800">⛓️ Blockchain Explorer</h1>
                <p className="text-gray-500 mt-1">
                  Real Private Blockchain • Proof of Work • Digital Signatures
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleMine}
                  disabled={mining}
                  className={`px-4 py-2 rounded-lg font-medium text-white transition ${
                    mining
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600'
                  }`}
                >
                  {mining ? '⛏️ Mining...' : '⛏️ Mine Pending'}
                </button>
                <button
                  onClick={fetchBlockchain}
                  className="px-4 py-2 rounded-lg font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 transition"
                >
                  🔄 Refresh
                </button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-xs uppercase tracking-wider">Total Blocks</p>
                    <p className="text-3xl font-bold text-gray-800 mt-1">{stats?.totalBlocks || chain.length}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                    <span className="text-2xl">📦</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-xs uppercase tracking-wider">Transactions</p>
                    <p className="text-3xl font-bold text-gray-800 mt-1">{stats?.totalTransactions || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center">
                    <span className="text-2xl">📝</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-xs uppercase tracking-wider">Chain Status</p>
                    <p className={`text-xl font-bold mt-1 ${verification?.isValid ? 'text-green-600' : 'text-red-600'}`}>
                      {verification?.isValid ? '✅ Valid' : '❌ Invalid'}
                    </p>
                    {verification?.errors?.length > 0 && (
                      <p className="text-xs text-red-500 mt-1">{verification.errors.length} error(s)</p>
                    )}
                  </div>
                  <div className="w-12 h-12 bg-green-50 rounded-xl flex items-center justify-center">
                    <span className="text-2xl">🔒</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-xs uppercase tracking-wider">Mining Difficulty</p>
                    <p className="text-3xl font-bold text-gray-800 mt-1">{stats?.difficulty || 3}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Pending: {stats?.pendingTransactions || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center">
                    <span className="text-2xl">⛏️</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-xs uppercase tracking-wider">P2P Network</p>
                    <p className="text-3xl font-bold text-gray-800 mt-1">{networkStatus?.connectedPeers || 0}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Node: {networkStatus?.nodeId?.substring(0, 15) || 'N/A'}</p>
                  </div>
                  <div className="w-12 h-12 bg-violet-50 rounded-xl flex items-center justify-center">
                    <span className="text-2xl">🌐</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mb-6 bg-white rounded-xl p-1 shadow-sm border border-gray-100 w-fit">
              {[
                { key: 'chain', label: '⛓️ Block Chain' },
                { key: 'search', label: '🔍 Order Trace' },
                { key: 'types', label: '📊 TX Types' },
                { key: 'network', label: '🌐 P2P Network' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                    activeTab === tab.key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab: Block Chain */}
            {activeTab === 'chain' && (
              <div className="space-y-4">
                {[...chain].reverse().map((block) => (
                  <div key={block.index} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {/* Block Header */}
                    <div
                      className="px-6 py-4 cursor-pointer hover:bg-gray-50 transition"
                      onClick={() => setExpandedBlock(expandedBlock === block.index ? null : block.index)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-white ${
                            block.index === 0 ? 'bg-gradient-to-br from-purple-500 to-indigo-600' : 'bg-gradient-to-br from-blue-500 to-cyan-600'
                          }`}>
                            #{block.index}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-800">
                                Block #{block.index}
                              </span>
                              <span className="text-xs px-2 py-0.5 bg-gray-100 rounded-full text-gray-500">
                                {block.transactionCount || block.transactions?.length || 0} tx
                              </span>
                              {block.nonce && (
                                <span className="text-xs px-2 py-0.5 bg-orange-50 rounded-full text-orange-600">
                                  Nonce: {block.nonce}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5 font-mono">
                              {block.hash?.substring(0, 40)}...
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-gray-400">
                            {new Date(block.timestamp).toLocaleString()}
                          </span>
                          <svg
                            className={`w-5 h-5 text-gray-400 transition-transform ${expandedBlock === block.index ? 'rotate-180' : ''}`}
                            fill="none" stroke="currentColor" viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Block Details (Expanded) */}
                    {expandedBlock === block.index && (
                      <div className="border-t border-gray-100">
                        {/* Block Meta */}
                        <div className="px-6 py-4 bg-gray-50 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                          <div>
                            <span className="text-gray-500">Hash:</span>
                            <p className="font-mono text-xs text-gray-700 break-all">{block.hash}</p>
                          </div>
                          <div>
                            <span className="text-gray-500">Previous Hash:</span>
                            <p className="font-mono text-xs text-gray-700 break-all">{block.previousHash}</p>
                          </div>
                          <div>
                            <span className="text-gray-500">Merkle Root:</span>
                            <p className="font-mono text-xs text-gray-700 break-all">{block.merkleRoot}</p>
                          </div>
                          <div className="flex gap-6">
                            <div>
                              <span className="text-gray-500">Difficulty:</span>
                              <p className="font-semibold">{block.difficulty}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Nonce:</span>
                              <p className="font-semibold">{block.nonce}</p>
                            </div>
                            <div>
                              <span className="text-gray-500">Transactions:</span>
                              <p className="font-semibold">{block.transactions?.length || 0}</p>
                            </div>
                          </div>
                        </div>

                        {/* Transactions in Block */}
                        <div className="px-6 py-3">
                          <h3 className="text-sm font-semibold text-gray-600 mb-3">Transactions</h3>
                          <div className="space-y-2">
                            {(block.transactions || []).map((tx, txIdx) => (
                              <div key={tx.id || txIdx} className={`rounded-xl border p-4 ${getEventColor(tx.type)}`}>
                                <div className="flex items-start justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xl">{getEventIcon(tx.type)}</span>
                                    <div>
                                      <span className="font-medium text-sm">{tx.type}</span>
                                      <p className="text-xs opacity-75 font-mono mt-0.5">
                                        TX: {tx.id?.substring(0, 16)}...
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => setExpandedTx(expandedTx === `${block.index}-${txIdx}` ? null : `${block.index}-${txIdx}`)}
                                    className="text-xs underline opacity-75 hover:opacity-100"
                                  >
                                    {expandedTx === `${block.index}-${txIdx}` ? 'Hide' : 'Details'}
                                  </button>
                                </div>

                                {expandedTx === `${block.index}-${txIdx}` && (
                                  <div className="mt-3 pt-3 border-t border-current border-opacity-20">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <span className="opacity-60">Sender:</span>
                                        <p className="font-mono break-all">{tx.sender?.substring(0, 30)}...</p>
                                      </div>
                                      <div>
                                        <span className="opacity-60">Recipient:</span>
                                        <p className="font-mono break-all">{tx.recipient?.substring(0, 30)}...</p>
                                      </div>
                                      <div>
                                        <span className="opacity-60">Signature:</span>
                                        <p className="font-mono">{tx.signature ? `${tx.signature.substring(0, 20)}...` : 'System TX (no signature)'}</p>
                                      </div>
                                      <div>
                                        <span className="opacity-60">Timestamp:</span>
                                        <p>{new Date(tx.timestamp).toLocaleString()}</p>
                                      </div>
                                    </div>
                                    <div className="mt-2">
                                      <span className="opacity-60 text-xs">Payload:</span>
                                      <pre className="mt-1 p-2 bg-white bg-opacity-50 rounded-lg text-xs font-mono overflow-x-auto">
                                        {JSON.stringify(tx.data, null, 2)}
                                      </pre>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {chain.length === 0 && (
                  <div className="text-center py-12 text-gray-500 bg-white rounded-2xl">
                    No blocks found in the chain.
                  </div>
                )}
              </div>
            )}

            {/* Tab: Order Trace */}
            {activeTab === 'search' && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">🔍 Trace Order on Blockchain</h2>
                <div className="flex gap-3 mb-6">
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchOrderHistory()}
                    placeholder="Enter order number (e.g. ORD-1234567890)"
                    className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    onClick={searchOrderHistory}
                    className="px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-medium"
                  >
                    Search
                  </button>
                </div>

                {orderHistory && (
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <h3 className="text-md font-semibold text-gray-700">
                        Order: {orderHistory.orderNumber}
                      </h3>
                      <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                        {orderHistory.totalEvents} events
                      </span>
                    </div>

                    {/* Timeline */}
                    <div className="relative">
                      <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-200"></div>
                      {orderHistory.history.map((event, idx) => (
                        <div key={idx} className="relative flex items-start gap-4 mb-6">
                          <div className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center text-lg border-2 border-white shadow ${
                            idx === orderHistory.history.length - 1 ? 'bg-green-100' : 'bg-blue-100'
                          }`}>
                            {getEventIcon(event.type)}
                          </div>
                          <div className="flex-1 bg-gray-50 rounded-xl p-4">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-sm text-gray-800">{event.type}</span>
                              <span className="text-xs text-gray-400">
                                Block #{event.blockIndex} • {new Date(event.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 font-mono">
                              TX: {event.transactionId?.substring(0, 24)}...
                            </p>
                            {event.data && Object.keys(event.data).length > 0 && (
                              <pre className="mt-2 p-2 bg-white rounded-lg text-xs font-mono text-gray-600 overflow-x-auto">
                                {JSON.stringify(event.data, null, 2)}
                              </pre>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!orderHistory && (
                  <div className="text-center py-8 text-gray-400">
                    <p className="text-4xl mb-2">🔍</p>
                    <p>Enter an order number to trace its full lifecycle on the blockchain</p>
                  </div>
                )}
              </div>
            )}

            {/* Tab: Transaction Types */}
            {activeTab === 'types' && stats?.transactionTypes && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">📊 Transaction Distribution</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Object.entries(stats.transactionTypes).map(([type, count]) => (
                    <div key={type} className={`rounded-xl border p-4 ${getEventColor(type)}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{getEventIcon(type)}</span>
                          <span className="font-medium text-sm">{type}</span>
                        </div>
                        <span className="text-2xl font-bold">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* System Info */}
                <div className="mt-6 p-4 bg-gray-50 rounded-xl">
                  <h3 className="text-sm font-semibold text-gray-600 mb-3">⚙️ System Info</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">System Address:</span>
                      <p className="font-mono text-xs text-gray-700 break-all">{stats.systemAddress}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Latest Block Hash:</span>
                      <p className="font-mono text-xs text-gray-700 break-all">{stats.latestBlockHash}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Difficulty:</span>
                      <p className="font-semibold">{stats.difficulty} (hash must start with {'0'.repeat(stats.difficulty)})</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Pending Transactions:</span>
                      <p className="font-semibold">{stats.pendingTransactions}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab: P2P Network */}
            {activeTab === 'network' && (
              <div className="space-y-4">
                {/* Node Info */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4">🖥️ This Node</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="bg-gray-50 rounded-xl p-4">
                      <span className="text-gray-500">Node ID</span>
                      <p className="font-semibold text-gray-800 mt-1">{networkStatus?.nodeId || 'N/A'}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4">
                      <span className="text-gray-500">P2P Port</span>
                      <p className="font-semibold text-gray-800 mt-1">{networkStatus?.p2pPort || 'N/A'}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4">
                      <span className="text-gray-500">Chain Length</span>
                      <p className="font-semibold text-gray-800 mt-1">{networkStatus?.chainLength || 0} blocks</p>
                    </div>
                  </div>
                </div>

                {/* Connect New Peer */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <h2 className="text-lg font-semibold text-gray-800 mb-4">🔗 Connect to Peer</h2>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={peerAddress}
                      onChange={(e) => setPeerAddress(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && connectPeer()}
                      placeholder="ws://192.168.1.10:6001"
                      className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent font-mono text-sm"
                    />
                    <button
                      onClick={connectPeer}
                      className="px-6 py-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition font-medium"
                    >
                      Connect
                    </button>
                  </div>
                </div>

                {/* Connected Peers */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-800">📡 Connected Peers ({networkStatus?.connectedPeers || 0})</h2>
                    <button
                      onClick={async () => {
                        const res = await api.get('/blockchain/network/status');
                        setNetworkStatus(res.data);
                        toast.success('Network status refreshed');
                      }}
                      className="text-sm text-violet-600 hover:text-violet-700"
                    >🔄 Refresh</button>
                  </div>

                  {networkStatus?.peers?.length > 0 ? (
                    <div className="space-y-3">
                      {networkStatus.peers.map((peer, idx) => (
                        <div key={idx} className={`rounded-xl border p-4 ${
                          peer.connected ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={`w-3 h-3 rounded-full ${peer.connected ? 'bg-green-500 animate-pulse' : 'bg-red-400'}`}></div>
                              <div>
                                <p className="font-semibold text-sm text-gray-800">{peer.nodeId}</p>
                                <p className="text-xs text-gray-500 font-mono">{peer.address}</p>
                              </div>
                            </div>
                            <div className="text-right text-xs text-gray-500">
                              <p>{peer.connected ? '✅ Connected' : '❌ Disconnected'}</p>
                              <p>Since: {new Date(peer.connectedAt).toLocaleTimeString()}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-400">
                      <p className="text-4xl mb-2">🌐</p>
                      <p>No peers connected. This node is running standalone.</p>
                      <p className="text-xs mt-1">Connect a peer using the form above or set PEERS environment variable.</p>
                    </div>
                  )}
                </div>

                {/* Network Architecture */}
                <div className="bg-gradient-to-r from-violet-50 to-blue-50 rounded-2xl border border-violet-100 p-6">
                  <h2 className="text-lg font-semibold text-gray-800 mb-3">📖 How P2P Network Works</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="bg-white bg-opacity-70 rounded-xl p-4">
                      <p className="font-semibold text-violet-700 mb-1">1. Block Mined</p>
                      <p className="text-gray-600">When a new block is mined on this node, it is automatically broadcast to all connected peers.</p>
                    </div>
                    <div className="bg-white bg-opacity-70 rounded-xl p-4">
                      <p className="font-semibold text-violet-700 mb-1">2. Peer Validates</p>
                      <p className="text-gray-600">Each peer validates the block (PoW + chain link) before accepting it into their local chain.</p>
                    </div>
                    <div className="bg-white bg-opacity-70 rounded-xl p-4">
                      <p className="font-semibold text-violet-700 mb-1">3. Chain Synced</p>
                      <p className="text-gray-600">All nodes maintain identical copies. If a node falls behind, it requests the full chain.</p>
                    </div>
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