// scripts/initBlockchain.js
// ========================================
// تهيئة البلوكشين الحقيقي
// ========================================

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../api/.env') });

const { initializeBlockchain, getBlockchain } = require('../api/blockchain');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/condor_buzz';

async function initBlockchain() {
  console.log(`🔌 Connecting to MongoDB at ${MONGODB_URI} ...`);
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log('✅ Connected to MongoDB');
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Please ensure MongoDB is running and the URI is correct.');
    process.exit(1);
  }

  try {
    // تهيئة محرك البلوكشين الحقيقي
    const blockchain = await initializeBlockchain();
    
    console.log('\n📊 Blockchain Status:');
    console.log('─'.repeat(50));
    
    const stats = blockchain.getStats();
    console.log(`   Total Blocks:        ${stats.totalBlocks}`);
    console.log(`   Total Transactions:  ${stats.totalTransactions}`);
    console.log(`   Difficulty:          ${stats.difficulty}`);
    console.log(`   Chain Valid:         ${stats.isValid ? '✅ Yes' : '❌ No'}`);
    console.log(`   Latest Block Hash:   ${stats.latestBlockHash.substring(0, 30)}...`);
    console.log(`   System Address:      ${stats.systemAddress.substring(0, 30)}...`);
    console.log('─'.repeat(50));

    // تقرير سلامة شامل
    const report = blockchain.fullIntegrityCheck();
    if (report.isValid) {
      console.log('\n🔒 Integrity Check: ✅ PASSED');
    } else {
      console.log('\n🔒 Integrity Check: ❌ FAILED');
      for (const error of report.errors) {
        console.log(`   ❌ ${error}`);
      }
    }

    console.log('\n🎉 Blockchain is ready for use.');
  } catch (error) {
    console.error('❌ Initialization error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

initBlockchain();