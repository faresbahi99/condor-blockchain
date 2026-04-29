// api/blockchain/core/MerkleTree.js
// ========================================
// Merkle Tree Implementation
// شجرة ميركل للتحقق من سلامة المعاملات
// ========================================

const crypto = require('crypto');

class MerkleTree {
  /**
   * بناء شجرة ميركل من قائمة بيانات
   * @param {string[]} dataList - قائمة البيانات (عادةً هاشات المعاملات)
   */
  constructor(dataList) {
    this.leaves = dataList.map((d) => MerkleTree.hash(d));
    this.layers = [this.leaves];
    this.root = this._buildTree();
  }

  /**
   * حساب هاش SHA-256
   */
  static hash(data) {
    return crypto.createHash('sha256').update(String(data)).digest('hex');
  }

  /**
   * دمج هاشين وحساب هاش جديد
   */
  static combinedHash(left, right) {
    return MerkleTree.hash(left + right);
  }

  /**
   * بناء الشجرة من الأوراق حتى الجذر
   */
  _buildTree() {
    if (this.leaves.length === 0) {
      return MerkleTree.hash('EMPTY_TREE');
    }

    let currentLayer = this.leaves;

    while (currentLayer.length > 1) {
      const nextLayer = [];

      for (let i = 0; i < currentLayer.length; i += 2) {
        const left = currentLayer[i];
        // إذا كان العدد فردي، نكرر العنصر الأخير
        const right = currentLayer[i + 1] || left;
        nextLayer.push(MerkleTree.combinedHash(left, right));
      }

      this.layers.push(nextLayer);
      currentLayer = nextLayer;
    }

    return currentLayer[0];
  }

  /**
   * الحصول على جذر ميركل
   */
  getRoot() {
    return this.root;
  }

  /**
   * الحصول على إثبات ميركل لورقة معينة (Merkle Proof)
   * يُستخدم للتحقق من وجود معاملة في البلوك دون الحاجة لكل المعاملات
   * @param {number} index - فهرس الورقة
   * @returns {Array} - مسار الإثبات
   */
  getProof(index) {
    const proof = [];
    let currentIndex = index;

    for (let i = 0; i < this.layers.length - 1; i++) {
      const layer = this.layers[i];
      const isRightNode = currentIndex % 2 === 1;
      const siblingIndex = isRightNode ? currentIndex - 1 : currentIndex + 1;

      if (siblingIndex < layer.length) {
        proof.push({
          position: isRightNode ? 'left' : 'right',
          hash: layer[siblingIndex],
        });
      }

      currentIndex = Math.floor(currentIndex / 2);
    }

    return proof;
  }

  /**
   * التحقق من إثبات ميركل
   * @param {string} dataHash - هاش البيانات المراد التحقق منها
   * @param {Array} proof - مسار الإثبات
   * @param {string} root - جذر ميركل المتوقع
   * @returns {boolean}
   */
  static verify(dataHash, proof, root) {
    let computedHash = dataHash;

    for (const step of proof) {
      if (step.position === 'left') {
        computedHash = MerkleTree.combinedHash(step.hash, computedHash);
      } else {
        computedHash = MerkleTree.combinedHash(computedHash, step.hash);
      }
    }

    return computedHash === root;
  }

  /**
   * حساب جذر ميركل مباشرةً من قائمة بيانات
   * @param {string[]} dataList
   * @returns {string}
   */
  static calculateRoot(dataList) {
    const tree = new MerkleTree(dataList);
    return tree.getRoot();
  }
}

module.exports = MerkleTree;
