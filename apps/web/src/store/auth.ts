import { create } from 'zustand';
import { api } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  fetchMe: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  loading: true,

  login(token, user) {
    localStorage.setItem('token', token);
    set({ token, user });
    connectSocket();
  },

  logout() {
    localStorage.removeItem('token');
    disconnectSocket();
    set({ token: null, user: null });
  },

  async fetchMe() {
    const token = localStorage.getItem('token');
    if (!token) { set({ loading: false }); return; }
    try {
      const { data } = await api.get('/users/me');
      set({ user: data, loading: false });
      connectSocket();
    } catch {
      localStorage.removeItem('token');
      set({ user: null, token: null, loading: false });
    }
  },
}));
