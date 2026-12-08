# NEXORA POS — Offline Synchronization Architecture

**Document Version:** 2.1.0  
**Last Updated:** 2026-11-24  
**Platform:** NEXORA POS Enterprise  
**Audience:** Backend Engineers, Frontend Engineers, QA Engineers, Solutions Architects

---

## Table of Contents

1. [Overview](#1-overview)
2. [Offline Capabilities](#2-offline-capabilities)
3. [Local Database Architecture (Dexie.js)](#3-local-database-architecture-dexiejs)
4. [Service Worker Architecture](#4-service-worker-architecture)
5. [Idempotency Design](#5-idempotency-design)
6. [Sync Queue System](#6-sync-queue-system)
7. [Sync Process Flow](#7-sync-process-flow)
8. [Conflict Resolution](#8-conflict-resolution)
9. [Sync State Machine](#9-sync-state-machine)
10. [Data Freshness Strategy](#10-data-freshness-strategy)
11. [Offline Order Numbering](#11-offline-order-numbering)
12. [Receipt Generation Offline](#12-receipt-generation-offline)
13. [Security Considerations](#13-security-considerations)
14. [Testing Offline Sync](#14-testing-offline-sync)
15. [Implementation Checklist](#15-implementation-checklist)

---

## 1. Overview

### Why Offline Matters for POS

NEXORA POS is deployed in a wide range of retail environments—from high-traffic shopping malls with dedicated fibre uplinks, to remote market stalls operating on intermittent mobile data. Network reliability cannot be assumed. A POS terminal that freezes or fails to process payments during a connectivity disruption causes immediate, measurable revenue loss, damages customer trust, and may create compliance gaps in financial record-keeping.

Offline capability is therefore a **first-class architectural requirement**, not an afterthought. Every feature is designed with the question: *"What happens when the network drops right now?"*

### Design Goals

| Goal | Description |
|---|---|
| **Reliability** | The terminal must continue operating through any network interruption, including total connectivity loss lasting hours or days. |
| **Consistency** | Data written offline must reach the server in a state that is logically identical to data written online. No partial records. |
| **No Data Loss** | Every transaction created offline must be guaranteed to eventually synchronise, even across terminal restarts, browser refreshes, or OS reboots. |
| **No Duplicate Transactions** | Idempotency keys and server-side deduplication must ensure that a sync retry never double-posts a sale, payment, or stock adjustment. |
| **Transparent UX** | Staff must have clear, real-time visibility into sync status without being blocked from their workflow. |
| **Security Parity** | Offline operations must enforce the same access control, audit logging, and tamper-resistance requirements as online operations. |

### Architecture Philosophy

NEXORA POS uses a **local-first** approach: the application operates against a local IndexedDB database as its primary data store. All reads and writes happen locally first, and an asynchronous sync engine reconciles the local state with the server. This architecture provides:

- Sub-millisecond local read latency for product lookups and basket operations.
- Atomic, transactional writes that do not block the UI.
- A deterministic sync queue that survives browser crashes.

---

## 2. Offline Capabilities

### What Works Fully Offline

| Capability | Implementation Note |
|---|---|
| **Product Browsing & Search** | Products cached locally with TTL. Full-text search via Dexie's `where()` API. |
| **Category Navigation** | Category tree cached at login; refreshed on reconnect. |
| **Barcode Scanning** | Barcode-to-product mapping stored locally. Supports EAN-13, UPC-A, QR codes. |
| **Cart / Order Creation** | Orders written to local `orders` table with status `PENDING_SYNC`. |
| **Cash Payments** | Cash transactions processed and receipts generated fully locally. |
| **Cash Session Open/Close** | Cash sessions persisted locally; counted totals synced when online. |
| **Receipt Printing** | Local receipt templates rendered and sent to network printer or PDF. |
| **Customer Lookup (cached)** | Customers cached for 24 hours. Local search by name, phone, or email. |
| **Tax Calculation** | Tax rules (GST, VAT, etc.) cached locally at session start. |
| **Discount Application** | Discount rules synced at session start and applied locally. |
| **Refunds (Cash)** | Cash refunds recorded locally and synced. |

### What Requires Connectivity

| Capability | Reason |
|---|---|
| **Card / Digital Payments** | Payment gateway (Stripe, Square, local acquirer) requires live TLS connection. Terminal must display "Card payments unavailable – please pay cash." |
| **Cross-Branch Real-Time Inventory** | Real-time stock from other branches requires a live query to the central inventory service. |
| **Loyalty Points Redemption** | Points balance must be validated server-side to prevent race conditions across branches. Earning points is queued offline. |
| **New Customer Registration (full)** | Phone/email uniqueness check requires server validation. Customer is created locally with a `PENDING_SYNC` flag. |
| **Price List Updates** | Price changes are server-initiated. The terminal operates on its cached price list until reconnect. |
| **Manager Approval Overrides (remote)** | Remote manager PIN approval requires the manager's device to be reachable. Local fallback: PIN stored in encrypted local settings. |

---

## 3. Local Database Architecture (Dexie.js)

NEXORA POS uses **Dexie.js v3** as a typed wrapper around the browser's IndexedDB API. Each POS terminal maintains its own isolated database named `nexora_pos_{terminalId}`.

### 3.1 Schema Definition

```typescript
// src/db/NexoraDB.ts

import Dexie, { Table } from 'dexie';

// ─── Entity Interfaces ─────────────────────────────────────────────────────

export interface Product {
  id: string;                    // Server UUID
  sku: string;
  barcode: string;
  name: string;
  categoryId: string;
  price: number;                 // In minor units (cents)
  taxRate: number;               // e.g. 0.15 for 15%
  stockQty: number;
  imageUrl?: string;
  isActive: boolean;
  priceListId: string;
  updatedAt: number;             // Unix ms timestamp
  syncedAt: number;              // Unix ms timestamp
}

export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
  iconUrl?: string;
  updatedAt: number;
  syncedAt: number;
}

export interface Customer {
  id: string;                    // Server UUID or local temp UUID prefixed "LOCAL-"
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  loyaltyPoints: number;
  loyaltyTier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  pendingSync: boolean;          // True if created/updated offline
  updatedAt: number;
  syncedAt: number;
}

export interface Order {
  id: string;                    // Local UUID (becomes server UUID after sync)
  orderNumber: string;           // e.g. "OFFLINE-T01-00042" or server order number
  terminalId: string;
  branchId: string;
  cashierId: string;
  customerId?: string;
  status: 'DRAFT' | 'COMPLETED' | 'VOIDED' | 'REFUNDED';
  syncStatus: 'PENDING_SYNC' | 'SYNCING' | 'SYNCED' | 'CONFLICT' | 'FAILED';
  items: OrderItem[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  payments: Payment[];
  createdAt: number;
  completedAt?: number;
  syncedAt?: number;
  serverOrderId?: string;        // Populated after successful sync
  idempotencyKey: string;        // {deviceId}-{YYYYMMDD}-{sequence}
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;                  // Snapshot at time of sale
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discountAmount: number;
  lineTotal: number;
}

export interface Payment {
  id: string;
  method: 'CASH' | 'CARD' | 'VOUCHER' | 'LOYALTY_POINTS';
  amount: number;
  reference?: string;
  processedAt: number;
}

export interface SyncQueueEntry {
  id?: number;                   // Auto-increment primary key
  idempotencyKey: string;
  eventType: SyncEventType;
  priority: 1 | 2 | 3;          // 1=HIGH (financial), 2=MED (inventory), 3=LOW (customer)
  payload: Record<string, unknown>;
  status: 'PENDING' | 'PROCESSING' | 'FAILED' | 'DEAD_LETTER';
  attempts: number;
  maxAttempts: number;
  nextRetryAt: number;           // Unix ms
  lastError?: string;
  createdAt: number;
  updatedAt: number;
}

export type SyncEventType =
  | 'ORDER_CREATED'
  | 'PAYMENT_RECORDED'
  | 'CASH_SESSION_OPENED'
  | 'CASH_SESSION_CLOSED'
  | 'CUSTOMER_CREATED'
  | 'CUSTOMER_UPDATED'
  | 'STOCK_ADJUSTMENT'
  | 'REFUND_ISSUED'
  | 'VOID_RECORDED'
  | 'LOYALTY_POINTS_EARNED';

export interface CashSession {
  id: string;
  terminalId: string;
  cashierId: string;
  openedAt: number;
  closedAt?: number;
  openingFloat: number;
  closingCounted?: number;
  expectedCash?: number;
  variance?: number;
  status: 'OPEN' | 'CLOSED' | 'DISCREPANCY';
  syncStatus: 'PENDING_SYNC' | 'SYNCED';
  idempotencyKey: string;
}

export interface PriceList {
  id: string;
  name: string;
  validFrom: number;
  validTo?: number;
  overrides: PriceOverride[];
  syncedAt: number;
}

export interface PriceOverride {
  productId: string;
  price: number;
}

export interface Settings {
  key: string;                   // Primary key
  value: unknown;
  updatedAt: number;
}

export interface SyncStatus {
  id: 'global';                  // Singleton record
  state: SyncState;
  lastSyncAt?: number;
  lastSyncAttemptAt?: number;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  currentIdSequence: number;     // Device-specific monotonic counter
}

export type SyncState =
  | 'ONLINE'
  | 'OFFLINE'
  | 'SYNCING'
  | 'SYNC_FAILED'
  | 'SYNC_COMPLETE'
  | 'CONFLICT';

// ─── Database Class ────────────────────────────────────────────────────────

export class NexoraDB extends Dexie {
  products!: Table<Product, string>;
  categories!: Table<Category, string>;
  customers!: Table<Customer, string>;
  orders!: Table<Order, string>;
  syncQueue!: Table<SyncQueueEntry, number>;
  cashSessions!: Table<CashSession, string>;
  priceLists!: Table<PriceList, string>;
  settings!: Table<Settings, string>;
  syncStatus!: Table<SyncStatus, string>;

  constructor(terminalId: string) {
    super(`nexora_pos_${terminalId}`);

    this.version(1).stores({
      products:    'id, sku, barcode, categoryId, isActive, updatedAt, syncedAt',
      categories:  'id, parentId, sortOrder, updatedAt',
      customers:   'id, email, phone, pendingSync, updatedAt',
      orders:      'id, orderNumber, status, syncStatus, cashierId, customerId, createdAt, idempotencyKey',
      syncQueue:   '++id, idempotencyKey, eventType, priority, status, nextRetryAt, createdAt',
      cashSessions:'id, terminalId, cashierId, status, syncStatus, openedAt',
      priceLists:  'id, validFrom, validTo, syncedAt',
      settings:    'key',
      syncStatus:  'id',
    });
  }
}

// ─── Singleton Factory ─────────────────────────────────────────────────────

let _db: NexoraDB | null = null;

export function getDB(terminalId: string): NexoraDB {
  if (!_db) {
    _db = new NexoraDB(terminalId);
  }
  return _db;
}
```

### 3.2 Database Initialization

```typescript
// src/db/initDB.ts

import { getDB } from './NexoraDB';

export async function initializeDatabase(terminalId: string): Promise<void> {
  const db = getDB(terminalId);

  await db.open();

  // Seed sync status singleton if absent
  const existing = await db.syncStatus.get('global');
  if (!existing) {
    await db.syncStatus.put({
      id: 'global',
      state: 'OFFLINE',
      pendingCount: 0,
      failedCount: 0,
      conflictCount: 0,
      currentIdSequence: 0,
    });
  }

  console.info(`[NexoraDB] Opened database nexora_pos_${terminalId}`);
}
```

---

## 4. Service Worker Architecture

NEXORA POS registers a Service Worker (`sw.ts`) that intercepts all network requests and applies appropriate caching and background sync strategies.

### 4.1 Caching Strategies by Resource Type

| Resource Type | Strategy | Cache Name | TTL |
|---|---|---|---|
| App Shell (HTML, CSS, JS bundles) | **Cache First** | `nexora-shell-v2` | Until new SW version |
| Product images | **Stale While Revalidate** | `nexora-images-v2` | 7 days |
| API: Product catalogue | **Network First, Cache Fallback** | `nexora-api-cache-v2` | 5 min |
| API: Price lists | **Network First, Cache Fallback** | `nexora-api-cache-v2` | 15 min |
| API: Auth tokens | **Network Only** | _(no cache)_ | N/A |
| API: Payment endpoints | **Network Only** | _(no cache)_ | N/A |

### 4.2 Service Worker Implementation

```typescript
// public/sw.ts  (compiled to public/sw.js via tsc/esbuild)

/// <reference lib="webworker" />

import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import {
  CacheFirst,
  NetworkFirst,
  StaleWhileRevalidate,
  NetworkOnly,
} from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

declare const self: ServiceWorkerGlobalScope;

const SHELL_CACHE    = 'nexora-shell-v2';
const API_CACHE      = 'nexora-api-cache-v2';
const IMAGE_CACHE    = 'nexora-images-v2';
const SYNC_QUEUE_TAG = 'nexora-sync-queue';

// ── Precache app shell assets (injected by build tool) ────────────────────
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// ── Navigation: serve app shell from cache ────────────────────────────────
registerRoute(
  new NavigationRoute(
    new CacheFirst({ cacheName: SHELL_CACHE }),
  ),
);

// ── Product images: stale-while-revalidate ────────────────────────────────
registerRoute(
  ({ url }) => url.pathname.startsWith('/cdn/images/products/'),
  new StaleWhileRevalidate({
    cacheName: IMAGE_CACHE,
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 60 * 60 * 24 * 7, maxEntries: 2000 }),
    ],
  }),
);

// ── API: catalogue, customers, settings ───────────────────────────────────
registerRoute(
  ({ url }) =>
    url.pathname.startsWith('/api/v1/products') ||
    url.pathname.startsWith('/api/v1/categories') ||
    url.pathname.startsWith('/api/v1/customers') ||
    url.pathname.startsWith('/api/v1/settings'),
  new NetworkFirst({
    cacheName: API_CACHE,
    networkTimeoutSeconds: 5,
    plugins: [
      new ExpirationPlugin({ maxAgeSeconds: 60 * 15, maxEntries: 500 }),
    ],
  }),
);

// ── API: sync/write endpoints – queue for background sync ─────────────────
const bgSyncPlugin = new BackgroundSyncPlugin(SYNC_QUEUE_TAG, {
  maxRetentionTime: 60 * 24 * 2, // Retain for 48 hours
});

registerRoute(
  ({ url, request }) =>
    url.pathname.startsWith('/api/v1/sync') && request.method === 'POST',
  new NetworkOnly({ plugins: [bgSyncPlugin] }),
  'POST',
);

// ── Offline fallback for API requests ────────────────────────────────────
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') return;

  event.respondWith(
    fetch(event.request).catch(() => {
      return new Response(
        JSON.stringify({ error: 'OFFLINE', message: 'Terminal is operating offline.' }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json', 'X-Nexora-Offline': 'true' },
        },
      );
    }),
  );
});

// ── Service Worker lifecycle ──────────────────────────────────────────────
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// ── Push: sync trigger from server ────────────────────────────────────────
self.addEventListener('push', (event) => {
  const data = event.data?.json();
  if (data?.type === 'TRIGGER_SYNC') {
    // Notify open clients to run sync engine
    self.clients.matchAll().then((clients) =>
      clients.forEach((c) => c.postMessage({ type: 'TRIGGER_SYNC' })),
    );
  }
});
```

### 4.3 SW Update Strategy

NEXORA POS uses an **immediate activation** pattern. When a new Service Worker is detected:

1. The new SW installs and calls `skipWaiting()` immediately.
2. The activated SW calls `clients.claim()` to take control without a page reload.
3. The main application listens for the `controllerchange` event and displays a toast: *"POS software updated. Changes will apply after the next transaction."*
4. After the current cash session closes, the page performs a hard reload to pick up any new Dexie schema versions.

---

## 5. Idempotency Design

Idempotency is the cornerstone of safe offline synchronisation. Every mutation that the POS can perform offline is assigned a globally unique, deterministic key before it is written to the local database.

### 5.1 Transaction ID Format

```
{deviceId}-{YYYYMMDD}-{sequence}

Examples:
  T01-20261124-00001    (Terminal 01, 2026-11-24, first transaction)
  T01-20261124-00002    (Terminal 01, 2026-11-24, second transaction)
  MOB-7F3A-20261124-00001  (Mobile terminal 7F3A)
```

**Component definitions:**

| Component | Format | Source |
|---|---|---|
| `deviceId` | Alphanumeric, up to 10 chars | Assigned by server at terminal registration, stored in `settings` table |
| `YYYYMMDD` | Calendar date in UTC | `new Date().toISOString().slice(0, 10).replace(/-/g, '')` |
| `sequence` | Zero-padded 5-digit integer | Device-specific monotonic counter in `syncStatus.currentIdSequence` |

### 5.2 Device-Specific Sequence Number

The sequence counter is stored in IndexedDB and is **never reset** (it is not date-partitioned on-device). The `YYYYMMDD` in the key provides uniqueness across dates. The sequence is incremented atomically within a Dexie transaction:

```typescript
// src/sync/idempotency.ts

import { getDB } from '../db/NexoraDB';

/**
 * Atomically increments the device sequence counter and returns a new idempotency key.
 * This operation is wrapped in a Dexie transaction to prevent race conditions.
 */
export async function generateIdempotencyKey(terminalId: string): Promise<string> {
  const db = getDB(terminalId);

  return db.transaction('rw', db.syncStatus, async () => {
    const status = await db.syncStatus.get('global');
    if (!status) throw new Error('SyncStatus not initialized');

    const nextSeq = status.currentIdSequence + 1;
    await db.syncStatus.update('global', { currentIdSequence: nextSeq });

    const deviceId = await db.settings.get('deviceId');
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const seq  = String(nextSeq).padStart(5, '0');

    return `${deviceId?.value as string}-${date}-${seq}`;
  });
}
```

### 5.3 Server-Side Idempotency Validation

The sync API server maintains an **idempotency key store** (Redis with 24-hour TTL) that maps each key to its canonical response. When a sync request arrives:

```
POST /api/v1/sync/orders
Headers:
  X-Idempotency-Key: T01-20261124-00042
  X-Terminal-Id: T01
  Authorization: Bearer <jwt>

Body:
  { "event": "ORDER_CREATED", "payload": { ... } }
```

**Server processing logic:**

1. **Key lookup**: Check Redis for key `idempotent:T01-20261124-00042`.
2. **Cache hit**: Return the previously stored response with `HTTP 200` and header `X-Idempotency-Replayed: true`.
3. **Cache miss**: Process the request, store the response in Redis (TTL 24 h), return `HTTP 201`.
4. **Key format validation**: Reject keys that do not match `^[A-Z0-9-]{3,10}-\d{8}-\d{5}$` with `HTTP 400`.
5. **Cross-terminal collision detection**: The server validates that the `deviceId` prefix in the key matches the `X-Terminal-Id` header. Mismatch returns `HTTP 409`.

### 5.4 24-Hour Key Expiry

Keys expire after 24 hours. The terminal's sequence counter resets contextually by virtue of the date segment. After expiry:
- Duplicate detection relies on the server's relational database constraints (unique `order_number` per branch).
- Orders older than 48 hours that remain in `PENDING_SYNC` state trigger a manager alert in the POS dashboard.

---

## 6. Sync Queue System

### 6.1 Priority Levels

| Priority | Level | Event Types |
|---|---|---|
| `1` — HIGH | **Financial** | `ORDER_CREATED`, `PAYMENT_RECORDED`, `CASH_SESSION_OPENED`, `CASH_SESSION_CLOSED`, `REFUND_ISSUED`, `VOID_RECORDED` |
| `2` — MEDIUM | **Inventory** | `STOCK_ADJUSTMENT` |
| `3` — LOW | **Customer / Loyalty** | `CUSTOMER_CREATED`, `CUSTOMER_UPDATED`, `LOYALTY_POINTS_EARNED` |

Higher-priority events are always processed first within a sync cycle. The sync engine never starts processing priority 2 events until all priority 1 events have been successfully dispatched or moved to dead letter.

### 6.2 Exponential Backoff

```
Attempt 1: immediate
Attempt 2: 1 second delay
Attempt 3: 2 seconds delay
Attempt 4: 4 seconds delay
Attempt 5: 8 seconds delay
  After 5 attempts: status = DEAD_LETTER, manager alert raised
```

```typescript
// src/sync/backoff.ts

export const MAX_ATTEMPTS = 5;

/**
 * Returns the Unix millisecond timestamp at which the next retry should be attempted.
 * @param attemptNumber - 0-indexed count of attempts already made.
 */
export function nextRetryTimestamp(attemptNumber: number): number {
  if (attemptNumber === 0) return Date.now(); // Immediate first attempt
  const delayMs = Math.pow(2, attemptNumber - 1) * 1000; // 1s, 2s, 4s, 8s
  return Date.now() + delayMs;
}

export function isDeadLetter(attempts: number): boolean {
  return attempts >= MAX_ATTEMPTS;
}
```

### 6.3 Enqueuing Events

```typescript
// src/sync/enqueue.ts

import { getDB, SyncEventType, SyncQueueEntry } from '../db/NexoraDB';
import { generateIdempotencyKey } from './idempotency';
import { nextRetryTimestamp } from './backoff';

type PriorityMap = Record<SyncEventType, 1 | 2 | 3>;

const EVENT_PRIORITY: PriorityMap = {
  ORDER_CREATED:         1,
  PAYMENT_RECORDED:      1,
  CASH_SESSION_OPENED:   1,
  CASH_SESSION_CLOSED:   1,
  REFUND_ISSUED:         1,
  VOID_RECORDED:         1,
  STOCK_ADJUSTMENT:      2,
  CUSTOMER_CREATED:      3,
  CUSTOMER_UPDATED:      3,
  LOYALTY_POINTS_EARNED: 3,
};

export async function enqueueEvent(
  terminalId: string,
  eventType: SyncEventType,
  payload: Record<string, unknown>,
): Promise<string> {
  const db  = getDB(terminalId);
  const key = await generateIdempotencyKey(terminalId);

  const entry: SyncQueueEntry = {
    idempotencyKey: key,
    eventType,
    priority: EVENT_PRIORITY[eventType],
    payload,
    status: 'PENDING',
    attempts: 0,
    maxAttempts: 5,
    nextRetryAt: nextRetryTimestamp(0),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  await db.syncQueue.add(entry);

  // Update pending count in syncStatus
  await db.syncStatus.where('id').equals('global').modify((s) => {
    s.pendingCount += 1;
  });

  return key;
}
```

---

## 7. Sync Process Flow

The sync engine runs as a singleton loop, triggered by:
- Reconnection event (`navigator.onLine` transitioning to `true`)
- Server push message (`TRIGGER_SYNC`)
- Periodic timer (every 30 seconds while online)
- Manual user action ("Sync Now" button)

### 7.1 Step-by-Step Flow

```
SYNC ENGINE CYCLE
─────────────────────────────────────────────────────────────────────
Step 1: CHECK CONNECTIVITY
  navigator.onLine && ping /api/v1/health (timeout 3s)
  FAIL → set state=OFFLINE, abort cycle

Step 2: REFRESH AUTH TOKEN
  If JWT expires within 60s, perform silent token refresh
  FAIL → prompt cashier re-login, abort cycle

Step 3: PULL SERVER UPDATES (before pushing local changes)
  GET /api/v1/sync/pull?since={lastSyncAt}&terminalId={id}
  Apply: price updates, product changes, customer points
  Detect conflicts with local pending orders

Step 4: PROCESS QUEUE BY PRIORITY (1 → 2 → 3)
  SELECT from syncQueue WHERE status='PENDING'
     AND nextRetryAt <= NOW()
  ORDER BY priority ASC, createdAt ASC
  Process in batches of 10

Step 5: FOR EACH ENTRY:
  a. Mark status=PROCESSING
  b. POST /api/v1/sync/{eventType.toLowerCase()}
     Headers: X-Idempotency-Key, X-Terminal-Id, Authorization
  c. HTTP 200/201 → mark SYNCED, remove from queue
  d. HTTP 409 CONFLICT → move to CONFLICT state, alert UI
  e. HTTP 4xx (non-409) → mark DEAD_LETTER (client error)
  f. HTTP 5xx / network error → increment attempts,
     set nextRetryAt = backoff(attempts), mark PENDING
     If attempts >= maxAttempts → mark DEAD_LETTER

Step 6: UPDATE SYNC STATUS
  Set lastSyncAt = NOW()
  Recount pendingCount, failedCount, conflictCount
  Set state = SYNC_COMPLETE (or CONFLICT if conflicts exist)

Step 7: EMIT SYNC_COMPLETE EVENT
  Notify UI components via BroadcastChannel / zustand store
─────────────────────────────────────────────────────────────────────
```

### 7.2 Sync Engine Implementation

```typescript
// src/sync/syncEngine.ts

import { getDB, SyncState } from '../db/NexoraDB';
import { nextRetryTimestamp, isDeadLetter } from './backoff';
import { authService } from '../services/authService';

const SYNC_BATCH_SIZE = 10;
const SYNC_CHANNEL    = new BroadcastChannel('nexora-sync');

export class SyncEngine {
  private running = false;

  constructor(private terminalId: string) {}

  async runCycle(): Promise<void> {
    if (this.running) return; // Prevent concurrent cycles
    this.running = true;

    const db = getDB(this.terminalId);

    try {
      // Step 1: Connectivity check
      const online = await this.checkConnectivity();
      if (!online) {
        await this.setState('OFFLINE');
        return;
      }

      await this.setState('SYNCING');

      // Step 2: Auth token refresh
      await authService.ensureValidToken();

      // Step 3: Pull server updates
      await this.pullServerUpdates(db);

      // Step 4 & 5: Process queue by priority
      for (const priority of [1, 2, 3] as const) {
        const entries = await db.syncQueue
          .where('priority').equals(priority)
          .and((e) => e.status === 'PENDING' && e.nextRetryAt <= Date.now())
          .sortBy('createdAt');

        for (let i = 0; i < entries.length; i += SYNC_BATCH_SIZE) {
          const batch = entries.slice(i, i + SYNC_BATCH_SIZE);
          await Promise.allSettled(batch.map((e) => this.dispatchEntry(e, db)));
        }
      }

      // Step 6: Update sync status
      await this.refreshCounts(db);
      const hasConflicts = (await db.syncStatus.get('global'))!.conflictCount > 0;
      await this.setState(hasConflicts ? 'CONFLICT' : 'SYNC_COMPLETE');

      // Step 7: Notify
      SYNC_CHANNEL.postMessage({ type: 'SYNC_COMPLETE', terminalId: this.terminalId });

    } catch (err) {
      console.error('[SyncEngine] Cycle failed:', err);
      await this.setState('SYNC_FAILED');
    } finally {
      this.running = false;
    }
  }

  private async dispatchEntry(entry: any, db: any): Promise<void> {
    await db.syncQueue.update(entry.id, { status: 'PROCESSING', updatedAt: Date.now() });

    try {
      const res = await fetch(`/api/v1/sync/${entry.eventType.toLowerCase()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Idempotency-Key': entry.idempotencyKey,
          'X-Terminal-Id': this.terminalId,
          'Authorization': `Bearer ${authService.getToken()}`,
        },
        body: JSON.stringify(entry.payload),
      });

      if (res.ok) {
        await db.syncQueue.delete(entry.id);
        return;
      }

      if (res.status === 409) {
        const conflictData = await res.json();
        await db.syncQueue.update(entry.id, {
          status: 'FAILED',
          lastError: `CONFLICT: ${JSON.stringify(conflictData)}`,
          updatedAt: Date.now(),
        });
        SYNC_CHANNEL.postMessage({ type: 'CONFLICT', entry, conflictData });
        return;
      }

      if (res.status >= 400 && res.status < 500) {
        // Unrecoverable client error
        await db.syncQueue.update(entry.id, {
          status: 'DEAD_LETTER',
          lastError: `HTTP ${res.status}`,
          updatedAt: Date.now(),
        });
        return;
      }

      throw new Error(`HTTP ${res.status}`);

    } catch (err: any) {
      const nextAttempts = entry.attempts + 1;
      const dead = isDeadLetter(nextAttempts);
      await db.syncQueue.update(entry.id, {
        status: dead ? 'DEAD_LETTER' : 'PENDING',
        attempts: nextAttempts,
        nextRetryAt: dead ? 0 : nextRetryTimestamp(nextAttempts),
        lastError: err.message,
        updatedAt: Date.now(),
      });
    }
  }

  private async checkConnectivity(): Promise<boolean> {
    if (!navigator.onLine) return false;
    try {
      const res = await fetch('/api/v1/health', { signal: AbortSignal.timeout(3000) });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async setState(state: SyncState): Promise<void> {
    const db = getDB(this.terminalId);
    await db.syncStatus.update('global', {
      state,
      lastSyncAttemptAt: Date.now(),
      ...(state === 'SYNC_COMPLETE' ? { lastSyncAt: Date.now() } : {}),
    });
  }

  private async pullServerUpdates(db: any): Promise<void> {
    const status    = await db.syncStatus.get('global');
    const since     = status?.lastSyncAt ?? 0;
    const res       = await fetch(
      `/api/v1/sync/pull?since=${since}&terminalId=${this.terminalId}`,
      { headers: { Authorization: `Bearer ${authService.getToken()}` } },
    );
    if (!res.ok) return;
    const { products, customers, priceLists } = await res.json();
    if (products?.length)   await db.products.bulkPut(products);
    if (customers?.length)  await db.customers.bulkPut(customers);
    if (priceLists?.length) await db.priceLists.bulkPut(priceLists);
  }

  private async refreshCounts(db: any): Promise<void> {
    const pending   = await db.syncQueue.where('status').equals('PENDING').count();
    const failed    = await db.syncQueue.where('status').equals('DEAD_LETTER').count();
    const conflicts = await db.syncQueue
      .where('status').equals('FAILED')
      .and((e: any) => e.lastError?.startsWith('CONFLICT'))
      .count();

    await db.syncStatus.update('global', {
      pendingCount: pending,
      failedCount: failed,
      conflictCount: conflicts,
    });
  }
}
```

---

## 8. Conflict Resolution

Conflicts occur when a locally recorded value is incompatible with the server's current state at the time of sync.

### 8.1 Conflict Types

| Conflict Type | Trigger | Default Resolution |
|---|---|---|
| **Price Changed** | Product price on server differs from price recorded in offline order | Server wins: audit log created, order total adjusted, manager notified |
| **Product Deleted** | Product in offline order was deleted on server before sync | Manual: manager must approve or void the line item |
| **Inventory Went Negative** | Syncing a sale causes stock to go below zero | Server wins (allow negative stock); alert sent to inventory manager |
| **Loyalty Points Changed** | Customer's points balance on server differs from local cache | Server wins: local cache refreshed; earned points from offline session added on top |
| **Customer Duplicate** | Offline-created customer matches existing email/phone on server | Manual: cashier prompted to merge or discard local record |
| **Void After Sync** | An order was voided offline but had already synced successfully | Manual: manager must issue explicit refund on server |

### 8.2 Resolution Strategies

```typescript
// src/sync/conflictResolver.ts

export type ConflictType =
  | 'PRICE_CHANGED'
  | 'PRODUCT_DELETED'
  | 'INVENTORY_NEGATIVE'
  | 'LOYALTY_POINTS_CHANGED'
  | 'CUSTOMER_DUPLICATE';

export interface ConflictRecord {
  id: string;
  type: ConflictType;
  orderId?: string;
  localValue: unknown;
  serverValue: unknown;
  resolution?: 'SERVER_WINS' | 'LOCAL_WINS' | 'MANUAL_REQUIRED' | 'MERGED';
  resolvedAt?: number;
  resolvedBy?: string;         // Cashier or manager ID
}

/**
 * Determines the automatic resolution strategy for a conflict type.
 * Returns null if manual resolution is required.
 */
export function autoResolutionStrategy(type: ConflictType): 'SERVER_WINS' | null {
  const autoResolvable: ConflictType[] = [
    'PRICE_CHANGED',
    'INVENTORY_NEGATIVE',
    'LOYALTY_POINTS_CHANGED',
  ];
  return autoResolvable.includes(type) ? 'SERVER_WINS' : null;
}

/**
 * Applies server-wins resolution by overwriting the local record.
 */
export async function applyServerWins(
  conflict: ConflictRecord,
  db: any,
): Promise<void> {
  if (conflict.type === 'PRICE_CHANGED' && conflict.orderId) {
    await db.orders.where('id').equals(conflict.orderId).modify((order: any) => {
      order.items = order.items.map((item: any) =>
        item.productId === (conflict.localValue as any).productId
          ? { ...item, unitPrice: (conflict.serverValue as any).price }
          : item,
      );
      order.syncStatus = 'CONFLICT';
    });
  }
}
```

### 8.3 Conflict UI Presentation

When a conflict requires manual resolution, the POS displays a **Conflict Resolution Panel**:

- A red banner in the status bar: *"2 items need manager review"*
- Modal dialog with side-by-side comparison (Local vs. Server values)
- Action buttons: **Accept Server Value** / **Keep Local Value** / **Void Item**
- All manual resolutions require a manager PIN confirmation.
- Resolved conflicts are appended to the order's audit trail.

---

## 9. Sync State Machine

### 9.1 States and Transitions

```
State Transition Diagram:

[App Start] ──────────────────────► OFFLINE
                                       │
                           Network reconnected
                                       ▼
ONLINE ◄──────── State settled ── SYNCING ──────────────────► SYNC_FAILED
  │                                    │                           │
  │ Network lost                       │ All dispatched            │ Network still down
  ▼                                    ▼                           ▼
OFFLINE                         SYNC_COMPLETE               OFFLINE / retry
                                       │                           │
                               Conflicts exist?        Retry triggered
                                       │
                                       ▼
                                   CONFLICT ──── Manager resolves ──► SYNCING
```

| Transition | From | To | Trigger |
|---|---|---|---|
| Network lost | `ONLINE` | `OFFLINE` | `window.offline` event |
| Network reconnected | `OFFLINE` | `SYNCING` | `window.online` event |
| Sync timer | `ONLINE` | `SYNCING` | 30s periodic timer |
| All entries dispatched | `SYNCING` | `SYNC_COMPLETE` | Queue empty |
| Network drop mid-cycle | `SYNCING` | `SYNC_FAILED` | Connectivity check failed |
| 409 response received | `SYNCING` | `CONFLICT` | Server returns conflict |
| State settled (no conflicts) | `SYNC_COMPLETE` | `ONLINE` | Automatic |
| Manager resolves conflicts | `CONFLICT` | `SYNCING` | Manager action |
| Retry after failure | `SYNC_FAILED` | `SYNCING` | Auto-retry or manual |

### 9.2 UI Status Indicators

| State | Status Bar Color | Icon | Message |
|---|---|---|---|
| `ONLINE` | Green | Connected | *Online – synced N min ago* |
| `OFFLINE` | Red | Disconnected | *Offline – N items pending* |
| `SYNCING` | Blue (animated) | Spinner | *Syncing… N remaining* |
| `SYNC_FAILED` | Orange | Warning | *Sync failed – retrying in Ns* |
| `SYNC_COMPLETE` | Green | Checkmark | *All changes synced* |
| `CONFLICT` | Yellow | Alert | *N conflicts – manager action required* |

---

## 10. Data Freshness Strategy

Each data type has a defined **Time-To-Live (TTL)**. Stale data is flagged and re-fetched on reconnect.

| Data Type | TTL | Refresh Trigger | Stale Behaviour |
|---|---|---|---|
| **Products** | 5 minutes | Reconnect, TTL expiry | Show cached data with staleness badge |
| **Categories** | 1 hour | Reconnect | Serve from cache silently |
| **Customers** | 24 hours | Explicit search, reconnect | Serve from cache; note *"Profile may be outdated"* |
| **Price Lists** | 15 minutes | Reconnect, TTL expiry | Use cached prices; display *"Prices may have changed"* banner |
| **Orders** | Immediate | N/A – always local-first | Synced immediately on reconnect |
| **Cash Sessions** | Session lifecycle | Session open/close | Never served stale; always local authority |
| **Tax Rules** | 24 hours | Reconnect | Cached at session start |
| **Discount Rules** | 1 hour | Reconnect | Cached at session start |

```typescript
// src/cache/freshnessCheck.ts

type CacheTTLMs = {
  products:    number;
  categories:  number;
  customers:   number;
  priceLists:  number;
};

export const CACHE_TTL: CacheTTLMs = {
  products:    5  * 60 * 1000,      //  5 minutes
  categories:  60 * 60 * 1000,      //  1 hour
  customers:   24 * 60 * 60 * 1000, // 24 hours
  priceLists:  15 * 60 * 1000,      // 15 minutes
};

export function isStale(syncedAt: number, type: keyof CacheTTLMs): boolean {
  return Date.now() - syncedAt > CACHE_TTL[type];
}

/**
 * Returns a human-readable staleness warning message, or null if data is fresh.
 */
export function stalenessMessage(syncedAt: number, type: keyof CacheTTLMs): string | null {
  if (!isStale(syncedAt, type)) return null;
  const ageMin = Math.floor((Date.now() - syncedAt) / 60000);
  return `${type} data is ${ageMin} minute(s) old. Connect to refresh.`;
}
```

---

## 11. Offline Order Numbering

### 11.1 Offline Order Number Format

Orders created while offline receive a provisional order number following this format:

```
OFFLINE-{deviceId}-{sequence}

Examples:
  OFFLINE-T01-00042
  OFFLINE-MOB7F3A-00001
```

This number is displayed on the receipt and printed on paper. It is a human-readable reference for in-store use only. After sync, the server assigns a canonical order number and the terminal updates the local record.

### 11.2 Order Numbering Service

```typescript
// src/orders/orderNumberService.ts

import { getDB } from '../db/NexoraDB';

/**
 * Generates a provisional offline order number.
 * Uses the same monotonic sequence as idempotency keys.
 * Operation is atomic within a Dexie transaction.
 */
export async function generateOfflineOrderNumber(terminalId: string): Promise<string> {
  const db       = getDB(terminalId);
  const deviceId = (await db.settings.get('deviceId'))?.value as string;

  return db.transaction('rw', db.syncStatus, async () => {
    const status = await db.syncStatus.get('global');
    if (!status) throw new Error('SyncStatus not initialized');

    const seq = status.currentIdSequence + 1;
    await db.syncStatus.update('global', { currentIdSequence: seq });

    return `OFFLINE-${deviceId}-${String(seq).padStart(5, '0')}`;
  });
}

/**
 * Updates a local order record with the server-assigned order number after sync.
 */
export async function reconcileOrderNumber(
  terminalId: string,
  localOrderId: string,
  serverOrderNumber: string,
  serverOrderId: string,
): Promise<void> {
  const db = getDB(terminalId);
  await db.orders.update(localOrderId, {
    orderNumber: serverOrderNumber,
    serverOrderId,
    syncStatus: 'SYNCED',
    syncedAt: Date.now(),
  });
}
```

### 11.3 Server Reconciliation

After sync, the server:

1. Creates the canonical order with its own sequential order number (e.g., `ORD-2026-00492`).
2. Returns `{ serverOrderNumber: "ORD-2026-00492", serverOrderId: "uuid..." }` in the sync response body.
3. The terminal updates its local `orders` record with both values via `reconcileOrderNumber()`.
4. The offline receipt is **not** reprinted automatically; a reconciliation report is available in the Back Office showing the mapping of `OFFLINE-*` numbers to canonical order numbers.
5. Any receipt printed with the `OFFLINE-*` number remains valid as proof of purchase. Staff may optionally reprint with the canonical number if requested by the customer.

---

## 12. Receipt Generation Offline

### 12.1 Local Receipt Templates

Receipts are generated entirely in-browser using HTML/CSS templates with no server dependency. Templates are pre-loaded and cached by the Service Worker.

```typescript
// src/receipts/receiptRenderer.ts

import { Order } from '../db/NexoraDB';

interface ReceiptData {
  order: Order;
  branchName: string;
  branchAddress: string;
  cashierName: string;
  taxNumber: string;
  footerMessage?: string;
}

export function renderReceiptHTML(data: ReceiptData): string {
  const { order, branchName, branchAddress, cashierName, taxNumber } = data;
  const date     = new Date(order.completedAt ?? order.createdAt).toLocaleString();
  const isOffline = order.orderNumber.startsWith('OFFLINE-');

  const itemRows = order.items.map((item) => `
    <div class="row">
      <span class="item-name">${escapeHtml(item.name)}</span>
      <span>${formatCurrency(item.lineTotal)}</span>
    </div>
    <div class="item-detail">
      ${item.quantity} &times; ${formatCurrency(item.unitPrice)}
      ${item.discountAmount > 0 ? `(- ${formatCurrency(item.discountAmount)} disc.)` : ''}
    </div>
  `).join('');

  const paymentRows = order.payments.map((p) => `
    <div class="row">
      <span>${p.method}</span>
      <span>${formatCurrency(p.amount)}</span>
    </div>
  `).join('');

  return /* html */ `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Courier New', Courier, monospace;
          font-size: 12px;
          width: 80mm;
          padding: 8px;
          color: #000;
        }
        .header { text-align: center; margin-bottom: 8px; line-height: 1.6; }
        .header .brand { font-size: 16px; font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        .row { display: flex; justify-content: space-between; margin: 2px 0; }
        .item-name { max-width: 55mm; word-break: break-word; }
        .item-detail { padding-left: 8px; color: #444; font-size: 10px; margin-bottom: 4px; }
        .total-row { font-weight: bold; font-size: 14px; margin-top: 4px; }
        .offline-badge {
          display: inline-block;
          background: #f0ad4e;
          color: #000;
          padding: 2px 6px;
          font-size: 10px;
          margin: 4px 0;
          border-radius: 2px;
        }
        .footer { text-align: center; font-size: 10px; margin-top: 8px; line-height: 1.6; }
        @media print {
          body { width: auto; padding: 0; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">${escapeHtml(branchName)}</div>
        <div>${escapeHtml(branchAddress)}</div>
        <div>Tax No: ${escapeHtml(taxNumber)}</div>
      </div>
      <div class="divider"></div>
      <div class="row"><span>Order:</span><span>${escapeHtml(order.orderNumber)}</span></div>
      ${isOffline ? `<div><span class="offline-badge">OFFLINE RECEIPT – Reference Only</span></div>` : ''}
      <div class="row"><span>Date:</span><span>${date}</span></div>
      <div class="row"><span>Cashier:</span><span>${escapeHtml(cashierName)}</span></div>
      <div class="divider"></div>
      ${itemRows}
      <div class="divider"></div>
      <div class="row"><span>Subtotal</span><span>${formatCurrency(order.subtotal)}</span></div>
      <div class="row"><span>Tax</span><span>${formatCurrency(order.taxAmount)}</span></div>
      ${order.discountAmount > 0
        ? `<div class="row"><span>Discount</span><span>-${formatCurrency(order.discountAmount)}</span></div>`
        : ''}
      <div class="divider"></div>
      <div class="row total-row">
        <span>TOTAL</span><span>${formatCurrency(order.total)}</span>
      </div>
      <div class="divider"></div>
      ${paymentRows}
      <div class="divider"></div>
      <div class="footer">
        ${escapeHtml(data.footerMessage ?? 'Thank you for your purchase!')}
        <br>Ref: ${escapeHtml(order.idempotencyKey)}
      </div>
    </body>
    </html>
  `;
}

function formatCurrency(minor: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(minor / 100);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
```

### 12.2 Local Network Printer

NEXORA POS communicates with receipt printers on the local network via three supported methods:

| Method | Description | Supported Browsers |
|---|---|---|
| **WebUSB** | Direct USB receipt printer communication | Chrome, Edge (HTTPS required) |
| **Local HTTP Bridge** | Companion app `nexora-print-bridge` on `localhost:9100` accepts ESC/POS or HTML. SW never intercepts localhost. | All browsers |
| **QZ Tray** | Enterprise Java bridge for RAW printer commands | All browsers |

```typescript
// src/receipts/printService.ts

export async function printReceipt(html: string): Promise<void> {
  // Preferred: local HTTP bridge
  try {
    const res = await fetch('http://localhost:9100/print', {
      method: 'POST',
      headers: { 'Content-Type': 'text/html' },
      body: html,
    });
    if (res.ok) return;
  } catch {
    // Bridge not running; fall back to browser print
  }

  // Fallback: browser print dialog
  const win = window.open('', '_blank', 'width=400,height=600,toolbar=0,menubar=0');
  if (!win) throw new Error('Popup blocked. Allow popups for receipt printing.');
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
  win.close();
}
```

### 12.3 PDF Generation

**Browser-side (offline):** Use the browser's native print-to-PDF via `window.print()`. The receipt template includes `@media print` rules optimised for 80mm receipt width.

**Server-side (online):** POST the receipt HTML to `/api/v1/receipts/pdf`, which uses Puppeteer or WeasyPrint to return a PDF `Blob`. This is used for emailing receipts or archiving.

```typescript
export async function generatePDFOnline(html: string, orderId: string): Promise<Blob> {
  const res = await fetch('/api/v1/receipts/pdf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authService.getToken()}`,
    },
    body: JSON.stringify({ html, orderId }),
  });
  if (!res.ok) throw new Error('PDF generation failed');
  return res.blob();
}
```

---

## 13. Security Considerations

| Concern | Implementation |
|---|---|
| **IndexedDB Namespace Isolation** | Each terminal database is namespaced by `terminalId`. Shared OS user accounts must be prevented via browser profile isolation or kiosk mode configuration. |
| **Data at Rest Encryption** | Sensitive fields (customer PII, payment references) in IndexedDB are encrypted using **AES-GCM 256-bit** via the WebCrypto API. The encryption key is derived from the terminal's device secret (provisioned at registration) using PBKDF2 with 310,000 iterations. |
| **Sync Payload Signing** | All sync POST requests include an `X-Nexora-Signature` header containing HMAC-SHA256 of the request body, signed with the terminal's private device key. The server validates this signature before processing any payload. |
| **Token Storage** | JWT access tokens are stored in `sessionStorage` only (cleared on tab close). Refresh tokens are stored in an `httpOnly`, `SameSite=Strict` cookie set exclusively by the server. |
| **Offline PIN Codes** | Manager override PINs stored offline are hashed with bcrypt (cost factor 12) and stored in the encrypted `settings` table. Plaintext PINs are never persisted. |
| **Idempotency Key Integrity** | The monotonic sequence counter ensures keys cannot be guessed or forged by an external attacker. The device secret required to validate them server-side is never exposed client-side. |
| **Dead Letter Quarantine** | DEAD_LETTER queue entries contain full transaction payloads and are accessible only to users with the `ADMIN` or `SYNC_MANAGER` role in the Back Office, behind a separate authentication scope. |
| **Receipt Tamper Detection** | Offline receipts include the idempotency key as a reference. After sync, the Back Office can verify receipt authenticity by cross-referencing the key against the server order record. |
| **PCI-DSS Scope** | Card payment data is never stored locally. The POS terminal is fully out of PCI-DSS scope for offline operations since card payments are not permitted when offline. |
| **Service Worker Origin Binding** | The SW is scoped to the application origin only. Cross-origin requests are never intercepted. |
| **Content Security Policy** | The app shell enforces a strict CSP that disallows inline scripts and restricts fetch sources to the application domain and approved CDNs. |

---

## 14. Testing Offline Sync

### 14.1 Unit Tests

```typescript
// tests/unit/idempotency.test.ts

import { describe, it, expect, beforeEach } from 'vitest';
import { generateIdempotencyKey } from '../../src/sync/idempotency';
import { initializeDatabase } from '../../src/db/initDB';

describe('generateIdempotencyKey', () => {
  const terminalId = 'TEST-T01';

  beforeEach(async () => {
    await initializeDatabase(terminalId);
  });

  it('should return a correctly formatted key', async () => {
    const key = await generateIdempotencyKey(terminalId);
    expect(key).toMatch(/^[A-Z0-9-]+-\d{8}-\d{5}$/);
  });

  it('should return unique keys on consecutive calls', async () => {
    const k1 = await generateIdempotencyKey(terminalId);
    const k2 = await generateIdempotencyKey(terminalId);
    expect(k1).not.toBe(k2);
  });

  it('should increment sequence monotonically', async () => {
    const k1 = await generateIdempotencyKey(terminalId);
    const k2 = await generateIdempotencyKey(terminalId);
    const seq1 = parseInt(k1.split('-').pop()!);
    const seq2 = parseInt(k2.split('-').pop()!);
    expect(seq2).toBe(seq1 + 1);
  });
});
```

```typescript
// tests/unit/backoff.test.ts

import { describe, it, expect } from 'vitest';
import { nextRetryTimestamp, isDeadLetter, MAX_ATTEMPTS } from '../../src/sync/backoff';

describe('nextRetryTimestamp', () => {
  it('should return immediate timestamp for first attempt', () => {
    const ts = nextRetryTimestamp(0);
    expect(ts).toBeCloseTo(Date.now(), -2);
  });

  it('should apply exponential backoff', () => {
    const before = Date.now();
    const ts1 = nextRetryTimestamp(1);  // 1s
    const ts2 = nextRetryTimestamp(2);  // 2s
    const ts3 = nextRetryTimestamp(3);  // 4s
    const ts4 = nextRetryTimestamp(4);  // 8s
    expect(ts1 - before).toBeCloseTo(1000, -2);
    expect(ts2 - before).toBeCloseTo(2000, -2);
    expect(ts3 - before).toBeCloseTo(4000, -2);
    expect(ts4 - before).toBeCloseTo(8000, -2);
  });
});

describe('isDeadLetter', () => {
  it('should return false before max attempts', () => {
    expect(isDeadLetter(MAX_ATTEMPTS - 1)).toBe(false);
  });

  it('should return true at max attempts', () => {
    expect(isDeadLetter(MAX_ATTEMPTS)).toBe(true);
  });
});
```

### 14.2 Integration Tests

```typescript
// tests/integration/syncEngine.test.ts

import { describe, it, expect, vi, beforeAll } from 'vitest';
import { SyncEngine } from '../../src/sync/syncEngine';
import { enqueueEvent } from '../../src/sync/enqueue';
import { getDB } from '../../src/db/NexoraDB';
import { initializeDatabase } from '../../src/db/initDB';

const TERMINAL = 'INT-T01';

beforeAll(async () => {
  await initializeDatabase(TERMINAL);
});

describe('SyncEngine.runCycle', () => {
  it('should mark entries DEAD_LETTER after max retries', async () => {
    // Mock fetch to always fail with a network error
    global.fetch = vi.fn().mockRejectedValue(new Error('Network Error'));

    const engine = new SyncEngine(TERMINAL);
    await enqueueEvent(TERMINAL, 'ORDER_CREATED', { orderId: 'test-order-123' });

    // Run MAX_ATTEMPTS cycles to exhaust all retries
    for (let i = 0; i < 5; i++) {
      await engine.runCycle();
    }

    const db         = getDB(TERMINAL);
    const deadLetters = await db.syncQueue.where('status').equals('DEAD_LETTER').count();
    expect(deadLetters).toBeGreaterThan(0);
  });

  it('should process higher-priority events before lower-priority events', async () => {
    const dispatched: string[] = [];

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      dispatched.push(url as string);
      return { ok: true } as Response;
    });

    const engine = new SyncEngine(TERMINAL);

    await enqueueEvent(TERMINAL, 'CUSTOMER_CREATED', { name: 'Alice' });    // priority 3
    await enqueueEvent(TERMINAL, 'ORDER_CREATED',    { total: 500 });       // priority 1
    await enqueueEvent(TERMINAL, 'STOCK_ADJUSTMENT', { qty: -1 });          // priority 2

    await engine.runCycle();

    // Verify order_created dispatched before stock_adjustment and customer_created
    const orderIdx    = dispatched.findIndex((u) => u.includes('order_created'));
    const stockIdx    = dispatched.findIndex((u) => u.includes('stock_adjustment'));
    const customerIdx = dispatched.findIndex((u) => u.includes('customer_created'));
    expect(orderIdx).toBeLessThan(stockIdx);
    expect(stockIdx).toBeLessThan(customerIdx);
  });
});
```

### 14.3 Manual QA Test Procedures

| Test Case | Steps | Expected Result |
|---|---|---|
| **Basic Offline Sale** | 1. Disconnect network. 2. Create and complete a cash sale. 3. Reconnect. | Order syncs within 30s. Local `OFFLINE-*` number mapped to server order number. |
| **Reconnect Mid-Cycle** | 1. Queue 50 offline orders. 2. Reconnect. 3. Disconnect at order 20. | First 20 orders synced. Remaining 30 retry on next reconnect. No duplicates. |
| **Idempotency – Duplicate POST** | 1. Create an offline order. 2. Manually POST the sync payload twice with same `X-Idempotency-Key`. | Server returns `200` with `X-Idempotency-Replayed: true` on second call. No duplicate order created. |
| **Price Conflict** | 1. Sync product to terminal at $10.00. 2. Change price on server to $12.00. 3. Create offline sale at $10.00. 4. Reconnect and sync. | Conflict recorded. Manager notified. Order audit log shows price discrepancy. |
| **Browser Restart** | 1. Create 5 offline orders. 2. Force-close browser. 3. Reopen POS. 4. Reconnect. | All 5 orders still in `syncQueue`. Sync completes successfully. No data loss. |
| **Service Worker Update** | 1. Deploy new SW version. 2. Wait for update detection. | Update toast shown. No transaction interrupted. New SW active after session close. |
| **Extended Offline** | 1. Take terminal offline for 8 hours. 2. Process 200 transactions. 3. Reconnect. | All 200 orders sync without duplicates. Manager alert for extended offline duration. |
| **Dead Letter Alert** | 1. Configure server to return 500 for all sync requests. 2. Queue 5 orders. 3. Wait for all retries to exhaust. | All 5 orders move to DEAD_LETTER. Manager alert raised in Back Office. |

### 14.4 Chrome DevTools Offline Testing

1. Open **DevTools → Network tab → Throttling → Offline** to simulate network loss.
2. Use **Application → Service Workers → Bypass for network** to test without SW intercepting requests.
3. Use **Application → IndexedDB → nexora_pos_{terminalId}** to inspect local data in real time.
4. Use **Application → Storage → Clear storage** to simulate a fresh terminal registration.
5. Use **Application → Background Sync** to manually trigger a background sync event.
6. Run `navigator.serviceWorker.ready.then(r => r.sync.register('nexora-sync-queue'))` in the Console to manually trigger background sync.

---

## 15. Implementation Checklist

### Phase 1 — Foundation

- [ ] Install and configure **Dexie.js v3** (`npm install dexie`)
- [ ] Define all IndexedDB schemas and entity interfaces (`NexoraDB.ts`)
- [ ] Implement database initialization and version migration logic (`initDB.ts`)
- [ ] Register Service Worker with Workbox; configure all cache strategies
- [ ] Implement `generateIdempotencyKey()` with atomic IndexedDB transaction
- [ ] Implement offline order number generation (`OFFLINE-{deviceId}-{seq}`)
- [ ] Configure `navigator.onLine`, `window.online`, and `window.offline` event listeners

### Phase 2 — Sync Engine

- [ ] Implement `enqueueEvent()` for all supported `SyncEventType` values
- [ ] Implement `SyncEngine.runCycle()` with priority-ordered processing and batch dispatch
- [ ] Implement exponential backoff and dead letter queue promotion
- [ ] Implement `pullServerUpdates()` with `since` timestamp delta sync
- [ ] Wire `BroadcastChannel` for SW-to-main-thread sync notifications
- [ ] Implement background sync via Workbox `BackgroundSyncPlugin`
- [ ] Implement 30-second periodic sync timer (use `setInterval`, clear on tab unload)
- [ ] Handle `push` events from server to trigger immediate sync cycle

### Phase 3 — Conflict Resolution

- [ ] Implement server-side idempotency key store (Redis, 24h TTL)
- [ ] Implement server-side `X-Nexora-Signature` HMAC validation middleware
- [ ] Implement `conflictResolver.ts` with auto (`SERVER_WINS`) and manual strategies
- [ ] Build Conflict Resolution Panel UI component
- [ ] Implement manager PIN confirmation for manual resolution actions
- [ ] Write audit log entries for all resolved conflicts
- [ ] Implement Back Office mapping report: `OFFLINE-*` → canonical order numbers

### Phase 4 — Receipt & Printing

- [ ] Implement `renderReceiptHTML()` with offline order number display and `OFFLINE` badge
- [ ] Integrate with local print bridge (`nexora-print-bridge`) on `localhost:9100`
- [ ] Implement browser print fallback (`window.print()`)
- [ ] Implement server-side PDF receipt generation (`/api/v1/receipts/pdf`)
- [ ] Pre-cache receipt templates in Service Worker via `precacheAndRoute`

### Phase 5 — Security Hardening

- [ ] Implement AES-GCM 256-bit encryption for PII fields in IndexedDB
- [ ] Derive encryption key from device secret using PBKDF2 (310,000 iterations)
- [ ] Implement HMAC-SHA256 request signing (`X-Nexora-Signature` header)
- [ ] Store JWT access token in `sessionStorage` only; never in `localStorage`
- [ ] Hash offline manager PINs with bcrypt (cost 12) before persisting
- [ ] Configure strict CSP headers on the app shell response
- [ ] Scope Service Worker to application origin; validate SW registration URL

### Phase 6 — Testing & Hardening

- [ ] Write unit tests for `idempotency`, `backoff`, `enqueue`, `freshnessCheck` modules
- [ ] Write integration tests for `SyncEngine.runCycle()` with mocked fetch
- [ ] Execute all manual QA test procedures in [Section 14.3](#143-manual-qa-test-procedures)
- [ ] Load test: 500 queued offline orders, verify no duplicates post-sync
- [ ] Chaos test: random network drops at random points during sync cycles
- [ ] Security test: attempt forged idempotency keys from unauthorized terminal
- [ ] Validate SW update path and cache invalidation in staging environment
- [ ] Test IndexedDB quota limits (typically 50–80% of available disk space)

### Phase 7 — Monitoring & Operations

- [ ] Expose `/api/v1/admin/terminals/{id}/sync-status` endpoint for Back Office
- [ ] Alert: any terminal with `pendingCount > 100` for more than 60 minutes
- [ ] Alert: any `DEAD_LETTER` entry older than 1 hour
- [ ] Alert: any terminal offline for more than 4 hours during business hours
- [ ] Document runbook for manual dead-letter queue resolution by support staff
- [ ] Export sync health metrics to observability platform (Datadog / Grafana / CloudWatch)
- [ ] Configure sync audit log retention per local financial compliance requirements (minimum 7 years)

---

## Appendix A — Sync API Endpoint Reference

| Endpoint | Method | Description |
|---|---|---|
| `POST /api/v1/sync/order_created` | POST | Sync a completed offline order |
| `POST /api/v1/sync/payment_recorded` | POST | Sync a payment record |
| `POST /api/v1/sync/cash_session_opened` | POST | Sync cash session open event |
| `POST /api/v1/sync/cash_session_closed` | POST | Sync cash session close with float counts |
| `POST /api/v1/sync/customer_created` | POST | Sync a new offline customer |
| `POST /api/v1/sync/customer_updated` | POST | Sync customer profile changes |
| `POST /api/v1/sync/stock_adjustment` | POST | Sync manual stock adjustment |
| `POST /api/v1/sync/refund_issued` | POST | Sync an offline cash refund |
| `POST /api/v1/sync/void_recorded` | POST | Sync a voided transaction |
| `POST /api/v1/sync/loyalty_points_earned` | POST | Sync loyalty points from offline session |
| `GET  /api/v1/sync/pull` | GET | Pull server-side updates since timestamp |
| `GET  /api/v1/health` | GET | Lightweight connectivity check |

**All POST endpoints require the following headers:**

```
Authorization:        Bearer <jwt>
X-Idempotency-Key:    {deviceId}-{YYYYMMDD}-{sequence}
X-Terminal-Id:        {terminalId}
X-Nexora-Signature:   hmac-sha256={hex_signature}
Content-Type:         application/json
```

**All POST endpoints return:**

| Status | Meaning |
|---|---|
| `201 Created` | Event processed successfully (first time) |
| `200 OK` + `X-Idempotency-Replayed: true` | Duplicate request; original response returned |
| `400 Bad Request` | Malformed idempotency key or invalid payload |
| `401 Unauthorized` | Invalid or expired JWT |
| `403 Forbidden` | Terminal not authorized for this branch |
| `409 Conflict` | Business-logic conflict; body contains conflict details |
| `5xx` | Server error; client should retry with backoff |

---

## Appendix B — Glossary

| Term | Definition |
|---|---|
| **Dead Letter** | A sync queue entry that has exhausted all retry attempts and requires manual intervention by a manager or support team. |
| **Device ID** | A unique alphanumeric identifier assigned to each physical POS terminal at registration. |
| **Idempotency Key** | A unique string that ensures a given operation produces the same result if submitted multiple times, preventing duplicate transactions. |
| **IndexedDB** | A browser-native transactional NoSQL database used as the local data store for NEXORA POS. |
| **Local-First** | An architecture pattern where the application writes to and reads from a local database as the primary data source, with asynchronous server synchronisation. |
| **Pending Sync** | The status of a local record that has been created or modified offline and has not yet been confirmed by the server. |
| **Service Worker** | A browser background script that intercepts network requests, manages caches, and enables background sync capabilities. |
| **Sync Cycle** | A single execution of the sync engine that processes all eligible entries in the sync queue in priority order. |
| **TTL (Time-To-Live)** | The duration after which a cached record is considered stale and should be refreshed from the server on next connectivity. |
| **Dead Letter Queue** | The collection of sync queue entries that have failed all retry attempts and are awaiting manual review. |
| **Background Sync** | A Web API (exposed via Service Worker) that defers network requests until connectivity is restored, even after the browser tab is closed. |

---

*Document maintained by the NEXORA POS Platform Engineering Team.*  
*For questions or corrections, open a ticket in the internal documentation repository under `nexora-pos/docs`.*  
*Document classification: INTERNAL — Engineering.*
