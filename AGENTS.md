# AGENTS.md — NEXORA POS AI Coding Agent Guide

> **Universal Multi-Tenant SaaS POS & Business Management Platform**  
> *Target Audience:* Autonomous AI Coding Agents, LLM Code Assistants, and Human Core Engineers.  
> *Strict Compliance:* Every AI agent operating on this repository must read, parse, and strictly comply with the guidelines, architectural rules, and non-negotiables set forth in this document.

---

## 1. Project Identity & Vision

**NEXORA POS** is an enterprise-grade, universal multi-tenant SaaS Point of Sale (POS) and Enterprise Resource Planning (ERP) platform designed to power modern commerce across diverse industries:
- **Retail** (Department stores, apparel, electronics, specialty retail, multi-location chains)
- **Food & Beverage** (Full-service dining, quick-service restaurants [QSR], cafes, bars, drive-thrus, ghost kitchens)
- **Grocery & Supermarkets** (High-throughput scanning, weighted scales, perishable lot tracking)
- **Wholesale & Distribution** (B2B tier pricing, bulk purchasing, credit accounts, fulfillment)
- **Services & Hospitality** (Salons, spas, appointment bookings, integrated tips & commissions)

### Architectural North Star
NEXORA POS combines the sub-millisecond responsiveness of an **offline-first local register** with the unified governance, analytics, and accounting of a **cloud-native, multi-tenant modular monolith**.

---

## 2. Monorepo Structure Overview

NEXORA POS is structured as an enterprise-grade monorepo managed via **pnpm workspaces** and **Turborepo**:

```
nexora-pos/
├── apps/
│   ├── web/                     # Frontend Next.js 14 App Router application
│   │   ├── src/
│   │   │   ├── app/             # Route handlers, pages, layouts (App Router)
│   │   │   ├── components/      # UI components (registers, tables, modals, forms)
│   │   │   ├── hooks/           # Custom React hooks (useRegister, useOfflineSync)
│   │   │   ├── stores/          # Zustand client state stores (cart, register, auth)
│   │   │   ├── services/        # API service clients & HTTP query abstractions
│   │   │   └── lib/             # Dexie.js offline DB, hardware drivers, formatters
│   │   ├── public/              # Static assets, Service Worker (sw.js)
│   │   └── package.json
│   │
│   └── api/                     # Backend NestJS enterprise REST & WebSocket API
│       ├── src/
│       │   ├── common/          # Global filters, interceptors, guards, decorators
│       │   ├── config/          # Environment configuration & validation
│       │   ├── modules/         # Domain-driven modular monolith feature modules
│       │   ├── database/        # Prisma service & RLS context manager
│       │   └── main.ts          # Application bootstrap & WebSocket gateways
│       └── package.json
│
├── packages/
│   ├── database/                # Centralized database schema, Prisma, & migrations
│   │   ├── prisma/
│   │   │   ├── schema.prisma    # Master PostgreSQL Prisma schema
│   │   │   ├── migrations/      # Versioned SQL migrations & RLS policies
│   │   │   └── seed/            # Seed data (permissions, chart of accounts, demo)
│   │   └── src/                 # Generated Prisma client & connection pools
│   │
│   ├── shared/                  # Universal contracts, DTOs, schemas, and utilities
│   │   ├── src/
│   │   │   ├── constants/       # Permissions, system enums, error codes
│   │   │   ├── types/           # Core domain entity interfaces
│   │   │   ├── schemas/         # Zod schemas for input validation
│   │   │   ├── math/            # Exact Decimal financial calculation helpers
│   │   │   └── utils/           # Date, currency, string, and crypto formatters
│   │   └── package.json
│   │
│   └── ui/                      # Shared design system & atomic UI components
│       ├── src/
│       │   ├── components/      # Button, Dialog, Dropdown, Table, Input (Radix/shadcn)
│       │   └── styles/          # Tailwind design tokens & preset configuration
│       └── package.json
│
├── docker/                      # Local development Docker Compose services
├── tools/                       # Tooling, linters, git hooks, build scripts
├── turbo.json                   # Turborepo task pipeline configuration
├── pnpm-workspace.yaml          # Monorepo workspace declarations
└── package.json                 # Monorepo root scripts & dev dependencies
```

