import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { api, setToken, clearToken } from '@/src/api';
import { storage } from '@/src/utils/storage';

type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const TOKEN_KEY = 'plc_session_token';

async function processSessionId(sessionId: string): Promise<User | null> {
  const data = await api.createSession(sessionId);
  await setToken(data.session_token);
  return data.user as User;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    try {
      // On web: check URL hash for session_id first
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const hash = window.location.hash || '';
        const query = window.location.search || '';
        let sid: string | null = null;
        const hashMatch = hash.match(/session_id=([^&]+)/);
        const queryMatch = query.match(/session_id=([^&]+)/);
        if (hashMatch) sid = decodeURIComponent(hashMatch[1]);
        else if (queryMatch) sid = decodeURIComponent(queryMatch[1]);

        if (sid) {
          try {
            const u = await processSessionId(sid);
            setUser(u);
            window.history.replaceState(null, '', window.location.pathname);
            setLoading(false);
            return;
          } catch (e) {
            console.warn('Session exchange failed', e);
          }
        }
      } else {
        // Mobile cold-start deep-link check
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl) {
          const m = initialUrl.match(/session_id=([^&]+)/);
          if (m) {
            try {
              const u = await processSessionId(decodeURIComponent(m[1]));
              setUser(u);
              setLoading(false);
              return;
            } catch (e) {
              console.warn('Cold-start session exchange failed', e);
            }
          }
        }
      }

      // Check stored token
      const token = await storage.secureGet<string>(TOKEN_KEY, '');
      if (token) {
        try {
          const me = await api.me();
          setUser(me);
        } catch {
          await clearToken();
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const signInWithGoogle = useCallback(async () => {
    let redirectUrl: string;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      redirectUrl = window.location.origin + '/';
    } else {
      redirectUrl = Linking.createURL('auth');
    }
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.href = authUrl;
      return;
    }

    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    if (result.type !== 'success' || !result.url) return;
    const m = result.url.match(/session_id=([^&]+)/);
    if (!m) return;
    const u = await processSessionId(decodeURIComponent(m[1]));
    setUser(u);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
