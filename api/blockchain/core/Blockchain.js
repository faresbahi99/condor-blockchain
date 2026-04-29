// api/blockchain/core/Blockchain.js
// ========================================
// Blockchain Engine - المحرك الرئيسي
// سلسلة بلوكشين خاصة كاملة
// ========================================

const Block = require('./Block');
const Transaction = require('./Transaction');
const Wallet = require('./Wallet');
const BlockStore = require('../storage/BlockStore');
const ChainSync = require('../storage/ChainSync');
const SupplyChainContract = require('../contracts/SupplyChainContract');
const CONFIG = require('../config');

class Blockchain {
  constructor() {
    this.chain = [];
    this.pendingTransactions = [];
    this.difficulty = CONFIG.DIFFICULTY;
    this.blockStore = new BlockStore();
    this.systemWallet = new Wallet('SYSTEM');
    this.p2pNode = null;  // يُعيّن من الخارج بعد بدء P2P
    this._initialized = false;
  }

  /**
   * تهيئة البلوكشين - تحميل من القرص أو إنشاء Genesis
   */
  async initialize() {
    if (this._initialized) return;

    console.log('🔗 Initializing Condor Blockchain Engine...');

    // محاولة تحميل السلسلة من القرص
    const storedBlocks = this.blockStore.loadAllBlocks();

    if (storedBlocks.length > 0) {
      console.log(`📦 Loading ${storedBlocks.length} blocks from disk...`);
      this.chain = storedBlocks.map((blockData) => Block.fromJSON(blockData));

      // التحقق من سلامة السلسلة
      const isValid = this.isChainValid();
      if (isValid) {
        console.log(`✅ Blockchain loaded and verified (${this.chain.length} blocks)`);
      } else {
        console.error('❌ Blockchain integrity check FAILED! Rebuilding from disk...');
        // محاولة إعادة البناء
        this.chain = [];
        await this._createGenesisBlock();
      }
    } else {
      // إنشاء بلوك التكوين
      await this._createGenesisBlock();
    }

    // مزامنة مع MongoDB
    try {
      await ChainSync.syncFullChain(this.chain.map((b) => b.toJSON()));
    } catch (err) {
      console.error('⚠️ MongoDB sync warning:', err.message);
    }

    this._saveChainState();
    this._initialized = true;

    console.log(`🔗 Blockchain ready | Blocks: ${this.chain.length} | Difficulty: ${this.difficulty}`);
    console.log(`🔑 System wallet: ${this.systemWallet.address.substring(0, 30)}...`);
  }

  /**
   * إنشاء بلوك التكوين
   */
  async _createGenesisBlock() {
    console.log('🌱 Creating Genesis Block...');
    const genesisBlock = Block.createGenesisBlock();
    this.chain.push(genesisBlock);
    this.blockStore.saveBlock(genesisBlock);

    try {
      await ChainSync.syncBlock(genesisBlock);
    } catch (err) {
      console.error('⚠️ Genesis sync warning:', err.message);
    }

    console.log(`✅ Genesis Block created | Hash: ${genesisBlock.hash.substring(0, 20)}...`);
  }

  /**
   * الحصول على آخر بلوك
   * @returns {Block}
   */
  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  /**
   * إنشاء معاملة جديدة وإضافتها للمعاملات المعلقة
   * @param {string} senderAddress - عنوان المرسل
   * @param {string} recipientAddress - عنوان المستلم
   * @param {string} type - نوع المعاملة
   * @param {object} data - بيانات المعاملة
   * @param {Wallet} [senderWallet] - محفظة المرسل (اختياري للمعاملات النظامية)
   * @returns {{ success: boolean, transaction: Transaction, message: string }}
   */
  createTransaction(senderAddress, recipientAddress, type, data, senderWallet = null) {
    let transaction;

    if (senderAddress === CONFIG.SYSTEM_ADDRESS || !senderWallet) {
      // معاملة نظامية
      transaction = Transaction.createSystemTransaction(recipientAddress, type, {
        ...data,
        recordId: data.recordId || data.orderNumber || data._id || Transaction.generateId(),
      });
    } else {
      // معاملة عادية موقعة
      transaction = new Transaction(senderAddress, recipientAddress, type, {
        ...data,
        recordId: data.recordId || data.orderNumber || data._id || Transaction.generateId(),
      });
      transaction.signTransaction(senderWallet);
    }

    // التحقق من صحة التوقيع
    if (!transaction.isValid()) {
      return { success: false, transaction: null, message: 'Invalid transaction signature' };
    }

    // تنفيذ العقد الذكي
    const contractResult = SupplyChainContract.execute(transaction, {
      chain: this.chain.map((b) => (typeof b.toJSON === 'function' ? b.toJSON() : b)),
    });

    if (!contractResult.valid) {
      return { success: false, transaction: null, message: contractResult.message };
    }

    this.pendingTransactions.push(transaction);

    // بث المعاملة لجميع العقد المتصلة
    if (this.p2pNode) {
      this.p2pNode.broadcastTransaction(transaction);
    }

    return {
      success: true,
      transaction,
      message: contractResult.message,
      pendingCount: this.pendingTransactions.length,
    };
  }

