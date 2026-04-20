const express = require('express');
const router = express.Router();
const ProductUnit = require('../models/ProductUnit');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { authenticateToken } = require('../middleware/auth.middleware');

router.get('/product/:serialNumber', authenticateToken, async (req, res) => {
  try {
    const { serialNumber } = req.params;
    const unit = await ProductUnit.findOne({ serialNumber });
    if (!unit) return res.status(404).json({ error: 'Product not found' });

    const product = await Product.findOne({ productModel: unit.productModel });
    const order = unit.orderId ? await Order.findById(unit.orderId) : null;

    res.json({
      serialNumber: unit.serialNumber,
      productModel: unit.productModel,
      productName: product?.name,
      price: product?.price,
      status: unit.status,
      owner: unit.owner,
      orderNumber: order?.orderNumber,
      createdAt: unit.createdAt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;