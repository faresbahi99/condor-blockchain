// ai/aiFeatures.js
const Order = require('../api/models/Order');
const Complaint = require('../api/models/Complaint');
const Product = require('../api/models/Product');
const ProductUnit = require('../api/models/ProductUnit');
const User = require('../api/models/User');

async function forecastDemand(productModel, months = 3) {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    const orders = await Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.productModel': productModel, createdAt: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: { $month: '$createdAt' }, totalQuantity: { $sum: '$items.quantity' } } },
      { $sort: { '_id': 1 } }
    ]);
    const quantities = orders.map(o => o.totalQuantity);
    if (quantities.length < 2) return { forecast: 0, confidence: 'low' };
    const window = Math.min(3, quantities.length);
    const recent = quantities.slice(-window);
    const avg = recent.reduce((a,b) => a+b, 0) / window;
    const confidence = quantities.length >= 6 ? 'high' : (quantities.length >= 3 ? 'medium' : 'low');
    return { forecast: Math.round(avg), confidence };
  } catch (error) {
    return { forecast: 0, confidence: 'low', error: error.message };
  }
}

async function analyzeProductPerformance(productModel) {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const salesLast30d = await Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.productModel': productModel, createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, total: { $sum: '$items.quantity' } } }
    ]);
    const quantitySold = salesLast30d[0]?.total || 0;
    const stockCount = await ProductUnit.countDocuments({ productModel, status: 'IN_STOCK' });
    let classification = 'normal';
    if (quantitySold > 50 && stockCount < 20) classification = 'hot';
    else if (quantitySold < 5 && stockCount > 50) classification = 'slow';
    else if (quantitySold === 0 && stockCount > 10) classification = 'dead';
    const recommendation = {
      hot: '⏫ زيادة المخزون، زيادة التسويق',
      slow: '🔻 خفض السعر، وقف الشراء مؤقتاً',
      dead: '🔄 سحب المنتج أو إيقافه',
      normal: '✅ استمرار الوضع الحالي'
    };
    return {
      productModel,
      quantitySoldLast30Days: quantitySold,
      currentStock: stockCount,
      classification,
      recommendation: recommendation[classification]
    };
  } catch (error) {
    return { productModel, error: error.message };
  }
}

async function detectDeliveryAnomaly(orderId) {
  try {
    const order = await Order.findById(orderId);
    if (!order) throw new Error('Order not found');
    if (!['DELIVERED', 'DELIVERED_WITH_ISSUES'].includes(order.status)) {
      return { isAnomaly: false, reason: 'Order not delivered yet' };
    }
    const distributorOrders = await Order.find({
      distributorId: order.distributorId,
      status: { $in: ['DELIVERED', 'DELIVERED_WITH_ISSUES'] }
    }).select('createdAt paymentConfirmedAt');
    let totalDeliveryTime = 0, count = 0;
    for (const o of distributorOrders) {
      if (o.paymentConfirmedAt && o.createdAt) {
        totalDeliveryTime += (o.createdAt - o.paymentConfirmedAt) / (1000 * 60 * 60 * 24);
        count++;
      }
    }
    const avgDeliveryDays = count > 0 ? totalDeliveryTime / count : 5;
    const currentDeliveryTime = (order.createdAt - order.paymentConfirmedAt) / (1000 * 60 * 60 * 24);
    const threshold = avgDeliveryDays * 2;
    const isAnomaly = currentDeliveryTime > threshold;
    return {
      isAnomaly,
      orderId: order._id,
      orderNumber: order.orderNumber,
      currentDeliveryDays: currentDeliveryTime.toFixed(1),
      avgDeliveryDays: avgDeliveryDays.toFixed(1),
      threshold: threshold.toFixed(1),
      reason: isAnomaly ? `تسليم متأخر: ${currentDeliveryTime.toFixed(1)} يوم (المتوسط ${avgDeliveryDays.toFixed(1)})` : null
    };
  } catch (error) {
    return { isAnomaly: false, error: error.message };
  }
}

function sentimentAnalysis(text) {
  const positiveWords = ['جيد', 'ممتاز', 'رائع', 'شكراً', 'ممتازة', 'جيدة', 'سعيد', 'مرضية'];
  const negativeWords = ['سيء', 'رديء', 'مضروب', 'معيب', 'تالف', 'خطأ', 'مشكلة', 'كسر', 'عيب', 'غالي', 'متأخر', 'سيئة', 'رديئة', 'مضروبة', 'معيبة', 'تالفة', 'مشاكل', 'أخطاء'];
  const lowerText = text.toLowerCase();
  let positiveScore = 0, negativeScore = 0;
  positiveWords.forEach(word => { if (lowerText.includes(word)) positiveScore++; });
  negativeWords.forEach(word => { if (lowerText.includes(word)) negativeScore++; });
  const total = positiveScore + negativeScore;
  if (total === 0) return { sentiment: 'neutral', score: 0 };
  const net = (positiveScore - negativeScore) / total;
  if (net > 0.2) return { sentiment: 'positive', score: net };
  if (net < -0.2) return { sentiment: 'negative', score: net };
  return { sentiment: 'neutral', score: net };
}

async function calculateDistributorScore(distributorId) {
  try {
    const orders = await Order.find({ distributorId });
    const totalOrders = orders.length;
    const rejectedOrders = orders.filter(o => o.status === 'REJECTED').length;
    const complaints = await Complaint.countDocuments({ distributorId });
    const deliveredOrders = orders.filter(o => o.status === 'DELIVERED' || o.status === 'DELIVERED_WITH_ISSUES').length;
    let score = 70;
    if (totalOrders > 0) score -= (rejectedOrders / totalOrders) * 30;
    score -= Math.min(20, complaints * 2);
    if (totalOrders > 0) score += (deliveredOrders / totalOrders) * 10;
    const totalAmount = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    if (totalAmount > 1000000) score += 10;
    else if (totalAmount > 500000) score += 5;
    score = Math.min(100, Math.max(0, Math.round(score)));
    let level = 'منخفض';
    if (score >= 80) level = 'ممتاز';
    else if (score >= 60) level = 'جيد';
    else if (score >= 40) level = 'متوسط';
    return { distributorId, score, level, totalOrders, rejectedOrders, complaints };
  } catch (error) {
    return { distributorId, score: 50, level: 'متوسط', error: error.message };
  }
}

async function suggestDynamicPrice(productModel) {
  try {
    const product = await Product.findOne({ productModel });
    if (!product) throw new Error('Product not found');
    const currentPrice = product.price;
    const stock = await ProductUnit.countDocuments({ productModel, status: 'IN_STOCK' });
    const salesLast30d = await Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.productModel': productModel, createdAt: { $gte: new Date(Date.now() - 30*24*60*60*1000) } } },
      { $group: { _id: null, total: { $sum: '$items.quantity' } } }
    ]);
    const demand = salesLast30d[0]?.total || 0;
    let suggestedPrice = currentPrice, reason = '';
    if (stock < 10 && demand > 50) {
      suggestedPrice = currentPrice * 1.15;
      reason = 'مخزون منخفض وطلب مرتفع → زيادة 15%';
    } else if (stock > 100 && demand < 10) {
      suggestedPrice = currentPrice * 0.9;
      reason = 'مخزون زائد وطلب منخفض → تخفيض 10%';
    } else if (stock < 5) {
      suggestedPrice = currentPrice * 1.2;
      reason = 'مخزون حرج → زيادة 20%';
    } else {
      reason = 'الأسعار مستقرة، لا حاجة للتغيير';
    }
    return {
      productModel,
      currentPrice,
      suggestedPrice: Math.round(suggestedPrice),
      stock,
      demandLast30Days: demand,
      reason,
      applySuggestion: suggestedPrice !== currentPrice
    };
  } catch (error) {
    return { productModel, error: error.message };
  }
}

module.exports = {
  forecastDemand,
  analyzeProductPerformance,
  detectDeliveryAnomaly,
  sentimentAnalysis,
  calculateDistributorScore,
  suggestDynamicPrice
};