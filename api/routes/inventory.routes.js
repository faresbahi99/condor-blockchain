const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const ProductUnit = require('../models/ProductUnit');
const User = require('../models/User');
const Return = require('../models/Return');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');

// =============== جلب المخزون العام (لـ MANAGEMENT و DISTRIBUTOR) ===============
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT', 'DISTRIBUTOR']), async (req, res) => {
  try {
    const products = await Product.find();
    const inventory = [];
    for (const product of products) {
      const totalUnits = await ProductUnit.countDocuments({ productModel: product.productModel });
      const reservedUnits = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'RESERVED' });
      const availableUnits = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'IN_STOCK' });
      const soldUnits = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'SOLD' });
      const defectiveUnits = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'DEFECTIVE' });
      const recalledUnits = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'RECALLED' });

      inventory.push({
        productModel: product.productModel,
        name: product.name,
        price: product.price,
        totalUnits,
        reservedUnits,
        availableUnits,
        soldUnits,
        defectiveUnits,
        recalledUnits,
        minimumThreshold: product.minimumThreshold || 10,
        lastUpdated: new Date(),
      });
    }
    res.json(inventory);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =============== جلب منتجات الموزع المتاحة للشراء (لـ DISTRIBUTOR) ===============
router.get('/available', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const products = await Product.find();
    const result = [];
    for (const product of products) {
      const available = await ProductUnit.countDocuments({ productModel: product.productModel, status: 'IN_STOCK' }) > 0;
      result.push({ productModel: product.productModel, name: product.name, available });
    }
    res.json(result);
  } catch (err) {
    console.error('Error fetching available products:', err);
    res.status(500).json({ error: err.message });
  }
});

