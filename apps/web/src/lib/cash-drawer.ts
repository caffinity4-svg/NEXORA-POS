// ESC/POS Cash Drawer & Hardware Kick Engine for NEXORA POS
// Supports Web Serial API (USB/RS232 thermal printers & RJ11 cash drawers) + printer kick fallback + audit logging.

import { STORAGE_KEYS } from "./local-store";

export type DrawerConnectionMode = "PRINTER_RJ11" | "WEB_SERIAL";

export interface CashDrawerConfig {
  enabled: boolean;
  connectionMode: DrawerConnectionMode;
  pin: 0 | 1; // 0 = RJ11 Pin 2 (standard), 1 = RJ11 Pin 5
  baudRate: 9600 | 19200 | 38400 | 115200;
  triggerOnCashPayment: boolean;
  triggerOnAllPayments: boolean;
  triggerOnBillPrint: boolean;
}

export interface DrawerKickLog {
  id: string;
  reason: "CASH_PAYMENT" | "PAYMENT" | "BILL_PRINT" | "MANUAL_TEST" | "POS_OPEN";
  mode: DrawerConnectionMode;
  hardwareSent: boolean;
  timestamp: string;
}

export const DEFAULT_CASH_DRAWER_CONFIG: CashDrawerConfig = {
  enabled: true,
  connectionMode: "PRINTER_RJ11",
  pin: 0,
  baudRate: 9600,
  triggerOnCashPayment: true,
  triggerOnAllPayments: false,
  triggerOnBillPrint: true,
};

let activeSerialPort: any = null;

export function getCashDrawerConfig(): CashDrawerConfig {
  if (typeof window === "undefined") return DEFAULT_CASH_DRAWER_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CASH_DRAWER);
    if (!raw) return DEFAULT_CASH_DRAWER_CONFIG;
    return { ...DEFAULT_CASH_DRAWER_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CASH_DRAWER_CONFIG;
  }
}

export function saveCashDrawerConfig(cfg: CashDrawerConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEYS.CASH_DRAWER, JSON.stringify(cfg));
  } catch {}
}

export function getDrawerKickLogs(): DrawerKickLog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAWER_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendDrawerKickLog(entry: DrawerKickLog): void {
  try {
    const existing = getDrawerKickLogs();
    localStorage.setItem(STORAGE_KEYS.DRAWER_LOGS, JSON.stringify([entry, ...existing].slice(0, 25)));
    window.dispatchEvent(new Event("nexora-drawer-logged"));
  } catch {}
}

function playDrawerChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1046, ctx.currentTime);
    osc.frequency.setValueAtTime(1318, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
  } catch {}
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export function hasPairedSerialPort(): boolean {
  return activeSerialPort !== null;
}

export async function pairSerialCashDrawer(baudRate = 9600): Promise<{ ok: boolean; message: string }> {
  if (!isWebSerialSupported()) {
    return {
      ok: false,
      message: "Web Serial is not supported in this browser. Use Chrome/Edge or Printer RJ11 mode.",
    };
  }
  try {
    const port = await (navigator as any).serial.requestPort();
    if (!port.readable && !port.writable) {
      await port.open({ baudRate });
    }
    activeSerialPort = port;
    return { ok: true, message: "USB/Serial Cash Drawer port paired successfully!" };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || "Port selection cancelled",
    };
  }
}

/**
 * Sends ESC/POS Cash Drawer Kick pulse: ESC p m t1 t2 (0x1B 0x70 pin 0x19 0xFA)
 */
async function sendEscPosKickPulse(cfg: CashDrawerConfig): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serial" in navigator)) return false;
  try {
    let port = activeSerialPort;
    if (!port) {
      const ports = await (navigator as any).serial.getPorts();
      if (ports && ports.length > 0) {
        port = ports[0];
        activeSerialPort = port;
      }
    }
    if (!port) return false;
    if (!port.writable) {
      await port.open({ baudRate: cfg.baudRate || 9600 });
    }
    const writer = port.writable.getWriter();
    // Standard ESC/POS drawer kick command: ESC p <pin> <on-time 50ms> <off-time 500ms>
    const kickBytes = new Uint8Array([0x1b, 0x70, cfg.pin, 0x19, 0xfa]);
    await writer.write(kickBytes);
    writer.releaseLock();
    return true;
  } catch {
    return false;
  }
}

export async function kickCashDrawer(
  reason: DrawerKickLog["reason"]
): Promise<{ kicked: boolean; hardwareSent: boolean }> {
  const cfg = getCashDrawerConfig();
  if (!cfg.enabled && reason !== "MANUAL_TEST") {
    return { kicked: false, hardwareSent: false };
  }

  if (reason === "CASH_PAYMENT" && !cfg.triggerOnCashPayment && !cfg.triggerOnAllPayments) {
    return { kicked: false, hardwareSent: false };
  }
  if (reason === "PAYMENT" && !cfg.triggerOnAllPayments) {
    return { kicked: false, hardwareSent: false };
  }
  if (reason === "BILL_PRINT" && !cfg.triggerOnBillPrint) {
    return { kicked: false, hardwareSent: false };
  }

  const hardwareSent = await sendEscPosKickPulse(cfg);
  playDrawerChime();

  appendDrawerKickLog({
    id: `kick-${Date.now()}`,
    reason,
    mode: cfg.connectionMode,
    hardwareSent,
    timestamp: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  });

  return { kicked: true, hardwareSent };
}