---

## 3. Technology Stack Matrix

| Layer | Technologies & Libraries | Version / Standard |
| :--- | :--- | :--- |
| **Monorepo Engine** | pnpm Workspaces, Turborepo | pnpm 9+, Turbo 2+ |
| **Frontend Framework** | Next.js App Router, React 19, TypeScript | Next.js 14.2+, React 19, TS 5.4+ |
| **State Management** | TanStack Query v5 (Server state), Zustand (Client state) | TanStack Query v5, Zustand v4+ |
| **Styling & UI** | Tailwind CSS, shadcn/ui, Radix UI primitives, Lucide Icons | Tailwind v3.4+, Radix UI |
| **Offline Engine** | IndexedDB, Dexie.js v4, Service Workers, Background Sync API | Dexie 4.x, Cache API |
| **Backend Framework** | NestJS, Express adapter, TypeScript | NestJS 10.x, TS 5.4+ (Strict) |
| **Realtime Gateway** | WebSockets via `@nestjs/websockets` / Socket.io | Socket.io 4.x |
| **Database & ORM** | PostgreSQL 16+ with Row-Level Security (RLS), Prisma ORM | Postgres 16, Prisma 5.x |
| **Cache & Pub/Sub** | Redis 7+ (Session management, rate limiting, pub/sub queues) | Redis 7, ioredis 5.x |
| **Validation & DTOs** | Zod (Shared & Frontend), `class-validator` / `class-transformer` | Zod 3.23+, class-validator 0.14+ |
| **Financial Arithmetic** | `decimal.js`, Prisma `Decimal` | Arbitrary-precision Decimal |
| **Testing Suite** | Vitest (Unit/Integration), Supertest (API), Playwright (E2E) | Vitest 2+, Playwright 1.45+ |

---

## 4. Critical Rules for AI Coding Agents (NON-NEGOTIABLE)

Every AI agent working on NEXORA POS must memorize and strictly uphold the following rules. Failure to do so introduces critical bugs, security vulnerabilities, or financial discrepancies.

### Rule 1: Never Overwrite Existing Work Without Prior Inspection
- **Inspect Before Edit:** Always read and inspect existing files, neighboring functions, and architectural patterns before applying any modifications.
- **Incremental Changes:** Do not blow away existing code blocks. Retain comments, error handlers, and edge-case handling.
- **Respect Shared Patterns:** Adhere to established project abstractions (e.g., standard responses, error classes, custom hooks).

### Rule 2: Never Create Fake Backend Integrations or Mock Endpoints
- **Real Contracts Only:** Every frontend feature must integrate with a real NestJS endpoint backed by a real Prisma model and PostgreSQL table.
- **No Mock Timeouts:** Do not write mock `setTimeout` promises pretending to save data when implementing core business features.
- **End-to-End Wiring:** If a frontend screen requires an API endpoint that does not exist yet, you must implement the corresponding NestJS controller, service, Prisma model, and DTOs.

### Rule 3: Never Use Hardcoded Dashboard Figures or Placeholder Metrics
- **Dynamic Aggregations:** Dashboard metrics (Gross Sales, Net Revenue, COGS, Average Order Value, Profit Margin, Stock Turn) must be derived from actual database queries or aggregated materialized views.
- **No Stubbed Stats:** Zero mock KPI arrays (`[ { label: 'Revenue', value: '$45,000' } ]`). Implement real aggregation queries with proper date range filters and tenant scoping.

### Rule 4: Never Claim a Feature Is Complete Without Rigorous Verification
- **Test Before Declaring Done:** Write unit and integration tests covering positive flows, negative flows, and edge cases.
- **Boundary Verification:** Verify null states, empty states, error states, and high-concurrency scenarios.
- **Build Checks:** Ensure TypeScript compiles cleanly (`pnpm type-check`) and linting passes (`pnpm lint`) without warnings or errors.

