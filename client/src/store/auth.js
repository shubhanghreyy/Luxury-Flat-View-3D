import { create } from 'zustand';

const KEY = 'fe_admin_token';
const read = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** JWT lives in memory + sessionStorage (cleared when the tab closes). */
export const useAuth = create((set) => ({
  token: read(),
  user: null,
  login: (token, user) => {
    sessionStorage.setItem(KEY, token);
    set({ token, user });
  },
  setUser: (user) => set({ user }),
  logout: () => {
    sessionStorage.removeItem(KEY);
    set({ token: null, user: null });
  },
}));
