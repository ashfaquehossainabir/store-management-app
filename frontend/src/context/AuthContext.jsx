import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('sf-user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('sf-token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('sf-user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('sf-token');
        localStorage.removeItem('sf-user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('sf-token', res.data.token);
    localStorage.setItem('sf-user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('sf-token', res.data.token);
    localStorage.setItem('sf-user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  /** Keeps the signed-in user and its saved copy in step after an account change. */
  const updateUser = (next) => {
    localStorage.setItem('sf-user', JSON.stringify(next));
    setUser(next);
  };

  const logout = () => {
    localStorage.removeItem('sf-token');
    localStorage.removeItem('sf-user');
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
