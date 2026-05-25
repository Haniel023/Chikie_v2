import { create } from 'zustand';

export interface RoomUser { id: string; username: string; avatarUrl?: string | null; }

export interface Message {
  id: string;
  roomId: string;
  userId: string | null;
  content: string | null;
  mediaUrl?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  user?: RoomUser | null;
}

export interface Room {
  id: string;
  name?: string | null;
  isDm: boolean;
  createdAt: string;
  members: { userId?: string; user: RoomUser }[];
  messages: Message[];
  isPinned?: boolean;
  readReceipts?: Record<string, string>; // userId → ISO lastRead
}

export type NavView = 'messages' | 'compose' | 'settings';

interface ChatState {
  rooms: Room[];
  activeRoomId: string | null;
  messages: Record<string, Message[]>;
  typingUsers: Record<string, string[]>;
  onlineUsers: Set<string>;
  readReceipts: Record<string, Record<string, string>>; // roomId → userId → ISO lastRead
  unreadCounts: Record<string, number>;                 // roomId → unread count
  navView: NavView;

  setRooms: (rooms: Room[]) => void;
  setActiveRoom: (id: string | null) => void;
  addMessage: (msg: Message, myUserId?: string) => void;
  setMessages: (roomId: string, msgs: Message[]) => void;
  updateMessage: (msg: Message) => void;
  deleteMessage: (id: string, roomId: string) => void;
  setTyping: (roomId: string, userId: string, typing: boolean) => void;
  setOnline: (userId: string, online: boolean) => void;
  addRoom: (room: Room) => void;
  setReadReceipt: (roomId: string, userId: string, lastRead: string) => void;
  setNavView: (view: NavView) => void;
  removeRoom: (roomId: string) => void;
  clearUnread: (roomId: string) => void;
  setPinned: (roomId: string, isPinned: boolean) => void;
}

function sortRooms(rooms: Room[]): Room[] {
  return [...rooms].sort((a, b) => {
    // Pinned first
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    // Then by last message time
    const aTime = a.messages[0]?.createdAt ?? a.createdAt;
    const bTime = b.messages[0]?.createdAt ?? b.createdAt;
    return new Date(bTime).getTime() - new Date(aTime).getTime();
  });
}

export const useChatStore = create<ChatState>((set) => ({
  rooms: [],
  activeRoomId: null,
  messages: {},
  typingUsers: {},
  onlineUsers: new Set(),
  readReceipts: {},
  unreadCounts: {},
  navView: 'messages',

  setRooms: (rooms) => {
    // Initialize readReceipts from rooms data (server includes them on load)
    const readReceipts: Record<string, Record<string, string>> = {};
    rooms.forEach((r) => {
      if (r.readReceipts) readReceipts[r.id] = r.readReceipts;
    });
    set({ rooms: sortRooms(rooms), readReceipts });
  },

  setActiveRoom: (id) => set((s) => ({
    activeRoomId: id,
    unreadCounts: id ? { ...s.unreadCounts, [id]: 0 } : s.unreadCounts,
  })),

  setNavView: (navView) => set({ navView }),

  addRoom: (room) =>
    set((s) => {
      if (s.rooms.find((r) => r.id === room.id)) return {};
      const readReceipts = room.readReceipts
        ? { ...s.readReceipts, [room.id]: room.readReceipts }
        : s.readReceipts;
      return { rooms: sortRooms([room, ...s.rooms]), readReceipts };
    }),

  setMessages: (roomId, msgs) =>
    set((s) => ({ messages: { ...s.messages, [roomId]: msgs } })),

  addMessage: (msg, myUserId) =>
    set((s) => {
      const prev = s.messages[msg.roomId] ?? [];
      const rooms = sortRooms(
        s.rooms.map((r) => r.id === msg.roomId ? { ...r, messages: [msg] } : r)
      );
      // Increment unread if not the active room and not sent by me
      const isActiveRoom = s.activeRoomId === msg.roomId;
      const isMyMessage = myUserId && msg.userId === myUserId;
      const unreadCounts = (!isActiveRoom && !isMyMessage)
        ? { ...s.unreadCounts, [msg.roomId]: (s.unreadCounts[msg.roomId] ?? 0) + 1 }
        : s.unreadCounts;

      return { messages: { ...s.messages, [msg.roomId]: [...prev, msg] }, rooms, unreadCounts };
    }),

  updateMessage: (msg) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [msg.roomId]: (s.messages[msg.roomId] ?? []).map((m) => (m.id === msg.id ? msg : m)),
      },
    })),

  deleteMessage: (id, roomId) =>
    set((s) => ({
      messages: {
        ...s.messages,
        [roomId]: (s.messages[roomId] ?? []).map((m) =>
          m.id === id ? { ...m, content: null, deletedAt: new Date().toISOString() } : m
        ),
      },
    })),

  setTyping: (roomId, userId, typing) =>
    set((s) => {
      const prev = s.typingUsers[roomId] ?? [];
      const next = typing ? [...new Set([...prev, userId])] : prev.filter((u) => u !== userId);
      return { typingUsers: { ...s.typingUsers, [roomId]: next } };
    }),

  setOnline: (userId, online) =>
    set((s) => {
      const next = new Set(s.onlineUsers);
      online ? next.add(userId) : next.delete(userId);
      return { onlineUsers: next };
    }),

  setReadReceipt: (roomId, userId, lastRead) =>
    set((s) => ({
      readReceipts: {
        ...s.readReceipts,
        [roomId]: { ...(s.readReceipts[roomId] ?? {}), [userId]: lastRead },
      },
    })),

  clearUnread: (roomId) =>
    set((s) => ({ unreadCounts: { ...s.unreadCounts, [roomId]: 0 } })),

  setPinned: (roomId, isPinned) =>
    set((s) => ({
      rooms: sortRooms(s.rooms.map((r) => r.id === roomId ? { ...r, isPinned } : r)),
    })),

  removeRoom: (roomId) =>
    set((s) => {
      const { [roomId]: _msgs, ...messages } = s.messages;
      const { [roomId]: _rr, ...readReceipts } = s.readReceipts;
      const { [roomId]: _uc, ...unreadCounts } = s.unreadCounts;
      return {
        rooms: s.rooms.filter((r) => r.id !== roomId),
        activeRoomId: s.activeRoomId === roomId ? null : s.activeRoomId,
        messages,
        readReceipts,
        unreadCounts,
      };
    }),
}));
