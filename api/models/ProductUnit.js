const mongoose = require('mongoose');

const productUnitSchema = new mongoose.Schema({
  serialNumber: { type: String, required: true, unique: true },
  productModel: { type: String, required: true, ref: 'Product' },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  owner: { type: String, default: 'MANAGEMENT' },
  status: {
    type: String,
    enum: ['IN_STOCK', 'RESERVED', 'SOLD', 'DEFECTIVE', 'RECALLED'],
    default: 'IN_STOCK',
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('ProductUnit', productUnitSchema);