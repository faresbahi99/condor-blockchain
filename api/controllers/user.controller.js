const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Order = require('../models/Order');
const RegistrationRequest = require('../models/RegistrationRequest');
const { sendCredentials } = require('../services/emailService');
const aiFeatures = require('../../ai/aiFeatures');
const { addBlockchainRecord } = require('../services/blockchain');
const { generateDistributorId, generatePosId, generateRandomPassword } = require('../utils/idGenerator');
const socketUtils = require('../utils/socketUtils');

// =============== DISTRIBUTORS CRUD ===============
const createDistributor = async (req, res) => {
  const { name, email, phone, companyName } = req.body;
  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ error: 'Email already exists' });

  const distributorId = generateDistributorId();
  const password = generateRandomPassword();
  const hashed = await bcrypt.hash(password, 10);

  const user = new User({
    name, email, phone, password: hashed, role: 'DISTRIBUTOR', distributorId, companyName,
    isActive: true, isVerified: true,
  });
  await user.save();

  await sendCredentials(email, name, email, password, 'Distributor');
  res.status(201).json({ message: 'Distributor created', distributorId, email, password });
};

const getDistributors = async (req, res) => {
  const distributors = await User.find({ role: 'DISTRIBUTOR' }).select('-password');
  res.json(distributors);
};

const updateDistributor = async (req, res) => {
  const { name, email, phone, companyName, isActive } = req.body;
  const user = await User.findByIdAndUpdate(req.params.id, { name, email, phone, companyName, isActive }, { new: true }).select('-password');
  if (!user) return res.status(404).json({ error: 'Distributor not found' });
  res.json(user);
};

const deleteDistributor = async (req, res) => {
  const distributor = await User.findById(req.params.id);
  if (!distributor) return res.status(404).json({ error: 'Distributor not found' });
  await User.deleteMany({ assignedDistributorId: distributor.distributorId, role: 'POS' });
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'Distributor and associated POS deleted' });
};

// =============== POS CRUD ===============
const createPos = async (req, res) => {
  const { name, email, contactPhone, distributorId, location } = req.body;
  const distributor = await User.findOne({ distributorId, role: 'DISTRIBUTOR' });
  if (!distributor) return res.status(404).json({ error: 'Distributor not found' });

  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ error: 'Email already exists' });

  const posId = generatePosId();
  const username = `pos_${posId.toLowerCase()}`;
  const password = generateRandomPassword();
  const hashed = await bcrypt.hash(password, 10);

  const posUser = new User({
    name, email, phone: contactPhone, location, password: hashed, role: 'POS', posId,
    assignedDistributorId: distributorId, isActive: true, isVerified: true,
  });
  await posUser.save();
  await addBlockchainRecord('POS_CREATED', posUser._id.toString(), {
    posId: posUser.posId,
    name: posUser.name,
    distributorId,
  });

  socketUtils.emitToDistributor(req, distributorId, 'new_pos_created', {
    posId, name, location, phone: contactPhone, email
  });

  await sendCredentials(email, name, username, password, 'POS');
  res.status(201).json({ message: 'POS created', posId, email, password });
};

const getPosUsers = async (req, res) => {
  const posUsers = await User.find({ role: 'POS' }).select('-password');
  res.json(posUsers);
};

const updatePos = async (req, res) => {
  const { name, email, phone, contactPhone, location, isActive, assignedDistributorId } = req.body;
  const phoneValue = phone || contactPhone;
  const updateData = {
    name, email, phone: phoneValue, location: location || '', isActive, assignedDistributorId
  };
  const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-password');
  if (!user) return res.status(404).json({ error: 'POS not found' });

  if (user.assignedDistributorId) {
    socketUtils.emitToDistributor(req, user.assignedDistributorId, 'pos_updated', {
      posId: user.posId, name: user.name, location: user.location, phone: user.phone, email: user.email
    });
  }

  res.json(user);
};

const deletePos = async (req, res) => {
  const pos = await User.findById(req.params.id);
  if (!pos) return res.status(404).json({ error: 'POS not found' });
  const distributorId = pos.assignedDistributorId;
  await User.findByIdAndDelete(req.params.id);

  if (distributorId) {
    socketUtils.emitToDistributor(req, distributorId, 'pos_deleted', {
      posId: pos.posId, name: pos.name
    });
  }
  res.json({ message: 'POS deleted' });
};

// =============== FACTORIES CRUD ===============
const createFactory = async (req, res) => {
  const { name, email, password, factoryLine, phone } = req.body;
  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ error: 'Email already exists' });
  
  const hashedPassword = password ? await bcrypt.hash(password, 10) : await bcrypt.hash(generateRandomPassword(), 10);
  const user = new User({
    name, email, password: hashedPassword, role: 'FACTORY', factoryLine, phone,
    isActive: true, isVerified: true
  });
  await user.save();
  if (!password) {
    await sendCredentials(email, name, email, 'Factory user created', 'Factory');
  }
  res.status(201).json({ message: 'Factory user created', email });
};

