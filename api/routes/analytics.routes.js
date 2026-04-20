const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const ProductUnit = require('../models/ProductUnit');
const Complaint = require('../models/Complaint');
const PointOfSale = require('../models/PointOfSale');
const Stats = require('../models/Stats');
const User = require('../models/User');
const RegistrationRequest = require('../models/RegistrationRequest');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const aiFeatures = require('../../ai/aiFeatures');

// MANAGEMENT stats (محسّن ليشمل جميع الحالات وإحصائيات المستخدمين)
router.get('/management/stats', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const statusCounts = await Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const countsMap = {};
    statusCounts.forEach(s => { countsMap[s._id] = s.count; });
    const totalOrders = await Order.countDocuments();
    const pendingManagement = countsMap['PENDING_MANAGEMENT_CONFIRMATION'] || 0;
    const pendingDistributor = countsMap['PENDING_DISTRIBUTOR_CONFIRMATION'] || 0;
    const confirmed = countsMap['CONFIRMED'] || 0;
    const paymentConfirmed = countsMap['PAYMENT_CONFIRMED'] || 0;
    const processing = countsMap['PROCESSING'] || 0;
    const shipped = countsMap['SHIPPED'] || 0;
    const delivered = countsMap['DELIVERED'] || 0;
    const deliveredWithIssues = countsMap['DELIVERED_WITH_ISSUES'] || 0;
    const rejected = countsMap['REJECTED'] || 0;
    const modificationPending = countsMap['MODIFICATION_PENDING'] || 0;
    const returned = countsMap['RETURNED'] || 0;
    const cancelled = countsMap['CANCELLED'] || 0;
    const totalInventory = await ProductUnit.countDocuments({ status: 'IN_STOCK' });
    const lowStockProducts = await ProductUnit.aggregate([
      { $match: { status: 'IN_STOCK' } },
      { $group: { _id: '$productModel', count: { $sum: 1 } } },
      { $match: { count: { $lt: 10 } } }
    ]);
    const complaints = await Complaint.countDocuments();
    const pendingComplaints = await Complaint.countDocuments({ status: 'PENDING' });
    const ordersPerMonth = await Order.aggregate([
      { $group: { _id: { $month: '$createdAt' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);
    const totalRevenueResult = await Order.aggregate([
      { $match: { status: { $in: ['PAYMENT_CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'DELIVERED_WITH_ISSUES'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = totalRevenueResult[0]?.total || 0;
    const distributorsCount = await User.countDocuments({ role: 'DISTRIBUTOR', isActive: true });
    const posCount = await User.countDocuments({ role: 'POS', isActive: true });
    const factoriesCount = await User.countDocuments({ role: 'FACTORY', isActive: true });
    const managementCount = await User.countDocuments({ role: 'MANAGEMENT', isActive: true });
    let pendingRequests = 0;
    try { pendingRequests = await RegistrationRequest.countDocuments({ status: 'PENDING' }); } catch (err) {}
    res.json({
      totalOrders, pendingManagement, pendingDistributor, confirmed, paymentConfirmed, processing, shipped,
      delivered, deliveredWithIssues, rejected, modificationPending, returned, cancelled, totalInventory,
      lowStockCount: lowStockProducts.length, complaints, pendingComplaints, ordersPerMonth, totalRevenue,
      distributorsCount, posCount, factoriesCount, managementCount, pendingRequests,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// إحصائيات الفواتير والمبيعات
router.get('/invoice-stats', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const monthlySales = await Order.aggregate([
      { $match: { status: { $in: ['DELIVERED', 'DELIVERED_WITH_ISSUES'] } } },
      { $group: { _id: { $month: '$createdAt' }, total: { $sum: '$totalAmount' } } },
      { $sort: { _id: 1 } }
    ]);
    const topProductsFromUnits = await ProductUnit.aggregate([
      { $match: { status: 'SOLD' } },
      { $group: { _id: '$productModel', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);
    const products = await Product.find({ productModel: { $in: topProductsFromUnits.map(p => p._id) } });
    const productNames = {};
    products.forEach(p => { productNames[p.productModel] = p.name; });
    const topProducts = topProductsFromUnits.map(p => ({
      productModel: p._id,
      name: productNames[p._id] || p._id,
      count: p.count
    }));
    res.json({ monthlySales, topProducts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DISTRIBUTOR stats
router.get('/distributor/stats', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const distributorId = req.user.distributorId;
    const orders = await Order.find({ distributorId });
    const totalOrders = orders.length;
    const pendingConfirmation = orders.filter(o => o.status === 'PENDING_DISTRIBUTOR_CONFIRMATION').length;
    const shipped = orders.filter(o => o.status === 'SHIPPED').length;
    const delivered = orders.filter(o => o.status === 'DELIVERED' || o.status === 'DELIVERED_WITH_ISSUES').length;
    const posCount = await PointOfSale.countDocuments({ distributorId });
    res.json({ totalOrders, pendingConfirmation, shipped, delivered, posCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// FACTORY stats
router.get('/factory/stats', authenticateToken, authorizeRoles(['FACTORY']), async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const factoryLine = req.user.factoryLine || 'LINE-A';
    const todayStats = await Stats.findOne({ type: 'FACTORY', targetId: factoryLine, date: today });
    const processing = await Order.countDocuments({ status: 'PROCESSING' });
    const confirmed = await Order.countDocuments({ status: 'PAYMENT_CONFIRMED' });
    const shippedToday = todayStats?.shippedCount || 0;
    res.json({ processing, confirmed, shippedToday });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// جلب رؤى الذكاء الاصطناعي (للإدارة)
router.get('/ai-insights', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const suspiciousOrders = await Order.find({
      anomalyFlag: { $in: ['SUSPICIOUS', 'DANGER'] }
    }).sort({ createdAt: -1 }).limit(10).select('orderNumber distributorId totalAmount anomalyFlag aiAnalysisMessage createdAt');
    const pendingComplaints = await Complaint.find({ status: 'PENDING' }).sort({ severity: -1, createdAt: -1 }).limit(10).populate('orderId');
    const criticalComplaints = pendingComplaints.map(complaint => ({
      _id: complaint._id,
      productModel: complaint.productModel,
      description: complaint.description,
      severity: complaint.severity || 'MEDIUM',
      status: complaint.status,
      createdAt: complaint.createdAt,
      orderId: complaint.orderId
    }));
    const lowStockProducts = await ProductUnit.aggregate([
      { $match: { status: 'IN_STOCK' } },
      { $group: { _id: '$productModel', count: { $sum: 1 } } },
      { $match: { count: { $lt: 10 } } }
    ]);
    const productModels = lowStockProducts.map(p => p._id);
    const products = await Product.find({ productModel: { $in: productModels } });
    const inventoryAnomalies = [];
    for (const prod of products) {
      const stockCount = lowStockProducts.find(p => p._id === prod.productModel)?.count || 0;
      if (stockCount < 5) {
        inventoryAnomalies.push({ productModel: prod.productModel, name: prod.name, currentStock: stockCount, severity: 'CRITICAL', message: `⚠️ مخزون حرج: ${stockCount} وحدة فقط متبقية.` });
      } else if (stockCount < 10) {
        inventoryAnomalies.push({ productModel: prod.productModel, name: prod.name, currentStock: stockCount, severity: 'HIGH', message: `⚠️ مخزون منخفض: ${stockCount} وحدة متبقية.` });
      }
    }
    res.json({ suspiciousOrders, criticalComplaints, inventoryAnomalies });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// توقع الطلب
router.get('/forecast/:productModel', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { productModel } = req.params;
    const forecast = await aiFeatures.forecastDemand(productModel);
    res.json(forecast);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تحليل أداء المنتج
router.get('/product-performance/:productModel', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { productModel } = req.params;
    const performance = await aiFeatures.analyzeProductPerformance(productModel);
    res.json(performance);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تحليل أداء جميع المنتجات
router.get('/all-products-performance', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const products = await Product.find();
    const results = [];
    for (const prod of products) {
      const perf = await aiFeatures.analyzeProductPerformance(prod.productModel);
      results.push(perf);
    }
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// كشف شذوذ وقت التسليم
router.get('/delivery-anomalies', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const recentDeliveredOrders = await Order.find({
      status: { $in: ['DELIVERED', 'DELIVERED_WITH_ISSUES'] },
      createdAt: { $gte: new Date(Date.now() - 30*24*60*60*1000) }
    }).limit(20);
    const anomalies = [];
    for (const order of recentDeliveredOrders) {
      const anomaly = await aiFeatures.detectDeliveryAnomaly(order._id);
      if (anomaly.isAnomaly) anomalies.push(anomaly);
    }
    res.json(anomalies);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تحليل المشاعر للشكاوى المعلقة
router.get('/complaint-sentiment', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const complaints = await Complaint.find({ status: 'PENDING' }).populate('orderId');
    const sentiments = complaints.map(c => ({
      _id: c._id,
      description: c.description,
      sentiment: aiFeatures.sentimentAnalysis(c.description || ''),
      orderNumber: c.orderId?.orderNumber
    }));
    res.json(sentiments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// اقتراح سعر ديناميكي
router.get('/suggest-price/:productModel', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { productModel } = req.params;
    const suggestion = await aiFeatures.suggestDynamicPrice(productModel);
    res.json(suggestion);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;