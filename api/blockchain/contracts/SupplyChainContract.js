// api/blockchain/contracts/SupplyChainContract.js
// ========================================
// Smart Contract - العقد الذكي لسلسلة التوريد
// قواعد العمل المُدمجة في البلوكشين
// ========================================

const CONFIG = require('../config');

class SupplyChainContract {
  /**
   * تنفيذ العقد الذكي على معاملة
   * التحقق من قواعد العمل قبل إضافة المعاملة للبلوكشين
   * @param {Transaction} transaction - المعاملة
   * @param {object} context - سياق إضافي (اختياري)
   * @returns {{ valid: boolean, message: string }}
   */
  static execute(transaction, context = {}) {
    const type = transaction.type;

    // التحقق من نوع المعاملة
    if (!Object.values(CONFIG.TX_TYPES).includes(type)) {
      return { valid: false, message: `Unknown transaction type: ${type}` };
    }

    // تنفيذ القواعد حسب النوع
    switch (type) {
      case CONFIG.TX_TYPES.GENESIS:
        return SupplyChainContract._validateGenesis(transaction);

      case CONFIG.TX_TYPES.ORDER_CREATED:
        return SupplyChainContract._validateOrderCreated(transaction);

      case CONFIG.TX_TYPES.ORDER_CONFIRMED:
        return SupplyChainContract._validateOrderConfirmed(transaction, context);

      case CONFIG.TX_TYPES.ORDER_PAYMENT_CONFIRMED:
        return SupplyChainContract._validatePayment(transaction, context);

      case CONFIG.TX_TYPES.ORDER_SHIPPED:
        return SupplyChainContract._validateShipment(transaction, context);

      case CONFIG.TX_TYPES.ORDER_DELIVERED:
        return SupplyChainContract._validateDelivery(transaction, context);

      case CONFIG.TX_TYPES.COMPLAINT_FILED:
        return SupplyChainContract._validateComplaint(transaction);

      case CONFIG.TX_TYPES.POS_CREATED:
        return SupplyChainContract._validatePosCreated(transaction);

      case CONFIG.TX_TYPES.OWNERSHIP_TRANSFER:
        return SupplyChainContract._validateOwnershipTransfer(transaction, context);

      case CONFIG.TX_TYPES.PRODUCT_REGISTERED:
        return SupplyChainContract._validateProductRegistered(transaction);

      case CONFIG.TX_TYPES.RECALL_INITIATED:
        return SupplyChainContract._validateRecall(transaction);

      default:
        return { valid: true, message: 'No specific rules for this type' };
    }
  }

  // ---- قواعد التحقق الخاصة بكل نوع معاملة ----

  static _validateGenesis(tx) {
    if (tx.sender !== CONFIG.SYSTEM_ADDRESS) {
      return { valid: false, message: 'Genesis transaction must come from SYSTEM' };
    }
    return { valid: true, message: 'Genesis block valid' };
  }

  static _validateOrderCreated(tx) {
    const data = tx.data;
    if (!data.orderNumber) {
      return { valid: false, message: 'Order number is required' };
    }
    if (!data.distributorId) {
      return { valid: false, message: 'Distributor ID is required' };
    }
    if (typeof data.totalAmount !== 'number' || data.totalAmount <= 0) {
      return { valid: false, message: 'Total amount must be a positive number' };
    }
    return { valid: true, message: 'Order creation validated' };
  }

  static _validateOrderConfirmed(tx, context) {
    const data = tx.data;
    if (!data.orderNumber) {
      return { valid: false, message: 'Order number is required for confirmation' };
    }

    // التحقق من أن الطلب موجود في السلسلة (إذا توفر السياق)
    if (context.chain) {
      const orderExists = SupplyChainContract._findTransactionInChain(
        context.chain,
        CONFIG.TX_TYPES.ORDER_CREATED,
        data.orderNumber
      );
      if (!orderExists) {
        return { valid: false, message: `Order ${data.orderNumber} not found in blockchain` };
      }
    }

    return { valid: true, message: 'Order confirmation validated' };
  }

  static _validatePayment(tx, context) {
    const data = tx.data;
    if (!data.orderNumber) {
      return { valid: false, message: 'Order number is required for payment' };
    }
    if (typeof data.amount !== 'number' || data.amount <= 0) {
      return { valid: false, message: 'Payment amount must be positive' };
    }

    // التحقق من أن الطلب مؤكد
    if (context.chain) {
      const confirmExists = SupplyChainContract._findTransactionInChain(
        context.chain,
        CONFIG.TX_TYPES.ORDER_CONFIRMED,
        data.orderNumber
      );
      if (!confirmExists) {
        return { valid: false, message: `Order ${data.orderNumber} must be confirmed before payment` };
      }
    }

    return { valid: true, message: 'Payment validated' };
  }

