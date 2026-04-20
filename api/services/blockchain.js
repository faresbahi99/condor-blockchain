// api/services/blockchain.js
const crypto = require('crypto');
const BlockchainRecord = require('../models/BlockchainRecord');

function calculateHash(payload) {
  const dataString = JSON.stringify(payload);
  return crypto.createHash('sha256').update(dataString).digest('hex');
}

async function addBlockchainRecord(recordType, recordId, data) {
  try {
    const lastRecord = await BlockchainRecord.findOne().sort({ index: -1 });
    const index = lastRecord ? lastRecord.index + 1 : 0;
    const previousHash = lastRecord ? lastRecord.hash : '0';
    const timestamp = new Date();
    
    const hashPayload = {
      index,
      recordType,
      recordId,
      data,
      previousHash,
      timestamp: timestamp.toISOString(),
    };
    const hash = calculateHash(hashPayload);
    
    const newRecord = new BlockchainRecord({
      index,
      recordType,
      recordId,
      hash,
      previousHash,
      timestamp,
      data,
    });
    await newRecord.save();
    console.log(`🔗 Blockchain record added: ${recordType} (index ${index})`);
    return newRecord;
  } catch (error) {
    console.error('❌ Blockchain error:', error.message);
    return null;
  }
}

async function verifyBlockchainIntegrity() {
  const records = await BlockchainRecord.find().sort({ index: 1 });
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const hashPayload = {
      index: record.index,
      recordType: record.recordType,
      recordId: record.recordId,
      data: record.data,
      previousHash: record.previousHash,
      timestamp: record.timestamp.toISOString(),
    };
    const expectedHash = calculateHash(hashPayload);
    if (record.hash !== expectedHash) {
      console.error(`❌ Blockchain integrity failed at record ${record._id}`);
      return false;
    }
    if (i > 0 && record.previousHash !== records[i-1].hash) {
      console.error(`❌ Blockchain link broken at record ${record._id}`);
      return false;
    }
  }
  console.log('✅ Blockchain integrity verified');
  return true;
}

module.exports = { addBlockchainRecord, verifyBlockchainIntegrity };