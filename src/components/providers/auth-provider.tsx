"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STUDENT";
  studentProfile?: {
    id: string;
    nim: string;
    faculty: string;
    bio: string | null;
    phone: string | null;
    avatarPath: string | null;
    portfolioSlug: string;
    studyProgramId: string;
    studyProgram: {
      id: string;
      code: string;
      nameId: string;
      nameEn: string;
    };
  } | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  unreadNotifications: number;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<AuthUser | null>;
  refreshUnreadCount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({
  initialUser,
  initialUnreadCount,
  children,
}: {
  initialUser: AuthUser | null;
  initialUnreadCount: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = React.useState<AuthUser | null>(initialUser);
  const [unreadNotifications, setUnreadNotifications] =
    React.useState<number>(initialUnreadCount);

  const refreshUnreadCount = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?unreadOnly=true", {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setUnreadNotifications(json.unreadCount ?? 0);
      } else {
        setUnreadNotifications(0);
      }
    } catch {
      // ignore network error
    }
  }, []);

  const refreshUser = React.useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUser(json.user ?? null);
        await refreshUnreadCount();
        return (json.user as AuthUser) ?? null;
      }
      setUser(null);
      setUnreadNotifications(0);
      return null;
    } catch {
      return null;
    }
  }, [refreshUnreadCount]);

  const logout = React.useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadNotifications(0);
    router.push("/");
    router.refresh();
  }, [router]);

  const value = React.useMemo(
    () => ({
      user,
      unreadNotifications,
      setUser,
      refreshUser,
      refreshUnreadCount,
      logout,
    }),
    [user, unreadNotifications, refreshUser, refreshUnreadCount, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
