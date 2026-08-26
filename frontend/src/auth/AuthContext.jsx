import { createContext, useContext, useMemo, useState } from 'react';
import {
  clearUser,
  loadUser,
  login as loginRequest,
  normalizeAuthUser,
  saveUser,
  signup as signupRequest,
} from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadUser());

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      studentId: user?.studentId || null,
      course: user?.course || user?.stream || null,
      targetExam: user?.targetExam || null,
      async signup(payload) {
        const data = await signupRequest(payload);
        const next = normalizeAuthUser(data.user);
        saveUser(next);
        setUser(next);
        return next;
      },
      async login(payload) {
        const data = await loginRequest(payload);
        const next = normalizeAuthUser(data.user);
        saveUser(next);
        setUser(next);
        return next;
      },
      setSession(user) {
        saveUser(user);
        setUser(user);
        return user;
      },
      logout() {
        clearUser();
        setUser(null);
      },
    }),
    [user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
