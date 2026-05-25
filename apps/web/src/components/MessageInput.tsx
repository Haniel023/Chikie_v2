import { useState, useRef, useCallback } from 'react';
import { getSocket } from '../lib/socket';

interface Props { roomId: string; }

export default function MessageInput({ roomId }: Props) {
  const [text, setText] = useState('');
  const typingRef = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>();

  const handleTyping = useCallback(() => {
    const socket = getSocket();
    if (!typingRef.current) {
      typingRef.current = true;
      socket.emit('typing_start', { roomId });
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      typingRef.current = false;
      socket.emit('typing_stop', { roomId });
    }, 2000);
  }, [roomId]);

  function send() {
    const content = text.trim();
    if (!content) return;
    const socket = getSocket();
    socket.emit('send_message', { roomId, content });
    setText('');
    // Stop typing
    clearTimeout(typingTimer.current);
    if (typingRef.current) {
      typingRef.current = false;
      socket.emit('typing_stop', { roomId });
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }

  return (
    <div className="px-6 py-4 bg-sage-50 shrink-0">
      <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-2xl px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-sage-300 focus-within:border-transparent transition">
        <MicIcon />
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); handleTyping(); }}
          onKeyDown={onKeyDown}
          placeholder="Write a Message"
          className="flex-1 bg-transparent outline-none text-sm text-gray-700 placeholder:text-gray-400"
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          className="w-8 h-8 rounded-full bg-gray-900 flex items-center justify-center text-white shrink-0 disabled:opacity-30 hover:bg-gray-700 transition-colors"
        >
          <SendIcon />
        </button>
      </div>
    </div>
  );
}

function MicIcon() {
  return <svg className="w-4 h-4 text-gray-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" /><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" /></svg>;
}

function SendIcon() {
  return <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z" /></svg>;
}
