import { io, Socket } from 'socket.io-client';

// In production (IIS), VITE_SOCKET_URL = 'http://10.164.16.18:4098'
// In development, leave blank — Vite proxy handles /socket.io → localhost:4000
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? '';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL || '/', {
      auth: { token: localStorage.getItem('token') },
      autoConnect: false,
      // Back off gracefully when the server is down — avoids log floods
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      reconnectionAttempts: 8,
    });

    socket.on('connect_error', (err) => {
      console.warn('[socket] connect error:', err.message);
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  s.auth = { token: localStorage.getItem('token') };
  if (!s.connected) s.connect();
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
