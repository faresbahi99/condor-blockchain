/**
 * Utility functions for Socket.IO event emission.
 * Centralizes the logic of getting the io instance from the Express app.
 */

const emitEvent = (req, room, event, data) => {
  const io = req.app.get('io');
  if (io) {
    io.to(room).emit(event, data);
  }
};

const emitToManagement = (req, event, data) => {
  emitEvent(req, 'management', event, data);
};

const emitToDistributor = (req, distributorId, event, data) => {
  emitEvent(req, `distributor_${distributorId}`, event, data);
};

const emitToPos = (req, posId, event, data) => {
  emitEvent(req, `pos_${posId}`, event, data);
};

const emitToFactory = (req, event, data) => {
  emitEvent(req, 'factory', event, data);
};

module.exports = {
  emitEvent,
  emitToManagement,
  emitToDistributor,
  emitToPos,
  emitToFactory
};
