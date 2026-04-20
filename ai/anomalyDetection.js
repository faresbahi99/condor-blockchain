// ai/anomalyDetection.js
// معدل ليتوافق مع سير العمل: الإدارة ← موزع ← نقاط بيع (بدون Batch)

const Order = require('../api/models/Order');
const Complaint = require('../api/models/Complaint');
const ProductUnit = require('../api/models/ProductUnit');

/**
 * تحليل شذوذ الطلبية (بناءً على المبلغ الإجمالي للموزع)
 */
async function analyzeOrderAnomaly(distributorId, totalAmount) {
  try {
    const previousOrders = await Order.find({
      distributorId: distributorId,
      status: { $in: ['DELIVERED', 'PAYMENT_CONFIRMED', 'PROCESSING', 'SHIPPED'] }
    }).sort({ createdAt: -1 }).limit(10).select('totalAmount');
    
    const historicalAmounts = previousOrders.map(o => o.totalAmount);
    
    if (historicalAmounts.length < 3) {
      if (historicalAmounts.length >= 1) {
        const lastAmount = historicalAmounts[0];
        const ratio = totalAmount / lastAmount;
        if (ratio < 0.1) {
          return { zScore: 0, flag: 'SUSPICIOUS', message: `⚠️ مبلغ الطلب (${totalAmount}) أقل من 10% من آخر طلب (${lastAmount}).` };
        } else if (ratio > 2) {
          return { zScore: 0, flag: 'SUSPICIOUS', message: `⚠️ مبلغ الطلب (${totalAmount}) أكثر من ضعف آخر طلب (${lastAmount}).` };
        } else {
          return { zScore: 0, flag: 'NORMAL', message: 'ℹ️ بيانات تاريخية غير كافية (أقل من 3 طلبات).' };
        }
      }
      return { zScore: 0, flag: 'NORMAL', message: 'ℹ️ أول طلب للموزع.' };
    }
    
    const mean = historicalAmounts.reduce((sum, a) => sum + a, 0) / historicalAmounts.length;
    const variance = historicalAmounts.reduce((sum, a) => sum + Math.pow(a - mean, 2), 0) / historicalAmounts.length;
    const stdDev = Math.sqrt(variance);
    let zScore = 0, flag = 'NORMAL', message = '';
    
    if (stdDev > 0) {
      zScore = Math.abs((totalAmount - mean) / stdDev);
      if (zScore > 3) {
        flag = 'DANGER';
        message = `🔴 خطر كبير! مبلغ الطلب (${totalAmount}) يختلف بشكل غير طبيعي عن المتوسط (${Math.round(mean)}). Z-Score = ${zScore.toFixed(2)}`;
      } else if (zScore > 2) {
        flag = 'SUSPICIOUS';
        message = `⚠️ مشبوه! مبلغ الطلب (${totalAmount}) يختلف عن المعتاد. المتوسط: ${Math.round(mean)}. Z-Score = ${zScore.toFixed(2)}`;
      } else {
        message = `✅ طبيعي. Z-Score = ${zScore.toFixed(2)}`;
      }
    } else {
      message = `✅ جميع الطلبات السابقة متطابقة. المبلغ الحالي ضمن المعدل الطبيعي.`;
    }
    
    return { zScore, flag, message };
  } catch (error) {
    console.error('Order anomaly detection error:', error);
    return { zScore: 0, flag: 'NORMAL', message: '⚠️ فشل تحليل الذكاء الاصطناعي' };
  }
}

/**
 * تحليل أنماط الشكاوى لاكتشاف المنتجات الخطيرة
 */
