// api/blockchain/config.js
// ========================================
// Condor Private Blockchain Configuration
// ========================================

const path = require('path');

const BLOCKCHAIN_CONFIG = {
  // ---- Mining & Consensus ----
  DIFFICULTY: 3,                        // عدد الأصفار المطلوبة في بداية الهاش
  MAX_TRANSACTIONS_PER_BLOCK: 50,       // أقصى عدد معاملات في البلوك الواحد
  MINING_REWARD: 0,                     // لا مكافأة تعدين (سلسلة خاصة)

  // ---- Hashing ----
  HASH_ALGORITHM: 'sha256',

  // ---- Keys & Signatures ----
  KEY_TYPE: 'rsa',
  KEY_SIZE: 2048,
  SIGNATURE_ALGORITHM: 'SHA256',

  // ---- Storage ----
  BLOCKS_DIR: path.join(__dirname, '../../blockchain-data/blocks'),
  WALLETS_DIR: path.join(__dirname, '../../blockchain-data/wallets'),
  CHAIN_STATE_FILE: path.join(__dirname, '../../blockchain-data/chain-state.json'),

  // ---- Genesis Block ----
  GENESIS_DATA: {
    message: 'Genesis Block - Condor Electronics Supply Chain',
    supplier: 'Condor Electronics',
    version: '2.0.0',
    network: 'condor-private',
  },

  // ---- Transaction Types ----
  TX_TYPES: {
    GENESIS: 'GENESIS',
    ORDER_CREATED: 'ORDER_CREATED',
    ORDER_CONFIRMED: 'ORDER_CONFIRMED',
    ORDER_PAYMENT_CONFIRMED: 'ORDER_PAYMENT_CONFIRMED',
    ORDER_SHIPPED: 'ORDER_SHIPPED',
    ORDER_DELIVERED: 'ORDER_DELIVERED',
    COMPLAINT_FILED: 'COMPLAINT_FILED',
    POS_CREATED: 'POS_CREATED',
    OWNERSHIP_TRANSFER: 'OWNERSHIP_TRANSFER',
    PRODUCT_REGISTERED: 'PRODUCT_REGISTERED',
    RECALL_INITIATED: 'RECALL_INITIATED',
  },

  // ---- Network ----
  SYSTEM_ADDRESS: 'CONDOR-SYSTEM-0x0000',

  // ---- P2P Network ----
  P2P: {
    PORT: parseInt(process.env.P2P_PORT) || 6001,
    // قائمة العقد المعروفة مسبقاً (يمكن تعديلها من .env)
    // مثال: PEERS=ws://192.168.1.10:6001,ws://192.168.1.20:6001
    INITIAL_PEERS: (process.env.PEERS || '').split(',').filter(Boolean),
    // اسم هذه العقدة
    NODE_ID: process.env.NODE_ID || `NODE-${require('os').hostname()}`,
    // الحد الأقصى للعقد المتصلة
    MAX_PEERS: 25,
    // مدة إعادة محاولة الاتصال (ميلي ثانية)
    RECONNECT_INTERVAL: 5000,
    // مدة التحقق من حالة العقد (ميلي ثانية)
    HEARTBEAT_INTERVAL: 30000,
  },
};

module.exports = BLOCKCHAIN_CONFIG;
