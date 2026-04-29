const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth.middleware');
const asyncHandler = require('../middleware/asyncHandler');
const userController = require('../controllers/user.controller');

// =============== DISTRIBUTORS CRUD ===============
router.post('/distributors', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.createDistributor));
router.get('/distributors', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getDistributors));
router.put('/distributors/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.updateDistributor));
router.delete('/distributors/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.deleteDistributor));

// =============== POS CRUD ===============
router.post('/pos', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.createPos));
router.get('/pos', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getPosUsers));
router.put('/pos/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.updatePos));
router.delete('/pos/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.deletePos));

// =============== FACTORIES CRUD ===============
router.post('/factories', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.createFactory));
router.get('/factories', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getFactories));
router.put('/factories/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.updateFactory));
router.delete('/factories/:id', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.deleteFactory));

// =============== REGISTRATION REQUESTS ===============
router.get('/admin/registration-requests', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getRegistrationRequests));
router.put('/admin/registration-requests/:id/approve', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.approveRegistrationRequest));
router.delete('/admin/registration-requests/:id/reject', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.rejectRegistrationRequest));

// =============== STATS & PROFILE ===============
router.get('/distributor/:distributorId/stats', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getDistributorStats));
router.get('/me', authenticateToken, asyncHandler(userController.getMe));
router.put('/profile', authenticateToken, asyncHandler(userController.updateProfile));
router.put('/change-password', authenticateToken, asyncHandler(userController.changePassword));

// =============== USERS, POS & SCORES ===============
router.get('/', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getAllUsers));
router.get('/my-pos', authenticateToken, authorizeRoles(['DISTRIBUTOR']), asyncHandler(userController.getMyPos));
router.get('/distributor-scores', authenticateToken, authorizeRoles(['MANAGEMENT']), asyncHandler(userController.getDistributorScores));

module.exports = router;