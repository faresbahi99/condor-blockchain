const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const fs = require('fs');

// البلوكشين الجديد + شبكة P2P
const { initializeBlockchain, startP2PNetwork } = require('./blockchain');

const uploadsDir = path.join(__dirname, '../uploads');
const pdfsDir = path.join(uploadsDir, 'pdfs');
if (!fs.existsSync(pdfsDir)) fs.mkdirSync(pdfsDir, { recursive: true });
const defectsDir = path.join(uploadsDir, 'defects');
if (!fs.existsSync(defectsDir)) fs.mkdirSync(defectsDir, { recursive: true });

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://172.27.139.203:3000',
  'http://192.168.56.1:3000',
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || origin.includes('172.27.') || origin.includes('192.168.')) {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Disposition'],
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('X-Download-Options', 'noopen');
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
  }
}));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/condor_buzz';

// الاتصال بقاعدة البيانات ثم تهيئة البلوكشين ثم بدء الخادم
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('✅ MongoDB connected');

    // تهيئة محرك البلوكشين الحقيقي
    try {
      const blockchain = await initializeBlockchain();
      app.set('blockchain', blockchain);
      console.log('✅ Blockchain engine initialized');

      // بدء شبكة P2P الموزعة
      const p2pNode = startP2PNetwork();
      app.set('p2pNode', p2pNode);
    } catch (err) {
      console.error('❌ Blockchain initialization error:', err.message);
    }
    
    const { initWebSocket } = require('./services/websocket');
    const io = initWebSocket(server);
    app.set('io', io);
    
    app.use('/api/auth', require('./routes/auth.routes'));
    app.use('/api/orders', require('./routes/order.routes'));
    app.use('/api/inventory', require('./routes/inventory.routes'));
    app.use('/api/users', require('./routes/user.routes'));
    app.use('/api/recall', require('./routes/recall.routes'));
    app.use('/api/analytics', require('./routes/analytics.routes'));
    app.use('/api/upload', require('./routes/upload.routes'));
    app.use('/api/products', require('./routes/product.routes'));
    app.use('/api/trace', require('./routes/trace.routes'));
    app.use('/api/site-settings', require('./routes/siteSettings.routes'));
    app.use('/api/blockchain', require('./routes/blockchain.routes'));
    
    const PORT = process.env.PORT || 5000;
    const HOST = '127.0.0.1';
    server.listen(PORT, HOST, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`🔌 WebSocket ready`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });