const mongoose = require('mongoose');

const returnSchema = new mongoose.Schema({
  productModel: { type: String, required: true },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true },
  unitPrice: { type: Number, required: true },
  totalValue: { type: Number, required: true },
  distributorId: { type: String, required: true },
  returnedAt: { type: Date, default: Date.now },
  reason: { type: String, default: '' },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'APPROVED' },
}, { timestamps: true });

module.exports = mongoose.model('Return', returnSchema);