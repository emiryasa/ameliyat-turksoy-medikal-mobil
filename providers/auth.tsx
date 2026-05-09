import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { apiPostJson, configureApi, resetApiUnauthorizedLatch } from '@/utils/api';
import { showErrorToast } from '@/utils/toast';

type AuthCredentials = { username: string; password: string };
type LoginArgs = AuthCredentials & { remember?: boolean };

export type AuthUser = {
  FullName: string;
  UserName: string;
  Email: string;
  Token: string;
  RoleCode?: string;
  Title?: string;
  Company?: string;
  IsAdmin?: boolean;
};

type LoginResponse = {
  Result?: AuthUser;
  Succeded: boolean;
  ErrorId?: number;
  Message?: string;
};

type AuthContextValue = {
  isReady: boolean;
  isLoggedIn: boolean;
  user: AuthUser | null;
  login: (args: LoginArgs) => Promise<void>;
  register: (args: AuthCredentials) => Promise<void>;
  logout: () => Promise<void>;
};

const AUTH_KEY = 'auth:isLoggedIn';
const AUTH_USER_KEY = 'auth:user';

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    // URL-safe base64 → standard base64
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '=='.slice(0, (4 - (base64.length % 4)) % 4);
    const decoded = JSON.parse(globalThis.atob(padded));
    if (!decoded.exp) return false;
    return decoded.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    configureApi({
      getToken: () => userRef.current?.Token ?? null,
      onUnauthorized: async (message) => {
        await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        setIsLoggedIn(false);
        setUser(null);
        const text =
          message.trim() || 'Oturumunuzun süresi dolmuştur. Lütfen yeniden giriş yapınız.';
        setTimeout(() => {
          showErrorToast({
            title: 'Oturum sona erdi',
            message: text,
          });
        }, 150);
      },
    });
  // configureApi yalnızca mount'ta çağrılır; token ref üzerinden okunur
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [raw, rawUser] = await Promise.all([
          AsyncStorage.getItem(AUTH_KEY),
          AsyncStorage.getItem(AUTH_USER_KEY),
        ]);
        if (!cancelled) {
          const parsedUser: AuthUser | null = rawUser ? (JSON.parse(rawUser) as AuthUser) : null;
          const tokenValid = parsedUser?.Token ? !isTokenExpired(parsedUser.Token) : false;
          if (raw === '1' && tokenValid) {
            setIsLoggedIn(true);
            setUser(parsedUser);
          } else {
            await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
            setIsLoggedIn(false);
            setUser(null);
          }
        }
      } finally {
        if (!cancelled) setIsReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isReady,
      isLoggedIn,
      user,
      login: async (args) => {
        const resp = await apiPostJson<LoginResponse>('/api/account/login', {
          SiteCode: 'turksoy_web',
          Language: 'tr',
          UserName: args.username,
          Password: args.password,
        });

        if (!resp?.Succeded) {
          throw new Error(resp.Message);
        }

        if (!resp?.Result?.Token) throw new Error('Token bulunamadı');

        setUser(resp.Result);
        setIsLoggedIn(true);
        resetApiUnauthorizedLatch();

        if (args.remember === false) {
          await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        } else {
          await AsyncStorage.multiSet([
            [AUTH_KEY, '1'],
            [AUTH_USER_KEY, JSON.stringify(resp.Result)],
          ]);
        }
      },
      register: async (_args) => {
        await AsyncStorage.setItem(AUTH_KEY, '1');
        setIsLoggedIn(true);
      },
      logout: async () => {
        await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        setUser(null);
        setIsLoggedIn(false);
      },
    }),
    [isLoggedIn, isReady, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

