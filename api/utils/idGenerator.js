/**
 * Utility functions for generating standardized IDs and numbers.
 */

const generateOrderNumber = () => {
  return 'ORD-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
};

const generateDistributorId = () => {
  return `DIST-${Date.now()}`;
};

const generatePosId = () => {
  return `POS-${Date.now()}`;
};

const generateRandomPassword = () => {
  return Math.random().toString(36).slice(-8);
};

module.exports = {
  generateOrderNumber,
  generateDistributorId,
  generatePosId,
  generateRandomPassword
};
