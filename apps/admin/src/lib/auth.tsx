import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';

export interface Me {
  id: string;
  email: string;
  name: string | null;
  role: 'super_admin' | 'editor';
}

interface AuthValue {
  me: Me | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    api<Me>('/auth/me')
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  if (me === undefined) return <p className="p-6">Loading…</p>;
  const value: AuthValue = {
    me,
    login: async (email, password) =>
      setMe(await api<Me>('/auth/login', { method: 'POST', json: { email, password } })),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' });
      setMe(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
