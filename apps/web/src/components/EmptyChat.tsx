export default function EmptyChat() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400">
      <div className="w-16 h-16 rounded-2xl bg-white shadow flex items-center justify-center">
        <svg className="w-8 h-8 text-sage-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-500">Select a conversation</p>
      <p className="text-xs text-gray-400">or search to start a new DM</p>
    </div>
  );
}