const getFactories = async (req, res) => {
  const factories = await User.find({ role: 'FACTORY' }).select('-password');
  res.json(factories);
};

const updateFactory = async (req, res) => {
  const { name, email, phone, factoryLine, isActive } = req.body;
  const user = await User.findByIdAndUpdate(req.params.id, { name, email, phone, factoryLine, isActive }, { new: true }).select('-password');
  if (!user) return res.status(404).json({ error: 'Factory not found' });
  res.json(user);
};

const deleteFactory = async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'Factory user deleted' });
};

// =============== REGISTRATION REQUESTS ===============
const getRegistrationRequests = async (req, res) => {
  const requests = await RegistrationRequest.find({ status: 'PENDING' }).sort({ createdAt: -1 });
  res.json(requests);
};

const approveRegistrationRequest = async (req, res) => {
  const request = await RegistrationRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.status !== 'PENDING') return res.status(400).json({ error: 'Already processed' });

  const password = generateRandomPassword();
  const hashed = await bcrypt.hash(password, 10);

  if (request.role === 'DISTRIBUTOR') {
    const distributorId = generateDistributorId();
    const user = new User({
      name: request.name, email: request.email, password: hashed, role: 'DISTRIBUTOR',
      distributorId, companyName: request.companyName, phone: request.phone,
      isActive: true, isVerified: true
    });
    await user.save();
    await sendCredentials(request.email, request.name, request.email, password, 'Distributor');
  } else if (request.role === 'POS') {
    const posId = generatePosId();
    const user = new User({
      name: request.name, email: request.email, password: hashed, role: 'POS',
      posId, assignedDistributorId: null, location: request.location, phone: request.phone,
      isActive: true, isVerified: true
    });
    await user.save();
    await sendCredentials(request.email, request.name, request.email, password, 'POS');
  }

  request.status = 'APPROVED';
  await request.save();

  res.json({ success: true, email: request.email, password });
};

const rejectRegistrationRequest = async (req, res) => {
  const { reason } = req.body;
  const request = await RegistrationRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  request.status = 'REJECTED';
  request.rejectionReason = reason || 'No reason provided';
  request.rejectionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await request.save();
  res.json({ success: true });
};

// =============== STATS & PROFILE ===============
const getDistributorStats = async (req, res) => {
  const { distributorId } = req.params;
  const orders = await Order.find({ distributorId, status: 'DELIVERED' });
  const totalSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const posCount = await User.countDocuments({ role: 'POS', assignedDistributorId: distributorId });
  res.json({ totalSales, posCount, orderCount: orders.length });
};

const getMe = async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  res.json(user);
};

const updateProfile = async (req, res) => {
  const { name, phone } = req.body;
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  
  await user.save();
  
  res.json({
    message: 'Profile updated successfully',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      distributorId: user.distributorId,
      posId: user.posId,
      assignedDistributorId: user.assignedDistributorId,
      companyName: user.companyName,
      location: user.location,
      factoryLine: user.factoryLine
    }
  });
};

const changePassword = async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  const isMatch = await bcrypt.compare(oldPassword, user.password);
  if (!isMatch) return res.status(400).json({ error: 'Current password is incorrect' });
  
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  user.password = hashedPassword;
  await user.save();
  res.json({ message: 'Password changed successfully' });
};

const getAllUsers = async (req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
};

const getMyPos = async (req, res) => {
  const distributorId = req.user.distributorId;
  const posUsers = await User.find({ role: 'POS', assignedDistributorId: distributorId }).select('-password');
  res.json(posUsers);
};

const getDistributorScores = async (req, res) => {
  const distributors = await User.find({ role: 'DISTRIBUTOR', isActive: true });
  const scores = [];
  for (const dist of distributors) {
    const scoreData = await aiFeatures.calculateDistributorScore(dist.distributorId);
    scores.push({
      ...scoreData,
      name: dist.name,
      email: dist.email,
      phone: dist.phone,
      companyName: dist.companyName
    });
  }
  res.json(scores);
};

module.exports = {
  createDistributor, getDistributors, updateDistributor, deleteDistributor,
  createPos, getPosUsers, updatePos, deletePos,
  createFactory, getFactories, updateFactory, deleteFactory,
  getRegistrationRequests, approveRegistrationRequest, rejectRegistrationRequest,
  getDistributorStats, getMe, updateProfile, changePassword,
  getAllUsers, getMyPos, getDistributorScores
};
