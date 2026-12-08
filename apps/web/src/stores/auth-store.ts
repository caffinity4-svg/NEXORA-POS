"use client";
import { create } from "zustand";
import type { UserProfile } from "@nexora/shared";
import { setAccessToken } from "@/lib/api";

interface AuthState {
  user: UserProfile | null;
  language: "en" | "bn";
  isAuthenticated: boolean;
  setAuth: (user: UserProfile, accessToken: string) => void;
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
    set({
      user,
      isAuthenticated: true,
      language: (user.tenant?.language as "en" | "bn") ?? "en",
    });
  },

  setLanguage: (language) => set({ language }),

  clearAuth: () => {
    setAccessToken(null);
    set({ user: null, isAuthenticated: false });
  },

  hasPermission: (permission) => {
    const user = get().user;
    if (!user) return false;
    if (user.isSuperAdmin || user.permissions.includes("*:*")) return true;
    return user.permissions.includes(permission);
  },
}));
