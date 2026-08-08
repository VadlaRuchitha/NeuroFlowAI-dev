import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(persist((set) => ({
  token: null, user: null,
  setSession: ({ token, user }) => { localStorage.setItem('neuroflow-token', token); set({ token, user }); },
  logout: () => { localStorage.removeItem('neuroflow-token'); set({ token: null, user: null }); }
}), { name: 'neuroflow-auth', partialize: ({ token, user }) => ({ token, user }) }));
