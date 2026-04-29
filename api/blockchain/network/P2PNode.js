// api/blockchain/network/P2PNode.js
// ========================================
// P2P Node - عقدة شبكة البلوكشين الموزعة
// ========================================

const WebSocket = require('ws');
const CONFIG = require('../config');
const { MSG, createMessage, parseMessage } = require('./MessageTypes');
const Block = require('../core/Block');

class P2PNode {
  /**
   * @param {Blockchain} blockchain - محرك البلوكشين
   */
  constructor(blockchain) {
    this.blockchain = blockchain;
    this.nodeId = CONFIG.P2P.NODE_ID;
    this.port = CONFIG.P2P.PORT;
    this.server = null;
    this.peers = new Map();           // address → { ws, nodeId, connectedAt, lastPing }
    this.knownNodeIds = new Set();    // لمنع الاتصال المزدوج
    this._heartbeatTimer = null;
    this._reconnectTimers = new Map();
  }

  // ============================================
  // بدء الخادم والاتصال بالعقد المعروفة
  // ============================================

  /**
   * بدء تشغيل عقدة P2P
   */
  start() {
    // إنشاء خادم WebSocket للاستماع للاتصالات الواردة
    this.server = new WebSocket.Server({ port: this.port }, () => {
      console.log(`🌐 P2P Node listening on port ${this.port}`);
      console.log(`🆔 Node ID: ${this.nodeId}`);
    });

    this.server.on('connection', (ws, req) => {
      const remoteAddress = req.socket.remoteAddress;
      console.log(`📥 Incoming P2P connection from ${remoteAddress}`);
      this._initConnection(ws, remoteAddress, 'inbound');
    });

    this.server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ P2P port ${this.port} already in use. Try different P2P_PORT.`);
      } else {
        console.error('❌ P2P Server error:', err.message);
      }
    });

    // الاتصال بالعقد المعروفة مسبقاً
    this._connectToInitialPeers();

    // بدء نبضات القلب
    this._startHeartbeat();

    this.knownNodeIds.add(this.nodeId);
  }

  /**
   * الاتصال بالعقد المعروفة من الإعدادات
   */
  _connectToInitialPeers() {
    const initialPeers = CONFIG.P2P.INITIAL_PEERS;
    if (initialPeers.length === 0) {
      console.log('ℹ️  No initial peers configured. Running as standalone node.');
      console.log('   To connect peers, set PEERS env variable:');
      console.log('   PEERS=ws://192.168.1.10:6001,ws://192.168.1.20:6001');
      return;
    }

    for (const peerAddress of initialPeers) {
      this.connectToPeer(peerAddress);
    }
  }

  /**
   * الاتصال بعقدة جديدة
   * @param {string} address - عنوان العقدة (مثل ws://192.168.1.10:6001)
   */
  connectToPeer(address) {
    // التحقق من صحة العنوان
    if (!address || !address.startsWith('ws://') && !address.startsWith('wss://')) {
      return false;
    }

    // منع الاتصال المزدوج
    if (this.peers.has(address)) {
      return false;
    }

    // منع الاتصال بالنفس
    if (address.includes(`localhost:${this.port}`) || address.includes(`127.0.0.1:${this.port}`)) {
      return false;
    }

    if (this.peers.size >= CONFIG.P2P.MAX_PEERS) {
      console.log(`⚠️ Max peers reached (${CONFIG.P2P.MAX_PEERS})`);
      return false;
    }

    try {
      console.log(`📤 Connecting to peer: ${address}`);
      const ws = new WebSocket(address);

      ws.on('open', () => {
        console.log(`✅ Connected to peer: ${address}`);
        this._initConnection(ws, address, 'outbound');
        // مسح مؤقت إعادة المحاولة
        if (this._reconnectTimers.has(address)) {
          clearTimeout(this._reconnectTimers.get(address));
          this._reconnectTimers.delete(address);
        }
      });

      ws.on('error', (err) => {
        console.log(`⚠️ Peer connection failed: ${address} (${err.message})`);
        this._scheduleReconnect(address);
      });

      return true;
    } catch (err) {
      console.error(`❌ Failed to connect to ${address}:`, err.message);
      return false;
    }
  }

  // ============================================
  // إدارة الاتصالات
  // ============================================

  /**
   * تهيئة اتصال جديد (وارد أو صادر)
   */
  _initConnection(ws, address, direction) {
    // إرسال مصافحة
    ws.send(createMessage(MSG.HANDSHAKE, {
      nodeId: this.nodeId,
      chainLength: this.blockchain.chain.length,
      latestBlockHash: this.blockchain.getLatestBlock()?.hash,
      port: this.port,
    }, this.nodeId));

    // معالجة الرسائل
    ws.on('message', (raw) => {
      this._handleMessage(ws, address, raw.toString());
    });

    ws.on('close', () => {
      console.log(`🔌 Peer disconnected: ${address}`);
      const peerInfo = this.peers.get(address);
      if (peerInfo) {
        this.knownNodeIds.delete(peerInfo.nodeId);
      }
      this.peers.delete(address);
      // محاولة إعادة الاتصال إذا كان اتصال صادر
      if (direction === 'outbound') {
        this._scheduleReconnect(address);
      }
    });

    ws.on('error', () => {
      this.peers.delete(address);
    });
  }

  /**
   * جدولة إعادة الاتصال
   */
  _scheduleReconnect(address) {
    if (this._reconnectTimers.has(address)) return;

    const timer = setTimeout(() => {
      this._reconnectTimers.delete(address);
      if (!this.peers.has(address)) {
        this.connectToPeer(address);
      }
    }, CONFIG.P2P.RECONNECT_INTERVAL);

    this._reconnectTimers.set(address, timer);
  }

  // ============================================
  // معالجة الرسائل
  // ============================================

  /**
   * معالجة رسالة واردة من عقدة أخرى
   */
  _handleMessage(ws, address, raw) {
    const msg = parseMessage(raw);
    if (!msg) return;

    switch (msg.type) {
      case MSG.HANDSHAKE:
        this._onHandshake(ws, address, msg);
        break;

      case MSG.HANDSHAKE_ACK:
        this._onHandshakeAck(ws, address, msg);
        break;

      case MSG.REQUEST_CHAIN:
        this._onRequestChain(ws, msg);
        break;

      case MSG.RESPONSE_CHAIN:
        this._onResponseChain(msg);
        break;

      case MSG.REQUEST_LATEST:
        this._onRequestLatest(ws);
        break;

      case MSG.RESPONSE_LATEST:
        this._onResponseLatest(msg);
        break;

      case MSG.NEW_BLOCK:
        this._onNewBlock(ws, address, msg);
        break;

      case MSG.NEW_TRANSACTION:
        this._onNewTransaction(msg);
        break;

      case MSG.REQUEST_PEERS:
        this._onRequestPeers(ws);
        break;

      case MSG.RESPONSE_PEERS:
        this._onResponsePeers(msg);
        break;

      case MSG.PING:
        ws.send(createMessage(MSG.PONG, {}, this.nodeId));
        break;

      case MSG.PONG:
        if (this.peers.has(address)) {
          this.peers.get(address).lastPing = Date.now();
        }
        break;
    }
  }

  // ---- Handler: Handshake ----
  _onHandshake(ws, address, msg) {
    const peerNodeId = msg.data.nodeId;

    // منع الاتصال بالنفس أو اتصال مزدوج
    if (peerNodeId === this.nodeId || this.knownNodeIds.has(peerNodeId)) {
      ws.close();
      return;
    }

    this.peers.set(address, {
      ws,
      nodeId: peerNodeId,
      chainLength: msg.data.chainLength,
      connectedAt: Date.now(),
      lastPing: Date.now(),
    });
    this.knownNodeIds.add(peerNodeId);

    // إرسال تأكيد المصافحة
    ws.send(createMessage(MSG.HANDSHAKE_ACK, {
      nodeId: this.nodeId,
      chainLength: this.blockchain.chain.length,
      accepted: true,
    }, this.nodeId));

    console.log(`🤝 Handshake with ${peerNodeId} (chain: ${msg.data.chainLength} blocks)`);

    // إذا كانت سلسلة العقدة الأخرى أطول أو مساوية (لتوحيد Genesis)
    if (msg.data.chainLength >= this.blockchain.chain.length) {
      console.log(`📥 Requesting chain from ${peerNodeId} for sync...`);
      ws.send(createMessage(MSG.REQUEST_CHAIN, {}, this.nodeId));
    }

    // طلب قائمة العقد الأخرى
    ws.send(createMessage(MSG.REQUEST_PEERS, {}, this.nodeId));
  }

  // ---- Handler: Handshake ACK ----
  _onHandshakeAck(ws, address, msg) {
    if (msg.data.accepted) {
      this.peers.set(address, {
        ws,
        nodeId: msg.data.nodeId,
        chainLength: msg.data.chainLength,
        connectedAt: Date.now(),
        lastPing: Date.now(),
      });
      this.knownNodeIds.add(msg.data.nodeId);

      if (msg.data.chainLength >= this.blockchain.chain.length) {
        ws.send(createMessage(MSG.REQUEST_CHAIN, {}, this.nodeId));
      }
    }
  }

  // ---- Handler: Request Full Chain ----
  _onRequestChain(ws) {
    const chainData = this.blockchain.exportChain();
    ws.send(createMessage(MSG.RESPONSE_CHAIN, { chain: chainData }, this.nodeId));
  }

  // ---- Handler: Receive Full Chain ----
  _onResponseChain(msg) {
    const receivedChain = msg.data.chain;
    if (!receivedChain || !Array.isArray(receivedChain)) return;

    console.log(`📦 Received chain with ${receivedChain.length} blocks from ${msg.nodeId}`);

    // إعادة بناء السلسلة من JSON
    const newChain = receivedChain.map((blockData) => Block.fromJSON(blockData));

    // التحقق من السلسلة المستلمة
    if (!this._isValidChain(newChain)) {
      console.log('❌ Received chain is invalid. Rejected.');
      return;
    }

    const localLatest = this.blockchain.getLatestBlock();
    const localHash = typeof localLatest.toJSON === 'function' ? localLatest.toJSON().hash : localLatest.hash;
    const remoteHash = receivedChain[receivedChain.length - 1].hash;

    // قبول السلسلة إذا:
    // 1. أطول من سلسلتنا (قاعدة أطول سلسلة)
    // 2. أو بنفس الطول لكن Genesis مختلف (توحيد الشبكة)
    const shouldReplace =
      newChain.length > this.blockchain.chain.length ||
      (newChain.length >= this.blockchain.chain.length && localHash !== remoteHash);

    if (shouldReplace) {
      console.log(`✅ Replacing local chain (${this.blockchain.chain.length} → ${newChain.length} blocks)`);
      this.blockchain.chain = newChain;

      // حفظ على القرص
      for (const block of newChain) {
        this.blockchain.blockStore.saveBlock(block);
      }
      this.blockchain._saveChainState();

      console.log(`🔄 Chain synced. Now at ${this.blockchain.chain.length} blocks.`);
    } else {
      console.log('ℹ️  Received chain is not newer. Ignoring.');
    }
  }

  // ---- Handler: Request Latest Block ----
  _onRequestLatest(ws) {
    const latest = this.blockchain.getLatestBlock();
    const blockJSON = typeof latest.toJSON === 'function' ? latest.toJSON() : latest;
    ws.send(createMessage(MSG.RESPONSE_LATEST, { block: blockJSON }, this.nodeId));
  }

  // ---- Handler: Receive Latest Block ----
  _onResponseLatest(msg) {
    const blockData = msg.data.block;
    if (!blockData) return;

    const latestLocal = this.blockchain.getLatestBlock();
    const localJSON = typeof latestLocal.toJSON === 'function' ? latestLocal.toJSON() : latestLocal;

    if (blockData.index > localJSON.index) {
      console.log(`📥 Peer has newer block #${blockData.index}. Need sync.`);
      // طلب السلسلة الكاملة
      this.broadcast(createMessage(MSG.REQUEST_CHAIN, {}, this.nodeId));
    }
  }

  // ---- Handler: New Block Broadcast ----
  _onNewBlock(ws, address, msg) {
    const blockData = msg.data.block;
    if (!blockData) return;

    const newBlock = Block.fromJSON(blockData);
    const latestLocal = this.blockchain.getLatestBlock();
    const localJSON = typeof latestLocal.toJSON === 'function' ? latestLocal.toJSON() : latestLocal;

    // هل البلوك الجديد يأتي بعد آخر بلوك عندنا مباشرة؟
    if (blockData.index === localJSON.index + 1) {
      if (blockData.previousHash === localJSON.hash) {
        // الربط مباشر — قبول البلوك
        const target = '0'.repeat(blockData.difficulty);
        if (blockData.hash.startsWith(target)) {
          console.log(`✅ Accepted new block #${blockData.index} from ${msg.nodeId}`);

          this.blockchain.chain.push(newBlock);
          this.blockchain.blockStore.saveBlock(newBlock);
          this.blockchain._saveChainState();

          // إزالة المعاملات المُضمّنة من المعاملات المعلقة
          if (blockData.transactions) {
            const minedTxIds = new Set(blockData.transactions.map(tx => tx.id));
            this.blockchain.pendingTransactions = this.blockchain.pendingTransactions.filter(
              tx => !minedTxIds.has(tx.id)
            );
          }

          // إعادة بث للعقد الأخرى (ما عدا المرسل)
          this._broadcastExcept(address, createMessage(MSG.NEW_BLOCK, { block: blockData }, this.nodeId));

          // مزامنة MongoDB
          const ChainSync = require('../storage/ChainSync');
          ChainSync.syncBlock(blockData).catch(() => {});
        } else {
          console.log(`❌ Block #${blockData.index} failed PoW check. Rejected.`);
        }
      } else {
        // الفهرس صحيح لكن الهاش السابق مختلف — سلسلتنا مختلفة
        // نطلب السلسلة الكاملة لتوحيد السلاسل
        console.log(`🔀 Block #${blockData.index} has different previousHash. Requesting full chain...`);
        ws.send(createMessage(MSG.REQUEST_CHAIN, {}, this.nodeId));
      }
    } else if (blockData.index > localJSON.index + 1) {
      // نحن متأخرون بعدة بلوكات — نطلب السلسلة الكاملة
      console.log(`📥 Behind by ${blockData.index - localJSON.index} blocks. Requesting full chain.`);
      ws.send(createMessage(MSG.REQUEST_CHAIN, {}, this.nodeId));
    }
    // إذا blockData.index <= localJSON.index → بلوك قديم، نتجاهله
  }

  // ---- Handler: New Transaction ----
  _onNewTransaction(msg) {
    const txData = msg.data.transaction;
    if (!txData) return;

    // تحقق من عدم وجودها مسبقاً
    const exists = this.blockchain.pendingTransactions.some(t => t.id === txData.id);
    if (exists) return;

    const Transaction = require('../core/Transaction');
    const tx = Transaction.fromJSON(txData);

    if (tx.isValid()) {
      this.blockchain.pendingTransactions.push(tx);
      console.log(`📝 Received pending TX ${tx.id.substring(0, 12)}... from ${msg.nodeId}`);
    }
  }

  // ---- Handler: Request Peers ----
  _onRequestPeers(ws) {
    const peerAddresses = Array.from(this.peers.keys());
    ws.send(createMessage(MSG.RESPONSE_PEERS, { peers: peerAddresses }, this.nodeId));
  }

  // ---- Handler: Response Peers (اكتشاف العقد) ----
  _onResponsePeers(msg) {
    const peerAddresses = msg.data.peers || [];
    for (const addr of peerAddresses) {
      if (!this.peers.has(addr)) {
        this.connectToPeer(addr);
      }
    }
  }

  // ============================================
  // البث والتوزيع
  // ============================================

  /**
   * بث رسالة لجميع العقد المتصلة
   * @param {string} message - الرسالة (JSON string)
   */
  broadcast(message) {
    for (const [address, peer] of this.peers) {
      if (peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(message);
      }
    }
  }

  /**
   * بث رسالة لجميع العقد ما عدا واحدة
   */
  _broadcastExcept(excludeAddress, message) {
    for (const [address, peer] of this.peers) {
      if (address !== excludeAddress && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(message);
      }
    }
  }

  /**
   * بث بلوك جديد لجميع العقد
   * يُستدعى بعد تعدين بلوك جديد
   * @param {Block} block
   */
  broadcastNewBlock(block) {
    const blockJSON = typeof block.toJSON === 'function' ? block.toJSON() : block;
    const message = createMessage(MSG.NEW_BLOCK, { block: blockJSON }, this.nodeId);
    this.broadcast(message);
    console.log(`📡 Block #${blockJSON.index} broadcast to ${this.peers.size} peer(s)`);
  }

  /**
   * بث معاملة معلقة لجميع العقد
   * @param {Transaction} transaction
   */
  broadcastTransaction(transaction) {
    const txJSON = typeof transaction.toJSON === 'function' ? transaction.toJSON() : transaction;
    const message = createMessage(MSG.NEW_TRANSACTION, { transaction: txJSON }, this.nodeId);
    this.broadcast(message);
  }

  // ============================================
  // التحقق من السلسلة المستلمة
  // ============================================

  /**
   * التحقق من سلسلة مستلمة من عقدة أخرى
   */
  _isValidChain(chain) {
    if (!chain || chain.length === 0) return false;

    // التحقق من Genesis
    const genesis = chain[0];
    const genesisJSON = typeof genesis.toJSON === 'function' ? genesis.toJSON() : genesis;
    if (genesisJSON.previousHash !== '0'.repeat(64)) return false;

    // التحقق من كل بلوك
    for (let i = 1; i < chain.length; i++) {
      const current = chain[i];
      const previous = chain[i - 1];
      const currentJSON = typeof current.toJSON === 'function' ? current.toJSON() : current;
      const previousJSON = typeof previous.toJSON === 'function' ? previous.toJSON() : previous;

      // الربط
      if (currentJSON.previousHash !== previousJSON.hash) return false;

      // PoW
      const target = '0'.repeat(currentJSON.difficulty);
      if (currentJSON.hash.substring(0, currentJSON.difficulty) !== target) return false;
    }

    return true;
  }

  // ============================================
  // نبضات القلب والصيانة
  // ============================================

  _startHeartbeat() {
    this._heartbeatTimer = setInterval(() => {
      for (const [address, peer] of this.peers) {
        if (peer.ws.readyState === WebSocket.OPEN) {
          peer.ws.send(createMessage(MSG.PING, {}, this.nodeId));
        } else {
          this.peers.delete(address);
          this.knownNodeIds.delete(peer.nodeId);
        }
      }
    }, CONFIG.P2P.HEARTBEAT_INTERVAL);
  }

  // ============================================
  // الإحصائيات والمعلومات
  // ============================================

  /**
   * الحصول على حالة الشبكة
   */
  getNetworkStatus() {
    const peers = [];
    for (const [address, peer] of this.peers) {
      peers.push({
        address,
        nodeId: peer.nodeId,
        chainLength: peer.chainLength,
        connectedAt: new Date(peer.connectedAt).toISOString(),
        lastPing: peer.lastPing ? new Date(peer.lastPing).toISOString() : null,
        connected: peer.ws.readyState === WebSocket.OPEN,
      });
    }

    return {
      nodeId: this.nodeId,
      p2pPort: this.port,
      connectedPeers: peers.filter(p => p.connected).length,
      totalPeers: peers.length,
      peers,
      chainLength: this.blockchain.chain.length,
      latestBlockHash: this.blockchain.getLatestBlock()?.hash,
    };
  }

  /**
   * إيقاف العقدة
   */
  stop() {
    if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
    for (const timer of this._reconnectTimers.values()) {
      clearTimeout(timer);
    }
    for (const [, peer] of this.peers) {
      peer.ws.close();
    }
    if (this.server) this.server.close();
    console.log('🛑 P2P Node stopped');
  }
}

module.exports = P2PNode;
