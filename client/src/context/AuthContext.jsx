import { createContext, useContext, useEffect, useRef, useState } from 'react';
import api from '../api';
import {
  clearStoredAuth,
  getStoredToken,
  persistAuth,
  persistCachedUser,
  readCachedUser,
} from '../authStorage';

const AuthContext = createContext(null);
let sessionRequest;

const getCurrentUser = () => {
  if (!sessionRequest) {
    sessionRequest = api.get('/auth/me').finally(() => {
      sessionRequest = null;
    });
  }
  return sessionRequest;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionVersion = useRef(0);

  useEffect(() => {
    let active = true;
    const version = sessionVersion.current;

    readCachedUser();
    if (!getStoredToken()) {
      clearStoredAuth();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return () => {
        active = false;
      };
    }

    getCurrentUser()
      .then(({ data }) => {
        if (version !== sessionVersion.current) return;
        if (!data?.data) throw new Error('Session verification returned no user');
        persistCachedUser(data.data);
        setUser(data.data);
      })
      .catch(() => {
        if (version !== sessionVersion.current) return;
        clearStoredAuth();
        setUser(null);
      })
      .finally(() => {
        if (active && version === sessionVersion.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const save = (data) => {
    sessionVersion.current += 1;
    persistAuth(data);
    setUser(data.user);
    setLoading(false);
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    save(data);
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    save(data);
  };

  const logout = () => {
    sessionVersion.current += 1;
    clearStoredAuth();
    setUser(null);
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}