const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productModel: String,
  quantity: Number,
  unitPrice: Number,
  unitIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProductUnit' }],
});

const modificationSchema = new mongoose.Schema({
  modifiedBy: { type: String, enum: ['MANAGEMENT', 'DISTRIBUTOR', 'POS'] },
  originalItems: [orderItemSchema],
  modifiedItems: [orderItemSchema],
  reason: { type: String, required: true },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
  createdAt: { type: Date, default: Date.now },
});

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, required: true },
  distributorId: { type: String, required: true },
  createdBy: { type: String, enum: ['MANAGEMENT', 'DISTRIBUTOR', 'POS'], required: true },
  managementId: { type: String },
  posId: { type: String },
  items: [orderItemSchema],
  totalAmount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: [
      'PENDING_MANAGEMENT_CONFIRMATION',
      'PENDING_DISTRIBUTOR_CONFIRMATION',
      'CONFIRMED',
      'PAYMENT_CONFIRMED',
      'PROCESSING',
      'SHIPPED',
      'DELIVERED',
      'DELIVERED_WITH_ISSUES',
      'REJECTED',
      'CANCELLED',
      'MODIFICATION_PENDING',
      'RETURNED'   // ✅ حالة جديدة للإرجاع
    ],
    default: 'PENDING_MANAGEMENT_CONFIRMATION',
  },
  modifications: [modificationSchema],
  returns: [{                     
    items: [{
      productModel: String,
      quantity: Number,
    }],
    returnedAt: Date,
    returnedBy: String,
  }],
  paymentConfirmedAt: Date,
  anomalyFlag: { type: String, default: 'NORMAL' },
  aiAnalysisMessage: String,
  rejectionReason: String,
  defectReport: {
    hasDefects: { type: Boolean, default: false },
    description: String,
    images: [String],
    reportedAt: Date,
    reportedBy: String,
  },
  pdfUrl: { type: String },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Order', orderSchema);