  /**
   * تعدين بلوك جديد بالمعاملات المعلقة
   * @returns {Block|null}
   */
  async minePendingTransactions() {
    if (this.pendingTransactions.length === 0) {
      console.log('ℹ️ No pending transactions to mine');
      return null;
    }

    console.log(`⛏️ Mining block with ${this.pendingTransactions.length} transactions...`);

    // أخذ المعاملات المعلقة (حتى الحد الأقصى)
    const txsToMine = this.pendingTransactions.splice(0, CONFIG.MAX_TRANSACTIONS_PER_BLOCK);

    const newBlock = new Block(
      this.chain.length,
      txsToMine,
      this.getLatestBlock().hash,
      this.difficulty
    );

    newBlock.mineBlock();

    // إضافة البلوك للسلسلة
    this.chain.push(newBlock);

    // حفظ على القرص
    this.blockStore.saveBlock(newBlock);
    this._saveChainState();

    // مزامنة مع MongoDB
    try {
      await ChainSync.syncBlock(newBlock);
    } catch (err) {
      console.error('⚠️ Block sync warning:', err.message);
    }

    // بث البلوك الجديد لجميع العقد المتصلة
    if (this.p2pNode) {
      this.p2pNode.broadcastNewBlock(newBlock);
    }

    console.log(`✅ Block #${newBlock.index} added to chain | Transactions: ${txsToMine.length}`);
    return newBlock;
  }

  /**
   * إنشاء معاملة + تعدين فوري
   * يُستخدم للعمليات الحرجة التي تحتاج تأكيد فوري
   * @param {string} sender
   * @param {string} recipient
   * @param {string} type
   * @param {object} data
   * @param {Wallet} [senderWallet]
   * @returns {object}
   */
  async addRecord(sender, recipient, type, data, senderWallet = null) {
    const txResult = this.createTransaction(sender, recipient, type, data, senderWallet);

    if (!txResult.success) {
      return txResult;
    }

    // تعدين فوري
    const block = await this.minePendingTransactions();

    return {
      success: true,
      transaction: txResult.transaction,
      block: block ? block.toJSON() : null,
      message: `Transaction recorded in Block #${block ? block.index : 'pending'}`,
      contractMessage: txResult.message,
    };
  }

  /**
   * إضافة سجل بلوكشين (واجهة متوافقة مع الكود الحالي)
   * يحل محل addBlockchainRecord القديم
   * @param {string} recordType
   * @param {string} recordId
   * @param {object} data
   * @returns {object}
   */
  async addBlockchainRecord(recordType, recordId, data) {
    return this.addRecord(
      CONFIG.SYSTEM_ADDRESS,
      CONFIG.SYSTEM_ADDRESS,
      recordType,
      { ...data, recordId },
      null
    );
  }

