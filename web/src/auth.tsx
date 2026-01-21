import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGetMe, type User } from './api';

type AuthContextValue = {
  token: string | null;
  user: User | null;
  loading: boolean;
  login: (token: string) => void;
  logout: () => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const login = useCallback((nextToken: string) => {
    localStorage.setItem('token', nextToken);
    setToken(nextToken);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let ignore = false;

    async function load() {
      if (!token) {
        if (!ignore) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      if (!ignore) setLoading(true);

      try {
        const me = await apiGetMe(token);
        if (!ignore) setUser(me);
      } catch {
        if (!ignore) {
          setUser(null);
          localStorage.removeItem('token');
          setToken(null);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void load();

    return () => {
      ignore = true;
    };
  }, [token]);

  const value = useMemo<AuthContextValue>(() => {
    return { token, user, loading, login, logout };
  }, [token, user, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('AuthProvider is missing');
  return ctx;
}
