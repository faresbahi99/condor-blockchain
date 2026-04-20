import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../context/AuthContext';

const WebSocketContext = createContext(null);
export const useWebSocket = () => useContext(WebSocketContext);

export const WebSocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';
    const newSocket = io(SOCKET_URL, { transports: ['websocket'], autoConnect: true });
    socketRef.current = newSocket;
    setSocket(newSocket);
    newSocket.on('connect', () => {
      console.log('🔌 WebSocket connected to', SOCKET_URL);
      setIsConnected(true);
      newSocket.emit('register', { userId: user._id, role: user.role, distributorId: user.distributorId, posId: user.posId });
    });
    newSocket.on('disconnect', () => { console.log('🔌 WebSocket disconnected'); setIsConnected(false); });
    return () => newSocket.disconnect();
  }, [user]);

  return <WebSocketContext.Provider value={{ socket, isConnected }}>{children}</WebSocketContext.Provider>;
};