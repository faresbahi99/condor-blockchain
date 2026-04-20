const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Order = require('../models/Order');
const RegistrationRequest = require('../models/RegistrationRequest');
const bcrypt = require('bcryptjs');
const { sendCredentials } = require('../services/emailService');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const aiFeatures = require('../../ai/aiFeatures');
const { addBlockchainRecord } = require('../services/blockchain');

// =============== DISTRIBUTORS CRUD ===============

router.post('/distributors', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, phone, companyName } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already exists' });

    const distributorId = `DIST-${Date.now()}`;
    const password = Math.random().toString(36).slice(-8);
    const hashed = await bcrypt.hash(password, 10);

    const user = new User({
      name, email, phone, password: hashed, role: 'DISTRIBUTOR', distributorId, companyName,
      isActive: true, isVerified: true,
    });
    await user.save();

    await sendCredentials(email, name, email, password, 'Distributor');
    res.status(201).json({ message: 'Distributor created', distributorId, email, password });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/distributors', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const distributors = await User.find({ role: 'DISTRIBUTOR' }).select('-password');
    res.json(distributors);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/distributors/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, phone, companyName, isActive } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { name, email, phone, companyName, isActive }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ error: 'Distributor not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/distributors/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const distributor = await User.findById(req.params.id);
    if (!distributor) return res.status(404).json({ error: 'Distributor not found' });
    await User.deleteMany({ assignedDistributorId: distributor.distributorId, role: 'POS' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Distributor and associated POS deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== POS CRUD ===============

router.post('/pos', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, contactPhone, distributorId, location } = req.body;
    const distributor = await User.findOne({ distributorId, role: 'DISTRIBUTOR' });
    if (!distributor) return res.status(404).json({ error: 'Distributor not found' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already exists' });

    const posId = `POS-${Date.now()}`;
    const username = `pos_${posId.toLowerCase()}`;
    const password = Math.random().toString(36).slice(-8);
    const hashed = await bcrypt.hash(password, 10);

    const posUser = new User({
      name, email, phone: contactPhone, location, password: hashed, role: 'POS', posId,
      assignedDistributorId: distributorId, isActive: true, isVerified: true,
    });
    await posUser.save();
    await addBlockchainRecord('POS_CREATED', posUser._id.toString(), {
      posId: posUser.posId,
      name: posUser.name,
      distributorId,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`distributor_${distributorId}`).emit('new_pos_created', {
        posId,
        name,
        location,
        phone: contactPhone,
        email
      });
      console.log(`📡 Sent new_pos_created to distributor_${distributorId}`);
    }

    await sendCredentials(email, name, username, password, 'POS');
    res.status(201).json({ message: 'POS created', posId, email, password });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/pos', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const posUsers = await User.find({ role: 'POS' }).select('-password');
    res.json(posUsers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/pos/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, phone, contactPhone, location, isActive, assignedDistributorId } = req.body;
    const phoneValue = phone || contactPhone;
    const updateData = {
      name,
      email,
      phone: phoneValue,
      location: location || '',
      isActive,
      assignedDistributorId
    };
    const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-password');
    if (!user) return res.status(404).json({ error: 'POS not found' });

    const io = req.app.get('io');
    if (io && user.assignedDistributorId) {
      io.to(`distributor_${user.assignedDistributorId}`).emit('pos_updated', {
        posId: user.posId,
        name: user.name,
        location: user.location,
        phone: user.phone,
        email: user.email
      });
      console.log(`📡 Sent pos_updated to distributor_${user.assignedDistributorId}`);
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/pos/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const pos = await User.findById(req.params.id);
    if (!pos) return res.status(404).json({ error: 'POS not found' });
    const distributorId = pos.assignedDistributorId;
    await User.findByIdAndDelete(req.params.id);

    const io = req.app.get('io');
    if (io && distributorId) {
      io.to(`distributor_${distributorId}`).emit('pos_deleted', {
        posId: pos.posId,
        name: pos.name
      });
      console.log(`📡 Sent pos_deleted to distributor_${distributorId}`);
    }
    res.json({ message: 'POS deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== FACTORIES CRUD ===============

router.post('/factories', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, password, factoryLine, phone } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already exists' });
    const hashedPassword = password ? await bcrypt.hash(password, 10) : await bcrypt.hash(Math.random().toString(36).slice(-8), 10);
    const user = new User({
      name, email, password: hashedPassword, role: 'FACTORY', factoryLine, phone,
      isActive: true, isVerified: true
    });
    await user.save();
    if (!password) {
      await sendCredentials(email, name, email, 'Factory user created', 'Factory');
    }
    res.status(201).json({ message: 'Factory user created', email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/factories', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const factories = await User.find({ role: 'FACTORY' }).select('-password');
    res.json(factories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/factories/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { name, email, phone, factoryLine, isActive } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { name, email, phone, factoryLine, isActive }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ error: 'Factory not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/factories/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Factory user deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== REGISTRATION REQUESTS MANAGEMENT ===============

router.get('/admin/registration-requests', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const requests = await RegistrationRequest.find({ status: 'PENDING' }).sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/admin/registration-requests/:id/approve', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const request = await RegistrationRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'PENDING') return res.status(400).json({ error: 'Already processed' });

    const password = Math.random().toString(36).slice(-8);
    const hashed = await bcrypt.hash(password, 10);

    if (request.role === 'DISTRIBUTOR') {
      const distributorId = `DIST-${Date.now()}`;
      const user = new User({
        name: request.name, email: request.email, password: hashed, role: 'DISTRIBUTOR',
        distributorId, companyName: request.companyName, phone: request.phone,
        isActive: true, isVerified: true
      });
      await user.save();
      await sendCredentials(request.email, request.name, request.email, password, 'Distributor');
    } else if (request.role === 'POS') {
      const posId = `POS-${Date.now()}`;
      const user = new User({
        name: request.name, email: request.email, password: hashed, role: 'POS',
        posId, assignedDistributorId: null, location: request.location, phone: request.phone,
        isActive: true, isVerified: true
      });
      await user.save();
      await sendCredentials(request.email, request.name, request.email, password, 'POS');
    }

    request.status = 'APPROVED';
    await request.save();

    res.json({ success: true, email: request.email, password });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/admin/registration-requests/:id/reject', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { reason } = req.body;
    const request = await RegistrationRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    request.status = 'REJECTED';
    request.rejectionReason = reason || 'No reason provided';
    request.rejectionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await request.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== STATS ===============
router.get('/distributor/:distributorId/stats', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { distributorId } = req.params;
    const orders = await Order.find({ distributorId, status: 'DELIVERED' });
    const totalSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const posCount = await User.countDocuments({ role: 'POS', assignedDistributorId: distributorId });
    res.json({ totalSales, posCount, orderCount: orders.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =============== جلب المستخدم الحالي ===============
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== تحديث الملف الشخصي (الاسم والهاتف) ===============
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { name, phone } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    
    await user.save();
    
    // إرجاع جميع بيانات المستخدم المحدثة
    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        distributorId: user.distributorId,
        posId: user.posId,
        assignedDistributorId: user.assignedDistributorId,
        companyName: user.companyName,
        location: user.location,
        factoryLine: user.factoryLine
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== تغيير كلمة المرور ===============
router.put('/change-password', authenticateToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Current password is incorrect' });
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== جلب جميع المستخدمين (للمدير فقط) ===============
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== جلب نقاط البيع الخاصة بالموزع ===============
router.get('/my-pos', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const distributorId = req.user.distributorId;
    const posUsers = await User.find({ role: 'POS', assignedDistributorId: distributorId }).select('-password');
    res.json(posUsers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/distributor-scores', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const distributors = await User.find({ role: 'DISTRIBUTOR', isActive: true });
    const scores = [];
    for (const dist of distributors) {
      const scoreData = await aiFeatures.calculateDistributorScore(dist.distributorId);
      scores.push({
        ...scoreData,
        name: dist.name,
        email: dist.email,
        phone: dist.phone,
        companyName: dist.companyName
      });
    }
    res.json(scores);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;