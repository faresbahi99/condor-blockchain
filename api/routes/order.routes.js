const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const asyncHandler = require('../middleware/asyncHandler');
const orderController = require('../controllers/order.controller');

// =============== CREATE ORDER ===============
router.post('/', authenticateToken, asyncHandler(orderController.createOrder));

// =============== CONFIRM OR REJECT ORDER ===============
router.put('/:id/confirm', authenticateToken, asyncHandler(orderController.confirmOrRejectOrder));

// =============== REQUEST MODIFICATION ===============
router.put('/:id/request-modification', authenticateToken, asyncHandler(orderController.requestModification));

// =============== RESPOND TO MODIFICATION ===============
router.put('/:id/respond-modification', authenticateToken, asyncHandler(orderController.respondToModification));

// =============== CONFIRM PAYMENT ===============
router.put('/:id/confirm-payment', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(orderController.confirmPayment));

// =============== UPDATE ORDER STATUS (FACTORY) ===============
router.put('/:id/status', authenticateToken, authorizeRoles(['FACTORY']), asyncHandler(orderController.updateOrderStatus));

// =============== CONFIRM RECEIPT (DISTRIBUTOR) ===============
router.put('/:id/confirm-receipt', authenticateToken, authorizeRoles(['DISTRIBUTOR']), asyncHandler(orderController.confirmReceipt));

// =============== SELL TO POS (DISTRIBUTOR or POS) ===============
router.post('/sell-to-pos', authenticateToken, authorizeRoles(['DISTRIBUTOR', 'POS']), asyncHandler(orderController.sellToPos));

// =============== RETURN PRODUCTS FROM POS ===============
router.post('/:id/return', authenticateToken, authorizeRoles(['POS']), asyncHandler(orderController.returnProductsPos));

// =============== GET DISTRIBUTOR INVENTORY ===============
router.get('/my-inventory', authenticateToken, authorizeRoles(['DISTRIBUTOR']), asyncHandler(orderController.getDistributorInventory));

// =============== GET POS AVAILABLE PRODUCTS ===============
router.get('/pos-available', authenticateToken, authorizeRoles(['POS']), asyncHandler(orderController.getPosAvailable));

// =============== GET ALL ORDERS (MANAGEMENT) ===============
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(orderController.getAllOrders));

// =============== GET MY ORDERS (DISTRIBUTOR) ===============
router.get('/my-orders', authenticateToken, authorizeRoles(['DISTRIBUTOR']), asyncHandler(orderController.getMyOrders));

// =============== GET POS ORDERS ===============
router.get('/pos-orders', authenticateToken, authorizeRoles(['POS']), asyncHandler(orderController.getPosOrders));

// =============== GET FACTORY ORDERS ===============
router.get('/factory-orders', authenticateToken, authorizeRoles(['FACTORY']), asyncHandler(orderController.getFactoryOrders));

// =============== DOWNLOAD ORDER PDF ===============
router.get('/:id/pdf', asyncHandler(orderController.downloadOrderPdf));

// =============== RETURN PRODUCTS TO MANAGEMENT ===============
router.post('/return-to-management', authenticateToken, authorizeRoles(['DISTRIBUTOR']), asyncHandler(orderController.returnToManagement));

module.exports = router;