// scripts/initBlockchain.js
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../api/.env') });

const BlockchainRecord = require('../api/models/BlockchainRecord');
const { addBlockchainRecord, verifyBlockchainIntegrity } = require('../api/services/blockchain');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/condor_buzz';

async function initBlockchain() {
  console.log(`🔌 Connecting to MongoDB at ${MONGODB_URI} ...`);
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000, // 10 ثوانٍ لاختيار الخادم
      socketTimeoutMS: 45000,
    });
    console.log('✅ Connected to MongoDB');
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Please ensure MongoDB is running and the URI is correct.');
    process.exit(1);
  }

  try {
    const count = await BlockchainRecord.countDocuments();
    if (count > 0) {
      console.log(`⚠️ Blockchain already has ${count} block(s). Skipping initialization.`);
      const isValid = await verifyBlockchainIntegrity();
      console.log(`🔒 Blockchain integrity: ${isValid ? '✅ Valid' : '❌ Invalid'}`);
      await mongoose.disconnect();
      return;
    }

    console.log('🌱 Creating Genesis Block...');
    const genesisData = {
      message: "Genesis Block - Condor Blockchain",
      supplier: "Condor Electronics",
      type: "GENESIS",
      timestamp: new Date().toISOString()
    };

    const genesisBlock = await addBlockchainRecord('GENESIS', 'GENESIS', genesisData);
    if (genesisBlock) {
      console.log(`✅ Genesis Block created successfully!`);
      console.log(`   Index: ${genesisBlock.index}`);
      console.log(`   Hash: ${genesisBlock.hash}`);
      console.log(`   Previous Hash: ${genesisBlock.previousHash}`);
    } else {
      console.error('❌ Failed to create Genesis Block');
      process.exit(1);
    }

    const isValid = await verifyBlockchainIntegrity();
    console.log(`🔒 Blockchain integrity: ${isValid ? '✅ Valid' : '❌ Invalid'}`);
    if (!isValid) {
      console.error('❌ Blockchain verification failed after initialization!');
      process.exit(1);
    }

    console.log('\n🎉 Blockchain initialized successfully. You can now start using the system.');
  } catch (error) {
    console.error('❌ Initialization error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

initBlockchain();