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
      hot: '⏫ Increase stock, increase marketing',
      slow: '🔻 Reduce price, pause purchasing',
      dead: '🔄 Withdraw or discontinue product',
      normal: '✅ Maintain current situation'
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
      reason: isAnomaly ? `Late delivery: ${currentDeliveryTime.toFixed(1)} days (Average ${avgDeliveryDays.toFixed(1)})` : null
    };
  } catch (error) {
    return { isAnomaly: false, error: error.message };
  }
}

function sentimentAnalysis(text) {
  const positiveWords = ['good', 'excellent', 'great', 'thanks', 'happy', 'satisfying', 'perfect', 'awesome'];
  const negativeWords = ['bad', 'poor', 'broken', 'defective', 'damaged', 'error', 'problem', 'flaw', 'expensive', 'late', 'issues', 'mistakes', 'terrible', 'awful'];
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
    let level = 'Low';
    if (score >= 80) level = 'Excellent';
    else if (score >= 60) level = 'Good';
    else if (score >= 40) level = 'Medium';
    return { distributorId, score, level, totalOrders, rejectedOrders, complaints };
  } catch (error) {
    return { distributorId, score: 50, level: 'Medium', error: error.message };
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
      reason = 'Low stock and high demand → 15% increase';
    } else if (stock > 100 && demand < 10) {
      suggestedPrice = currentPrice * 0.9;
      reason = 'Overstock and low demand → 10% decrease';
    } else if (stock < 5) {
      suggestedPrice = currentPrice * 1.2;
      reason = 'Critical stock → 20% increase';
    } else {
      reason = 'Prices are stable, no need to change';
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