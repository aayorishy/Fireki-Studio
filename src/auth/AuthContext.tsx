import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getApiBase, setApiBase as persistApiBase, APP_VERSION } from '../config';

export interface AuthUser {
  id: string;
  username: string;
  nickname?: string;
  identify_num?: string;
  display_name?: string;
  bio?: string;
  avatar?: string;
  created_at?: number;
}

export type LoginStatus = 'idle' | 'waiting' | 'success' | 'error';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isChecking: boolean;
  isLoginOpen: boolean;
  loginStatus: LoginStatus;
  loginError: string | null;
  apiBase: string;
  openLogin: () => void;
  closeLogin: () => void;
  startLogin: () => Promise<void>;
  logout: () => Promise<void>;
  requireAuth: (action: () => void) => void;
  saveApiBase: (base: string) => void;
  updateProfile: (patch: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = 'lsrp_auth_token';
const USER_KEY = 'lsrp_auth_user';

const readStoredUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.id) return parsed as AuthUser;
  } catch (e) {}
  return null;
};

const randomHex = (bytes: number): string => {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

const fetchWithTimeout = async (url: string, init: RequestInit = {}, timeoutMs = 12000): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const openExternalUrl = (url: string) => {
  const electronAPI = (window as any).electronAPI;
  if (electronAPI?.openExternalUrl) {
    electronAPI.openExternalUrl(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [tokenReady, setTokenReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);
  const [isChecking, setIsChecking] = useState(true);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [loginStatus, setLoginStatus] = useState<LoginStatus>('idle');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [apiBase, setApiBaseState] = useState<string>(() => getApiBase());

  const pendingActionRef = useRef<(() => void) | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pollAttemptsRef = useRef(0);
  const networkErrorsRef = useRef(0);

  // 启动时从 Electron safeStorage 读取 token，并迁移旧版 localStorage token
  useEffect(() => {
    let active = true;
    (async () => {
      const api = (window as any).electronAPI;
      const legacy = (() => {
        try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
      })();

      if (api?.secureTokenGet) {
        let saved = '';
        try { saved = await api.secureTokenGet(); } catch (e) {}
        if (!saved && legacy) {
          saved = legacy;
          try {
            const encrypted = await api.secureTokenSet?.(legacy);
            if (encrypted) localStorage.removeItem(TOKEN_KEY);
          } catch (e) {}
        }
        if (active && saved) setToken(saved);
      } else if (legacy) {
        // 浏览器环境没有 safeStorage，只能继续使用 localStorage
        if (active) setToken(legacy);
      }

      if (active) setTokenReady(true);
    })();
    return () => { active = false; };
  }, []);

  const clearStoredAuth = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      (window as any).electronAPI?.secureTokenClear?.();
    } catch (e) {}
    setToken(null);
    setUser(null);
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollAttemptsRef.current = 0;
    networkErrorsRef.current = 0;
  }, []);

  // 启动时校验本地 token
  useEffect(() => {
    if (!tokenReady) return;
    const savedToken = token;
    if (!savedToken) {
      setIsChecking(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchWithTimeout(`${apiBase}/app/auth/me.php`, {
          headers: { Authorization: `Bearer ${savedToken}`, Accept: 'application/json' },
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          clearStoredAuth();
        } else if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            try {
              localStorage.setItem(USER_KEY, JSON.stringify(data.user));
            } catch (e) {}
          }
        }
      } catch (e) {
        // 网络异常时保留本地登录态，允许离线使用
      } finally {
        if (!cancelled) setIsChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenReady]);

  // 在线心跳（用于使用人数统计）
  useEffect(() => {
    if (!token) return;
    let stopped = false;
    const beat = async () => {
      try {
        const res = await fetchWithTimeout(
          `${apiBase}/app/auth/heartbeat.php`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ version: APP_VERSION }),
          },
          10000
        );
        if (res.status === 401 || res.status === 403) {
          clearStoredAuth();
        }
        let deviceId = '';
        try {
          deviceId = localStorage.getItem('fireki-device-id') || '';
          if (!deviceId) {
            deviceId = (crypto as any)?.randomUUID?.() || ('device-' + Date.now() + '-' + Math.random().toString(36).slice(2));
            localStorage.setItem('fireki-device-id', deviceId);
          }
        } catch (e) {}
        if (deviceId) {
          const ua = navigator.userAgent || '';
          const platform = /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : '未知系统';
          const body = new URLSearchParams({
            action: 'heartbeat',
            device_id: deviceId,
            device_name: platform + ' · Fireki Studio',
            platform: ua.slice(0, 120),
            app_version: APP_VERSION,
          });
          fetch(apiBase + '/app/api/devices.php', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
          }).catch(() => {});
        }
      } catch (e) {
        // 静默失败
      }
    };
    beat();
    const timer = window.setInterval(() => {
      if (!stopped) beat();
    }, 2 * 60 * 1000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [token, apiBase, clearStoredAuth]);

  const completeLogin = useCallback(
    (newToken: string, newUser: AuthUser) => {
      try {
        localStorage.setItem(USER_KEY, JSON.stringify(newUser));
        const api = (window as any).electronAPI;
        if (api?.secureTokenSet) {
          localStorage.removeItem(TOKEN_KEY);
          api.secureTokenSet(newToken).then((encrypted: boolean) => {
            if (!encrypted) localStorage.setItem(TOKEN_KEY, newToken);
          }).catch(() => {
            localStorage.setItem(TOKEN_KEY, newToken);
          });
        } else {
          localStorage.setItem(TOKEN_KEY, newToken);
        }
      } catch (e) {}
      setToken(newToken);
      setUser(newUser);
      setLoginStatus('success');
      setLoginError(null);

      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      window.setTimeout(() => {
        setIsLoginOpen(false);
        setLoginStatus('idle');
        if (pending) pending();
      }, 900);
    },
    []
  );

  const pollOnce = useCallback(
    async (device: string, state: string, base: string) => {
      try {
        const res = await fetchWithTimeout(
          `${base}/app/auth/poll.php?device=${encodeURIComponent(device)}&state=${encodeURIComponent(state)}`,
          { headers: { Accept: 'application/json' }, cache: 'no-store' },
          12000
        );
        const data = await res.json();
        if (data?.status === 'ok' && data.token && data.user) {
          stopPolling();
          completeLogin(data.token, data.user as AuthUser);
          return;
        }
        if (data?.status === 'error') {
          stopPolling();
          setLoginStatus('error');
          setLoginError(data.message || '授权失败，请重试。');
          return;
        }
        networkErrorsRef.current = 0;
      } catch (e) {
        networkErrorsRef.current += 1;
        if (networkErrorsRef.current >= 3) {
          stopPolling();
          setLoginStatus('error');
          setLoginError('无法连接登录服务器，请检查网络或服务器地址。');
          return;
        }
      }

      pollAttemptsRef.current += 1;
      if (pollAttemptsRef.current > 160) {
        stopPolling();
        setLoginStatus('error');
        setLoginError('授权超时，请重新发起登录。');
        return;
      }
      pollTimerRef.current = window.setTimeout(() => {
        pollOnce(device, state, base);
      }, 2000);
    },
    [completeLogin, stopPolling]
  );

  const startLogin = useCallback(async () => {
    stopPolling();
    const base = apiBase;
    const device = randomHex(16);
    const state = randomHex(16);
    setLoginStatus('waiting');
    setLoginError(null);
    setIsLoginOpen(true);

    const loginUrl = `${base}/app/auth/login.php?device=${encodeURIComponent(device)}&state=${encodeURIComponent(state)}`;
    openExternalUrl(loginUrl);

    pollAttemptsRef.current = 0;
    networkErrorsRef.current = 0;
    pollTimerRef.current = window.setTimeout(() => {
      pollOnce(device, state, base);
    }, 1500);
  }, [apiBase, pollOnce, stopPolling]);

  const openLogin = useCallback(() => {
    setIsLoginOpen(true);
    if (loginStatus === 'error') {
      setLoginStatus('idle');
      setLoginError(null);
    }
  }, [loginStatus]);

  const closeLogin = useCallback(() => {
    if (loginStatus === 'waiting') {
      stopPolling();
      setLoginStatus('idle');
      setLoginError(null);
    }
    if (loginStatus !== 'success') {
      pendingActionRef.current = null;
    }
    setIsLoginOpen(false);
  }, [loginStatus, stopPolling]);

  const logout = useCallback(async () => {
    const currentToken = token;
    const base = apiBase;
    clearStoredAuth();
    pendingActionRef.current = null;
    if (currentToken) {
      try {
        await fetchWithTimeout(`${base}/app/auth/logout.php`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}`, Accept: 'application/json' },
        });
      } catch (e) {}
    }
  }, [token, apiBase, clearStoredAuth]);

  const requireAuth = useCallback(
    (action: () => void) => {
      if (token && user) {
        action();
        return;
      }
      pendingActionRef.current = action;
      setLoginStatus('idle');
      setLoginError(null);
      setIsLoginOpen(true);
    },
    [token, user]
  );

  const saveApiBase = useCallback(
    (base: string) => {
      const normalized = base.trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(normalized)) {
        setLoginError('服务器地址必须以 http:// 或 https:// 开头。');
        return;
      }
      persistApiBase(normalized);
      setApiBaseState(normalized);
      clearStoredAuth();
      setLoginStatus('idle');
      setLoginError(null);
    },
    [clearStoredAuth]
  );

  const updateProfile = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(USER_KEY, JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  }, []);

  const value: AuthContextValue = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isChecking,
    isLoginOpen,
    loginStatus,
    loginError,
    apiBase,
    openLogin,
    closeLogin,
    startLogin,
    logout,
    requireAuth,
    saveApiBase,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
