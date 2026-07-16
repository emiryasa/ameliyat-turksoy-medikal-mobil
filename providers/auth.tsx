import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  apiPostJson,
  configureApi,
  resetApiUnauthorizedLatch,
} from "@/utils/api";
import { showErrorToast, showSuccessToast } from "@/utils/toast";

type AuthCredentials = { username: string; password: string };
type LoginArgs = AuthCredentials & { remember?: boolean };

export type CompanyInfo = {
  Code: string;
  Name: string;
  Id: number;
  BranchList?: any[];
  RowGuid?: string;
};

export type SessionRole = {
  Code: string;
  Name: string;
  IsAdmin: boolean;
};

export type AuthUser = {
  FullName: string;
  UserName: string;
  Email: string;
  Token: string;
  RoleCode?: string;
  Title?: string;
  Company?: string;
  IsAdmin?: boolean;
  // Session state info
  UserId?: number;
  Language?: string;
  ActiveRole?: SessionRole;
  ActiveCompany?: CompanyInfo;
  AllowedCompanies?: CompanyInfo[];
};

type LoginResponse = {
  Result?: AuthUser;
  Succeded: boolean;
  ErrorId?: number;
  Message?: string;
};

type StateResponse = {
  Result?: {
    Session?: {
      Token?: string;
      ActiveCompany?: CompanyInfo;
      AllowedCompanies?: CompanyInfo[];
      ActiveRole?: SessionRole;
      UserId?: number;
      Language?: string;
    };
  };
  Succeded: boolean;
};

type AuthContextValue = {
  isReady: boolean;
  isLoggedIn: boolean;
  user: AuthUser | null;
  activeCompany: CompanyInfo | null;
  allowedCompanies: CompanyInfo[];
  login: (args: LoginArgs) => Promise<void>;
  register: (args: AuthCredentials) => Promise<void>;
  logout: () => Promise<void>;
  switchCompany: (companyId: number) => Promise<void>;
};

const AUTH_KEY = "auth:isLoggedIn";
const AUTH_USER_KEY = "auth:user";
const APP_SITE = "turksoy_web";

function stateRequestBody() {
  return { Site: APP_SITE, Language: "tr" };
}

/** Metro / Xcode / Android logcat'te `[Auth/state]` ile filtreleyin */
const DEBUG_STATE = __DEV__;

