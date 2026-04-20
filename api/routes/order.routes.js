const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const Order = require('../models/Order');
const Product = require('../models/Product');
const ProductUnit = require('../models/ProductUnit');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const { analyzeOrderAnomaly } = require('../../ai/anomalyDetection');
const { addBlockchainRecord } = require('../services/blockchain');

function generateOrderNumber() {
  return 'ORD-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
}

async function reserveUnits(productModel, quantity, orderId, owner) {
  const units = await ProductUnit.find({ productModel, status: 'IN_STOCK', owner: 'MANAGEMENT' }).limit(quantity);
  if (units.length < quantity) throw new Error(`Not enough stock for ${productModel}`);
  const unitIds = [];
  for (const unit of units) {
    unit.status = 'RESERVED';
    unit.orderId = orderId;
    unit.owner = owner;
    await unit.save();
    unitIds.push(unit._id);
  }
  return unitIds;
}

async function confirmOwnership(orderId, newOwner) {
  const order = await Order.findById(orderId);
  if (!order) throw new Error('Order not found');
  for (const item of order.items) {
    await ProductUnit.updateMany(
      { _id: { $in: item.unitIds } },
      { status: 'SOLD', owner: newOwner }
    );
  }
}

async function transferToPos(distributorId, posId, items, orderId) {
  const transferredUnits = [];
  for (const item of items) {
    const units = await ProductUnit.find({
      productModel: item.productModel,
      status: 'SOLD',
      owner: distributorId
    }).limit(item.quantity);
    if (units.length < item.quantity) throw new Error(`Not enough stock for ${item.productModel}`);
    for (const unit of units) {
      unit.owner = posId;
      unit.status = 'SOLD';
      unit.orderId = orderId;   // ✅ ربط الوحدة بالطلب
      await unit.save();
      transferredUnits.push(unit._id);
    }
  }
  return transferredUnits;
}

// =============== CREATE ORDER ===============
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { distributorId, items } = req.body;
    const userRole = req.user.role;

    if (!['MANAGEMENT', 'DISTRIBUTOR'].includes(userRole))
      return res.status(403).json({ error: 'Unauthorized' });
    if (userRole === 'DISTRIBUTOR' && distributorId !== req.user.distributorId)
      return res.status(403).json({ error: 'You can only create orders for yourself' });

    const distributor = await User.findOne({ distributorId, role: 'DISTRIBUTOR' });
    if (!distributor) return res.status(404).json({ error: 'Distributor not found' });

    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findOne({ productModel: item.productModel });
      if (!product) return res.status(400).json({ error: `Product ${item.productModel} not found` });
      const availableCount = await ProductUnit.countDocuments({ productModel: item.productModel, status: 'IN_STOCK', owner: 'MANAGEMENT' });
      if (availableCount < item.quantity)
        return res.status(400).json({ error: `Insufficient stock for ${item.productModel}. Available: ${availableCount}` });
      totalAmount += product.price * item.quantity;
      orderItems.push({
        productModel: item.productModel,
        quantity: item.quantity,
        unitPrice: product.price,
        unitIds: [],
      });
    }

    const orderNumber = generateOrderNumber();
    const initialStatus = userRole === 'DISTRIBUTOR' ? 'PENDING_MANAGEMENT_CONFIRMATION' : 'PENDING_DISTRIBUTOR_CONFIRMATION';
    
    const order = new Order({
      orderNumber,
      distributorId,
      createdBy: userRole,
      managementId: userRole === 'MANAGEMENT' ? req.user._id : undefined,
      items: orderItems,
      totalAmount,
      status: initialStatus,
    });
    
    // ✅ تحليل الذكاء الاصطناعي للطلب
    const aiAnalysis = await analyzeOrderAnomaly(distributorId, totalAmount);
    order.anomalyFlag = aiAnalysis.flag;
    order.aiAnalysisMessage = aiAnalysis.message;

    await order.save();


    for (let i = 0; i < order.items.length; i++) {
      const item = order.items[i];
      const unitIds = await reserveUnits(item.productModel, item.quantity, order._id, distributorId);
      order.items[i].unitIds = unitIds;
    }
    await order.save();
    await addBlockchainRecord('ORDER_CREATED', order._id.toString(), {
      orderNumber: order.orderNumber,
      distributorId: order.distributorId,
      totalAmount: order.totalAmount,
      status: order.status,
    });
    const io = req.app.get('io');
    if (io) {
      if (userRole === 'DISTRIBUTOR') {
        io.to('management').emit('new_order_for_management', { orderNumber, distributorId, orderId: order._id });
      } else {
        io.to(`distributor_${distributorId}`).emit('new_order_for_distributor', { orderNumber, orderId: order._id });
      }
    }

    res.status(201).json({ success: true, order });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== CONFIRM OR REJECT ORDER ===============
