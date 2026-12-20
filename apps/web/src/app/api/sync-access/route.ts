import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

export interface ActiveUserSession {
  sessionId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  isSuperAdmin?: boolean;
  currentPage: string;
  deviceType: "Mobile" | "Desktop";
  loginAt: string;
  lastSeenAt: string;
}

interface SyncStore {
  tenants: any[];
  staffUsers: any[];
  roles: any[];
  superAdmins: any[];
  enabledModules: Record<string, boolean> | null;
  storeData: Record<string, string> | null;
  activeSessions: ActiveUserSession[];
  updatedAt: string;
}

const STORE_FILE = path.join(os.tmpdir(), "nexora-access-sync.json");

function getMemoryStore(): SyncStore {
  const g = globalThis as unknown as { __nexoraSyncStore?: SyncStore };
  if (g.__nexoraSyncStore) return g.__nexoraSyncStore;

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Partial<SyncStore>;
      g.__nexoraSyncStore = {
        tenants: Array.isArray(parsed.tenants) ? parsed.tenants : [],
        staffUsers: Array.isArray(parsed.staffUsers) ? parsed.staffUsers : [],
        roles: Array.isArray(parsed.roles) ? parsed.roles : [],
        superAdmins: Array.isArray(parsed.superAdmins) ? parsed.superAdmins : [],
        enabledModules: parsed.enabledModules ?? null,
        storeData: parsed.storeData ?? null,
        activeSessions: Array.isArray(parsed.activeSessions) ? parsed.activeSessions : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
      return g.__nexoraSyncStore;
    }
  } catch {
    // ignore read errors
  }

  g.__nexoraSyncStore = {
    tenants: [],
    staffUsers: [],
    roles: [],
    superAdmins: [],
    enabledModules: null,
    storeData: null,
    activeSessions: [],
    updatedAt: new Date().toISOString(),
  };
  return g.__nexoraSyncStore;
}

function persistStore(store: SyncStore) {
  const g = globalThis as unknown as { __nexoraSyncStore?: SyncStore };
  g.__nexoraSyncStore = store;
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(store), "utf-8");
  } catch {
    // ignore write errors in read-only runtimes
  }
}

function mergeById(existing: any[], incoming: any[]): any[] {
  const map = new Map<string, any>();
  for (const item of existing) {
    if (item?.id) map.set(String(item.id), item);
  }
  for (const item of incoming) {
    if (item?.id) map.set(String(item.id), item);
  }
  return Array.from(map.values());
}

export async function GET() {
  const store = getMemoryStore();
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  store.activeSessions = store.activeSessions.filter(
    (s) => new Date(s.lastSeenAt).getTime() >= cutoff
  );
  return NextResponse.json({ success: true, data: store });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<SyncStore> & {
      replaceTenants?: boolean;
      replaceStaff?: boolean;
      replaceSuperAdmins?: boolean;
      heartbeat?: ActiveUserSession;
      logoutSessionId?: string;
    };
    const store = getMemoryStore();
    let dataChanged = false;

    if (Array.isArray(body.tenants)) {
      store.tenants = body.replaceTenants
        ? body.tenants
        : mergeById(store.tenants, body.tenants);
      dataChanged = true;
    }
    if (Array.isArray(body.staffUsers)) {
      store.staffUsers = body.replaceStaff
        ? body.staffUsers
        : mergeById(store.staffUsers, body.staffUsers);
      dataChanged = true;
    }
    if (Array.isArray(body.roles)) {
      store.roles = mergeById(store.roles, body.roles);
      dataChanged = true;
    }
    if (Array.isArray(body.superAdmins)) {
      store.superAdmins = body.replaceSuperAdmins
        ? body.superAdmins
        : mergeById(store.superAdmins, body.superAdmins);
      dataChanged = true;
    }
    if (body.enabledModules !== undefined) {
      store.enabledModules = body.enabledModules;
      dataChanged = true;
    }
    if (body.storeData !== undefined && body.storeData !== null) {
      store.storeData = { ...(store.storeData || {}), ...body.storeData };
      dataChanged = true;
    }

    if (body.heartbeat && body.heartbeat.sessionId) {
      const hb = body.heartbeat;
      const idx = store.activeSessions.findIndex((s) => s.sessionId === hb.sessionId);
      if (idx >= 0) {
        store.activeSessions[idx] = { ...store.activeSessions[idx], ...hb };
      } else {
        store.activeSessions.unshift(hb);
      }
      store.activeSessions = store.activeSessions.slice(0, 100);
    }

    if (body.logoutSessionId) {
      store.activeSessions = store.activeSessions.filter(
        (s) => s.sessionId !== body.logoutSessionId
      );
    }

    if (dataChanged) {
      store.updatedAt = new Date().toISOString();
    }
    persistStore(store);

    return NextResponse.json({ success: true, data: store });
  } catch {
    return NextResponse.json({ success: false, message: "Invalid sync payload" }, { status: 400 });
  }
}
