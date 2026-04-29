const ProductUnit = require('../models/ProductUnit');
const Order = require('../models/Order');

async function reserveUnits(productModel, quantity, orderId, owner) {
  const units = await ProductUnit.find({ productModel, status: 'IN_STOCK', owner: 'MANAGEMENT' }).limit(quantity);
  if (units.length < quantity) throw new Error(`Not enough stock for ${productModel}`);
  
  const unitIds = [];
  for (const unit of units) {
    unit.status = 'RESERVED';
    unit.orderId = orderId;
    unit.owner = owner;
    await unit.save();
    unitIds.push(unit._id);
  }
  return unitIds;
}

async function confirmOwnership(orderId, newOwner) {
  const order = await Order.findById(orderId);
  if (!order) throw new Error('Order not found');
  
  for (const item of order.items) {
    await ProductUnit.updateMany(
      { _id: { $in: item.unitIds } },
      { status: 'SOLD', owner: newOwner }
    );
  }
}

async function transferToPos(distributorId, posId, items, orderId) {
  const transferredUnits = [];
  for (const item of items) {
    const units = await ProductUnit.find({
      productModel: item.productModel,
      status: 'SOLD',
      owner: distributorId
    }).limit(item.quantity);
    
    if (units.length < item.quantity) {
      throw new Error(`Not enough stock for ${item.productModel}`);
    }
    
    for (const unit of units) {
      unit.owner = posId;
      unit.status = 'SOLD';
      unit.orderId = orderId;
      await unit.save();
      transferredUnits.push(unit._id);
    }
  }
  return transferredUnits;
}

module.exports = {
  reserveUnits,
  confirmOwnership,
  transferToPos
};
