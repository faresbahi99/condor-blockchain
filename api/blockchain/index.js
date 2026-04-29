// api/blockchain/index.js
// ========================================
// Condor Blockchain - نقطة الدخول الرئيسية
// Singleton instance for the entire application
// ========================================

const Blockchain = require('./core/Blockchain');
const Transaction = require('./core/Transaction');
const Block = require('./core/Block');
const Wallet = require('./core/Wallet');
const MerkleTree = require('./core/MerkleTree');
const SupplyChainContract = require('./contracts/SupplyChainContract');
const BlockStore = require('./storage/BlockStore');
const ChainSync = require('./storage/ChainSync');
const P2PNode = require('./network/P2PNode');
const CONFIG = require('./config');

// Singleton instances
let blockchainInstance = null;
let p2pNodeInstance = null;

/**
 * الحصول على نسخة البلوكشين (Singleton)
 * @returns {Blockchain}
 */
function getBlockchain() {
  if (!blockchainInstance) {
    blockchainInstance = new Blockchain();
  }
  return blockchainInstance;
}

/**
 * الحصول على نسخة P2P Node
 * @returns {P2PNode|null}
 */
function getP2PNode() {
  return p2pNodeInstance;
}

/**
 * تهيئة البلوكشين (يجب استدعاؤها عند بدء الخادم)
 * @returns {Promise<Blockchain>}
 */
async function initializeBlockchain() {
  const blockchain = getBlockchain();
  await blockchain.initialize();
  return blockchain;
}

/**
 * بدء شبكة P2P
 * @returns {P2PNode}
 */
function startP2PNetwork() {
  const blockchain = getBlockchain();
  p2pNodeInstance = new P2PNode(blockchain);
  blockchain.p2pNode = p2pNodeInstance;
  p2pNodeInstance.start();
  return p2pNodeInstance;
}

/**
 * إضافة سجل بلوكشين (واجهة متوافقة مع الكود القديم)
 * @param {string} recordType
 * @param {string} recordId
 * @param {object} data
 * @returns {object}
 */
async function addBlockchainRecord(recordType, recordId, data) {
  const blockchain = getBlockchain();

  if (!blockchain._initialized) {
    await blockchain.initialize();
  }

  const result = await blockchain.addBlockchainRecord(recordType, recordId, data);

  if (!result.success) {
    console.error(`❌ Blockchain record failed: ${result.message}`);
    return null;
  }

  console.log(
    `🔗 Blockchain record added: ${recordType} → Block #${result.block?.index || 'pending'}`
  );

  return result;
}

/**
 * التحقق من سلامة السلسلة (واجهة متوافقة)
 * @returns {boolean}
 */
async function verifyBlockchainIntegrity() {
  const blockchain = getBlockchain();
  if (!blockchain._initialized) {
    await blockchain.initialize();
  }
  return blockchain.isChainValid();
}

module.exports = {
  // Main instances
  getBlockchain,
  getP2PNode,
  initializeBlockchain,
  startP2PNetwork,

  // Backward-compatible API
  addBlockchainRecord,
  verifyBlockchainIntegrity,

  // Classes for direct use
  Blockchain,
  Transaction,
  Block,
  Wallet,
  MerkleTree,
  SupplyChainContract,
  BlockStore,
  ChainSync,
  P2PNode,
  CONFIG,
};
