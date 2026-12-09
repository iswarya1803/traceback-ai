import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiFetch, setAuthTokenGetter } from '../services/apiClient';
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
  signInWithEmailFirebase,
  signInWithGoogleFirebase,
  signOutFirebase,
  signUpWithEmailFirebase
} from '../services/firebaseClient';
import type { HealthStatus, UserProfile, UserRole } from '../types/api';

interface DemoSession {
  uid: string;
  displayName: string;
  role: UserRole;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  health: HealthStatus | null;
  isDemoSession: boolean;
  signInDemo: (uid: string, role: UserRole, displayName: string) => Promise<void>;
  signInGoogle: (role?: UserRole) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, displayName: string, role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_STORAGE_KEY = 'traceback_demo_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [demoSession, setDemoSession] = useState<DemoSession | null>(() => {
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as DemoSession) : null;
    } catch {
      return null;
    }
  });

  const refreshHealth = useCallback(async () => {
    try {
      const status = await apiFetch<HealthStatus>('/api/health');
      setHealth(status);
    } catch {
      // Server might still be starting up
    }
  }, []);

  useEffect(() => {
    setAuthTokenGetter(async () => {
      if (demoSession) {
        return `demo:${demoSession.uid}:${demoSession.role}:${demoSession.displayName}`;
      }
      const fbAuth = getFirebaseAuth();
      if (fbAuth?.currentUser) {
        return fbAuth.currentUser.getIdToken();
      }
      return null;
    });
  }, [demoSession]);

  useEffect(() => {
    let active = true;

    async function init() {
      await refreshHealth();

      if (demoSession) {
        try {
          const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
          if (active) setUser(res.user);
        } catch {
          if (active) {
            setUser({
              uid: demoSession.uid,
              email: `${demoSession.uid}@demo.traceback.ai`,
              displayName: demoSession.displayName,
              role: demoSession.role,
              createdAt: new Date().toISOString()
            });
          }
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      const fbAuth = getFirebaseAuth();
      if (!fbAuth || !isFirebaseClientConfigured) {
        if (active) setLoading(false);
        return;
      }

      const unsub = onAuthStateChanged(fbAuth, async (fbUser) => {
        if (!fbUser) {
          if (active) {
            setUser(null);
            setLoading(false);
          }
          return;
        }
        try {
          const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
          if (active) setUser(res.user);
        } catch {
          if (active) setUser(null);
        } finally {
          if (active) setLoading(false);
        }
      });

      return () => unsub();
    }

    init();
    return () => {
      active = false;
    };
  }, [demoSession, refreshHealth]);

  const signInDemo = useCallback(async (uid: string, role: UserRole, displayName: string) => {
    const next: DemoSession = { uid, role, displayName };
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    setDemoSession(next);
    setAuthTokenGetter(async () => `demo:${uid}:${role}:${displayName}`);
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'POST',
      body: JSON.stringify({ displayName, role })
    });
    setUser(res.user);
  }, []);

  const signInGoogle = useCallback(async (role: UserRole = 'owner') => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoSession(null);
    const cred = await signInWithGoogleFirebase();
    const token = await cred.user.getIdToken();
    setAuthTokenGetter(async () => token);
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'POST',
      body: JSON.stringify({
        displayName: cred.user.displayName || cred.user.email || 'TraceBack User',
        role
      })
    });
    setUser(res.user);
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoSession(null);
    const cred = await signInWithEmailFirebase(email, password);
    const token = await cred.user.getIdToken();
    setAuthTokenGetter(async () => token);
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
    setUser(res.user);
  }, []);

  const signUpEmail = useCallback(
    async (email: string, password: string, displayName: string, role: UserRole) => {
      localStorage.removeItem(DEMO_STORAGE_KEY);
      setDemoSession(null);
      const cred = await signUpWithEmailFirebase(email, password);
      const token = await cred.user.getIdToken();
      setAuthTokenGetter(async () => token);
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'POST',
        body: JSON.stringify({ displayName, role })
      });
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(async () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoSession(null);
    await signOutFirebase();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        health,
        isDemoSession: Boolean(demoSession),
        signInDemo,
        signInGoogle,
        signInEmail,
        signUpEmail,
        logout,
        refreshHealth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
