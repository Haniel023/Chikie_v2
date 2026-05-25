import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/auth';
import { useChatStore } from '../store/chat';
import { useThemeStore, Theme } from '../store/theme';
import {
  isPushSupported, getPushPermission,
  registerPushNotifications, unregisterPushNotifications,
} from '../lib/pushNotifications';
import clsx from 'clsx';

export default function SettingsPanel() {
  const { user, logout } = useAuthStore();
  const { setNavView } = useChatStore();
  const { theme, setTheme } = useThemeStore();
  const [sounds, setSounds] = useState(localStorage.getItem('chikie-sounds') !== 'false');
  const [pushPermission, setPushPermission] = useState<string>(getPushPermission());
  const [pushLoading, setPushLoading] = useState(false);

  const initials = user?.username?.slice(0, 2).toUpperCase() ?? '??';

  useEffect(() => {
    setPushPermission(getPushPermission());
  }, []);

  function toggleSounds() {
    const next = !sounds;
    setSounds(next);
    localStorage.setItem('chikie-sounds', String(next));
  }

  async function handlePushToggle() {
    setPushLoading(true);
    if (pushPermission === 'granted') {
      await unregisterPushNotifications();
      setPushPermission('default');
    } else {
      const ok = await registerPushNotifications();
      setPushPermission(ok ? 'granted' : Notification.permission);
    }
    setPushLoading(false);
  }

  const themes: { value: Theme; label: string; icon: string }[] = [
    { value: 'light', label: 'Light', icon: '☀️' },
    { value: 'dark',  label: 'Dark',  icon: '🌙' },
    { value: 'system',label: 'System',icon: '💻' },
  ];

  return (
    <main className="flex-1 flex flex-col overflow-hidden bg-sage-50 dark:bg-gray-900">
      {/* Header */}
      <header className="flex items-center gap-3 px-6 py-4 bg-white dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700 shrink-0">
        <button
          onClick={() => setNavView('messages')}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-300 transition-colors mr-1"
          title="Back"
        >
          <BackIcon />
        </button>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 text-sm">Settings</h2>
      </header>

      <div className="flex-1 overflow-y-auto p-6 max-w-lg mx-auto w-full space-y-4">
        {/* Profile card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-sage-200 flex items-center justify-center text-sage-800 text-xl font-bold shrink-0">
              {user?.avatarUrl
                ? <img src={user.avatarUrl} className="w-16 h-16 rounded-full object-cover" />
                : initials}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 dark:text-gray-100 text-lg truncate">@{user?.username}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
            </div>
          </div>
        </div>

        {/* Info rows */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm divide-y divide-gray-50 dark:divide-gray-700">
          <SettingRow label="Username" value={`@${user?.username}`} />
          <SettingRow label="Email" value={user?.email ?? '—'} />
        </div>

        {/* Theme */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Appearance</p>
          <div className="flex gap-2">
            {themes.map((t) => (
              <button
                key={t.value}
                onClick={() => setTheme(t.value)}
                className={clsx(
                  'flex-1 flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 text-sm font-medium transition-all',
                  theme === t.value
                    ? 'border-sage-500 bg-sage-50 dark:bg-sage-900/30 text-sage-700 dark:text-sage-300'
                    : 'border-gray-100 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-gray-200 dark:hover:border-gray-600'
                )}
              >
                <span className="text-xl">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm divide-y divide-gray-50 dark:divide-gray-700">
          {/* Sound toggle */}
          <div className="flex items-center justify-between px-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Notification Sound</p>
              <p className="text-xs text-gray-400">Play a chime for new messages</p>
            </div>
            <Toggle enabled={sounds} onChange={toggleSounds} />
          </div>

          {/* Push toggle */}
          {isPushSupported() && (
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Browser Notifications</p>
                <p className="text-xs text-gray-400">
                  {pushPermission === 'denied'
                    ? 'Blocked — enable in browser settings'
                    : pushPermission === 'granted'
                      ? 'Enabled — notified even when tab is closed'
                      : 'Get notified when new messages arrive'}
                </p>
              </div>
              {pushPermission !== 'denied' && (
                <Toggle
                  enabled={pushPermission === 'granted'}
                  onChange={handlePushToggle}
                  loading={pushLoading}
                />
              )}
              {pushPermission === 'denied' && (
                <span className="text-xs text-red-400">Blocked</span>
              )}
            </div>
          )}
        </div>

        {/* Danger zone */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-3.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-sm font-medium"
          >
            <LogOutIcon />
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5">
      <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{value}</span>
    </div>
  );
}

function Toggle({ enabled, onChange, loading }: { enabled: boolean; onChange: () => void; loading?: boolean }) {
  return (
    <button
      onClick={onChange}
      disabled={loading}
      className={clsx(
        'relative w-10 h-6 rounded-full transition-colors shrink-0',
        enabled ? 'bg-sage-500' : 'bg-gray-200 dark:bg-gray-600',
        loading && 'opacity-50 cursor-not-allowed'
      )}
    >
      <span className={clsx(
        'absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform',
        enabled ? 'translate-x-5' : 'translate-x-1'
      )} />
    </button>
  );
}

function BackIcon() {
  return <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>;
}
function LogOutIcon() {
  return <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>;
}
