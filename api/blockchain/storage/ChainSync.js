// api/blockchain/storage/ChainSync.js
// ========================================
// ChainSync - مزامنة البلوكشين مع MongoDB
// للاستعلامات السريعة والواجهة الأمامية
// ========================================

const BlockchainRecord = require('../../models/BlockchainRecord');

class ChainSync {
  /**
   * مزامنة بلوك مع MongoDB
   * يحفظ كل معاملة في البلوك كسجل منفصل للاستعلام السريع
   * @param {object} block - البلوك (JSON)
   */
  static async syncBlock(block) {
    try {
      const blockData = typeof block.toJSON === 'function' ? block.toJSON() : block;

      for (const tx of blockData.transactions) {
        // تحقق من عدم وجود السجل مسبقاً
        const exists = await BlockchainRecord.findOne({ 
          'data.transactionId': tx.id, 
          index: blockData.index 
        });
        if (exists) continue;

        const record = new BlockchainRecord({
          index: blockData.index,
          recordType: tx.type,
          recordId: tx.data?.recordId || tx.id,
          hash: blockData.hash,
          previousHash: blockData.previousHash,
          timestamp: new Date(blockData.timestamp),
          data: {
            transactionId: tx.id,
            sender: tx.sender,
            recipient: tx.recipient,
            type: tx.type,
            payload: tx.data,
            signature: tx.signature ? tx.signature.substring(0, 64) + '...' : null,
            blockIndex: blockData.index,
            blockHash: blockData.hash,
            merkleRoot: blockData.merkleRoot,
            nonce: blockData.nonce,
            difficulty: blockData.difficulty,
            minedAt: blockData.timestamp,
          },
        });

        await record.save();
      }
    } catch (error) {
      // إذا كان الخطأ بسبب duplicate key، نتجاهله
      if (error.code === 11000) {
        console.log(`ℹ️ Block #${block.index || block} already synced to MongoDB`);
        return;
      }
      console.error('❌ ChainSync error:', error.message);
    }
  }

  /**
   * مزامنة السلسلة الكاملة مع MongoDB
   * @param {object[]} chain - مصفوفة البلوكات
   */
  static async syncFullChain(chain) {
    console.log(`🔄 Syncing ${chain.length} blocks to MongoDB...`);
    
    // مسح السجلات القديمة
    await BlockchainRecord.deleteMany({});
    
    for (const block of chain) {
      await ChainSync.syncBlock(block);
    }
    
    console.log(`✅ Chain synced to MongoDB (${chain.length} blocks)`);
  }

  /**
   * الحصول على آخر فهرس مزامنة
   * @returns {number}
   */
  static async getLastSyncedIndex() {
    const last = await BlockchainRecord.findOne().sort({ index: -1 });
    return last ? last.index : -1;
  }

  /**
   * البحث عن سجلات بلوكشين حسب النوع
   * @param {string} recordType
   * @returns {Array}
   */
  static async findByType(recordType) {
    return BlockchainRecord.find({ recordType }).sort({ index: 1 });
  }

  /**
   * البحث عن سجلات بلوكشين حسب معرف السجل
   * @param {string} recordId
   * @returns {Array}
   */
  static async findByRecordId(recordId) {
    return BlockchainRecord.find({ recordId }).sort({ index: 1 });
  }
}

module.exports = ChainSync;
