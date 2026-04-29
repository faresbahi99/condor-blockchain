// api/models/BlockchainRecord.js
// ========================================
// نموذج سجل البلوكشين - محدّث للمحرك الجديد
// ========================================
const mongoose = require('mongoose');

const blockchainRecordSchema = new mongoose.Schema({
  index: { type: Number, required: true },
  recordType: {
    type: String,
    enum: [
      'GENESIS',
      'ORDER_CREATED',
      'ORDER_CONFIRMED',
      'ORDER_PAYMENT_CONFIRMED',
      'ORDER_SHIPPED',
      'ORDER_DELIVERED',
      'COMPLAINT_FILED',
      'POS_CREATED',
      'OWNERSHIP_TRANSFER',
      'PRODUCT_REGISTERED',
      'RECALL_INITIATED',
    ],
    required: true,
  },
  recordId: { type: String, required: true },
  hash: { type: String, required: true },
  previousHash: { type: String, default: null },
  timestamp: { type: Date, default: Date.now },
  data: { type: Object, default: {} },
});

// فهرس مركب بدلاً من فهرس فردي فريد
// للسماح بعدة معاملات في نفس البلوك
blockchainRecordSchema.index({ index: 1, 'data.transactionId': 1 }, { unique: true });
blockchainRecordSchema.index({ recordType: 1 });
blockchainRecordSchema.index({ recordId: 1 });
blockchainRecordSchema.index({ hash: 1 });

module.exports = mongoose.model('BlockchainRecord', blockchainRecordSchema);