### Rule 5: Tenant Isolation Is Absolute — Never Trust Client `tenant_id`
- **Zero Client Trust:** Never read `tenant_id` from query parameters, request body, or client headers in API endpoints.
- **Identity Extraction:** `tenant_id` MUST be extracted server-side strictly from the verified, cryptographically signed JWT session payload attached to `req.user.tenantId`.
- **Row-Level Enforcement:** Every Prisma query and database interaction must enforce tenant filtering either through Prisma Client Extensions or PostgreSQL Row-Level Security (RLS). A leak between tenants is a catastrophic security failure.

### Rule 6: Use Exact Decimal Arithmetic for All Financial Calculations
- **Ban Native IEEE 754 Floats:** Never use JavaScript `number` (or `parseFloat`) for prices, quantities, taxes, discounts, tender amounts, cost prices, or ledger accounts.
- **Enforce `Decimal`:** Use `decimal.js` on the frontend and packages/shared, and Prisma's `Decimal` on the backend.
- **Rounding Rules:** Always apply explicit rounding strategies (e.g., Banker's Rounding / Half-Even, or Half-Up per tenant configuration) at the final computation step:
  ```typescript
  // CORRECT:
  const subtotal = new Decimal(item.price).mul(new Decimal(item.quantity));
  const taxAmount = subtotal.mul(new Decimal(taxRate)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  
  // FORBIDDEN:
  const taxAmount = item.price * item.quantity * taxRate; // CATASTROPHIC FLOATING POINT BUG
  ```

---

## 5. Core Architectural Standards

### 5.1. Modular Monolith Pattern
- The NestJS backend is organized as a domain-driven Modular Monolith.
- Each module (`apps/api/src/modules/<module-name>`) encapsulates its own Controllers, Services, Entities, Repositories, and DTOs.
- Modules communicate across domain boundaries only via exported injectable services or asynchronous event emissions (`EventEmitter2` / Redis Pub/Sub). Direct cross-module internal table queries are strictly forbidden.

### 5.2. Multi-Tenancy & Row-Level Security (RLS)
1. **Shared Database, Pooled Schema:** All tenants reside within a shared PostgreSQL database using a `tenant_id` foreign key on every tenant-scoped entity.
2. **PostgreSQL RLS:** Row-Level Security policies are applied at the database engine level.
3. **Session Context Injection:** The API utilizes a database connection wrapper setting `SET LOCAL app.current_tenant_id = '<tenant_uuid>'` on each transaction, guaranteeing data segregation even against raw SQL injection.
4. **Tenant Context Interceptor:** A NestJS interceptor binds `TenantContext` to the AsyncLocalStorage scope for seamless propagation throughout the request lifecycle.

### 5.3. Primary Keys & Identifiers
- **UUIDv7 Primary Keys:** All database tables use UUIDv7 (or UUIDv4) for primary keys (`id UUID DEFAULT gen_random_uuid() PRIMARY KEY`). UUIDv7 is strongly preferred for time-ordered B-tree indexing efficiency.
- **Human-Readable Document Numbers:** Invoices, purchase orders, transfers, and receipts use sequential, tenant-scoped, collision-proof sequence numbers (e.g., `INV-2026-000421`, `PO-001092`) generated via atomic Redis increments or database sequences.

### 5.4. Soft Deletion & Paranoid Queries
- Entities representing business records must never be hard-deleted from the database.
- Use `deletedAt TIMESTAMP WITH TIME ZONE NULL` and `deletedBy UUID NULL`.
- Queries automatically filter `deletedAt IS NULL` via Prisma middleware / extensions unless explicit audit retrieval (`includeDeleted: true`) is requested by a Super Administrator.

### 5.5. Immutable Financial History
- Invoices, payments, refunds, cash drops, and shift summaries are **immutable**.
- Once committed (`status = 'COMPLETED'`), financial records must **never** be updated or deleted via `UPDATE` or `DELETE`.
- Amendments, returns, or corrections must be executed strictly by appending new offsetting records (e.g., Credit Notes, Refund Transactions, Adjustment Reversals).

### 5.6. Double-Entry Accounting Engine
- Every monetary event triggers balanced General Ledger Journal Entries:
  $$\sum \text{Debits} = \sum \text{Credits}$$
- Sales, purchases, inventory shrink, write-offs, and cash variations automatically post to the tenant's Chart of Accounts.
- No transaction commits if the ledger batch is unbalanced.

### 5.7. Offline-First Synchronization Architecture
- **Local Database:** The web client executes an offline register using **Dexie.js** (IndexedDB).
- **Operation Queue:** All offline sales, drawer events, and customer registrations append to an `offline_sync_queue` in IndexedDB.
- **Sync Protocol:**
  1. Client detects network reconnection via Service Worker & `navigator.onLine`.
  2. Client transmits queued sync batches with idempotent client-generated UUIDs (`idempotency_key`).
  3. Server processes batches within a single transaction, verifying state and inventory availability.
  4. Server responds with resolved server states; client updates local IndexedDB records.
  5. Conflicts (e.g., stock depletion while offline) are tagged for manager resolution via a Conflict Reconciliation Queue.

---

## 6. Comprehensive Module Specification (All 42 Modules)

NEXORA POS is partitioned into 42 enterprise modules organized into 7 functional clusters. Every agent must consult this specification when creating or modifying features:

### Cluster 1: Core Platform, Identity & Administration
1. **Multi-Tenant Organization Management (`org-management`):** Provisioning companies, legal entities, branches, physical stores, warehouses, and terminal registers.
2. **Authentication & Identity (`auth`):** Multi-factor authentication (MFA/TOTP), OAuth2, magic links, PIN-based fast cashier switching, session revocation.
3. **User & Staff Management (`users`):** Employee profiles, contact info, assigned branches, emergency contacts, hire dates, employment status.
4. **Role-Based Access Control & Permissions (`rbac`):** Granular permissions matrix (`pos:checkout`, `inventory:adjust`, `reports:view-financials`, `register:open-drawer`), custom role builder.
5. **Audit Logging & Activity Tracking (`audit-log`):** Tamper-evident logging of every critical action (price overrides, drawer openings, refunds, login attempts, config changes).
6. **System Settings & Configuration (`settings`):** Tenant-wide preferences, localization, timezone, currency, rounding rules, tax calculation modes, receipt templates.

### Cluster 2: Point of Sale & Terminal Operations
7. **Universal POS Register Engine (`register-engine`):** High-throughput cashier interface, keyboard shortcuts, barcode scanning, weight scale reading, fast customer lookup, split tenders.
8. **Offline Engine & Sync Reconciliation (`offline-sync`):** Dexie.js local storage, indexed offline catalogs, operation queuing, idempotent background synchronization, conflict resolution.
9. **Cash Drawer & Shift Management (`shift-management`):** Float entry, cash-in/cash-out, mid-shift audits, blind drawer reconciliation, X-reports, Z-reports, discrepancy logging.
10. **Barcode & Scale Scanning (`scanner-scale`):** Support for 1D/2D barcodes (UPC, EAN, Code128, QR), embedded-price barcodes, embedded-weight barcodes (GS1 DataBar), serial-to-USB scale protocols.
11. **Restaurant & Table Management (`table-management`):** Interactive graphical dining room layout, table statuses (Available, Seated, Ordered, Billed, Cleaning), party size, table merging/splitting.
12. **Kitchen Display System (`kds`):** Real-time order routing, course management (Starters, Mains, Desserts), cook time tracking, prep station routing (Hot, Cold, Bar), bump bars.
13. **Quick Service Restaurant & Drive-Thru (`qsr-drive-thru`):** High-speed order-taker mode, conversational ordering, drive-thru timer, headset queue integration, combo meal builder.
14. **Mobile POS & Handheld Terminals (`mpos`):** Touch-optimized interface for tablets/smartphones, line-busting, curbside checkout, tableside ordering and payment.
15. **Customer Display Screen & Digital Signage (`customer-display`):** Real-time dual-screen customer checkout view, itemized subtotal, loyalty point prompts, promotional slideshows, digital signature capture.
16. **Hardware Drivers & Peripherals (`hardware`):** Direct ESC/POS thermal receipt printing, network printers, Bluetooth printers, cash drawer kickers, barcode scanners, payment terminals.

### Cluster 3: Inventory & Supply Chain Management
17. **Multi-Location Inventory Tracking (`inventory`):** Real-time stock levels across stores, warehouses, and in-transit. Safety stock, reorder points, economic order quantity (EOQ).
18. **Product & Variant Catalog (`catalog`):** Parent-variant matrices (Size, Color, Material), multi-tiered categories, brands, tags, SKU/barcode generators, multiple unit of measures (UOM).
19. **Composite Products, BOM & Recipes (`bom-recipes`):** Bill of Materials, ingredient-level stock tracking, raw material deduction upon sale of finished goods, prep batch tracking.
20. **Purchase Orders & Procurement (`purchase-orders`):** Vendor PO creation, approval workflows, partial receiving, landed cost calculation, backorder tracking.
21. **Supplier & Vendor Management (`suppliers`):** Vendor directory, payment terms, lead times, vendor catalog pricing, performance ratings, return to vendor (RTV).
22. **Inter-Store Stock Transfers (`stock-transfers`):** Transfer requests, dispatch approvals, in-transit tracking, receiving inspection, transfer discrepancy notes.
23. **Stock Adjustments & Physical Audits (`stock-audits`):** Cycle counting, full physical inventory stock takes, barcode-driven audit scanners, shrinkage/spoilage write-offs.
24. **Automated Replenishment & Alerts (`replenishment`):** Predictive stock reorder suggestions based on sales velocity, automated PO generation, out-of-stock SMS/email alerts.
25. **Serial Number & Batch/Lot Expiry (`batch-tracking`):** Unique serial number tracking for electronics, batch/lot tracking with expiration dates for pharmaceuticals and perishables (FIFO/FEFO).

### Cluster 4: Omnichannel Orders & Sales Fulfillment
26. **Unified Omnichannel Order Management (`orders`):** Consolidated stream of in-store, online, mobile app, and third-party marketplace orders. Order state machines and status pipelines.
27. **Quotations, Estimates & Pro-Forma (`quotations`):** Quote generation, expiration dates, margin analysis, one-click conversion from quote to invoice.
28. **Returns, Exchanges & Store Credit (`returns`):** Receipted and non-receipted returns, restocking fee calculation, condition inspection, instant store credit issuance.
29. **Layaways, Deposits & Pre-Orders (`layaways`):** Installment payment plans, deposit management, reserved inventory allocation, cancellation and restocking penalties.
30. **Delivery & Courier Dispatch (`delivery-dispatch`):** In-house driver dispatching, route optimization, delivery zones, third-party delivery webhooks (DoorDash, UberEats, local couriers).
31. **E-Commerce & Digital Storefront Sync (`ecommerce-sync`):** Bi-directional synchronization with Shopify, WooCommerce, Magento, and NEXORA Web Store (stock levels, prices, orders).

### Cluster 5: CRM, Loyalty & Marketing
32. **Customer Relationship Management (`crm`):** 360-degree customer profiles, purchase history, outstanding balances, notes, preferences, customer tags and segmentation.
33. **Loyalty Program & Rewards (`loyalty`):** Points accrual rules, tiered membership (Bronze/Silver/Gold/Platinum), reward redemption, expiry rules, cashback wallets.
34. **Gift Cards & Digital Vouchers (`gift-cards`):** Physical and digital gift card issuance, balance inquiry, reloadable cards, expiration dates, fraud prevention.
35. **Promotions, Discounts & Coupons (`promotions`):** Rule-based discount engine (Buy X Get Y, bundle pricing, happy hour time-based discounts, tier discounts, coupon code validation).
36. **Marketing Campaigns & Notifications (`marketing`):** Targeted SMS, WhatsApp, and email marketing based on RFM (Recency, Frequency, Monetary) customer segmentation.

### Cluster 6: Finance, Accounting & Payments
37. **Double-Entry General Ledger (`general-ledger`):** Automated chart of accounts, journal entries, trial balance, balance sheet, income statement (P&L), fiscal period closing.
38. **Multi-Currency & Real-Time FX (`multi-currency`):** Base currency definition, transaction currencies, automated daily FX rate fetching, realized/unrealized FX gain/loss.
39. **Tax Engine & Fiscalization Compliance (`tax-engine`):** Multi-tier sales taxes, VAT/GST inclusive and exclusive pricing, compound taxes, destination-based tax, fiscal printer integrations (e.g., NF-e, ZATCA, KRA, TSE).
40. **Payment Gateway Integration (`payments`):** EMV chip & PIN, contactless NFC (Apple Pay, Google Pay), Stripe Terminal, Adyen, Square, dynamic UPI QR codes, crypto tenders.
41. **Expense & Petty Cash Management (`expenses`):** Register petty cash vouchers, expense categorization, vendor disbursements, receipt photo uploads, approval hierarchies.

### Cluster 7: Analytics, Intelligence & Extensibility
42. **Executive BI Dashboards, Reporting & Public APIs (`analytics-api`):** Real-time sales velocity, gross profit analytics, heatmaps, AI sales forecasting, developer REST/GraphQL APIs, webhooks, and app marketplace.

---

## 7. Development Phases Roadmap (Phases 1 to 11)

Every feature in the repository maps to one of the following 11 development phases:

```mermaid
graph TD
    P1[Phase 1: Foundation & Multi-Tenancy] --> P2[Phase 2: Master Catalog & Products]
    P2 --> P3[Phase 3: Core Register & POS Checkout]
    P3 --> P4[Phase 4: Offline-First Engine & Hardware]
    P4 --> P5[Phase 5: Multi-Location Inventory & Supply Chain]
    P5 --> P6[Phase 6: Industry Verticals Restaurant/Retail/QSR]
    P6 --> P7[Phase 7: CRM, Loyalty & Promotions Engine]
    P7 --> P8[Phase 8: Financials, Double-Entry & Compliance]
    P8 --> P9[Phase 9: Omnichannel, Fulfillment & Delivery]
    P9 --> P10[Phase 10: Advanced BI Analytics & Forecasting]
    P10 --> P11[Phase 11: Enterprise Scalability & Marketplace]
```

### Phase 1: Core Foundation & Multi-Tenant Infrastructure
- **Deliverables:** Monorepo scaffolding, PostgreSQL RLS schema, NestJS boilerplate with TenantContext, JWT auth, RBAC permissions engine, shared Zod contracts, and base UI design system.
- **Milestone:** Multi-tenant registration, branch switching, secure authentication, and RBAC guard enforcement.

### Phase 2: Master Product Catalog & Variant Engine
- **Deliverables:** Database models for categories, products, multi-attribute variants, barcodes, pricing tiers, and tax rates. Admin UI for catalog management with bulk CSV import/export.
- **Milestone:** Complete CRUD of complex variant matrices with barcode resolution in under 10ms.

### Phase 3: Core Register, Cart & Cashier Checkout
- **Deliverables:** High-speed POS UI, Zustand cart store, split payments (Cash, Card, Gift Card), receipt generation, shift management (Open/Close drawer, blind reconciliation).
- **Milestone:** Sub-second item addition, split-tender checkout, and thermal receipt generation.

### Phase 4: Offline-First Engine & Local Hardware Drivers
- **Deliverables:** Dexie.js local database, Service Worker caching, offline checkout queue, background sync with idempotency keys, WebUSB/WebSerial/WebSocket hardware drivers (ESC/POS).
- **Milestone:** Seamless register operation without internet connection for 48 hours; zero data loss upon sync.

### Phase 5: Multi-Location Inventory & Supply Chain
- **Deliverables:** Real-time stock ledgers across warehouses and stores, purchase orders, goods receipt notes (GRN), inter-store transfers, cycle counting, and Bill of Materials (BOM).
- **Milestone:** Accurate real-time stock deductions upon sale, automatic PO triggers, and raw ingredient consumption.

### Phase 6: Industry-Specific Verticals (Restaurant, Bar & QSR)
- **Deliverables:** Table layout editor, table status management, split checks by seat/item, Kitchen Display System (KDS), course management, drive-thru timer, and combo builders.
- **Milestone:** End-to-end tableside ordering to KDS bump bar with real-time WebSocket updates.

### Phase 7: CRM, Loyalty Program & Promotion Engine
- **Deliverables:** Customer 360 view, loyalty point accrual and redemption, tiered VIP memberships, rule-based discount engine (BOGO, cart thresholds), gift card lifecycle.
- **Milestone:** Automated reward redemption at register and personalized customer purchase history.

### Phase 8: Financial Management, Double-Entry Ledger & Fiscal Compliance
- **Deliverables:** General Ledger, Chart of Accounts, automated journal entries for all POS events, tax reports (VAT/GST), and country-specific fiscal receipt signature support.
- **Milestone:** Real-time Trial Balance and Income Statement generated directly from register sales.

### Phase 9: Multi-Location Omnichannel & Delivery Dispatch
- **Deliverables:** Unified order dashboard, pickup/curbside order dispatch, in-house driver dispatching with mobile driver view, e-commerce sync (Shopify/WooCommerce).
- **Milestone:** In-store fulfillment of online orders with live delivery routing.

### Phase 10: Advanced BI Analytics, Forecasting & Reporting
- **Deliverables:** High-performance analytical queries, sales heatmaps, product velocity matrices, employee commission reports, and predictive reorder modeling.
- **Milestone:** Instant rendering of multi-year sales trends and automated inventory depletion forecasting.

### Phase 11: Enterprise Scalability, Public API & Integration Marketplace
- **Deliverables:** Public REST & GraphQL API, developer portal, webhooks engine, third-party plugin architecture, enterprise SSO (SAML/Okta), and multi-region deployment readiness.
- **Milestone:** Secure third-party app integration via OAuth2 and high-throughput webhook delivery.

---

## 7. Coding Conventions & Quality Standards

### 7.1. TypeScript & Static Typing
- Strict mode is mandatory (`"strict": true` in `tsconfig.json`).
- Zero tolerance for `any`. Use `unknown` with type guards or generic type arguments.
- Discriminated unions must be used for state and event modeling:
  ```typescript
  type PaymentResult =
    | { status: 'SUCCESS'; transactionId: string; authCode: string; amount: Decimal }
    | { status: 'DECLINED'; reason: string; errorCode: string }
    | { status: 'ERROR'; error: Error };
  ```
- All shared data contracts, DTOs, and API responses must be defined in `packages/shared`.

### 7.2. Git & Conventional Commits
All commit messages must adhere to the Conventional Commits specification:
- `feat(module): add table layout designer canvas`
- `fix(offline): resolve race condition in dexie sync queue`
- `perf(pos): optimize product barcode search lookup index`
- `refactor(accounting): extract journal entry builder into pure service`
- `test(register): add test cases for split tender with gift cards`
- `docs(agents): update AGENTS.md with Phase 6 guidelines`

### 7.3. Feature Branch & Pull Request Workflow
1. Branch naming: `feature/<module>-<short-description>`, `bugfix/<ticket>-<issue>`, `refactor/<target>`.
2. Every pull request must pass CI checks:
   - `pnpm lint` (ESLint 9 + Prettier)
   - `pnpm type-check` (TypeScript compiler)
   - `pnpm test` (Unit and integration tests)
   - `pnpm build` (Next.js & NestJS production builds)

---

## 8. Security & Compliance Requirements

1. **Authentication & Tokens:**
   - Access tokens (JWT): Short TTL (15 minutes).
   - Refresh tokens: Long TTL (7 days), stored in HTTP-only, secure, SameSite cookies with Redis token rotation.
   - Cashier Fast-PIN: Rate-limited to 5 consecutive attempts per terminal before requiring master password.
2. **Authorization Guards:**
   - Every NestJS controller must be protected with `@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)`.
   - Never expose administrative or financial endpoints without strict permission checks.
3. **PCI-DSS Compliance Posture:**
   - NEXORA POS **NEVER** processes, transmits, or stores Primary Account Numbers (PAN), CVVs, or magnetic stripe data.
   - All card payments must utilize PCI-validated P2PE (Point-to-Point Encryption) terminals or hosted fields/elements (Stripe/Adyen). Only masked PAN (`**** **** **** 1234`) and gateway tokens may be stored.
4. **Input Sanitization & Validation:**
   - Every incoming request body must be validated via NestJS `ValidationPipe` with `{ whitelist: true, forbidNonWhitelisted: true }` and Zod schemas in `packages/shared`.
5. **Rate Limiting & DDoS Prevention:**
   - Redis-backed sliding window rate limiter on all public endpoints (`auth/login`, `orders/checkout`, `public/api/*`).

---

## 9. Testing Requirements & Quality Gates

AI agents must write comprehensive tests for every implemented module:

| Test Type | Framework | Minimum Target | Focus Areas |
| :--- | :--- | :--- | :--- |
| **Unit Tests** | Vitest | 90% logic coverage | Pure functions, financial math, Zod schemas, cart state machine |
| **Integration Tests** | Supertest + NestJS Test | 85% route coverage | Controllers, Services, Prisma transactions, RLS tenant segregation |
| **E2E Tests** | Playwright | Critical user journeys | Cashier login, item scan, split tender, shift close, KDS sync |
| **Offline Sync Tests** | Vitest + Mock Dexie | 100% queue coverage | Disconnect simulation, sync batching, conflict resolution |

### Financial Math Precision Test Suite Example:
```typescript
import { describe, it, expect } from 'vitest';
import { Decimal } from 'decimal.js';
import { calculateOrderTaxes } from '@nexora/shared/math';

describe('Financial Math Precision', () => {
  it('must eliminate floating point errors across 10,000 subtotal additions', () => {
    let total = new Decimal(0);
    const itemPrice = new Decimal('0.10');
    for (let i = 0; i < 10000; i++) {
      total = total.plus(itemPrice);
    }
    expect(total.toString()).toBe('1000.00'); // Fails with native float (999.9999999999)
  });
});
```

---

## 10. How to Run, Test & Develop the Project

### Prerequisites
- **Node.js:** `v20.14.0` or higher (LTS recommended)
- **Package Manager:** `pnpm` `v9.0.0` or higher (`corepack enable pnpm`)
- **Docker & Docker Compose:** For running local PostgreSQL, Redis, and maildev containers

### Quick Start Commands

```bash
# 1. Clone repository & install all workspace dependencies
pnpm install

# 2. Start local PostgreSQL 16 & Redis infrastructure
docker compose up -d

# 3. Setup environment variables
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env

# 4. Generate Prisma client & apply database migrations
pnpm --filter @nexora/database db:migrate
pnpm --filter @nexora/database db:seed

# 5. Start all apps (Web & API) concurrently in development mode
pnpm dev

# 6. Execute comprehensive test suite
pnpm test

# 7. Type-check all packages
pnpm type-check

# 8. Lint and format code
pnpm lint
pnpm format
```

### Development Ports & URLs
- **Frontend POS & Backoffice (Next.js):** [http://localhost:3000](http://localhost:3000)
- **Backend Core API (NestJS):** [http://localhost:4000](http://localhost:4000)
- **API Swagger Documentation:** [http://localhost:4000/docs](http://localhost:4000/docs)
- **Prisma Studio (Database GUI):** [http://localhost:5555](http://localhost:5555)
- **Redis Commander (Cache GUI):** [http://localhost:8081](http://localhost:8081)

---

## 11. Final Checklist for AI Agents Before Submitting Work

Before submitting any code change or claiming completion of a task, verify:
- [ ] Has the existing code been thoroughly read and preserved where appropriate?
- [ ] Is `tenant_id` sourced strictly from server-side JWT session, never from client input?
- [ ] Are all financial calculations executed using `Decimal` with explicit rounding rules?
- [ ] Are all frontend components wired to real, working NestJS endpoints with database persistence?
- [ ] Are dashboard statistics and KPIs computed dynamically from real database aggregations?
- [ ] Have unit and integration tests been written and verified?
- [ ] Does `pnpm type-check` pass across all monorepo workspaces without errors?
- [ ] Does `pnpm lint` pass cleanly?
- [ ] Does the commit message follow the Conventional Commits specification?
