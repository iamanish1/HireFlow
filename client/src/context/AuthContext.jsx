import { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { services } from '../services/index.js';
import { getSession, saveSession } from '../services/session.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const cache = useQueryClient();
  const [user, setUser] = useState(null);
  const [restoring, setRestoring] = useState(() => !!getSession());
  const [restoreError, setRestoreError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const staleSession = () => {
      setUser(null);
      setRestoring(false);
      cache.clear();
    };
    window.addEventListener('hireflow:unauthorized', staleSession);
    const saved = getSession();
    if (saved) {
      services.getMe().then(({ data }) => {
        if (!active || getSession()?.token !== saved.token) return;
        saveSession({ token: saved.token, user: data });
        setUser(data);
      })
        .catch((error) => {
          if (!active) return;
          if (error.status === 401) saveSession(null);
          else setRestoreError(error);
        })
        .finally(() => { if (active) setRestoring(false); });
    }
    return () => { active = false; window.removeEventListener('hireflow:unauthorized', staleSession); };
  }, [cache, retry]);

  async function startSession(sessionRequest) {
    const session = await sessionRequest;
    cache.clear();
    saveSession({ token: session.token, user: session.user });
    setUser(session.user);
  }
  const login = (credentials) => startSession(services.login(credentials));
  const register = (credentials) => startSession(services.register(credentials));

  async function logout() {
    await services.logout();
    cache.clear();
    setUser(null);
    setRestoreError(null);
    setRestoring(false);
  }

  return <AuthContext.Provider value={{ user, restoring, restoreError, login, register, logout,
    retrySession: () => { setRestoreError(null); setRestoring(true); setRetry((value) => value + 1); } }}>
    {children}
  </AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
export const useRecruiter = () => useAuth().user?.role === 'recruiter';
