import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IS_NATIVE, registerTokenBridge } from '@/api/client';
import { authApi } from '@/api/endpoints';
import type { AuthUser, SessionPayload } from '@/api/types';
import { getStoredRefreshToken, setStoredRefreshToken } from './storage';
import {
  getWebOnlyRole,
  resolveMobileAccountMode,
  type MobileAccountMode,
  type WebOnlyRoleKey,
} from './role-policy';

interface AuthContextValue {
  user: AuthUser | null;
  isHydrating: boolean;
  isAuthenticated: boolean;
  accountMode: MobileAccountMode;
  webOnlyRole: WebOnlyRoleKey | null;
  isWebOnlyRole: boolean;
  isStaffOnly: boolean;
  isStandardBuyer: boolean;
  hasCreatorAccess: boolean;
  hasStaffAccess: boolean;
  intendedPath: string | null;
  setIntendedPath: (path: string | null) => void;
  consumeIntendedPath: () => string | null;
  applySession: (session: SessionPayload) => Promise<void>;
  refreshMe: () => Promise<AuthUser | null>;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  signOutAll: () => Promise<void>;
  updateLocalUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const accessTokenRef = useRef<string | null>(null);
  const refreshInFlightRef = useRef<Promise<string | null> | null>(null);
  const intendedPathRef = useRef<string | null>(null);
  const [intendedPath, setIntendedPathState] = useState<string | null>(null);

  const wipeAccountState = useCallback(async () => {
    accessTokenRef.current = null;
    await setStoredRefreshToken(null);
    setUser(null);
    queryClient.removeQueries({
      predicate: (query) => {
        const root = query.queryKey[0];
        return (
          root === 'account' ||
          root === 'creator' ||
          root === 'staff' ||
          root === 'sessions' ||
          root === 'order' ||
          root === 'ticket'
        );
      },
    });
  }, [queryClient]);

  const applySession = useCallback(
    async (session: SessionPayload) => {
      const previousUserId = user?.id ?? null;
      accessTokenRef.current = session.accessToken;
      if (IS_NATIVE && session.refreshToken) {
        await setStoredRefreshToken(session.refreshToken);
      }
      if (previousUserId && previousUserId !== session.user.id) {
        queryClient.clear();
      }
      setUser(session.user);
    },
    [queryClient, user?.id],
  );

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const promise = (async () => {
      try {
        const storedRefresh = IS_NATIVE ? await getStoredRefreshToken() : null;
        if (IS_NATIVE && !storedRefresh) {
          return null;
        }
        const session = await authApi.refresh(storedRefresh);
        accessTokenRef.current = session.accessToken;
        if (IS_NATIVE && session.refreshToken) {
          await setStoredRefreshToken(session.refreshToken);
        }
        setUser(session.user);
        return session.accessToken;
      } catch {
        await wipeAccountState();
        return null;
      } finally {
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = promise;
    return promise;
  }, [wipeAccountState]);

  useEffect(() => {
    registerTokenBridge({
      getAccessToken: () => accessTokenRef.current,
      refreshSession,
    });
  }, [refreshSession]);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const storedRefresh = IS_NATIVE ? await getStoredRefreshToken() : null;
        if (IS_NATIVE && !storedRefresh) {
          return;
        }
        const session = await authApi.refresh(storedRefresh);
        if (!active) return;
        accessTokenRef.current = session.accessToken;
        if (IS_NATIVE && session.refreshToken) {
          await setStoredRefreshToken(session.refreshToken);
        }
        setUser(session.user);
      } catch {
        if (active) {
          accessTokenRef.current = null;
          await setStoredRefreshToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsHydrating(false);
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const refreshMe = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const { user: fresh } = await authApi.getMe();
      setUser(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const session = await authApi.login({ email: email.trim().toLowerCase(), password });
      await applySession(session);
      return session.user;
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    try {
      const storedRefresh = IS_NATIVE ? await getStoredRefreshToken() : null;
      await authApi.logout(storedRefresh);
    } catch {
      // Proceed with local credential wipe even if server logout fails.
    } finally {
      await wipeAccountState();
    }
  }, [wipeAccountState]);

  const signOutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      await wipeAccountState();
    }
  }, [wipeAccountState]);

  const setIntendedPath = useCallback((path: string | null) => {
    intendedPathRef.current = path;
    setIntendedPathState(path);
  }, []);

  const consumeIntendedPath = useCallback(() => {
    const next = intendedPathRef.current;
    intendedPathRef.current = null;
    setIntendedPathState(null);
    return next;
  }, []);

  const updateLocalUser = useCallback((next: AuthUser) => {
    setUser(next);
  }, []);

  const roles = user?.roles ?? [];
  const webOnlyRole = getWebOnlyRole(user);
  const accountMode = resolveMobileAccountMode(user);
  const isWebOnlyRole = accountMode === 'web_only';
  const isStaffOnly = accountMode === 'staff_only';
  const isStandardBuyer = accountMode === 'buyer';
  const hasCreatorAccess =
    roles.includes('CREATOR') || roles.includes('ORGANIZER') || user?.organizerStatus === 'ACTIVE';
  const hasStaffAccess =
    roles.includes('STAFF') ||
    hasCreatorAccess ||
    roles.includes('ADMIN') ||
    roles.includes('SUPERADMIN');

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isHydrating,
      isAuthenticated: Boolean(user),
      accountMode,
      webOnlyRole,
      isWebOnlyRole,
      isStaffOnly,
      isStandardBuyer,
      hasCreatorAccess,
      hasStaffAccess,
      intendedPath,
      setIntendedPath,
      consumeIntendedPath,
      applySession,
      refreshMe,
      signIn,
      signOut,
      signOutAll,
      updateLocalUser,
    }),
    [
      user,
      isHydrating,
      accountMode,
      webOnlyRole,
      isWebOnlyRole,
      isStaffOnly,
      isStandardBuyer,
      hasCreatorAccess,
      hasStaffAccess,
      intendedPath,
      setIntendedPath,
      consumeIntendedPath,
      applySession,
      refreshMe,
      signIn,
      signOut,
      signOutAll,
      updateLocalUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
