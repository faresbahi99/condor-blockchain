const express = require('express');
const router = express.Router();
const Complaint = require('../models/Complaint');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const { analyzeComplaintPatterns } = require('../../ai/anomalyDetection');
const { addBlockchainRecord } = require('../services/blockchain');

// الإبلاغ عن عيب (بواسطة الموزع)
router.post('/report-defect', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const { orderId, description, images } = req.body;
    if (!orderId || !description) {
      return res.status(400).json({ error: 'Order ID and description are required' });
    }

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.distributorId !== req.user.distributorId) {
      return res.status(403).json({ error: 'Not your order' });
    }

    if (order.status !== 'DELIVERED_WITH_ISSUES') {
      order.status = 'DELIVERED_WITH_ISSUES';
      await order.save();
    }

    const productModel = order.items?.[0]?.productModel || 'Unknown';

    // ✅ تحليل أنماط الشكاوى لتحديد severity تلقائي
    const aiAnalysis = await analyzeComplaintPatterns(productModel);
    let severity = 'MEDIUM';
    if (aiAnalysis.severity === 'CRITICAL') severity = 'CRITICAL';
    else if (aiAnalysis.severity === 'HIGH') severity = 'HIGH';
    else if (aiAnalysis.severity === 'MEDIUM') severity = 'MEDIUM';
    else severity = 'LOW';

    const complaint = new Complaint({
      orderId: order._id,
      distributorId: order.distributorId,
      productModel,
      description,
      images: images || [],
      status: 'PENDING',
      severity: severity,  
    });
    await complaint.save();
    await addBlockchainRecord('COMPLAINT_FILED', complaint._id.toString(), {
      orderId: order._id,
      productModel: complaint.productModel,
      description: complaint.description.substring(0, 100),
    });

    let recallWarning = null;
    if (aiAnalysis.isAnomaly && aiAnalysis.severity === 'CRITICAL') {
      recallWarning = {
        action: aiAnalysis.recommendedAction,
        severity: aiAnalysis.severity,
        message: `تحذير: تم تسجيل ${await Complaint.countDocuments({ productModel, status: 'PENDING' })} شكوى معلقة لهذا المنتج. يوصى بـ ${aiAnalysis.recommendedAction}.`
      };
    }

    const io = req.app.get('io');
    if (io) {
      io.to('management').emit('defect_report_received', {
        complaintId: complaint._id,
        orderNumber: order.orderNumber,
        distributorId: order.distributorId,
        aiWarning: recallWarning
      });
    }

    res.status(201).json({ success: true, complaint, aiAnalysis, recallWarning });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// جلب جميع الشكاوى (للإدارة)
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const complaints = await Complaint.find().populate('orderId');
    res.json(complaints);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// حل شكوى (للإدارة)
router.put('/:id/resolve', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found' });
    if (complaint.status !== 'PENDING') {
      return res.status(400).json({ error: 'Complaint already resolved' });
    }

    complaint.status = 'RESOLVED';
    await complaint.save();

    const order = await Order.findById(complaint.orderId);
    if (order && order.status === 'DELIVERED_WITH_ISSUES') {
      order.status = 'DELIVERED';
      await order.save();
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`distributor_${order.distributorId}`).emit('defect_resolved', {
        orderNumber: order.orderNumber,
        complaintId: complaint._id,
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;