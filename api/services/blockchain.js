// api/services/blockchain.js
// ========================================
// Blockchain Service (Bridge Layer)
// يربط الكود الحالي بمحرك البلوكشين الجديد
// ========================================

const {
  addBlockchainRecord,
  verifyBlockchainIntegrity,
  getBlockchain,
  initializeBlockchain,
  Wallet,
} = require('../blockchain');

// Re-export everything for backward compatibility
module.exports = {
  addBlockchainRecord,
  verifyBlockchainIntegrity,
  getBlockchain,
  initializeBlockchain,
  Wallet,
};