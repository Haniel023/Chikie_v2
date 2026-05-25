import { create } from 'zustand';

export type Theme = 'light' | 'dark' | 'system';

interface ThemeState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  applyTheme: () => void;
}

function getSystemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyDark(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: (localStorage.getItem('chikie-theme') as Theme) ?? 'light',

  setTheme: (theme) => {
    localStorage.setItem('chikie-theme', theme);
    set({ theme });
    get().applyTheme();
  },

  applyTheme: () => {
    const { theme } = get();
    if (theme === 'dark') applyDark(true);
    else if (theme === 'light') applyDark(false);
    else applyDark(getSystemDark());
  },
}));

// Listen for OS theme changes when 'system' is selected
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const store = useThemeStore.getState();
    if (store.theme === 'system') store.applyTheme();
  });
}
