const mongoose = require('mongoose');

const registrationRequestSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['DISTRIBUTOR', 'POS'], required: true },
  phone: { type: String, default: '' },
  companyName: { type: String, default: '' },
  location: { type: String, default: '' },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
  adminNotes: { type: String, default: '' },
  rejectionReason: { type: String, default: '' },
  rejectionExpiresAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// فهرس لحذف الطلبات المرفوضة تلقائياً بعد 7 أيام
registrationRequestSchema.index({ rejectionExpiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('RegistrationRequest', registrationRequestSchema);