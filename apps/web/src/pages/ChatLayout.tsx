import { useEffect } from 'react';
import { useSocketEvents } from '../hooks/useSocket';
import { useChatStore } from '../store/chat';
import { useThemeStore } from '../store/theme';
import { getSocket } from '../lib/socket';
import { api } from '../lib/api';
import NavSidebar from '../components/NavSidebar';
import ConversationList from '../components/ConversationList';
import ChatWindow from '../components/ChatWindow';
import EmptyChat from '../components/EmptyChat';
import SettingsPanel from '../components/SettingsPanel';

export default function ChatLayout() {
  useSocketEvents();
  const { setRooms, setMessages, activeRoomId, navView, setActiveRoom } = useChatStore();
  const { applyTheme } = useThemeStore();

  // Apply saved theme on mount
  useEffect(() => { applyTheme(); }, [applyTheme]);

  // Listen for service worker messages (notification click → open room)
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'OPEN_ROOM' && event.data.roomId) {
        setActiveRoom(event.data.roomId);
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, [setActiveRoom]);

  useEffect(() => {
    api.get('/rooms').then(({ data }) => {
      setRooms(data);
      const socket = getSocket();
      data.forEach((room: any) => socket.emit('join_room', room.id));
      if (data.length > 0) {
        api.get(`/messages/${data[0].id}`).then(({ data: msgs }) => {
          setMessages(data[0].id, msgs);
        });
      }
    });
  }, [setRooms, setMessages]);

  if (navView === 'settings') {
    return (
      <div className="flex h-screen overflow-hidden bg-sage-50 dark:bg-gray-900">
        <NavSidebar />
        <SettingsPanel />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-sage-50 dark:bg-gray-900">
      <NavSidebar />
      <ConversationList />
      <main className="flex-1 flex flex-col overflow-hidden">
        {activeRoomId ? <ChatWindow roomId={activeRoomId} /> : <EmptyChat />}
      </main>
    </div>
  );
}
