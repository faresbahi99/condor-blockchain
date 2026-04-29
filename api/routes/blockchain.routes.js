// api/routes/blockchain.routes.js
// ========================================
// Blockchain API Routes - محدّثة للمحرك الجديد
// ========================================

const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const {
  getBlockchain,
  verifyBlockchainIntegrity,
  getP2PNode,
  Wallet,
} = require('../blockchain');

// ==============================
// GET /api/blockchain
// الحصول على السلسلة الكاملة
// ==============================
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const chain = blockchain.exportChain();
    const stats = blockchain.getStats();

    res.json({
      chain,
      length: chain.length,
      isValid: stats.isValid,
      stats,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/latest
// الحصول على آخر بلوك
// ==============================
router.get('/latest', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const latest = blockchain.getLatestBlock();
    res.json(typeof latest.toJSON === 'function' ? latest.toJSON() : latest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/verify
// التحقق الشامل من سلامة السلسلة
// ==============================
router.get('/verify', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const report = blockchain.fullIntegrityCheck();
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/stats
// إحصائيات البلوكشين
// ==============================
router.get('/stats', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const stats = blockchain.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/block/:index
// الحصول على بلوك بالفهرس
// ==============================
router.get('/block/:index', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const index = parseInt(req.params.index);

    if (isNaN(index) || index < 0 || index >= blockchain.chain.length) {
      return res.status(404).json({ error: 'Block not found' });
    }

    const block = blockchain.chain[index];
    res.json(typeof block.toJSON === 'function' ? block.toJSON() : block);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/order/:orderNumber
// تتبع طلب عبر البلوكشين
// ==============================
router.get('/order/:orderNumber', authenticateToken, async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const history = blockchain.getOrderHistory(req.params.orderNumber);

    if (history.length === 0) {
      return res.status(404).json({ error: 'No blockchain records found for this order' });
    }

    res.json({
      orderNumber: req.params.orderNumber,
      history,
      totalEvents: history.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/transactions/:type
// البحث عن معاملات حسب النوع
// ==============================
router.get('/transactions/:type', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const transactions = blockchain.findTransactionsByType(req.params.type);

    res.json({
      type: req.params.type,
      transactions,
      count: transactions.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/pending
// المعاملات المعلقة
// ==============================
router.get('/pending', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    res.json({
      pending: blockchain.pendingTransactions.map((tx) =>
        typeof tx.toJSON === 'function' ? tx.toJSON() : tx
      ),
      count: blockchain.pendingTransactions.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// POST /api/blockchain/mine
// تعدين المعاملات المعلقة يدوياً
// ==============================
router.post('/mine', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();

    if (blockchain.pendingTransactions.length === 0) {
      return res.json({ message: 'No pending transactions to mine', block: null });
    }

    const block = await blockchain.minePendingTransactions();
    res.json({
      message: `Block #${block.index} mined successfully`,
      block: block.toJSON(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/wallet/:ownerId
// معلومات المحفظة (المفتاح العام فقط)
// ==============================
router.get('/wallet/:ownerId', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const address = Wallet.loadAddress(req.params.ownerId);
    const publicKey = Wallet.loadPublicKey(req.params.ownerId);

    if (!address) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    res.json({
      ownerId: req.params.ownerId,
      address,
      publicKey,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/merkle-proof/:blockIndex/:txIndex
// الحصول على إثبات ميركل لمعاملة
// ==============================
router.get('/merkle-proof/:blockIndex/:txIndex', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const blockchain = getBlockchain();
    const blockIndex = parseInt(req.params.blockIndex);
    const txIndex = parseInt(req.params.txIndex);

    if (blockIndex < 0 || blockIndex >= blockchain.chain.length) {
      return res.status(404).json({ error: 'Block not found' });
    }

    const block = blockchain.chain[blockIndex];
    const blockJSON = typeof block.toJSON === 'function' ? block.toJSON() : block;

    if (txIndex < 0 || txIndex >= blockJSON.transactions.length) {
      return res.status(404).json({ error: 'Transaction not found in block' });
    }

    const proof = typeof block.getMerkleProof === 'function'
      ? block.getMerkleProof(txIndex)
      : { proof: [], root: blockJSON.merkleRoot, txHash: 'N/A' };

    res.json({
      blockIndex,
      transactionIndex: txIndex,
      ...proof,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// GET /api/blockchain/network/status
// حالة شبكة P2P
// ==============================
router.get('/network/status', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const p2pNode = getP2PNode();
    if (!p2pNode) {
      return res.json({
        nodeId: 'N/A',
        p2pPort: null,
        connectedPeers: 0,
        totalPeers: 0,
        peers: [],
        message: 'P2P network not started',
      });
    }
    res.json(p2pNode.getNetworkStatus());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==============================
// POST /api/blockchain/network/connect
// الاتصال بعقدة جديدة
// ==============================
router.post('/network/connect', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { peerAddress } = req.body;
    if (!peerAddress) {
      return res.status(400).json({ error: 'peerAddress is required (e.g. ws://192.168.1.10:6001)' });
    }

    const p2pNode = getP2PNode();
    if (!p2pNode) {
      return res.status(500).json({ error: 'P2P network not started' });
    }

    const connected = p2pNode.connectToPeer(peerAddress);
    res.json({
      success: connected,
      message: connected ? `Connecting to ${peerAddress}...` : `Already connected or failed`,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;