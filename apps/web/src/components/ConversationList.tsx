import { useState, useEffect, useRef, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useChatStore, Room } from '../store/chat';
import { useAuthStore } from '../store/auth';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import clsx from 'clsx';

export default function ConversationList() {
  const {
    rooms, activeRoomId, setActiveRoom, setMessages, addRoom,
    navView, setNavView, readReceipts, removeRoom, unreadCounts, clearUnread,
  } = useChatStore();
  const { user } = useAuthStore();
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<{ id: string; username: string; avatarUrl?: string | null }[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (navView === 'compose') setTimeout(() => searchRef.current?.focus(), 50);
  }, [navView]);

  async function handleSearch(q: string) {
    setSearch(q);
    if (q.length < 2) { setSearchResults([]); return; }
    const { data } = await api.get(`/users/search?q=${q}`);
    setSearchResults(data);
  }

  async function openDm(targetUserId: string) {
    const { data } = await api.post('/rooms/dm', { targetUserId });
    addRoom(data as Room);
    getSocket().emit('join_room', data.id);
    selectRoom(data.id);
    setSearch('');
    setSearchResults([]);
    setNavView('messages');
  }

  const deleteRoom = useCallback(async (id: string) => {
    await api.delete(`/rooms/${id}`);
    removeRoom(id);
  }, [removeRoom]);

  function selectRoom(id: string) {
    setActiveRoom(id);
    clearUnread(id);
    setNavView('messages');
    const socket = getSocket();
    socket.emit('join_room', id);
    const cached = useChatStore.getState().messages[id];
    if (!cached) {
      api.get(`/messages/${id}`).then(({ data }) => setMessages(id, data));
    }
    socket.emit('mark_read', { roomId: id });
  }

  const filtered = rooms.filter((r) =>
    roomLabel(r, user?.id ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const isCompose = navView === 'compose';
  const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  return (
    <aside className="w-72 flex flex-col border-r border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 shrink-0">
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
            {isCompose ? 'New Message' : (
              <span className="flex items-center gap-2">
                Messages
                {!isCompose && totalUnread > 0 && (
                  <span className="text-[10px] font-bold bg-red-500 text-white rounded-full px-1.5 py-0.5 leading-none">
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
              </span>
            )}
          </h2>
          {isCompose && (
            <button
              onClick={() => { setNavView('messages'); setSearch(''); setSearchResults([]); }}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              Cancel
            </button>
          )}
        </div>
        <div className="relative">
          <SearchIcon />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={isCompose ? 'Search people…' : 'Search or start DM…'}
            className="w-full pl-8 pr-3 py-2 text-sm bg-gray-50 dark:bg-gray-700 dark:text-gray-100 border border-gray-200 dark:border-gray-600 rounded-lg outline-none focus:ring-2 focus:ring-sage-300 focus:border-transparent placeholder:text-gray-400"
          />
        </div>
      </div>

      {/* User search results */}
      {searchResults.length > 0 && (
        <div className="mx-4 mb-2 rounded-lg border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm">
          {searchResults.map((u) => (
            <button key={u.id} onClick={() => openDm(u.id)}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-sage-50 dark:hover:bg-gray-700 text-sm text-left">
              <Avatar name={u.username} url={u.avatarUrl} size="sm" />
              <span className="font-medium text-gray-700 dark:text-gray-200">{u.username}</span>
            </button>
          ))}
        </div>
      )}

      {isCompose && searchResults.length === 0 && search.length < 2 && (
        <div className="px-4 py-6 text-center text-sm text-gray-400">
          <p>Type a name to search for people</p>
        </div>
      )}

      {!isCompose && (
        <ul className="flex-1 overflow-y-auto">
          {filtered.map((room) => (
            <ConvRow
              key={room.id}
              room={room}
              active={room.id === activeRoomId}
              myId={user?.id ?? ''}
              unreadCount={unreadCounts[room.id] ?? 0}
              onClick={() => selectRoom(room.id)}
              onDelete={() => deleteRoom(room.id)}
              readReceipts={readReceipts[room.id] ?? {}}
            />
          ))}
          {filtered.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-gray-400">No conversations yet</li>
          )}
        </ul>
      )}
    </aside>
  );
}

// ─── Conversation row ─────────────────────────────────────────────────────────

function ConvRow({ room, active, myId, onClick, onDelete, readReceipts, unreadCount }: {
  room: Room;
  active: boolean;
  myId: string;
  onClick: () => void;
  onDelete: () => void;
  readReceipts: Record<string, string>;
  unreadCount: number;
}) {
  const label = roomLabel(room, myId);
  const lastMsg = room.messages[0];
  const typingUsers = useChatStore((s) => s.typingUsers[room.id] ?? []);
  const onlineUsers = useChatStore((s) => s.onlineUsers);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const otherMember = room.isDm ? room.members.find((m) => m.user.id !== myId) : null;
  const isOnline = otherMember ? onlineUsers.has(otherMember.user.id) : false;

  const lastMsgIsFromMe = lastMsg?.userId === myId;
  const otherLastRead = otherMember ? readReceipts[otherMember.user.id] : undefined;
  const isSeen = lastMsgIsFromMe && otherLastRead && lastMsg &&
    new Date(otherLastRead).getTime() >= new Date(lastMsg.createdAt).getTime();

  function handleDeleteClick(e: React.MouseEvent) { e.stopPropagation(); setConfirmDelete(true); }
  function handleConfirm(e: React.MouseEvent) { e.stopPropagation(); onDelete(); }
  function handleCancel(e: React.MouseEvent) { e.stopPropagation(); setConfirmDelete(false); }

  return (
    <li className="relative group">
      <button
        onClick={onClick}
        className={clsx(
          'w-full flex items-center gap-3 px-4 py-3 text-left transition-colors',
          active
            ? 'bg-sage-50 dark:bg-gray-700'
            : 'hover:bg-gray-50 dark:hover:bg-gray-700/60'
        )}
      >
        <div className="relative shrink-0">
          <Avatar name={label} url={otherMember?.user.avatarUrl} size="md" />
          {isOnline && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 border-2 border-white dark:border-gray-800 rounded-full" />
          )}
          {/* Pin indicator */}
          {room.isPinned && (
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-sage-500 rounded-full flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-2 h-2 text-white" fill="currentColor">
                <path d="M5 17h14v-1.76a2 2 0 00-1.11-1.79l-1.78-.9A2 2 0 0115 10.76V6h1a2 2 0 000-4H8a2 2 0 000 4h1v4.76a2 2 0 01-1.11 1.79l-1.78.9A2 2 0 005 15.24V17zM12 17v5" />
              </svg>
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className={clsx(
              'text-sm truncate',
              unreadCount > 0 ? 'font-semibold text-gray-900 dark:text-gray-50' : 'font-medium text-gray-800 dark:text-gray-200'
            )}>
              {label}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {unreadCount > 0 && !confirmDelete && (
                <span className="text-[10px] font-bold bg-red-500 text-white rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 leading-none">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
              {lastMsg && !confirmDelete && unreadCount === 0 && (
                <span className="text-[11px] text-gray-400 group-hover:hidden">
                  {formatDistanceToNow(new Date(lastMsg.createdAt), { addSuffix: false })}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 mt-0.5">
            {lastMsgIsFromMe && !lastMsg?.deletedAt && (
              <span className={clsx('shrink-0', isSeen ? 'text-sage-500' : 'text-gray-300 dark:text-gray-600')}>
                <DoubleTickIcon />
              </span>
            )}
            <p className={clsx(
              'text-xs truncate',
              unreadCount > 0 ? 'text-gray-700 dark:text-gray-300 font-medium' : 'text-gray-400'
            )}>
              {typingUsers.length > 0
                ? <span className="text-sage-500 italic">… is typing</span>
                : lastMsg
                  ? lastMsg.deletedAt ? '[deleted]' : (lastMsg.content ?? '')
                  : 'No messages yet'}
            </p>
          </div>
        </div>
      </button>

      {/* Delete button */}
      {!confirmDelete && (
        <button
          onClick={handleDeleteClick}
          title="Delete conversation"
          className="absolute top-1/2 -translate-y-1/2 right-3 opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded-md text-gray-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all"
        >
          <TrashIcon />
        </button>
      )}

      {/* Inline confirm */}
      {confirmDelete && (
        <div
          className="absolute inset-0 bg-white/95 dark:bg-gray-800/95 flex items-center justify-between px-4 rounded-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">Delete this chat?</span>
          <div className="flex gap-2">
            <button onClick={handleConfirm} className="text-xs px-2.5 py-1 bg-red-500 text-white rounded-lg hover:bg-red-600">Delete</button>
            <button onClick={handleCancel} className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600">Cancel</button>
          </div>
        </div>
      )}
    </li>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function roomLabel(room: Room, myId: string) {
  if (room.isDm) {
    const other = room.members.find((m) => m.user.id !== myId);
    return other?.user.username ?? 'DM';
  }
  return room.name ?? 'Unnamed room';
}

function Avatar({ name, url, size }: { name: string; url?: string | null; size: 'sm' | 'md' }) {
  const sz = size === 'md' ? 'w-10 h-10 text-sm' : 'w-7 h-7 text-xs';
  const colors = ['bg-rose-200', 'bg-sky-200', 'bg-violet-200', 'bg-amber-200', 'bg-emerald-200'];
  const color = colors[(name.charCodeAt(0) ?? 0) % colors.length];
  return url
    ? <img src={url} className={`${sz} rounded-full object-cover`} />
    : <div className={`${sz} rounded-full ${color} flex items-center justify-center font-semibold text-gray-700`}>
        {name.slice(0, 2).toUpperCase()}
      </div>;
}

function SearchIcon() {
  return <svg className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>;
}

function DoubleTickIcon() {
  return <svg viewBox="0 0 16 10" className="w-3.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M1 5l3 3 5-6" /><path d="M6 5l3 3 5-6" /></svg>;
}

function TrashIcon() {
  return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>;
}
