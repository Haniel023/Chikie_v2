import { useEffect } from 'react';
import { getSocket } from '../lib/socket';
import { useChatStore } from '../store/chat';
import { useAuthStore } from '../store/auth';
import { playNotificationSound } from '../lib/pushNotifications';
import type { Message, Room } from '../store/chat';

export function useSocketEvents() {
  const {
    addMessage, updateMessage, deleteMessage, setTyping, setOnline,
    addRoom, setReadReceipt, removeRoom,
  } = useChatStore();
  const { user } = useAuthStore();

  useEffect(() => {
    const socket = getSocket();

    socket.on('receive_message', (msg: Message) => {
      const { activeRoomId } = useChatStore.getState();
      const myUserId = useAuthStore.getState().user?.id;

      // Add message (updates unread count if not active room)
      addMessage(msg, myUserId);

      // Auto mark-read if this room is currently open
      if (msg.roomId === activeRoomId) {
        socket.emit('mark_read', { roomId: msg.roomId });
      } else if (msg.userId !== myUserId) {
        // Play notification sound for messages from others in non-active rooms
        const notifEnabled = localStorage.getItem('chikie-sounds') !== 'false';
        if (notifEnabled) playNotificationSound();
      }
    });

    socket.on('message_edited', (msg: Message) => updateMessage(msg));

    socket.on('message_deleted', ({ id, roomId }: { id: string; roomId: string }) =>
      deleteMessage(id, roomId)
    );

    socket.on('typing', ({ userId, roomId, typing }: { userId: string; roomId: string; typing: boolean }) =>
      setTyping(roomId, userId, typing)
    );

    socket.on('presence', ({ userId, online }: { userId: string; online: boolean }) =>
      setOnline(userId, online)
    );

    socket.on('room_created', (room: Room) => addRoom(room));

    socket.on('room_deleted', ({ roomId }: { roomId: string }) => removeRoom(roomId));

    socket.on('read_receipt', ({ roomId, userId, lastRead }: {
      roomId: string; userId: string; lastRead: string;
    }) => setReadReceipt(roomId, userId, lastRead));

    const hb = setInterval(() => socket.emit('heartbeat'), 30_000);

    return () => {
      socket.off('receive_message');
      socket.off('message_edited');
      socket.off('message_deleted');
      socket.off('typing');
      socket.off('presence');
      socket.off('room_created');
      socket.off('room_deleted');
      socket.off('read_receipt');
      clearInterval(hb);
    };
  }, [addMessage, updateMessage, deleteMessage, setTyping, setOnline, addRoom, setReadReceipt, removeRoom, user]);
}