router.put('/:id/confirm', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { action, rejectionReason } = req.body;
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const userRole = req.user.role;
    if (order.status === 'PENDING_MANAGEMENT_CONFIRMATION' && userRole !== 'MANAGEMENT')
      return res.status(403).json({ error: 'Only management can confirm this order' });
    if (order.status === 'PENDING_DISTRIBUTOR_CONFIRMATION' && (userRole !== 'DISTRIBUTOR' || order.distributorId !== req.user.distributorId))
      return res.status(403).json({ error: 'Only the distributor can confirm this order' });
    if (!['PENDING_MANAGEMENT_CONFIRMATION', 'PENDING_DISTRIBUTOR_CONFIRMATION'].includes(order.status))
      return res.status(400).json({ error: 'Order already confirmed or rejected' });

    const io = req.app.get('io');

    if (action === 'reject') {
      if (!rejectionReason) return res.status(400).json({ error: 'Rejection reason required' });
      order.status = 'REJECTED';
      order.rejectionReason = rejectionReason;
      for (const item of order.items) {
        await ProductUnit.updateMany({ _id: { $in: item.unitIds } }, { status: 'IN_STOCK', owner: 'MANAGEMENT', orderId: null });
      }
      await order.save();
      if (io) {
        if (order.createdBy === 'DISTRIBUTOR')
          io.to(`distributor_${order.distributorId}`).emit('order_rejected', { orderNumber: order.orderNumber, reason: rejectionReason });
        else
          io.to('management').emit('order_rejected', { orderNumber: order.orderNumber, reason: rejectionReason });
      }
      return res.json({ success: true, order });
    }

    if (action === 'confirm') {
      order.status = 'CONFIRMED';
      await order.save();
      await addBlockchainRecord('ORDER_CONFIRMED', order._id.toString(), {
        orderNumber: order.orderNumber,
      });
      if (io) {
        if (order.createdBy === 'DISTRIBUTOR')
          io.to(`distributor_${order.distributorId}`).emit('order_confirmed_by_management', { orderNumber: order.orderNumber });
        else
          io.to('management').emit('order_confirmed_by_distributor', { orderNumber: order.orderNumber });
      }
      return res.json({ success: true, order });
    }

    res.status(400).json({ error: 'Invalid action' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// =============== REQUEST MODIFICATION ===============
router.put('/:id/request-modification', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { items, reason } = req.body;
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const userRole = req.user.role;
    if (!['PENDING_MANAGEMENT_CONFIRMATION', 'PENDING_DISTRIBUTOR_CONFIRMATION', 'CONFIRMED'].includes(order.status))
      return res.status(400).json({ error: 'Order cannot be modified at this stage' });

    if (order.modifications.some(m => m.status === 'PENDING'))
      return res.status(400).json({ error: 'A modification request is already pending' });

    let newTotalAmount = 0;
    const newItems = [];
    for (const item of items) {
      const product = await Product.findOne({ productModel: item.productModel });
      if (!product) return res.status(400).json({ error: `Product ${item.productModel} not found` });
      newTotalAmount += product.price * item.quantity;
      newItems.push({
        productModel: item.productModel,
        quantity: item.quantity,
        unitPrice: product.price,
        unitIds: [],
      });
    }

    const modification = {
      modifiedBy: userRole,
      originalItems: order.items,
      modifiedItems: newItems,
      reason,
      status: 'PENDING',
    };
    order.modifications.push(modification);
    order.status = 'MODIFICATION_PENDING';
    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.to('management').emit('modification_requested', { orderNumber: order.orderNumber, orderId: order._id });
      io.to(`distributor_${order.distributorId}`).emit('modification_requested', { orderNumber: order.orderNumber, orderId: order._id });
    }

    res.json({ success: true, message: 'Modification request sent' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== RESPOND TO MODIFICATION ===============
router.put('/:id/respond-modification', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { modificationId, action } = req.body;
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const mod = order.modifications.id(modificationId);
    if (!mod) return res.status(404).json({ error: 'Modification not found' });
    if (mod.status !== 'PENDING') return res.status(400).json({ error: 'Modification already processed' });

    const userRole = req.user.role;
    const isRequester = (mod.modifiedBy === 'DISTRIBUTOR' && userRole === 'DISTRIBUTOR') ||
                        (mod.modifiedBy === 'MANAGEMENT' && userRole === 'MANAGEMENT');
    if (isRequester) return res.status(403).json({ error: 'You cannot respond to your own modification request' });

    const io = req.app.get('io');

    if (action === 'approve') {
      for (const item of order.items) {
        await ProductUnit.updateMany({ _id: { $in: item.unitIds } }, { status: 'IN_STOCK', owner: 'MANAGEMENT', orderId: null });
      }
      const newItems = [];
      for (const newItem of mod.modifiedItems) {
        const unitIds = await reserveUnits(newItem.productModel, newItem.quantity, order._id, order.distributorId);
        newItems.push({
          productModel: newItem.productModel,
          quantity: newItem.quantity,
          unitPrice: newItem.unitPrice,
          unitIds,
        });
      }
      order.items = newItems;
      order.totalAmount = newItems.reduce((sum, i) => sum + (i.unitPrice * i.quantity), 0);
      order.status = 'CONFIRMED';
      mod.status = 'APPROVED';
      await order.save();

      if (io) {
        io.to('management').emit('modification_approved', { orderNumber: order.orderNumber });
        io.to(`distributor_${order.distributorId}`).emit('modification_approved', { orderNumber: order.orderNumber });
      }
    } 
    else if (action === 'reject') {
      mod.status = 'REJECTED';
      order.status = order.createdBy === 'DISTRIBUTOR' ? 'PENDING_MANAGEMENT_CONFIRMATION' : 'PENDING_DISTRIBUTOR_CONFIRMATION';
      await order.save();

      if (io) {
        io.to('management').emit('modification_rejected', { orderNumber: order.orderNumber });
        io.to(`distributor_${order.distributorId}`).emit('modification_rejected', { orderNumber: order.orderNumber });
      }
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== CONFIRM PAYMENT ===============
router.put('/:id/confirm-payment', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status !== 'CONFIRMED')
      return res.status(400).json({ error: 'Order not ready for payment confirmation' });
    order.status = 'PAYMENT_CONFIRMED';
    order.paymentConfirmedAt = new Date();
    await order.save();
    await addBlockchainRecord('ORDER_PAYMENT_CONFIRMED', order._id.toString(), {
      orderNumber: order.orderNumber,
      amount: order.totalAmount,
    });
    await confirmOwnership(order._id, order.distributorId);

    const payment = new Payment({
      orderId: order._id,
      orderNumber: order.orderNumber,
      amount: order.totalAmount,
      status: 'CONFIRMED',
      paymentMethod: req.body.paymentMethod || 'BANK_TRANSFER',
      transactionId: req.body.transactionId,
      confirmedBy: req.user.id,
      confirmedAt: new Date(),
      notes: req.body.notes,
    });
    await payment.save();

    const io = req.app.get('io');
    if (io) {
      io.to('factory').emit('payment_confirmed', { orderNumber: order.orderNumber });
      io.to(`distributor_${order.distributorId}`).emit('payment_confirmed', { orderNumber: order.orderNumber });
    }
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== UPDATE ORDER STATUS (FACTORY) ===============
router.put('/:id/status', authenticateToken, authorizeRoles(['FACTORY']), async (req, res) => {
  try {
    const { status, notes } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (!['PROCESSING', 'SHIPPED'].includes(status))
      return res.status(400).json({ error: 'Invalid status' });
    if (!['PAYMENT_CONFIRMED', 'PROCESSING'].includes(order.status))
      return res.status(400).json({ error: 'Order not ready' });
    order.status = status;
    if (notes) order.aiAnalysisMessage = notes;
    await order.save();
    await addBlockchainRecord('ORDER_SHIPPED', order._id.toString(), {
      orderNumber: order.orderNumber,
    });
    const io = req.app.get('io');
    if (io) {
      io.to(`distributor_${order.distributorId}`).emit('order_status_updated', { orderNumber: order.orderNumber, status });
      io.to('management').emit('order_status_updated', { orderNumber: order.orderNumber, status });
    }
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== CONFIRM RECEIPT (DISTRIBUTOR) ===============
router.put('/:id/confirm-receipt', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const { received完好, defectDescription, defectImages } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.distributorId !== req.user.distributorId)
      return res.status(403).json({ error: 'Not your order' });
    if (order.status !== 'SHIPPED')
      return res.status(400).json({ error: 'Order not shipped yet' });

    if (received完好) {
      order.status = 'DELIVERED';
    } else {
      order.status = 'DELIVERED_WITH_ISSUES';
      order.defectReport = {
        hasDefects: true,
        description: defectDescription,
        images: defectImages,
        reportedAt: new Date(),
        reportedBy: req.user.distributorId,
      };
      await ProductUnit.updateMany({ _id: { $in: order.items.flatMap(i => i.unitIds) } }, { status: 'DEFECTIVE' });
      const io = req.app.get('io');
      if (io) io.to('management').emit('defect_report_received', { orderNumber: order.orderNumber, distributorId: order.distributorId });
    }
    await order.save();
    await addBlockchainRecord('ORDER_DELIVERED', order._id.toString(), {
      orderNumber: order.orderNumber,
    });
    const io = req.app.get('io');
    if (io) io.to('management').emit('order_delivered', { orderNumber: order.orderNumber, status: order.status });
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== SELL TO POS (DISTRIBUTOR or POS) ===============
router.post('/sell-to-pos', authenticateToken, authorizeRoles(['DISTRIBUTOR', 'POS']), async (req, res) => {
  try {
    const { posId, items } = req.body;
    let distributorId;

    if (req.user.role === 'DISTRIBUTOR') {
      distributorId = req.user.distributorId;
      const pos = await User.findOne({ posId, role: 'POS', assignedDistributorId: distributorId });
      if (!pos) return res.status(404).json({ error: 'POS not found under this distributor' });
    } 
    else if (req.user.role === 'POS') {
      if (posId !== req.user.posId) {
        return res.status(403).json({ error: 'You can only sell to your own POS' });
      }
      const posUser = await User.findOne({ posId: req.user.posId, role: 'POS' });
      if (!posUser || !posUser.assignedDistributorId) {
        return res.status(400).json({ error: 'No distributor assigned to this POS' });
      }
      distributorId = posUser.assignedDistributorId;
    } 
    else {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    let totalAmount = 0;
    const orderItems = [];
    for (const item of items) {
      const product = await Product.findOne({ productModel: item.productModel });
      if (!product) return res.status(400).json({ error: `Product ${item.productModel} not found` });
      const availableCount = await ProductUnit.countDocuments({ productModel: item.productModel, status: 'SOLD', owner: distributorId });
      if (availableCount < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${item.productModel}. You have ${availableCount} units` });
      }
      const priceWithMarkup = product.price * 1.02;
      totalAmount += priceWithMarkup * item.quantity;
      orderItems.push({ productModel: item.productModel, quantity: item.quantity, unitPrice: priceWithMarkup, unitIds: [] });
    }

    const saleOrder = new Order({
      orderNumber: `POS-${Date.now()}`,
      distributorId,
      createdBy: req.user.role,
      posId,
      items: orderItems,
      totalAmount,
      status: 'DELIVERED',
    });
    await saleOrder.save();

    const transferredUnitIds = await transferToPos(distributorId, posId, items, saleOrder._id);
    // تحديث order.items بالـ unitIds
    for (let i = 0; i < saleOrder.items.length; i++) {
      const item = saleOrder.items[i];
      const startIdx = i * item.quantity;
      const endIdx = startIdx + item.quantity;
      saleOrder.items[i].unitIds = transferredUnitIds.slice(startIdx, endIdx);
    }
    await saleOrder.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`distributor_${distributorId}`).emit('pos_sale_made', { orderNumber: saleOrder.orderNumber, posId });
      io.to(`pos_${posId}`).emit('order_created', { orderNumber: saleOrder.orderNumber });
    }

    res.status(201).json({ success: true, saleOrder });
  } catch (error) {
    console.error('Error in sell-to-pos:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== إرجاع منتجات من طلب (POS) - نسخة محسنة ===============
router.post('/:id/return', authenticateToken, authorizeRoles(['POS']), async (req, res) => {
  try {
    const { id } = req.params;
    const { items } = req.body; // [{ productModel, quantity }, ...]
    const posId = req.user.posId;

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.posId !== posId) return res.status(403).json({ error: 'Not your order' });
    if (order.status !== 'DELIVERED') return res.status(400).json({ error: 'Order not delivered yet' });

    // التحقق من الكميات المطلوبة للإرجاع
    for (const ret of items) {
      const originalItem = order.items.find(i => i.productModel === ret.productModel);
      if (!originalItem) return res.status(400).json({ error: `Product ${ret.productModel} not in order` });
      if (ret.quantity > originalItem.quantity) {
        return res.status(400).json({ error: `Return quantity for ${ret.productModel} exceeds ordered quantity` });
      }
    }

    // جلب جميع وحدات POS من هذا الطلب (بدون فلتر orderId، بل بالمنتج فقط)
    // ولكن نضمن أنها من نفس الطلب عن طريق البحث في الوحدات المملوكة للـ POS والتي تم إنشاؤها بعد الطلب؟
    // الأفضل: نبحث عن الوحدات المملوكة للـ POS التي تحمل orderId = هذا الطلب
    // إذا لم توجد، نبحث عن أي وحدات من نفس المنتج ونأخذ الأقدم.
    let allUnits = [];
    for (const ret of items) {
      // أولاً: نبحث عن وحدات مرتبطة بهذا الطلب تحديداً
      let units = await ProductUnit.find({
        productModel: ret.productModel,
        owner: posId,
        orderId: order._id
      }).limit(ret.quantity);
      
      // إذا لم يجد، نبحث عن أي وحدات من نفس المنتج مملوكة للـ POS (لا تخص طلباً آخر)
      if (units.length < ret.quantity) {
        const additionalUnits = await ProductUnit.find({
          productModel: ret.productModel,
          owner: posId,
          orderId: { $ne: order._id } // لا نأخذ من طلب آخر إن أمكن
        }).limit(ret.quantity - units.length);
        units = [...units, ...additionalUnits];
      }
      
      if (units.length < ret.quantity) {
        // إذا لا يزال غير كافٍ، نأخذ أي وحدات متاحة من هذا المنتج (حتى لو من طلبات أخرى)
        const anyUnits = await ProductUnit.find({
          productModel: ret.productModel,
          owner: posId,
        }).limit(ret.quantity);
        units = anyUnits;
      }

      if (units.length < ret.quantity) {
        return res.status(400).json({ 
          error: `Not enough units for ${ret.productModel} to return. Available in POS: ${units.length}, Requested: ${ret.quantity}` 
        });
      }
      
      for (const unit of units) {
        unit.status = 'IN_STOCK';   // تعاد إلى المخزون المتاح للـ POS
        unit.orderId = null;        // فصل العلاقة بالطلب
        await unit.save();
        allUnits.push(unit);
      }
    }

    // تسجيل الإرجاع في الطلب
    if (!order.returns) order.returns = [];
    order.returns.push({
      items: items,
      returnedAt: new Date(),
      returnedBy: posId,
    });
    order.status = 'RETURNED';
    await order.save();

    const io = req.app.get('io');
    if (io && order.distributorId) {
      io.to(`distributor_${order.distributorId}`).emit('order_returned', {
        orderNumber: order.orderNumber,
        items,
      });
    }

    res.json({ success: true, message: 'Return processed successfully' });
  } catch (error) {
    console.error('Return error:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== DISTRIBUTOR INVENTORY ===============
router.get('/my-inventory', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const distributorId = req.user.distributorId;
    const units = await ProductUnit.find({ owner: distributorId, status: 'SOLD' }).populate('productModel');
    const inventory = {};
    for (const unit of units) {
      if (!inventory[unit.productModel]) {
        const product = await Product.findOne({ productModel: unit.productModel });
        inventory[unit.productModel] = {
          productModel: unit.productModel,
          name: product ? product.name : unit.productModel,
          quantity: 0,
          unitPrice: product ? product.price : 0,
        };
      }
      inventory[unit.productModel].quantity++;
    }
    res.json(Object.values(inventory));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== POS AVAILABLE PRODUCTS (منتجات الموزع المتاحة للبيع) ===============
router.get('/pos-available', authenticateToken, authorizeRoles(['POS']), async (req, res) => {
  try {
    const posId = req.user.posId;
    const pos = await User.findOne({ posId, role: 'POS' });
    if (!pos) return res.status(404).json({ error: 'POS not found' });
    const distributorId = pos.assignedDistributorId;
    const units = await ProductUnit.find({ owner: distributorId, status: 'SOLD' }).populate('productModel');
    const productsMap = {};
    for (const unit of units) {
      if (!productsMap[unit.productModel]) {
        const product = await Product.findOne({ productModel: unit.productModel });
        productsMap[unit.productModel] = {
          productModel: unit.productModel,
          name: product ? product.name : unit.productModel,
          available: 0,
          price: product ? product.price : 0,
        };
      }
      productsMap[unit.productModel].available++;
    }
    res.json(Object.values(productsMap));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== GET ALL ORDERS (MANAGEMENT) ===============
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== GET MY ORDERS (DISTRIBUTOR) ===============
router.get('/my-orders', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const orders = await Order.find({ distributorId: req.user.distributorId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== GET POS ORDERS ===============
router.get('/pos-orders', authenticateToken, authorizeRoles(['POS']), async (req, res) => {
  try {
    const orders = await Order.find({ posId: req.user.posId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== GET FACTORY ORDERS ===============
router.get('/factory-orders', authenticateToken, authorizeRoles(['FACTORY']), async (req, res) => {
  try {
    const orders = await Order.find({ status: { $in: ['PAYMENT_CONFIRMED', 'PROCESSING'] } }).sort({ createdAt: 1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== DOWNLOAD ORDER PDF ===============
router.get('/:id/pdf', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const token = req.query.token;
    if (!token) return res.status(401).json({ error: 'No token' });
    const jwt = require('jsonwebtoken');
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    } catch (e) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    const user = await User.findById(decoded.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    if (user.role !== 'MANAGEMENT' && user.role !== 'DISTRIBUTOR' && order.distributorId !== user.distributorId && user.role !== 'POS')
      return res.status(403).json({ error: 'Access denied' });

    const pdfDir = path.join(__dirname, '../../uploads/pdfs');
    const pdfFilename = `order_${order.orderNumber}.pdf`;
    const pdfPath = path.join(pdfDir, pdfFilename);
    if (!fs.existsSync(pdfPath)) {
      const { generateOrderPDF } = require('../services/pdfService');
      await generateOrderPDF(order, order.items);
    }
    res.download(pdfPath, pdfFilename);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== إرجاع منتجات من الموزع إلى الإدارة ===============
router.post('/return-to-management', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const { productModel, quantity } = req.body;
    const distributorId = req.user.distributorId;

    // البحث عن وحدات مملوكة للموزع من هذا المنتج
    const units = await ProductUnit.find({
      productModel,
      owner: distributorId,
      status: 'SOLD',
    }).limit(quantity);

    if (units.length < quantity) {
      return res.status(400).json({ error: `Not enough units of ${productModel} to return. Available: ${units.length}` });
    }

    // تحويل الملكية إلى MANAGEMENT (الإدارة) وتغيير الحالة إلى IN_STOCK
    for (const unit of units) {
      unit.owner = 'MANAGEMENT';
      unit.status = 'IN_STOCK';
      unit.orderId = null; // إلغاء ربط الطلب
      await unit.save();
    }

    // يمكنك تسجيل عملية الإرجاع في سجل خاص إذا أردت (ليس مطلوباً الآن)

    const io = req.app.get('io');
    if (io) {
      io.to('management').emit('stock_returned', {
        distributorId,
        productModel,
        quantity,
      });
    }

    res.json({ success: true, message: `${quantity} unit(s) of ${productModel} returned to management.` });
  } catch (error) {
    console.error('Return to management error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;