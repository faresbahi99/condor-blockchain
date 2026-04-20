const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const ProductUnit = require('../models/ProductUnit');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');

// ✅ إنشاء منتج جديد (للإدارة فقط)
router.post('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const { productModel, name, description, price, category, minimumThreshold, initialStock } = req.body;
    // التحقق من وجود المنتج مسبقاً
    const existing = await Product.findOne({ productModel });
    if (existing) return res.status(400).json({ error: 'Product model already exists' });

    // إنشاء المنتج
    const product = new Product({
      productModel,
      name,
      description,
      price,
      category,
      minimumThreshold: minimumThreshold || 10,
    });
    await product.save();

    // إنشاء الوحدات الأولية (إذا طلب المستخدم)
    if (initialStock && initialStock > 0) {
      const units = [];
      for (let i = 0; i < initialStock; i++) {
        const serialNumber = `${productModel}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        units.push({
          serialNumber,
          productModel,
          status: 'IN_STOCK',
          owner: 'MANAGEMENT',
        });
      }
      await ProductUnit.insertMany(units);
    }

    res.status(201).json({ success: true, product });
  } catch (err) {
    console.error('Error creating product:', err);
    res.status(500).json({ error: err.message });
  }
});

// الحصول على جميع المنتجات (للقراءة فقط)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: err.message });
  }
});

// الحصول على منتج واحد
router.get('/:productModel', authenticateToken, async (req, res) => {
  try {
    const product = await Product.findOne({ productModel: req.params.productModel });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;