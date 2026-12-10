import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);
const apiBaseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
axios.defaults.baseURL = apiBaseURL;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('mindcampus_token') || '');
  const [role, setRole] = useState(localStorage.getItem('mindcampus_role') || 'student');
  const [authLoading, setAuthLoading] = useState(Boolean(token));

  useEffect(() => {
    if (token) {
      localStorage.setItem('mindcampus_token', token);
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      localStorage.removeItem('mindcampus_token');
      delete axios.defaults.headers.common.Authorization;
    }
  }, [token]);

  useEffect(() => {
    if (role) {
      localStorage.setItem('mindcampus_role', role);
    } else {
      localStorage.removeItem('mindcampus_role');
    }
  }, [role]);

  useEffect(() => {
    if (!token) {
      setAuthLoading(false);
      return;
    }
    if (user) {
      setAuthLoading(false);
      return;
    }

    axios
      .get('/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        setUser(response.data);
        setRole(response.data.role);
      })
      .catch(() => {
        setToken('');
        setUser(null);
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, [token, user]);

  const login = async (email, password) => {
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);

    const response = await axios.post('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const nextToken = response.data.access_token;
    setToken(nextToken);
    const meResponse = await axios.get('/auth/me', {
      headers: { Authorization: `Bearer ${nextToken}` },
    });
    const authenticatedUser = meResponse.data;
    setRole(authenticatedUser.role);
    setUser(authenticatedUser);
    return authenticatedUser;
  };

  const signup = async (account) => {
    await axios.post('/auth/signup', account, {
      headers: { 'Content-Type': 'application/json' },
    });
    return login(account.email, account.password);
  };

  const logout = () => {
    setToken('');
    setRole('student');
    setUser(null);
    localStorage.removeItem('mindcampus_token');
    localStorage.removeItem('mindcampus_role');
    delete axios.defaults.headers.common.Authorization;
  };

  const value = useMemo(
    () => ({
      user,
      token,
      role,
      authLoading,
      login,
      signup,
      logout,
    }),
    [user, token, role, authLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