  static _validateShipment(tx, context) {
    const data = tx.data;
    if (!data.orderNumber) {
      return { valid: false, message: 'Order number is required for shipment' };
    }

    // التحقق من أن الدفع تم تأكيده
    if (context.chain) {
      const paymentExists = SupplyChainContract._findTransactionInChain(
        context.chain,
        CONFIG.TX_TYPES.ORDER_PAYMENT_CONFIRMED,
        data.orderNumber
      );
      if (!paymentExists) {
        return { valid: false, message: `Payment for order ${data.orderNumber} must be confirmed before shipping` };
      }
    }

    return { valid: true, message: 'Shipment validated' };
  }

  static _validateDelivery(tx, context) {
    const data = tx.data;
    if (!data.orderNumber) {
      return { valid: false, message: 'Order number is required for delivery' };
    }
    // التحقق من أن الشحن تم
    if (context.chain) {
      const shipmentExists = SupplyChainContract._findTransactionInChain(
        context.chain,
        CONFIG.TX_TYPES.ORDER_SHIPPED,
        data.orderNumber
      );
      if (!shipmentExists) {
        return { valid: false, message: `Order ${data.orderNumber} must be shipped before delivery` };
      }
    }

    return { valid: true, message: 'Delivery validated' };
  }

  static _validateComplaint(tx) {
    const data = tx.data;
    if (!data.orderNumber && !data.productModel) {
      return { valid: false, message: 'Complaint must reference an order or product' };
    }
    if (!data.description) {
      return { valid: false, message: 'Complaint description is required' };
    }
    return { valid: true, message: 'Complaint validated' };
  }

  static _validatePosCreated(tx) {
    const data = tx.data;
    if (!data.posId) {
      return { valid: false, message: 'POS ID is required' };
    }
    if (!data.distributorId) {
      return { valid: false, message: 'Distributor ID is required for POS' };
    }
    return { valid: true, message: 'POS creation validated' };
  }

  static _validateOwnershipTransfer(tx, context) {
    const data = tx.data;
    if (!data.from || !data.to) {
      return { valid: false, message: 'Ownership transfer requires from and to' };
    }
    if (!data.productModel || !data.quantity) {
      return { valid: false, message: 'Product model and quantity are required' };
    }
    if (data.quantity <= 0) {
      return { valid: false, message: 'Transfer quantity must be positive' };
    }
    return { valid: true, message: 'Ownership transfer validated' };
  }

  static _validateProductRegistered(tx) {
    const data = tx.data;
    if (!data.productModel) {
      return { valid: false, message: 'Product model is required' };
    }
    if (!data.serialNumbers || !Array.isArray(data.serialNumbers) || data.serialNumbers.length === 0) {
      return { valid: false, message: 'Serial numbers are required' };
    }
    return { valid: true, message: 'Product registration validated' };
  }

  static _validateRecall(tx) {
    const data = tx.data;
    if (!data.productModel) {
      return { valid: false, message: 'Product model is required for recall' };
    }
    if (!data.reason) {
      return { valid: false, message: 'Recall reason is required' };
    }
    return { valid: true, message: 'Recall validated' };
  }

  /**
   * البحث عن معاملة في السلسلة
   * @param {Block[]} chain
   * @param {string} txType
   * @param {string} orderNumber
   * @returns {object|null}
   */
  static _findTransactionInChain(chain, txType, orderNumber) {
    for (const block of chain) {
      const txs = block.transactions || [];
      for (const tx of txs) {
        const txData = tx.data || {};
        if (tx.type === txType && txData.orderNumber === orderNumber) {
          return tx;
        }
      }
    }
    return null;
  }

  /**
   * الحصول على تاريخ طلب كامل من السلسلة
   * @param {Block[]} chain
   * @param {string} orderNumber
   * @returns {object[]}
   */
  static getOrderHistory(chain, orderNumber) {
    const history = [];
    for (const block of chain) {
      const txs = block.transactions || [];
      for (const tx of txs) {
        const txData = tx.data || {};
        if (txData.orderNumber === orderNumber) {
          history.push({
            type: tx.type,
            data: tx.data,
            timestamp: tx.timestamp,
            blockIndex: block.index,
            blockHash: block.hash,
            transactionId: tx.id,
          });
        }
      }
    }
    return history;
  }
}

module.exports = SupplyChainContract;