// =============== جلب منتجات الموزع المتاحة لـ POS (لـ POS) ===============
router.get('/pos-available', authenticateToken, authorizeRoles(['POS']), async (req, res) => {
  try {
    const posId = req.user.posId;
    const pos = await User.findOne({ posId, role: 'POS' });
    if (!pos) return res.status(404).json({ error: 'POS not found' });
    const distributorId = pos.assignedDistributorId;
    const units = await ProductUnit.find({ owner: distributorId, status: 'SOLD' });
    const productsMap = {};
    for (const unit of units) {
      if (!productsMap[unit.productModel]) {
        const product = await Product.findOne({ productModel: unit.productModel });
        productsMap[unit.productModel] = {
          productModel: unit.productModel,
          name: product ? product.name : unit.productModel,
          available: 0,
          price: product ? product.price : 0,
          category: product?.category || 'Other',
        };
      }
      productsMap[unit.productModel].available++;
    }
    res.json(Object.values(productsMap));
  } catch (error) {
    console.error('Error fetching POS available products:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== جلب مخزون نقطة البيع (المنتجات التي اشتراها POS) ===============
router.get('/pos-stock', authenticateToken, authorizeRoles(['POS']), async (req, res) => {
  try {
    const posId = req.user.posId;
    const units = await ProductUnit.find({ owner: posId, status: 'SOLD' });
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
  } catch (err) {
    console.error('Error fetching POS stock:', err);
    res.status(500).json({ error: err.message });
  }
});

// =============== جلب مخزون الموزع الشخصي (الوحدات التي اشتراها) ===============
router.get('/distributor', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const distributorId = req.user.distributorId;
    const units = await ProductUnit.find({ owner: distributorId, status: 'SOLD' });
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
  } catch (err) {
    console.error('Error fetching distributor inventory:', err);
    res.status(500).json({ error: err.message });
  }
});

// =============== تحديث المخزون (لـ MANAGEMENT) ===============
router.put('/:productModel', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { productModel } = req.params;
    const { totalUnits, minimumThreshold, price } = req.body;

    const product = await Product.findOne({ productModel });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    if (price !== undefined && price !== product.price) {
      await Product.findOneAndUpdate({ productModel }, { price });
    }

    if (minimumThreshold !== undefined && minimumThreshold !== product.minimumThreshold) {
      await Product.findOneAndUpdate({ productModel }, { minimumThreshold });
    }

    if (totalUnits !== undefined) {
      const currentTotal = await ProductUnit.countDocuments({ productModel });
      const diff = totalUnits - currentTotal;

      if (diff > 0) {
        const units = [];
        for (let i = 0; i < diff; i++) {
          const serialNumber = `${productModel}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
          units.push({
            serialNumber,
            productModel,
            status: 'IN_STOCK',
            owner: 'MANAGEMENT',
          });
        }
        await ProductUnit.insertMany(units);
      } else if (diff < 0) {
        const unitsToRemove = Math.abs(diff);
        const availableUnits = await ProductUnit.find({ productModel, status: 'IN_STOCK' }).limit(unitsToRemove);
        if (availableUnits.length < unitsToRemove) {
          return res.status(400).json({ error: `Cannot remove ${unitsToRemove} units. Only ${availableUnits.length} units are available (not reserved or sold).` });
        }
        const idsToRemove = availableUnits.map(u => u._id);
        await ProductUnit.deleteMany({ _id: { $in: idsToRemove } });
      }
    }

    const updatedProduct = await Product.findOne({ productModel });
    const newTotalUnits = await ProductUnit.countDocuments({ productModel });
    const newReservedUnits = await ProductUnit.countDocuments({ productModel, status: 'RESERVED' });
    const newAvailableUnits = await ProductUnit.countDocuments({ productModel, status: 'IN_STOCK' });

    res.json({
      productModel,
      name: updatedProduct.name,
      price: updatedProduct.price,
      totalUnits: newTotalUnits,
      reservedUnits: newReservedUnits,
      availableUnits: newAvailableUnits,
      minimumThreshold: updatedProduct.minimumThreshold,
    });
  } catch (error) {
    console.error('Error updating inventory:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== إرجاع منتج من الموزع إلى الإدارة ===============
router.post('/return-to-management', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const { productModel, quantity, reason } = req.body;
    const distributorId = req.user.distributorId;

    // جلب المنتج من المخزون
    const product = await Product.findOne({ productModel });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // جلب الوحدات المملوكة للموزع
    const units = await ProductUnit.find({ owner: distributorId, productModel, status: 'SOLD' }).limit(quantity);
    if (units.length < quantity) {
      return res.status(400).json({ error: `Not enough units to return. Available: ${units.length}, Requested: ${quantity}` });
    }

    // تغيير ملكية الوحدات إلى MANAGEMENT وتغيير الحالة إلى IN_STOCK
    for (const unit of units) {
      unit.owner = 'MANAGEMENT';
      unit.status = 'IN_STOCK';
      unit.orderId = null;
      await unit.save();
    }

    // تسجيل عملية الإرجاع
    const returnRecord = new Return({
      productModel,
      productName: product.name,
      quantity,
      unitPrice: product.price,
      totalValue: product.price * quantity,
      distributorId,
      reason: reason || '',
    });
    await returnRecord.save();

    // إشعار WebSocket للمدير
    const io = req.app.get('io');
    if (io) {
      io.to('management').emit('product_returned', {
        distributorId,
        productModel,
        quantity,
        returnId: returnRecord._id,
      });
    }

    res.json({ success: true, message: `${quantity} units of ${product.name} returned to management`, returnRecord });
  } catch (error) {
    console.error('Return error:', error);
    res.status(500).json({ error: error.message });
  }
});

// =============== جلب قائمة المنتجات المرتجعة للموزع ===============
router.get('/returns', authenticateToken, authorizeRoles(['DISTRIBUTOR']), async (req, res) => {
  try {
    const distributorId = req.user.distributorId;
    const returns = await Return.find({ distributorId }).sort({ returnedAt: -1 });
    res.json(returns);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;