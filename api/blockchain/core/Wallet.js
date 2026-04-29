// api/blockchain/core/Wallet.js
// ========================================
// Wallet - إدارة المفاتيح والتوقيعات الرقمية
// ========================================

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const CONFIG = require('../config');

class Wallet {
  /**
   * إنشاء محفظة جديدة أو تحميل محفظة موجودة
   * @param {string} [ownerId] - معرف المالك (اختياري)
   */
  constructor(ownerId = null) {
    this.ownerId = ownerId;
    this.publicKey = null;
    this.privateKey = null;
    this.address = null;

    if (ownerId) {
      const existing = this._loadFromDisk(ownerId);
      if (existing) {
        this.publicKey = existing.publicKey;
        this.privateKey = existing.privateKey;
        this.address = existing.address;
        return;
      }
    }

    this._generateKeyPair();
    if (ownerId) {
      this._saveToDisk();
    }
  }

  /**
   * توليد زوج مفاتيح RSA جديد
   */
  _generateKeyPair() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: CONFIG.KEY_SIZE,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem',
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem',
      },
    });

    this.publicKey = publicKey;
    this.privateKey = privateKey;
    this.address = Wallet.generateAddress(publicKey);
  }

  /**
   * توليد عنوان من المفتاح العام
   * @param {string} publicKey
   * @returns {string}
   */
  static generateAddress(publicKey) {
    const hash = crypto.createHash('sha256').update(publicKey).digest('hex');
    return `CONDOR-${hash.substring(0, 40)}`;
  }

  /**
   * توقيع بيانات بالمفتاح الخاص
   * @param {string} data - البيانات المراد توقيعها
   * @returns {string} - التوقيع بصيغة hex
   */
  sign(data) {
    if (!this.privateKey) {
      throw new Error('Private key not available for signing');
    }

    const sign = crypto.createSign(CONFIG.SIGNATURE_ALGORITHM);
    sign.update(String(data));
    sign.end();

    return sign.sign(this.privateKey, 'hex');
  }

  /**
   * التحقق من توقيع باستخدام المفتاح العام
   * @param {string} data - البيانات الأصلية
   * @param {string} signature - التوقيع
   * @param {string} publicKey - المفتاح العام
   * @returns {boolean}
   */
  static verifySignature(data, signature, publicKey) {
    try {
      const verify = crypto.createVerify(CONFIG.SIGNATURE_ALGORITHM);
      verify.update(String(data));
      verify.end();

      return verify.verify(publicKey, signature, 'hex');
    } catch (error) {
      console.error('Signature verification error:', error.message);
      return false;
    }
  }

  /**
   * حفظ المحفظة على القرص
   */
  _saveToDisk() {
    const walletsDir = CONFIG.WALLETS_DIR;
    if (!fs.existsSync(walletsDir)) {
      fs.mkdirSync(walletsDir, { recursive: true });
    }

    const walletData = {
      ownerId: this.ownerId,
      address: this.address,
      publicKey: this.publicKey,
      privateKey: this.privateKey,
      createdAt: new Date().toISOString(),
    };

    const filePath = path.join(walletsDir, `${this.ownerId}.json`);
    fs.writeFileSync(filePath, JSON.stringify(walletData, null, 2));
  }

  /**
   * تحميل محفظة من القرص
   * @param {string} ownerId
   * @returns {object|null}
   */
  _loadFromDisk(ownerId) {
    const filePath = path.join(CONFIG.WALLETS_DIR, `${ownerId}.json`);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return data;
    } catch (error) {
      console.error(`Failed to load wallet for ${ownerId}:`, error.message);
      return null;
    }
  }

  /**
   * الحصول على المفتاح العام فقط (آمن للمشاركة)
   * @returns {object}
   */
  getPublicInfo() {
    return {
      ownerId: this.ownerId,
      address: this.address,
      publicKey: this.publicKey,
    };
  }

  /**
   * التحقق من وجود محفظة لمالك معين
   * @param {string} ownerId
   * @returns {boolean}
   */
  static exists(ownerId) {
    const filePath = path.join(CONFIG.WALLETS_DIR, `${ownerId}.json`);
    return fs.existsSync(filePath);
  }

  /**
   * تحميل المفتاح العام فقط لمالك معين
   * @param {string} ownerId
   * @returns {string|null}
   */
  static loadPublicKey(ownerId) {
    const filePath = path.join(CONFIG.WALLETS_DIR, `${ownerId}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return data.publicKey;
    } catch {
      return null;
    }
  }

  /**
   * تحميل عنوان المحفظة لمالك معين
   * @param {string} ownerId
   * @returns {string|null}
   */
  static loadAddress(ownerId) {
    const filePath = path.join(CONFIG.WALLETS_DIR, `${ownerId}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return data.address;
    } catch {
      return null;
    }
  }
}

module.exports = Wallet;
