const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const RegistrationRequest = require('../models/RegistrationRequest');
const { sendPasswordResetEmail } = require('../services/emailService');

// =============== التحقق من حالة طلب المستخدم ===============
router.post('/check-request-status', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });
    const request = await RegistrationRequest.findOne({ email }).sort({ createdAt: -1 });
    if (!request) return res.json({ exists: false, status: null });
    res.json({
      exists: true,
      status: request.status,
      rejectionReason: request.rejectionReason || null,
      createdAt: request.createdAt
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== طلب حساب جديد ===============
router.post('/request-account', async (req, res) => {
  try {
    const { name, email, role, phone, companyName, location } = req.body;
    const existingRequest = await RegistrationRequest.findOne({ email, status: { $in: ['PENDING', 'APPROVED'] } });
    if (existingRequest) {
      if (existingRequest.status === 'PENDING') {
        return res.status(400).json({ error: 'You already have a pending request. Please wait for approval.' });
      }
      if (existingRequest.status === 'APPROVED') {
        return res.status(400).json({ error: 'Your account is already approved. Please login.' });
      }
    }
    await RegistrationRequest.deleteMany({ email, status: 'REJECTED' });

    const request = new RegistrationRequest({ name, email, role, phone, companyName, location });
    await request.save();

    const io = req.app.get('io');
    if (io) {
      io.to('management').emit('new_registration_request', { requestId: request._id, name, email, role });
      console.log(`📡 WebSocket: New registration request from ${email}`);
    }

    res.json({ success: true, message: 'Request submitted. You will be notified once approved.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =============== تسجيل الدخول ===============
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      const pendingRequest = await RegistrationRequest.findOne({ email, status: 'PENDING' });
      if (pendingRequest) {
        return res.status(403).json({ error: 'PENDING_APPROVAL', message: 'Your account request is pending approval.' });
      }
      const rejectedRequest = await RegistrationRequest.findOne({ email, status: 'REJECTED' });
      if (rejectedRequest) {
        return res.status(403).json({ error: 'REJECTED', message: `Your request was rejected: ${rejectedRequest.rejectionReason || 'No reason provided'}` });
      }
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET || 'your-secret-key', { expiresIn: '7d' });
    res.json({
      token,
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        distributorId: user.distributorId,
        companyName: user.companyName,
        posId: user.posId,
        assignedDistributorId: user.assignedDistributorId,
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== نسيان كلمة المرور ===============
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    
    console.log(`📧 Password reset requested for: ${email}`);
    
    const user = await User.findOne({ email });
    if (!user) {
      console.log(`❌ User not found: ${email}`);
      return res.status(404).json({ error: 'Email not found in our database.' });
    }
    
    console.log(`✅ User found: ${user.name} (${user.role})`);
    
    // إنشاء التوكن
    const resetToken = crypto.randomBytes(32).toString('hex');
    console.log(`🔑 Generated token: ${resetToken}`);
    
    // حفظ التوكن في قاعدة البيانات
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // ساعة واحدة
    await user.save();
    
    console.log(`💾 Token saved to database for user: ${user.email}`);
    
    // إنشاء رابط إعادة التعيين
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
    console.log(`🔗 Reset URL: ${resetUrl}`);
    
    // إرسال الإيميل
    console.log(`📧 Attempting to send email to: ${email}`);
    await sendPasswordResetEmail(email, resetUrl);
    
    console.log(`✅ Password reset process completed for: ${email}`);
    res.json({ success: true, message: 'Password reset link sent to your email.' });
    
  } catch (error) {
    console.error('❌ Forgot password error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message });
  }
});

// =============== إعادة تعيين كلمة المرور ===============
router.post('/reset-password/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;
    
    console.log(`🔐 Reset password attempt with token: ${token.substring(0, 20)}...`);
    
    // البحث عن المستخدم باستخدام التوكن
    const user = await User.findOne({ 
      resetPasswordToken: token, 
      resetPasswordExpires: { $gt: Date.now() } 
    });
    
    if (!user) {
      console.log(`❌ Invalid or expired token`);
      return res.status(400).json({ error: 'Invalid or expired token.' });
    }
    
    console.log(`✅ User found: ${user.email}`);
    
    // تشفير كلمة المرور الجديدة
    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    
    console.log(`✅ Password reset successfully for: ${user.email}`);
    res.json({ success: true, message: 'Password reset successfully.' });
    
  } catch (error) {
    console.error('❌ Reset password error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;