async function analyzeComplaintPatterns(productModel) {
  try {
    const complaints = await Complaint.find({ productModel, status: { $ne: 'RESOLVED' } });
    const totalComplaints = complaints.length;
    if (totalComplaints < 2) {
      return { isAnomaly: false, severity: 'LOW', recommendedAction: 'مراقبة', score: 0 };
    }
    
    const recentCount = complaints.filter(c => c.createdAt > new Date(Date.now() - 7*24*60*60*1000)).length;
    const criticalCount = complaints.filter(c => c.severity === 'CRITICAL').length;
    
    if (recentCount >= 3 || criticalCount >= 2) {
      return { isAnomaly: true, severity: 'CRITICAL', recommendedAction: 'سحب فوري', score: 0.9 };
    } else if (recentCount >= 2 || criticalCount >= 1) {
      return { isAnomaly: true, severity: 'HIGH', recommendedAction: 'مراجعة عاجلة', score: 0.7 };
    } else if (recentCount >= 1) {
      return { isAnomaly: false, severity: 'MEDIUM', recommendedAction: 'مراقبة مكثفة', score: 0.4 };
    }
    return { isAnomaly: false, severity: 'LOW', recommendedAction: 'مراقبة', score: 0.2 };
  } catch (error) {
    console.error('Complaint pattern analysis error:', error);
    return { isAnomaly: false, severity: 'MEDIUM', recommendedAction: 'مراقبة', score: 0 };
  }
}

/**
 * تحليل شذوذ المخزون (تنبيه عند نقص حاد)
 */
async function analyzeInventoryAnomaly(productModel, currentStock) {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentOrders = await Order.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.productModel': productModel, createdAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, totalQuantity: { $sum: '$items.quantity' } } }
    ]);
    const monthlyDemand = recentOrders[0]?.totalQuantity || 0;
    const avgDailyDemand = monthlyDemand / 30;
    
    if (avgDailyDemand === 0) {
      return { isAnomaly: false, message: 'لا توجد طلبات حديثة لهذا المنتج.', severity: 'LOW' };
    }
    
    const daysToStockOut = Math.floor(currentStock / avgDailyDemand);
    
    if (daysToStockOut < 3 && currentStock > 0) {
      return { isAnomaly: true, message: `⚠️ خطر نفاد المخزون خلال ${daysToStockOut} أيام!`, severity: 'CRITICAL' };
    } else if (daysToStockOut < 7) {
      return { isAnomaly: true, message: `⚠️ المخزون منخفض، سينفد خلال ${daysToStockOut} أيام.`, severity: 'HIGH' };
    } else if (daysToStockOut < 14) {
      return { isAnomaly: false, message: `المخزون جيد، يكفي لحوالي ${daysToStockOut} يوماً.`, severity: 'MEDIUM' };
    } else {
      return { isAnomaly: false, message: `المخزون ممتاز.`, severity: 'LOW' };
    }
  } catch (error) {
    console.error('Inventory anomaly analysis error:', error);
    return { isAnomaly: false, message: 'فشل تحليل المخزون', severity: 'MEDIUM' };
  }
}

/**
 * حساب درجة نشاط الموزع
 */
async function calculateDistributorActivityScore(distributorId) {
  try {
    const orders = await Order.find({ distributorId });
    const totalOrders = orders.length;
    const totalAmount = orders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const completedOrders = orders.filter(o => o.status === 'DELIVERED').length;
    
    let score = 50;
    if (totalOrders > 10) score += 20;
    else if (totalOrders > 5) score += 10;
    if (totalAmount > 1000000) score += 15;
    else if (totalAmount > 500000) score += 8;
    if (completedOrders / totalOrders > 0.8) score += 15;
    
    let level = 'منخفض';
    if (score >= 80) level = 'عالٍ جداً';
    else if (score >= 60) level = 'عالٍ';
    else if (score >= 40) level = 'متوسط';
    else level = 'منخفض';
    
    return { score: Math.min(100, score), level };
  } catch (error) {
    console.error('Distributor activity score error:', error);
    return { score: 50, level: 'متوسط' };
  }
}

module.exports = {
  analyzeOrderAnomaly,
  analyzeComplaintPatterns,
  analyzeInventoryAnomaly,
  calculateDistributorActivityScore
};