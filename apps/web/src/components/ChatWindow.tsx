import { useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { useChatStore, Message } from '../store/chat';
import { useAuthStore } from '../store/auth';
import { getSocket } from '../lib/socket';
import { api } from '../lib/api';
import MessageInput from './MessageInput';
import clsx from 'clsx';

export default function ChatWindow({ roomId }: { roomId: string }) {
  const { rooms, messages, typingUsers, onlineUsers, readReceipts, setPinned } = useChatStore();
  const { user } = useAuthStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  const room = rooms.find((r) => r.id === roomId);
  const roomMessages = messages[roomId] ?? [];
  const typing = typingUsers[roomId] ?? [];

  const otherMember = room?.isDm ? room.members.find((m) => m.user.id !== user?.id) : null;
  const headerName = room?.isDm ? (otherMember?.user.username ?? 'DM') : (room?.name ?? 'Room');
  const isOnline = otherMember ? onlineUsers.has(otherMember.user.id) : false;

  // Last read time from the other user — used to show "Seen" under correct message
  const otherUserLastRead = otherMember
    ? readReceipts[roomId]?.[otherMember.user.id]
    : undefined;

  const lastSeenMsgIndex = (() => {
    if (!otherUserLastRead || !user) return -1;
    const lastReadTime = new Date(otherUserLastRead).getTime();
    let idx = -1;
    roomMessages.forEach((msg, i) => {
      if (msg.userId === user.id && new Date(msg.createdAt).getTime() <= lastReadTime) idx = i;
    });
    return idx;
  })();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length]);

  // Emit mark_read when this room becomes active
  useEffect(() => {
    getSocket().emit('mark_read', { roomId });
  }, [roomId]);

  async function handlePin() {
    const { data } = await api.post(`/rooms/${roomId}/pin`);
    setPinned(roomId, data.isPinned);
  }

  return (
    <div className="flex flex-col h-full bg-sage-50 dark:bg-gray-900">
      {/* Header */}
      <header className="flex items-center gap-3 px-6 py-4 bg-white dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700 shrink-0">
        <div className="relative shrink-0">
          <MiniAvatar name={headerName} size="md" />
          {isOnline && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 border-2 border-white dark:border-gray-800 rounded-full" />
          )}
        </div>
        <div>
          <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">{headerName}</h3>
          {room?.isDm && (
            <p className="text-xs text-gray-400">{isOnline ? '● Online' : '○ Offline'}</p>
          )}
        </div>
        <div className="ml-auto flex gap-1">
          <HeaderBtn
            label={room?.isPinned ? 'Unpin conversation' : 'Pin conversation'}
            active={room?.isPinned}
            onClick={handlePin}
          >
            <PinIcon />
          </HeaderBtn>
          <HeaderBtn label="More"><MoreIcon /></HeaderBtn>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-0.5">
        {roomMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 text-sm">
            <p>No messages yet. Say hello! 👋</p>
          </div>
        )}

        {roomMessages.map((msg, i) => {
          const isMe = msg.userId === user?.id;
          const showAvatar = !isMe && (i === 0 || roomMessages[i - 1]?.userId !== msg.userId);
          const showTime =
            i === roomMessages.length - 1 ||
            Math.abs(
              new Date(roomMessages[i + 1]?.createdAt).getTime() -
                new Date(msg.createdAt).getTime()
            ) > 5 * 60 * 1000;
          const showSeen = isMe && i === lastSeenMsgIndex && otherMember != null;

          return (
            <MessageRow
              key={msg.id}
              msg={msg}
              isMe={isMe}
              showAvatar={showAvatar}
              showTime={showTime}
              showSeen={showSeen}
              seenByUser={showSeen ? otherMember!.user : undefined}
            />
          );
        })}

        {/* Typing indicator */}
        {typing.length > 0 && (
          <div className="flex items-end gap-2 pt-1">
            <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 shrink-0" />
            <div className="bg-white dark:bg-gray-800 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
              <TypingDots />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <MessageInput roomId={roomId} />
    </div>
  );
}

// ─── Message row ──────────────────────────────────────────────────────────────

