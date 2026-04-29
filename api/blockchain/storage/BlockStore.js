// api/blockchain/storage/BlockStore.js
// ========================================
// BlockStore - تخزين البلوكات كملفات JSON
// ========================================

const fs = require('fs');
const path = require('path');
const CONFIG = require('../config');

class BlockStore {
  constructor() {
    this.blocksDir = CONFIG.BLOCKS_DIR;
    this.stateFile = CONFIG.CHAIN_STATE_FILE;
    this._ensureDirectories();
  }

  /**
   * التأكد من وجود المجلدات اللازمة
   */
  _ensureDirectories() {
    if (!fs.existsSync(this.blocksDir)) {
      fs.mkdirSync(this.blocksDir, { recursive: true });
    }
    const stateDir = path.dirname(this.stateFile);
    if (!fs.existsSync(stateDir)) {
      fs.mkdirSync(stateDir, { recursive: true });
    }
  }

  /**
   * حفظ بلوك على القرص
   * @param {Block} block
   */
  saveBlock(block) {
    const blockData = typeof block.toJSON === 'function' ? block.toJSON() : block;
    const filePath = path.join(this.blocksDir, `block_${blockData.index}.json`);
    fs.writeFileSync(filePath, JSON.stringify(blockData, null, 2));
  }

  /**
   * تحميل بلوك من القرص
   * @param {number} index
   * @returns {object|null}
   */
  loadBlock(index) {
    const filePath = path.join(this.blocksDir, `block_${index}.json`);
    if (!fs.existsSync(filePath)) return null;

    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (error) {
      console.error(`Failed to load block ${index}:`, error.message);
      return null;
    }
  }

  /**
   * تحميل جميع البلوكات
   * @returns {object[]}
   */
  loadAllBlocks() {
    if (!fs.existsSync(this.blocksDir)) return [];

    const files = fs.readdirSync(this.blocksDir)
      .filter((f) => f.startsWith('block_') && f.endsWith('.json'))
      .sort((a, b) => {
        const idxA = parseInt(a.replace('block_', '').replace('.json', ''));
        const idxB = parseInt(b.replace('block_', '').replace('.json', ''));
        return idxA - idxB;
      });

    const blocks = [];
    for (const file of files) {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(this.blocksDir, file), 'utf-8'));
        blocks.push(data);
      } catch (error) {
        console.error(`Failed to load ${file}:`, error.message);
      }
    }

    return blocks;
  }

  /**
   * الحصول على عدد البلوكات المخزنة
   * @returns {number}
   */
  getBlockCount() {
    if (!fs.existsSync(this.blocksDir)) return 0;
    return fs.readdirSync(this.blocksDir)
      .filter((f) => f.startsWith('block_') && f.endsWith('.json'))
      .length;
  }

  /**
   * تحميل آخر بلوك
   * @returns {object|null}
   */
  getLatestBlock() {
    const count = this.getBlockCount();
    if (count === 0) return null;
    return this.loadBlock(count - 1);
  }

  /**
   * حفظ حالة السلسلة
   * @param {object} state
   */
  saveChainState(state) {
    fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2));
  }

  /**
   * تحميل حالة السلسلة
   * @returns {object|null}
   */
  loadChainState() {
    if (!fs.existsSync(this.stateFile)) return null;
    try {
      return JSON.parse(fs.readFileSync(this.stateFile, 'utf-8'));
    } catch {
      return null;
    }
  }

  /**
   * حذف جميع البلوكات (للتطوير فقط)
   */
  clearAll() {
    if (fs.existsSync(this.blocksDir)) {
      const files = fs.readdirSync(this.blocksDir);
      for (const file of files) {
        fs.unlinkSync(path.join(this.blocksDir, file));
      }
    }
    if (fs.existsSync(this.stateFile)) {
      fs.unlinkSync(this.stateFile);
    }
  }
}

module.exports = BlockStore;
