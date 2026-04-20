// api/models/BlockchainRecord.js
const mongoose = require('mongoose');

const blockchainRecordSchema = new mongoose.Schema({
  index: { type: Number, required: true, unique: true },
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
      'POS_CREATED'
    ],
    required: true,
  },
  recordId: { type: String, required: true },
  hash: { type: String, required: true, unique: true },
  previousHash: { type: String, default: null },
  timestamp: { type: Date, default: Date.now },
  data: { type: Object, default: {} },
});

module.exports = mongoose.model('BlockchainRecord', blockchainRecordSchema);