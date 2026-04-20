// api/models/Stats.js
const mongoose = require('mongoose');

const statsSchema = new mongoose.Schema({
  type: { type: String, enum: ['FACTORY', 'DISTRIBUTOR'], required: true },
  targetId: { type: String, required: true }, // distributorId أو factoryLine
  date: { type: String, required: true }, // YYYY-MM-DD
  shippedCount: { type: Number, default: 0 },
  confirmedCount: { type: Number, default: 0 },
  processingCount: { type: Number, default: 0 },
  deliveredCount: { type: Number, default: 0 },
});

// ضمان تفرد السجل لكل يوم ونوع
statsSchema.index({ type: 1, targetId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Stats', statsSchema);