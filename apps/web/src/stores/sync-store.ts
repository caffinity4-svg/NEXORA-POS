"use client";
import { create } from "zustand";
import { SyncStatus } from "@nexora/shared";
import { offlineDb, getOrCreateDeviceId } from "@/lib/offline-db";
import { api } from "@/lib/api";

interface SyncStoreState {
  status: SyncStatus;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncAt?: string;
  isInitialized: boolean;

  initNetworkListeners: () => void;
  refreshCounts: () => Promise<void>;
  queueOfflineOrder: (orderPayload: {
    offlineId: string;
    orderNumber: string;
    type: string;
    items: Array<{
      productId: string;
      name: string;
      quantity: number;
      unitPrice: string;
      total: string;
    }>;
    subtotal: string;
    discount: string;
    tax: string;
    total: string;
    paymentMethod: string;
    paidAmount: string;
    changeAmount: string;
  }) => Promise<void>;
  syncNow: () => Promise<void>;
}

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  status: typeof navigator !== "undefined" && !navigator.onLine ? SyncStatus.OFFLINE : SyncStatus.ONLINE,
  pendingCount: 0,
  failedCount: 0,
  conflictCount: 0,
  lastSyncAt: undefined,
  isInitialized: false,

  initNetworkListeners: () => {
    if (typeof window === "undefined" || get().isInitialized) return;
    set({ isInitialized: true });

    const handleOnline = () => {
      set({ status: SyncStatus.ONLINE });
      void get().syncNow();
    };
    const handleOffline = () => {
      set({ status: SyncStatus.OFFLINE });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void get().refreshCounts();
  },

  refreshCounts: async () => {
    if (typeof window === "undefined") return;
    try {
      const [pending, failed, conflict] = await Promise.all([
        offlineDb.syncQueue.where("status").equals("PENDING").count(),
        offlineDb.syncQueue.where("status").equals("FAILED").count(),
        offlineDb.syncQueue.where("status").equals("CONFLICT").count(),
      ]);

      const isOnline = navigator.onLine;
      let nextStatus = isOnline ? SyncStatus.ONLINE : SyncStatus.OFFLINE;
      if (conflict > 0) nextStatus = SyncStatus.CONFLICT;
      else if (failed > 0 && isOnline) nextStatus = SyncStatus.SYNC_FAILED;

      set({
        pendingCount: pending,
        failedCount: failed,
        conflictCount: conflict,
        status: nextStatus,
      });
    } catch {
      // IndexedDB unavailable
    }
  },

  queueOfflineOrder: async (orderPayload) => {
    try {
      const now = new Date().toISOString();
      await offlineDb.offlineOrders.put({
        ...orderPayload,
        createdAt: now,
        synced: false,
      });

      await offlineDb.syncQueue.add({
        eventType: "ORDER_CREATED",
        idempotencyKey: orderPayload.offlineId,
        payload: orderPayload as unknown as Record<string, unknown>,
        status: "PENDING",
        attempts: 0,
        createdAt: now,
      });

      void get().refreshCounts();
    } catch (err) {
      console.warn("Offline IndexedDB put skipped:", err);
    }
  },

  syncNow: async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      set({ status: SyncStatus.OFFLINE });
      return;
    }

    try {
      set({ status: SyncStatus.SYNCING });
      const pendingItems = await offlineDb.syncQueue
        .where("status")
        .equals("PENDING")
        .limit(20)
        .toArray();

      if (pendingItems.length === 0) {
        set({ status: SyncStatus.ONLINE });
        return;
      }

      const deviceId = await getOrCreateDeviceId();
      const payload = {
        deviceId,
        events: pendingItems.map((item) => ({
          eventType: item.eventType,
          idempotencyKey: item.idempotencyKey,
          payload: item.payload,
          clientTimestamp: item.createdAt,
        })),
      };

      const { data } = await api.post<{
        success: boolean;
        data: {
          processed: number;
          duplicates: number;
          conflicts: Array<{ idempotencyKey: string; reason: string }>;
        };
      }>("/api/v1/sync/process", payload);

      const conflictKeys = new Set(data.data.conflicts.map((c) => c.idempotencyKey));
      for (const item of pendingItems) {
        if (conflictKeys.has(item.idempotencyKey)) {
          if (item.id) {
            await offlineDb.syncQueue.update(item.id, {
              status: "CONFLICT",
              error: "Conflict detected on server",
            });
          }
        } else {
          if (item.id) {
            await offlineDb.syncQueue.delete(item.id);
          }
        }
      }

      set({
        lastSyncAt: new Date().toISOString(),
        status: data.data.conflicts.length > 0 ? SyncStatus.CONFLICT : SyncStatus.ONLINE,
      });

      void get().refreshCounts();
    } catch {
      set({ status: SyncStatus.SYNC_FAILED });
    }
  },
}));
