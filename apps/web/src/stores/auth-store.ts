"use client";
import { create } from "zustand";
import type { UserProfile } from "@nexora/shared";
import { setAccessToken } from "@/lib/api";

const AUTH_STORAGE_KEY = "nexora_auth_session";

interface AuthState {
  user: UserProfile | null;
  language: "en" | "bn";
  isAuthenticated: boolean;
  setAuth: (user: UserProfile, accessToken: string) => void;
  hydrateAuth: () => void;
  setLanguage: (lang: "en" | "bn") => void;
  clearAuth: () => void;
  hasPermission: (permission: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  language: "en",
  isAuthenticated: false,

  setAuth: (user, accessToken) => {
    setAccessToken(accessToken);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, accessToken }));
    } catch {}
    set({
      user,
      isAuthenticated: true,
      language: (user.tenant?.language as "en" | "bn") ?? get().language ?? "en",
    });
  },

  hydrateAuth: () => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { user?: UserProfile; accessToken?: string };
      if (parsed?.user) {
        if (parsed.accessToken) setAccessToken(parsed.accessToken);
        set({
          user: parsed.user,
          isAuthenticated: true,
        });
      }
    } catch {}
  },

  setLanguage: (language) => set({ language }),

  clearAuth: () => {
    setAccessToken(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem("nexora_enabled_modules");
    } catch {}
    set({ user: null, isAuthenticated: false });
  },

  hasPermission: (permission) => {
    const user = get().user;
    if (!user) return false;
    if (user.isSuperAdmin || user.permissions.includes("*:*")) return true;
    return user.permissions.includes(permission);
  },
}));
