import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Decimal from "decimal.js";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format BDT money for display — safe against undefined, null, empty string and DecimalError */
export function formatMoney(amount?: string | number | Decimal | null, currency = "৳"): string {
  try {
    if (amount === undefined || amount === null || amount === "") {
      return `${currency}0.00`;
    }
    const d = new Decimal(amount);
    if (d.isNaN()) return `${currency}0.00`;
    return `${currency}${d.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
  } catch {
    return `${currency}0.00`;
  }
}

/** Add two Decimal string amounts safely */
export function addMoney(a: string, b: string): string {
  try {
    return new Decimal(a || "0").plus(new Decimal(b || "0")).toFixed(4);
  } catch {
    return "0.0000";
  }
}

/** Multiply (quantity × unit price) safely */
export function multiplyMoney(qty: number, unitPrice: string): string {
  try {
    return new Decimal(qty || 0).times(new Decimal(unitPrice || "0")).toFixed(4);
  } catch {
    return "0.0000";
  }
}

/** Generate a client-side UUID for idempotency keys with safe fallback */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {}
  }
  return "idem-" + Math.random().toString(36).slice(2, 10) + "-" + Date.now();
}

/** Generate offline order ID: deviceId-YYYYMMDD-sequence */
export function generateOfflineOrderId(deviceId: string, sequence: number): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${deviceId}-${date}-${String(sequence).padStart(5, "0")}`;
}
