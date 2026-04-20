const express = require('express');
const router = express.Router();
const SiteSetting = require('../models/SiteSetting');
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');

// جلب الإعدادات (لأي مستخدم)
router.get('/', async (req, res) => {
  try {
    let settings = await SiteSetting.findOne();
    if (!settings) {
      settings = new SiteSetting({
        heroSlides: [
          { image: '/images/default-slide1.jpg', title: 'Smart Supply Chain', subtitle: 'End-to-end visibility powered by blockchain' },
          { image: '/images/default-slide2.jpg', title: 'AI Anomaly Detection', subtitle: 'Real-time risk monitoring and alerts' },
          { image: '/images/default-slide3.jpg', title: 'Immutable Records', subtitle: 'Every transaction secured on the blockchain' },
        ],
        features: [
          { title: 'Blockchain Security', description: 'Every transaction is permanently recorded on an immutable ledger.', image: '/images/blockchain.jpg', alt: 'Blockchain' },
          { title: 'AI Anomaly Detection', description: 'Machine learning algorithms monitor the supply chain.', image: '/images/ai-detection.jpg', alt: 'AI' },
          { title: 'Quick Recall Management', description: 'Identify affected batches instantly.', image: '/images/recall.jpg', alt: 'Recall' },
        ],
        howItWorks: [
          { step: '01', title: 'Place Order', description: 'Distributor submits order through the platform.', icon: '📦' },
          { step: '02', title: 'Management Approval', description: 'Management verifies inventory and confirms order.', icon: '✅' },
          { step: '03', title: 'Payment & Processing', description: 'Payment confirmed, order goes to factory.', icon: '💰' },
          { step: '04', title: 'Shipping & Delivery', description: 'Products shipped and received by distributor.', icon: '🚚' },
        ],
        contact: {
          address: 'Zone Industrielle, Bordj Bou Arréridj, Algeria',
          email: 'contact@condor.dz',
          phone: '+213 (0) 35 55 55 55',
          workingHours: 'Sun - Thu: 8:00 - 17:00',
          supportEmail: 'support@condor.dz',
          mapCoordinates: { lat: 36.0733, lng: 4.7639, zoom: 13 },
        },
        footer: { aboutText: 'Empowering supply chains with blockchain and AI.' }
      });
      await settings.save();
    }
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// تحديث الإعدادات (للمدير فقط)
router.put('/', authenticateToken, authorizeRoles(['MANAGEMENT']), async (req, res) => {
  try {
    let settings = await SiteSetting.findOne();
    if (!settings) settings = new SiteSetting();
    Object.assign(settings, req.body);
    if (!settings.footer) settings.footer = {};
    settings.updatedAt = new Date();
    await settings.save();
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;