const { Server } = require('socket.io');
let io;

function initWebSocket(server) {
  io = new Server(server, {
    cors: {
      origin: function (origin, callback) {
        // Allow all origins for development (or restrict as needed)
        if (!origin) return callback(null, true);
        if (origin.includes('localhost') || origin.includes('172.27.') || origin.includes('192.168.')) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
      methods: ['GET', 'POST']
    }
  });
  io.on('connection', (socket) => {
    console.log('🟢 WebSocket client connected:', socket.id);
    socket.on('register', (userData) => {
      const { userId, role, distributorId, posId } = userData;
      if (userId) socket.join(`user_${userId}`);
      if (role === 'DISTRIBUTOR' && distributorId) socket.join(`distributor_${distributorId}`);
      if (role === 'MANAGEMENT') socket.join('management');
      if (role === 'FACTORY') socket.join('factory');
      if (role === 'POS' && posId) socket.join(`pos_${posId}`);
      console.log(`✅ Registered ${userId} (${role})`);
    });
    socket.on('disconnect', () => console.log('🔴 WebSocket client disconnected:', socket.id));
  });
  return io;
}

const notifyDistributor = (distributorId, event, data) => io?.to(`distributor_${distributorId}`).emit(event, data);
const notifyManagement = (event, data) => io?.to('management').emit(event, data);
const notifyFactory = (event, data) => io?.to('factory').emit(event, data);
const notifyPos = (posId, event, data) => io?.to(`pos_${posId}`).emit(event, data);

module.exports = { initWebSocket, notifyDistributor, notifyManagement, notifyFactory, notifyPos, getIO: () => io };