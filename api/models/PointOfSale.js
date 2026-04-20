// api/models/PointOfSale.js
const mongoose = require('mongoose');

const pointOfSaleSchema = new mongoose.Schema({
  posId: {
    type: String,
    unique: true,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  distributorId: {
    type: String,
    required: true,
    ref: 'User',
  },
  location: String,
  contactPhone: String,
  email: String,
  credentials: {
    username: { type: String, unique: true },
    passwordHash: { type: String },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('PointOfSale', pointOfSaleSchema);