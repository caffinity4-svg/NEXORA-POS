"use client";
import Dexie, { type Table } from "dexie";

export interface CachedProduct {
  id: string;
  name: string;
  namebn?: string;
  sku?: string;
  barcode?: string;
  basePrice: string;
  taxRate: string;
  categoryId?: string;
  categoryName?: string;
  updatedAt: string;
}

export interface CachedCustomer {
  id: string;
  name: string;
  phone?: string;
  loyaltyPoints: number;
  updatedAt: string;
}

export interface OfflineOrderRecord {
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
  createdAt: string;
  synced: boolean;
}

export interface SyncQueueItem {
  id?: number;
  eventType:
    | "ORDER_CREATED"
    | "PAYMENT_RECORDED"
    | "STOCK_ADJUSTMENT"
    | "CUSTOMER_CREATED";
  idempotencyKey: string;
  payload: Record<string, unknown>;
  status: "PENDING" | "SYNCING" | "SYNCED" | "FAILED" | "CONFLICT";
  attempts: number;
  lastAttemptAt?: string;
  error?: string;
  createdAt: string;
}

export interface DeviceMetaRecord {
  key: string;
  value: string;
}

class NexoraOfflineDatabase extends Dexie {
  products!: Table<CachedProduct, string>;
  customers!: Table<CachedCustomer, string>;
  offlineOrders!: Table<OfflineOrderRecord, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  deviceMeta!: Table<DeviceMetaRecord, string>;

  constructor() {
    super("nexora_pos_offline");
    this.version(1).stores({
      products: "id, name, sku, barcode, categoryId",
      customers: "id, name, phone",
      offlineOrders: "offlineId, orderNumber, createdAt, synced",
      syncQueue: "++id, idempotencyKey, eventType, status, createdAt",
      deviceMeta: "key",
    });
  }
}

export const offlineDb = new NexoraOfflineDatabase();

export async function getOrCreateDeviceId(): Promise<string> {
  try {
    const existing = await offlineDb.deviceMeta.get("deviceId");
    if (existing?.value) return existing.value;
    const suffix =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 6).toUpperCase()
        : Math.random().toString(36).slice(2, 8).toUpperCase();
    const newId = `DEV-${suffix}`;
    await offlineDb.deviceMeta.put({ key: "deviceId", value: newId });
    return newId;
  } catch {
    return "DEV-01";
  }
}

export async function getNextOfflineTransactionId(): Promise<{
  deviceId: string;
  sequence: number;
  offlineId: string;
}> {
  try {
    const deviceId = await getOrCreateDeviceId();
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const seqKey = `seq-${today}`;
    const rec = await offlineDb.deviceMeta.get(seqKey);
    const nextSeq = rec ? Number(rec.value) + 1 : 1;
    await offlineDb.deviceMeta.put({ key: seqKey, value: String(nextSeq) });

    const offlineId = `${deviceId}-${today}-${String(nextSeq).padStart(5, "0")}`;
    return { deviceId, sequence: nextSeq, offlineId };
  } catch {
    const randSeq = Math.floor(Math.random() * 90000) + 10000;
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return {
      deviceId: "DEV-LOCAL",
      sequence: randSeq,
      offlineId: `DEV-LOCAL-${today}-${randSeq}`,
    };
  }
}