  /**
   * التحقق من سلامة السلسلة الكاملة
   * @returns {boolean}
   */
  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];

      // التحقق من صحة البلوك الحالي
      const currentJSON = typeof current.toJSON === 'function' ? current.toJSON() : current;
      const previousJSON = typeof previous.toJSON === 'function' ? previous.toJSON() : previous;

      // التحقق من الهاش
      const recalculatedHash = typeof current.calculateHash === 'function'
        ? current.calculateHash()
        : null;

      if (recalculatedHash && currentJSON.hash !== recalculatedHash) {
        console.error(`❌ Block #${i}: Hash mismatch`);
        return false;
      }

      // التحقق من الربط بالبلوك السابق
      if (currentJSON.previousHash !== previousJSON.hash) {
        console.error(`❌ Block #${i}: Previous hash mismatch`);
        return false;
      }

      // التحقق من PoW
      const target = '0'.repeat(currentJSON.difficulty);
      if (currentJSON.hash.substring(0, currentJSON.difficulty) !== target) {
        console.error(`❌ Block #${i}: PoW not satisfied`);
        return false;
      }
    }

    return true;
  }

  /**
   * التحقق الشامل مع تقرير مفصل
   * @returns {object}
   */
  fullIntegrityCheck() {
    const report = {
      isValid: true,
      totalBlocks: this.chain.length,
      totalTransactions: 0,
      errors: [],
      checkedAt: new Date().toISOString(),
    };

    for (let i = 0; i < this.chain.length; i++) {
      const block = this.chain[i];
      const blockJSON = typeof block.toJSON === 'function' ? block.toJSON() : block;
      report.totalTransactions += (blockJSON.transactions || []).length;

      // Genesis block
      if (i === 0) {
        if (blockJSON.previousHash !== '0'.repeat(64)) {
          report.errors.push(`Block #0: Invalid genesis previous hash`);
          report.isValid = false;
        }
        continue;
      }

      const previousBlock = this.chain[i - 1];
      const prevJSON = typeof previousBlock.toJSON === 'function' ? previousBlock.toJSON() : previousBlock;

      // الربط بالبلوك السابق
      if (blockJSON.previousHash !== prevJSON.hash) {
        report.errors.push(`Block #${i}: Chain link broken (previousHash mismatch)`);
        report.isValid = false;
      }

      // التحقق من PoW
      const target = '0'.repeat(blockJSON.difficulty);
      if (blockJSON.hash.substring(0, blockJSON.difficulty) !== target) {
        report.errors.push(`Block #${i}: Proof of Work not satisfied`);
        report.isValid = false;
      }

      // التحقق من الهاش
      if (typeof block.calculateHash === 'function') {
        const expectedHash = block.calculateHash();
        if (blockJSON.hash !== expectedHash) {
          report.errors.push(`Block #${i}: Hash tampering detected`);
          report.isValid = false;
        }
      }
    }

    return report;
  }

  /**
   * الحصول على تاريخ طلب من البلوكشين
   * @param {string} orderNumber
   * @returns {object[]}
   */
  getOrderHistory(orderNumber) {
    return SupplyChainContract.getOrderHistory(
      this.chain.map((b) => (typeof b.toJSON === 'function' ? b.toJSON() : b)),
      orderNumber
    );
  }

  /**
   * البحث عن معاملات حسب النوع
   * @param {string} txType
   * @returns {object[]}
   */
  findTransactionsByType(txType) {
    const results = [];
    for (const block of this.chain) {
      const blockJSON = typeof block.toJSON === 'function' ? block.toJSON() : block;
      for (const tx of blockJSON.transactions || []) {
        if (tx.type === txType) {
          results.push({
            ...tx,
            blockIndex: blockJSON.index,
            blockHash: blockJSON.hash,
          });
        }
      }
    }
    return results;
  }

  /**
   * الحصول على إحصائيات البلوكشين
   * @returns {object}
   */
  getStats() {
    let totalTransactions = 0;
    const typeCounts = {};

    for (const block of this.chain) {
      const blockJSON = typeof block.toJSON === 'function' ? block.toJSON() : block;
      const txs = blockJSON.transactions || [];
      totalTransactions += txs.length;

      for (const tx of txs) {
        typeCounts[tx.type] = (typeCounts[tx.type] || 0) + 1;
      }
    }

    const latestBlock = this.getLatestBlock();
    const latestJSON = typeof latestBlock.toJSON === 'function' ? latestBlock.toJSON() : latestBlock;

    return {
      totalBlocks: this.chain.length,
      totalTransactions,
      pendingTransactions: this.pendingTransactions.length,
      difficulty: this.difficulty,
      latestBlockHash: latestJSON.hash,
      latestBlockIndex: latestJSON.index,
      transactionTypes: typeCounts,
      systemAddress: this.systemWallet.address,
      isValid: this.isChainValid(),
    };
  }

  /**
   * تصدير السلسلة الكاملة
   * @returns {object[]}
   */
  exportChain() {
    return this.chain.map((block) =>
      typeof block.toJSON === 'function' ? block.toJSON() : block
    );
  }

  /**
   * حفظ حالة السلسلة
   */
  _saveChainState() {
    this.blockStore.saveChainState({
      totalBlocks: this.chain.length,
      difficulty: this.difficulty,
      latestHash: this.getLatestBlock()?.hash,
      updatedAt: new Date().toISOString(),
    });
  }
}

module.exports = Blockchain;
