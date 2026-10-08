import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../../api/auth.api';
import { authStorage } from './auth.storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authStorage.getUser());
  const [loading, setLoading] = useState(Boolean(authStorage.getAccessToken()));

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (!authStorage.getAccessToken()) {
        if (active) setLoading(false);
        return;
      }

      try {
        const me = await authApi.me();
        if (String(me?.role || '').toUpperCase() !== 'ADMIN') {
          authStorage.clear();
          if (active) setUser(null);
          return;
        }
        authStorage.saveSession({ user: me });
        if (active) setUser(me);
      } catch {
        authStorage.clear();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const result = await authApi.login(email, password);
    if (String(result?.user?.role || '').toUpperCase() !== 'ADMIN') {
      authStorage.clear();
      throw new Error('This account does not have administrator access.');
    }
    authStorage.saveSession(result);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Local logout should still succeed if the server session is already gone.
    } finally {
      authStorage.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, authenticated: Boolean(user) }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