function MessageRow({ msg, isMe, showAvatar, showTime, showSeen, seenByUser }: {
  msg: Message;
  isMe: boolean;
  showAvatar: boolean;
  showTime: boolean;
  showSeen: boolean;
  seenByUser?: { id: string; username: string; avatarUrl?: string | null };
}) {
  const senderName = msg.user?.username ?? 'Unknown';

  function handleDelete() {
    getSocket().emit('delete_message', { messageId: msg.id });
  }

  return (
    <div className={clsx('flex flex-col', isMe ? 'items-end' : 'items-start')}>
      <div className={clsx('flex items-end gap-2 group', isMe ? 'flex-row-reverse' : 'flex-row')}>
        {/* Avatar column */}
        {!isMe && (
          <div className="w-8 shrink-0 self-end">
            {showAvatar ? <MiniAvatar name={senderName} size="sm" /> : null}
          </div>
        )}

        {/* Bubble + actions */}
        <div className={clsx('flex items-center gap-1.5', isMe ? 'flex-row-reverse' : 'flex-row')}>
          {/* Bubble — break-words prevents overflow on long strings */}
          <div
            className={clsx(
              'max-w-[340px] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words min-w-0',
              isMe
                ? 'bg-gray-900 dark:bg-sage-700 text-white rounded-br-sm'
                : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 shadow-sm rounded-bl-sm',
              msg.deletedAt && 'opacity-40 italic'
            )}
          >
            {msg.deletedAt ? '[deleted]' : (msg.content ?? '')}
            {msg.editedAt && !msg.deletedAt && (
              <span className="text-[10px] opacity-50 ml-2">(edited)</span>
            )}
          </div>

          {/* Delete button */}
          {isMe && !msg.deletedAt && (
            <button
              onClick={handleDelete}
              title="Delete message"
              className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-all shrink-0"
            >
              <TrashIcon />
            </button>
          )}
        </div>
      </div>

      {/* Timestamp */}
      {showTime && (
        <span className={clsx('text-[11px] text-gray-400 mt-1', isMe ? 'pr-1' : 'pl-10')}>
          {format(new Date(msg.createdAt), 'h:mm a')}
        </span>
      )}

      {/* Read receipt — "Seen" with avatar */}
      {showSeen && seenByUser && (
        <div className="flex items-center gap-1 mt-0.5 pr-1">
          <span className="text-[10px] text-gray-400">Seen</span>
          <MiniAvatar name={seenByUser.username} url={seenByUser.avatarUrl} size="xs" />
        </div>
      )}
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function TypingDots() {
  return (
    <div className="flex gap-1 items-center h-4">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  );
}

function MiniAvatar({ name, url, size }: { name: string; url?: string | null; size: 'xs' | 'sm' | 'md' }) {
  const sz = size === 'md' ? 'w-9 h-9 text-sm' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-4 h-4 text-[8px]';
  const colors = ['bg-rose-200', 'bg-sky-200', 'bg-violet-200', 'bg-amber-200', 'bg-emerald-200'];
  const color = colors[(name.charCodeAt(0) ?? 0) % colors.length];
  return url
    ? <img src={url} className={`${sz} rounded-full object-cover shrink-0`} />
    : (
      <div className={`${sz} rounded-full ${color} flex items-center justify-center font-semibold text-gray-700 shrink-0`}>
        {name.slice(0, size === 'xs' ? 1 : 2).toUpperCase()}
      </div>
    );
}

function HeaderBtn({
  children, label, active, onClick,
}: {
  children: React.ReactNode;
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      title={label}
      onClick={onClick}
      className={clsx(
        'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
        active
          ? 'text-sage-600 bg-sage-100 dark:text-sage-300 dark:bg-sage-900/40'
          : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300'
      )}
    >
      {children}
    </button>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="17" x2="12" y2="22" />
      <path d="M5 17h14v-1.76a2 2 0 00-1.11-1.79l-1.78-.9A2 2 0 0115 10.76V6h1a2 2 0 000-4H8a2 2 0 000 4h1v4.76a2 2 0 01-1.11 1.79l-1.78.9A2 2 0 005 15.24V17z" />
    </svg>
  );
}
function TrashIcon() {
  return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>;
}
function MoreIcon() {
  return <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>;
}
