// api/blockchain/network/MessageTypes.js
// ========================================
// P2P Protocol - أنواع الرسائل بين العقد
// ========================================

const MSG = {
  // ---- Handshake ----
  HANDSHAKE: 'HANDSHAKE',               // تعريف العقدة عند الاتصال
  HANDSHAKE_ACK: 'HANDSHAKE_ACK',       // تأكيد الاتصال

  // ---- Chain Sync ----
  REQUEST_CHAIN: 'REQUEST_CHAIN',       // طلب السلسلة الكاملة
  RESPONSE_CHAIN: 'RESPONSE_CHAIN',     // إرسال السلسلة الكاملة
  REQUEST_LATEST: 'REQUEST_LATEST',     // طلب آخر بلوك
  RESPONSE_LATEST: 'RESPONSE_LATEST',   // إرسال آخر بلوك

  // ---- Block Broadcasting ----
  NEW_BLOCK: 'NEW_BLOCK',               // بلوك جديد تم تعدينه
  BLOCK_ACCEPTED: 'BLOCK_ACCEPTED',     // تأكيد قبول البلوك

  // ---- Transaction Broadcasting ----
  NEW_TRANSACTION: 'NEW_TRANSACTION',   // معاملة جديدة معلقة

  // ---- Peer Discovery ----
  REQUEST_PEERS: 'REQUEST_PEERS',       // طلب قائمة العقد المتصلة
  RESPONSE_PEERS: 'RESPONSE_PEERS',     // إرسال قائمة العقد

  // ---- Health ----
  PING: 'PING',
  PONG: 'PONG',
};

/**
 * إنشاء رسالة بروتوكول
 * @param {string} type - نوع الرسالة
 * @param {object} data - البيانات
 * @param {string} nodeId - معرف العقدة المرسلة
 * @returns {string} - JSON string
 */
function createMessage(type, data, nodeId) {
  return JSON.stringify({
    type,
    data,
    nodeId,
    timestamp: new Date().toISOString(),
  });
}

/**
 * تحليل رسالة مستلمة
 * @param {string} raw - النص الخام
 * @returns {object|null}
 */
function parseMessage(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

module.exports = { MSG, createMessage, parseMessage };
