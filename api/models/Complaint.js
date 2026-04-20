// api/models/Complaint.js
const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
  },
  distributorId: {
    type: String,
    required: true,
  },
  productModel: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'RESOLVED', 'REJECTED'],
    default: 'PENDING',
  },
  resolution: {
    type: String,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Complaint', complaintSchema);