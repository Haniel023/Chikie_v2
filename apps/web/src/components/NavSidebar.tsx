import { useState } from 'react';
import { useAuthStore } from '../store/auth';
import { useChatStore, NavView } from '../store/chat';

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
  </svg>
);
const ComposeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);
const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);
const LogOutIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

export default function NavSidebar() {
  const { logout, user } = useAuthStore();
  const { setActiveRoom, navView, setNavView, unreadCounts } = useChatStore();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const initials = user?.username?.slice(0, 2).toUpperCase() ?? '??';
  const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  function goHome() { setNavView('messages'); setActiveRoom(null); }
  function goCompose() { setNavView('compose'); setActiveRoom(null); }
  function goSettings() { setNavView('settings'); setActiveRoom(null); }

  return (
    <aside className="w-14 flex flex-col items-center py-4 bg-white dark:bg-gray-800 border-r border-gray-100 dark:border-gray-700 shrink-0 relative">
      {/* Logo */}
      <div className="w-9 h-9 rounded-xl bg-gray-900 dark:bg-sage-700 flex items-center justify-center mb-6 shrink-0">
        <span className="text-white text-xs font-bold tracking-wide">CH</span>
      </div>

      <nav className="flex flex-col items-center gap-1 flex-1">
        {/* Messages with unread badge */}
        <div className="relative">
          <NavBtn label="Messages" active={navView === 'messages'} onClick={goHome}>
            <ChatIcon />
          </NavBtn>
          {totalUnread > 0 && navView !== 'messages' && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-1 leading-none pointer-events-none">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </div>

        <NavBtn label="New DM" active={navView === 'compose'} onClick={goCompose}>
          <ComposeIcon />
        </NavBtn>
      </nav>

      <div className="flex flex-col items-center gap-2 mt-auto">
        <NavBtn label="Settings" active={navView === 'settings'} onClick={goSettings}>
          <SettingsIcon />
        </NavBtn>

        {/* Avatar with profile menu */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu((v) => !v)}
            title={user?.username ?? 'Profile'}
            className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-transparent hover:ring-sage-300 transition-all"
          >
            {user?.avatarUrl
              ? <img src={user.avatarUrl} className="w-full h-full object-cover" />
              : (
                <div className="w-full h-full bg-sage-200 flex items-center justify-center text-sage-800 text-xs font-semibold">
                  {initials}
                </div>
              )}
          </button>

          {showProfileMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowProfileMenu(false)} />
              <div className="absolute left-10 bottom-0 z-20 w-48 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 py-1.5 text-sm">
                <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700">
                  <p className="font-medium text-gray-800 dark:text-gray-100 truncate">@{user?.username}</p>
                  <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={() => { setShowProfileMenu(false); goSettings(); }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  <SettingsIcon />
                  Settings
                </button>
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <LogOutIcon />
                  Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

function NavBtn({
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
      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
        active
          ? 'bg-gray-900 dark:bg-sage-700 text-white'
          : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200'
      }`}
    >
      {children}
    </button>
  );
}
