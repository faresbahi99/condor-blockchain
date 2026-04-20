// api/routes/blockchain.routes.js
const express = require('express');
const router = express.Router();
const BlockchainRecord = require('../models/BlockchainRecord');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const { verifyBlockchainIntegrity } = require('../services/blockchain');

router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const records = await BlockchainRecord.find().sort({ index: 1 });
    res.json({ chain: records, length: records.length, isValid: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/latest', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const latest = await BlockchainRecord.findOne().sort({ index: -1 });
    res.json(latest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/verify', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    const isValid = await verifyBlockchainIntegrity();
    const length = await BlockchainRecord.countDocuments();
    res.json({ isValid, length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;