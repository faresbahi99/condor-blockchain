require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const path = require('path');
const fs = require('fs');

const BlockchainRecord = require('./models/BlockchainRecord');
const { addBlockchainRecord } = require('./services/blockchain');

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
    res.setHeader('Access-Control-Allow-Origin', 'http://172.27.139.203:3000');
  }
}));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/condor_buzz';

// دالة لتهيئة البلوكشين بعد الاتصال بقاعدة البيانات
async function initializeBlockchain() {
  try {
    const blockCount = await BlockchainRecord.countDocuments();
    if (blockCount === 0) {
      console.log('🌱 Initializing blockchain with Genesis block...');
      await addBlockchainRecord('GENESIS', 'GENESIS', {
        message: "Genesis Block - Condor Blockchain",
        supplier: "Condor Electronics",
        type: "GENESIS"
      });
      console.log('✅ Genesis block created successfully!');
    } else {
      console.log(`ℹ️ Blockchain already has ${blockCount} block(s).`);
    }
  } catch (err) {
    console.error('❌ Blockchain initialization error:', err.message);
  }
}

// الاتصال بقاعدة البيانات ثم تهيئة البلوكشين ثم بدء الخادم
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('✅ MongoDB connected');
    await initializeBlockchain();
    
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
    const HOST = '0.0.0.0';
    server.listen(PORT, HOST, () => {
      console.log(`🚀 Server running on http://${HOST}:${PORT}`);
      console.log(`🔌 WebSocket ready`);
      console.log(`📍 Accessible on LAN at: http://172.27.139.203:${PORT}`);
    });
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });