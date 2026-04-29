// api/blockchain/core/Block.js
// ========================================
// Block - البلوك مع Proof of Work
// ========================================

const crypto = require('crypto');
const MerkleTree = require('./MerkleTree');
const CONFIG = require('../config');

class Block {
  /**
   * إنشاء بلوك جديد
   * @param {number} index - رقم البلوك في السلسلة
   * @param {Transaction[]} transactions - المعاملات
   * @param {string} previousHash - هاش البلوك السابق
   * @param {number} [difficulty] - صعوبة التعدين
   */
  constructor(index, transactions, previousHash, difficulty = CONFIG.DIFFICULTY) {
    this.index = index;
    this.timestamp = new Date().toISOString();
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.difficulty = difficulty;
    this.nonce = 0;
    this.merkleRoot = this._calculateMerkleRoot();
    this.hash = this.calculateHash();
  }

  /**
   * حساب جذر ميركل من معاملات البلوك
   * @returns {string}
   */
  _calculateMerkleRoot() {
    if (!this.transactions || this.transactions.length === 0) {
      return MerkleTree.hash('EMPTY_BLOCK');
    }

    const txHashes = this.transactions.map((tx) => {
      if (typeof tx.calculateHash === 'function') {
        return tx.calculateHash();
      }
      // إذا كانت المعاملة كائن JSON عادي
      return crypto
        .createHash(CONFIG.HASH_ALGORITHM)
        .update(JSON.stringify(tx))
        .digest('hex');
    });

    return MerkleTree.calculateRoot(txHashes);
  }

  /**
   * حساب هاش البلوك
   * يشمل: الفهرس، الطابع الزمني، جذر ميركل، الهاش السابق، nonce، الصعوبة
   * @returns {string}
   */
  calculateHash() {
    const payload = {
      index: this.index,
      timestamp: this.timestamp,
      merkleRoot: this.merkleRoot,
      previousHash: this.previousHash,
      nonce: this.nonce,
      difficulty: this.difficulty,
    };

    return crypto
      .createHash(CONFIG.HASH_ALGORITHM)
      .update(JSON.stringify(payload))
      .digest('hex');
  }

  /**
   * تعدين البلوك - Proof of Work
   * البحث عن nonce يجعل الهاش يبدأ بعدد معين من الأصفار
   * @returns {string} - الهاش الناتج بعد التعدين
   */
  mineBlock() {
    const target = '0'.repeat(this.difficulty);
    const startTime = Date.now();

    while (this.hash.substring(0, this.difficulty) !== target) {
      this.nonce++;
      this.hash = this.calculateHash();
    }

    const elapsed = Date.now() - startTime;
    console.log(
      `⛏️  Block #${this.index} mined | Nonce: ${this.nonce} | Time: ${elapsed}ms | Hash: ${this.hash.substring(0, 20)}...`
    );

    return this.hash;
  }

  /**
   * التحقق من صحة البلوك
   * يتأكد من: الهاش صحيح، PoW محقق، جذر ميركل صحيح، جميع المعاملات صالحة
   * @returns {boolean}
   */
  isValid() {
    // التحقق من الهاش
    if (this.hash !== this.calculateHash()) {
      console.error(`Block #${this.index}: Hash mismatch`);
      return false;
    }

    // التحقق من PoW
    const target = '0'.repeat(this.difficulty);
    if (this.hash.substring(0, this.difficulty) !== target) {
      console.error(`Block #${this.index}: PoW not satisfied`);
      return false;
    }

    // التحقق من جذر ميركل
    const expectedMerkleRoot = this._calculateMerkleRoot();
    if (this.merkleRoot !== expectedMerkleRoot) {
      console.error(`Block #${this.index}: Merkle root mismatch`);
      return false;
    }

    // التحقق من صحة جميع المعاملات
    for (const tx of this.transactions) {
      if (typeof tx.isValid === 'function' && !tx.isValid()) {
        console.error(`Block #${this.index}: Invalid transaction ${tx.id}`);
        return false;
      }
    }

    return true;
  }

  /**
   * الحصول على إثبات ميركل لمعاملة في البلوك
   * @param {number} txIndex - فهرس المعاملة
   * @returns {object}
   */
  getMerkleProof(txIndex) {
    const txHashes = this.transactions.map((tx) => {
      if (typeof tx.calculateHash === 'function') {
        return tx.calculateHash();
      }
      return crypto
        .createHash(CONFIG.HASH_ALGORITHM)
        .update(JSON.stringify(tx))
        .digest('hex');
    });

    const tree = new MerkleTree(txHashes);
    return {
      proof: tree.getProof(txIndex),
      root: tree.getRoot(),
      txHash: txHashes[txIndex],
    };
  }

  /**
   * تحويل البلوك إلى كائن JSON
   * @returns {object}
   */
  toJSON() {
    return {
      index: this.index,
      timestamp: this.timestamp,
      transactions: this.transactions.map((tx) =>
        typeof tx.toJSON === 'function' ? tx.toJSON() : tx
      ),
      previousHash: this.previousHash,
      hash: this.hash,
      nonce: this.nonce,
      difficulty: this.difficulty,
      merkleRoot: this.merkleRoot,
      transactionCount: this.transactions.length,
    };
  }

  /**
   * إنشاء بلوك من كائن JSON
   * @param {object} json
   * @returns {Block}
   */
  static fromJSON(json) {
    const Transaction = require('./Transaction');
    const transactions = (json.transactions || []).map((txData) => {
      if (txData.id && txData.sender) {
        return Transaction.fromJSON(txData);
      }
      return txData;
    });

    const block = new Block(json.index, transactions, json.previousHash, json.difficulty);
    block.timestamp = json.timestamp;
    block.nonce = json.nonce;
    block.merkleRoot = json.merkleRoot;
    block.hash = json.hash;

    return block;
  }

  /**
   * إنشاء بلوك التكوين (Genesis Block)
   * @returns {Block}
   */
  static createGenesisBlock() {
    const Transaction = require('./Transaction');
    const genesisTx = Transaction.createSystemTransaction(
      CONFIG.SYSTEM_ADDRESS,
      CONFIG.TX_TYPES.GENESIS,
      CONFIG.GENESIS_DATA
    );

    const genesis = new Block(0, [genesisTx], '0'.repeat(64));
    genesis.mineBlock();
    return genesis;
  }
}

module.exports = Block;