function debugLogState(label: string, stateResp: StateResponse) {
  if (!DEBUG_STATE) return;
  const session = stateResp.Result?.Session;
  console.log(`[Auth/state] ${label} — raw response`, stateResp);
  console.log(`[Auth/state] ${label} — özet`, {
    Succeded: stateResp.Succeded,
    hasSession: Boolean(session),
    ActiveCompany: session?.ActiveCompany ?? null,
    AllowedCompanies: session?.AllowedCompanies ?? null,
    allowedCount: session?.AllowedCompanies?.length ?? 0,
    ActiveRole: session?.ActiveRole ?? null,
    UserId: session?.UserId,
    tokenPrefix: session?.Token?.slice(0, 24),
  });
}

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    // URL-safe base64 → standard base64
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "==".slice(0, (4 - (base64.length % 4)) % 4);
    const decoded = JSON.parse(globalThis.atob(padded));
    if (!decoded.exp) return false;
    return decoded.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applySessionToUser(
  current: AuthUser,
  session: NonNullable<StateResponse["Result"]>["Session"],
): AuthUser {
  return {
    ...current,
    ActiveCompany: session?.ActiveCompany ?? undefined,
    AllowedCompanies: session?.AllowedCompanies ?? undefined,
    ActiveRole: session?.ActiveRole ?? undefined,
    Token: session?.Token ?? current.Token,
    UserId: session?.UserId ?? current.UserId,
    Language: session?.Language ?? current.Language,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeCompany, setActiveCompany] = useState<CompanyInfo | null>(null);
  const [allowedCompanies, setAllowedCompanies] = useState<CompanyInfo[]>([]);

  const userRef = useRef(user);
  userRef.current = user;

  const hydrateSessionState = async (
    baseUser: AuthUser,
    label: string,
  ): Promise<AuthUser> => {
    try {
      const stateResp = await apiPostJson<StateResponse>(
        "/api/web/state",
        stateRequestBody(),
      );
      debugLogState(label, stateResp);
      if (!stateResp?.Succeded || !stateResp?.Result?.Session) {
        if (DEBUG_STATE) {
          console.warn(`[Auth/state] ${label} — Session yok veya Succeded=false`);
        }
        return baseUser;
      }
      return applySessionToUser(baseUser, stateResp.Result.Session);
    } catch (e) {
      if (DEBUG_STATE) {
        console.error(`[Auth/state] ${label} — istek hatası`, e);
      }
      throw e;
    }
  };

  const persistUser = async (nextUser: AuthUser) => {
    userRef.current = nextUser;
    setUser(nextUser);
    setActiveCompany(nextUser.ActiveCompany ?? null);
    setAllowedCompanies(nextUser.AllowedCompanies ?? []);
    await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
  };

  useEffect(() => {
    configureApi({
      getToken: () => userRef.current?.Token ?? null,
      getCompanyId: () => userRef.current?.ActiveCompany?.Id ?? null,
      onUnauthorized: async (message) => {
        await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        setIsLoggedIn(false);
        setUser(null);
        const text =
          message.trim() ||
          "Oturumunuzun süresi dolmuştur. Lütfen yeniden giriş yapınız.";
        setTimeout(() => {
          showErrorToast({
            title: "Oturum sona erdi",
            message: text,
          });
        }, 150);
      },
    });
    // configureApi yalnızca mount'ta çağrılır; token ref üzerinden okunur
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
          const parsedUser: AuthUser | null = rawUser
            ? (JSON.parse(rawUser) as AuthUser)
            : null;
          const tokenValid = parsedUser?.Token
            ? !isTokenExpired(parsedUser.Token)
            : false;
          if (raw === "1" && tokenValid && parsedUser) {
            setIsLoggedIn(true);
            userRef.current = parsedUser;
            setUser(parsedUser);
            try {
              const hydrated = await hydrateSessionState(parsedUser, "restore");
              if (!cancelled) {
                userRef.current = hydrated;
                setUser(hydrated);
                setActiveCompany(hydrated.ActiveCompany ?? null);
                setAllowedCompanies(hydrated.AllowedCompanies ?? []);
                await AsyncStorage.setItem(
                  AUTH_USER_KEY,
                  JSON.stringify(hydrated),
                );
              }
            } catch {
              setActiveCompany(parsedUser.ActiveCompany ?? null);
              setAllowedCompanies(parsedUser.AllowedCompanies ?? []);
            }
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
      activeCompany,
      allowedCompanies,
      login: async (args) => {
        const resp = await apiPostJson<LoginResponse>("/api/account/login", {
          SiteCode: APP_SITE,
          Language: "tr",
          UserName: args.username,
          Password: args.password,
        });

        if (!resp?.Succeded) {
          throw new Error(resp.Message);
        }

        if (!resp?.Result?.Token) throw new Error("Token bulunamadı");

        const userData = resp.Result;
        userRef.current = userData;
        setUser(userData);
        setIsLoggedIn(true);
        resetApiUnauthorizedLatch();

        const hydrated = await hydrateSessionState(userData, "login");
        setActiveCompany(hydrated.ActiveCompany ?? null);
        setAllowedCompanies(hydrated.AllowedCompanies ?? []);
        userRef.current = hydrated;
        setUser(hydrated);

        if (args.remember === false) {
          await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        } else {
          await AsyncStorage.multiSet([
            [AUTH_KEY, "1"],
            [AUTH_USER_KEY, JSON.stringify(hydrated)],
          ]);
        }
      },
      register: async (_args) => {
        await AsyncStorage.setItem(AUTH_KEY, "1");
        setIsLoggedIn(true);
      },
      logout: async () => {
        await AsyncStorage.multiRemove([AUTH_KEY, AUTH_USER_KEY]);
        setUser(null);
        setIsLoggedIn(false);
        setActiveCompany(null);
        setAllowedCompanies([]);
      },
      switchCompany: async (companyId: number) => {
        if (!userRef.current) throw new Error("Kullanıcı oturum açmamış");

        try {
          await apiPostJson(`/api/Web/switch-company/${companyId}`, {
            Site: APP_SITE,
          });

          const stateResp = await apiPostJson<StateResponse>(
            "/api/web/state",
            stateRequestBody(),
          );
          debugLogState(`switch-company/${companyId}`, stateResp);

          if (!stateResp?.Succeded || !stateResp?.Result?.Session) {
            throw new Error("Şirket durumu alınamadı");
          }

          const session = stateResp.Result.Session;
          const updatedUser = applySessionToUser(userRef.current, session);
          await persistUser(updatedUser);

          showSuccessToast({
            title: "Başarılı",
            message: `${session.ActiveCompany?.Name ?? "Şirket"} seçildi`,
          });
        } catch (e) {
          const message =
            e instanceof Error ? e.message : "Şirket değişimi başarısız";
          showErrorToast({
            title: "Hata",
            message,
          });
          throw e;
        }
      },
    }),
    [isLoggedIn, isReady, user, activeCompany, allowedCompanies],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
