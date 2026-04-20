const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  location: { type: String, default: '' }, // ✅ إضافة حقل الموقع (لنقاط البيع)
  avatar: { type: String, default: '👤' },
  role: {
    type: String,
    enum: ['MANAGEMENT', 'DISTRIBUTOR', 'FACTORY', 'POS'],
    required: true
  },
  distributorId: { type: String, sparse: true, unique: true, trim: true },
  companyName: { type: String, trim: true },
  posId: { type: String, sparse: true, unique: true, trim: true },
  assignedDistributorId: { type: String },
  factoryLine: { type: String, enum: ['LINE-A', 'LINE-B', 'LINE-C', null], default: null },
  isActive: { type: Boolean, default: true },
  isVerified: { type: Boolean, default: true },
  lastLogin: Date,
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);