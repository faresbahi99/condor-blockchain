// api/blockchain/core/Transaction.js
// ========================================
// Transaction - المعاملة الرقمية مع التوقيع
// ========================================

const crypto = require('crypto');
const Wallet = require('./Wallet');
const CONFIG = require('../config');

class Transaction {
  /**
   * إنشاء معاملة جديدة
   * @param {string} sender - عنوان المرسل
   * @param {string} recipient - عنوان المستلم
   * @param {string} type - نوع المعاملة
   * @param {object} data - بيانات المعاملة
   * @param {string} [senderPublicKey] - المفتاح العام للمرسل
   */
  constructor(sender, recipient, type, data, senderPublicKey = null) {
    this.id = Transaction.generateId();
    this.sender = sender;
    this.recipient = recipient;
    this.type = type;
    this.data = data;
    this.senderPublicKey = senderPublicKey;
    this.signature = null;
    this.timestamp = new Date().toISOString();
  }

  /**
   * توليد معرف فريد للمعاملة
   * @returns {string}
   */
  static generateId() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * حساب هاش المعاملة (البصمة الرقمية)
   * يُستخدم في التوقيع والتحقق
   * @returns {string}
   */
  calculateHash() {
    const payload = {
      id: this.id,
      sender: this.sender,
      recipient: this.recipient,
      type: this.type,
      data: this.data,
      timestamp: this.timestamp,
    };
    return crypto
      .createHash(CONFIG.HASH_ALGORITHM)
      .update(JSON.stringify(payload))
      .digest('hex');
  }

  /**
   * توقيع المعاملة بمحفظة المرسل
   * @param {Wallet} wallet - محفظة المرسل
   */
  signTransaction(wallet) {
    if (wallet.address !== this.sender && this.sender !== CONFIG.SYSTEM_ADDRESS) {
      throw new Error('Cannot sign transactions for other wallets');
    }

    const txHash = this.calculateHash();
    this.signature = wallet.sign(txHash);
    this.senderPublicKey = wallet.publicKey;
  }

  /**
   * التحقق من صحة التوقيع
   * @returns {boolean}
   */
  isValid() {
    // معاملات النظام (Genesis, مكافآت) لا تحتاج توقيع
    if (this.sender === CONFIG.SYSTEM_ADDRESS) {
      return true;
    }

    if (!this.signature || !this.senderPublicKey) {
      console.error('Transaction missing signature or public key');
      return false;
    }

    const txHash = this.calculateHash();
    return Wallet.verifySignature(txHash, this.signature, this.senderPublicKey);
  }

  /**
   * التحقق من أن نوع المعاملة صالح
   * @returns {boolean}
   */
  isValidType() {
    return Object.values(CONFIG.TX_TYPES).includes(this.type);
  }

  /**
   * تحويل المعاملة إلى كائن عادي
   * @returns {object}
   */
  toJSON() {
    return {
      id: this.id,
      sender: this.sender,
      recipient: this.recipient,
      type: this.type,
      data: this.data,
      senderPublicKey: this.senderPublicKey,
      signature: this.signature,
      timestamp: this.timestamp,
      hash: this.calculateHash(),
    };
  }

  /**
   * إنشاء معاملة من كائن JSON
   * @param {object} json
   * @returns {Transaction}
   */
  static fromJSON(json) {
    const tx = new Transaction(
      json.sender,
      json.recipient,
      json.type,
      json.data,
      json.senderPublicKey
    );
    tx.id = json.id;
    tx.signature = json.signature;
    tx.timestamp = json.timestamp;
    return tx;
  }

  /**
   * إنشاء معاملة نظام (بدون توقيع)
   * @param {string} recipient - المستلم
   * @param {string} type - النوع
   * @param {object} data - البيانات
   * @returns {Transaction}
   */
  static createSystemTransaction(recipient, type, data) {
    const tx = new Transaction(
      CONFIG.SYSTEM_ADDRESS,
      recipient,
      type,
      data
    );
    return tx;
  }
}

module.exports = Transaction;
