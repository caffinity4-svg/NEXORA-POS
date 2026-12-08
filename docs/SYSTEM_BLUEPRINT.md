# NEXORA POS — System Architecture Blueprint
**Universal Multi-Tenant SaaS POS & Enterprise Business Management Platform**
*Document Version: 1.0.0 | Status: APPROVED | Target Release: Production Architecture*

---

## 1. Executive Summary

### 1.1 Overview & Vision
**NEXORA POS** is a mission-critical, enterprise-grade, multi-tenant Software-as-a-Service (SaaS) Point-of-Sale (POS) and Enterprise Resource Planning (ERP) platform. Built for extreme resilience, high concurrency, and multi-vertical adaptability, NEXORA POS bridges physical in-store checkout speed with cloud-native centralized governance.

The platform natively unifies four core commerce verticals within a single, modular codebase:
1. **Quick-Service & Specialty Cafés** (speed-dial counters, modifiers, Bar Display Systems)
2. **Full-Service Restaurants** (table layouts, course pacing, Kitchen Display Systems, split billing)
3. **Multi-Lane Supermarkets & Grocery** (high-throughput barcode scanning, integrated digital scales, cashier cash drops)
4. **Specialized Retail Chains** (variant matrices, serialized inventory, layaways, inter-branch stock transfers)

### 1.2 Core Value Proposition
- **Zero-Latency Terminal Execution**: Sub-50ms local cart operations and instant transaction finalization via an offline-first client architecture.
- **Continuous Offline Operation**: Full POS functionality remains uninterrupted during Internet outages, seamlessly syncing with the central cloud through deterministic idempotency and conflict-resolution engines upon reconnection.
- **Cryptographic & Logical Multi-Tenancy**: Strict multi-tenant isolation utilizing PostgreSQL Row Level Security (RLS) coupled with JWT session claims, guaranteeing zero cross-tenant data leakage.
- **Embedded Financial Compliance**: Out-of-the-box double-entry bookkeeping engine with automated journal postings for every inventory movement, sale, refund, and shift settlement.
- **Actionable AI Copilot**: Grounded, tenant-isolated artificial intelligence delivering predictive inventory reordering, sales anomaly detection, and operational insights without compromising financial data integrity.

### 1.3 Target Market & Regional Localization
NEXORA POS serves small single-outlet merchants up to enterprise retail chains with hundreds of geographically distributed branches. The system provides internationalized multi-currency, multi-tax governance with specialized compliance engines:
- **Global Retail**: Standard Sales Tax, VAT, GST calculation models, split tenders, multi-currency display.
- **South Asian Compliance**: Deep localization for markets such as Bangladesh (NBR Mushak 6.3 compliant fiscal invoicing, native integration with mobile financial services including bKash and Nagad, dual English/Bengali typography).

### 1.4 Architectural Objectives & Non-Functional Requirements (NFRs)
- **Availability**: 99.99% uptime for cloud control plane; 100% operational availability at local retail terminals via offline fallbacks.
- **Latency**: API p95 < 120ms; POS terminal offline scan-to-cart latency < 15ms.
- **Throughput**: Cloud backend engineered to handle 10,000 concurrent store write operations per second under horizontal scaling.
- **Recovery Point Objective (RPO)**: Cloud RPO < 1 minute (via continuous WAL archiving); Local terminal RPO = 0 (durable IndexedDB persistence prior to network dispatch).
- **Recovery Time Objective (RTO)**: Automated failover RTO < 5 minutes.

---

## 2. High-Level Architecture

NEXORA POS is structured as an enterprise monorepo using **pnpm workspaces** and **Turborepo** for build orchestration. The system separates the presentation layer, transactional core API, real-time gateways, and shared business primitives into tightly decoupled boundaries.

### 2.1 System Context Diagram

```mermaid
flowchart TB
    subgraph Client Layer
        WebPOS["apps/web (Next.js 14 App Router)\nPOS Terminals / PWA / Dexie.js"]
        BackofficeUI["apps/web (Next.js 14 App Router)\nOwner & Manager Portal / Analytics"]
        KDS_BDS["apps/web (Next.js 14)\nKitchen & Bar Display Systems"]
    end

    subgraph Edge & Ingress
        Cloudflare["Cloudflare Edge / WAF\nSSL Termination & DDoS Shield"]
        Traefik["Reverse Proxy / Traefik Gateway\nSubdomain Routing & Rate Limiting"]
    end

    subgraph Application Core ["apps/api (NestJS Modular Monolith)"]
        HTTP_API["REST / GraphQL API Controllers\n(NestJS Fastify Core)"]
        WS_Gateway["WebSocket Gateway Cluster\n(Socket.io + Redis Adapter)"]
        Guard_Pipeline["Security Pipeline\nJWT + Tenant + Role + Permission Guards"]
        Module_Core["Domain Modules (42 Domain Subsystems)"]
        BullMQ_Workers["BullMQ Job Processors\n(Async Tasks & Reconciliation)"]
    end

    subgraph Data & Persistence Tier
        Postgres[(PostgreSQL 16 Engine\nRow Level Security + TimescaleDB)]
        Redis[(Redis 7 Enterprise Cluster\nSession, Pub/Sub, Cache, Locks)]
        S3Bucket[(S3 Compatible Object Store\nInvoices, Receipts, Backups)]
    end

    subgraph External Integrations
        Hardware["Thermal Printers, Scales,\nBarcode Scanners, Cash Drawers"]
        PaymentGateways["Payment Processors\n(Stripe, bKash, SSLCommerz)"]
        AIProviders["AI Providers\n(OpenAI GPT-4o, Google Gemini 1.5)"]
    end

    Client Layer --> Cloudflare
    Cloudflare --> Traefik
    Traefik --> HTTP_API
    Traefik --> WS_Gateway

    HTTP_API --> Guard_Pipeline
    Guard_Pipeline --> Module_Core
    WS_Gateway <--> Redis
    Module_Core <--> Postgres
    Module_Core <--> Redis
    Module_Core --> BullMQ_Workers
    BullMQ_Workers <--> Postgres
    BullMQ_Workers <--> Redis
    BullMQ_Workers --> S3Bucket

    WebPOS <--> Hardware
    Module_Core <--> PaymentGateways
    Module_Core <--> AIProviders
```

### 2.2 Core Technology Stack
- **Monorepo Engine**: pnpm v9 Workspaces + Turborepo 2.x
- **Frontend Framework**: Next.js 14 (App Router, React Server Components, Server Actions)
- **Backend Framework**: NestJS 10 (Node.js LTS, TypeScript 5.4, Fastify HTTP driver)
- **Database Engine**: PostgreSQL 16 (Relational transactional core with TimescaleDB extension for analytics/audit logs)
- **Object Relational Mapper**: Prisma ORM 5.x with custom multi-tenant `$extends` client extensions
- **In-Memory Cache & Message Broker**: Redis 7.2 (Sentinel/Cluster mode for caching, BullMQ, and Socket.io pub/sub)
- **Client Offline Storage**: Dexie.js (IndexedDB abstraction layer) with Custom Service Worker (Workbox)
- **Validation Engine**: Zod 3.x across frontend, backend DTOs, and shared packages
- **Styling & UI**: Tailwind CSS v3, Radix UI primitives, shadcn/ui component architecture
- **Real-Time Layer**: Socket.io v4 with `@socket.io/redis-adapter`
- **Asynchronous Task Queue**: BullMQ 5.x backed by Redis streams

---

## 3. Monorepo Directory Structure

The repository follows clean architecture separation of concerns. No package crosses boundary invariants without explicit dependency injection or shared interface contracts.

```text
nexora-pos/
├── .github/                                # CI/CD workflows, automated release scripts
│   ├── workflows/
│   │   ├── ci.yml                          # Lint, typecheck, test, build verification
│   │   ├── security-scan.yml               # Trivy, Snyk, Semgrep container & dependency audit
│   │   └── deploy-production.yml           # Automated deployment pipeline to ECS / Railway
│   └── CODEOWNERS                          # Code ownership definitions
├── apps/
│   ├── web/                                # Next.js 14 Web Application
│   │   ├── public/                         # Static assets, sound effects, PWA icons
│   │   │   ├── audio/                      # Audio feedback (barcode beep, order ping)
│   │   │   ├── fonts/                      # Custom typography (Inter, Hind Siliguri)
│   │   │   └── sw.js                       # Compiled Service Worker
│   │   ├── src/
│   │   │   ├── app/                        # Next.js 14 App Router
│   │   │   │   ├── (auth)/                 # Authentication routes (login, forgot-password, mfa)
│   │   │   │   │   ├── login/
│   │   │   │   │   ├── register/
│   │   │   │   │   └── layout.tsx
│   │   │   │   ├── (super-admin)/          # Platform governance portal
│   │   │   │   │   ├── tenants/            # Tenant management & provisioning
│   │   │   │   │   ├── subscriptions/      # SaaS billing & tier enforcement
│   │   │   │   │   └── system-health/      # Real-time telemetry & infra monitors
│   │   │   │   ├── (owner)/                # Tenant Owner executive portal
│   │   │   │   │   ├── dashboard/          # Executive KPI metrics & P&L snapshot
│   │   │   │   │   ├── stores/             # Multi-store / branch configuration
│   │   │   │   │   ├── accounting/         # General ledger, balance sheet, trial balance
│   │   │   │   │   └── ai-insights/        # AI business strategy copilot
│   │   │   │   ├── (manager)/              # Store Manager operations portal
│   │   │   │   │   ├── inventory/          # Stock movements, purchase orders, transfers
│   │   │   │   │   ├── staff/              # Shift management, roles, attendance
│   │   │   │   │   ├── reports/            # Sales analytics, wastage reports
│   │   │   │   │   └── customers/          # CRM, loyalty tiers, credit management
│   │   │   │   ├── (cashier)/              # Dedicated POS Terminal View
│   │   │   │   │   ├── terminal/           # Fast checkout screen (responsive/touch)
│   │   │   │   │   ├── tables/             # Restaurant floor map & table selector
│   │   │   │   │   ├── shifts/             # Cash float management, drawer reconciliation
│   │   │   │   │   └── returns/            # RMA return processing & exchange
│   │   │   │   ├── (kitchen)/              # Kitchen & Bar Operations
│   │   │   │   │   ├── kds/                # Kitchen Display System
│   │   │   │   │   └── bds/                # Bar Display System
│   │   │   │   ├── api/                    # Next.js Edge proxy routes (auth exchange)
│   │   │   │   ├── layout.tsx              # Root HTML layout with providers & fonts
│   │   │   │   └── global-error.tsx        # Unhandled global runtime exception boundary
│   │   │   ├── components/                 # Application-specific UI components
│   │   │   │   ├── pos/                    # Cart, numpad, tender modal, barcode listener
│   │   │   │   ├── tables/                 # Floor plan visualizer, table drag/drop
│   │   │   │   ├── kds/                    # Order timer cards, bump bar controls
│   │   │   │   ├── accounting/             # Journal grid, ledger ledger view, COA tree
│   │   │   │   └── shared/                 # Tenant switcher, user avatar, status pill
│   │   │   ├── hooks/                      # Custom React hooks (useHotkeys, useBarcode)
│   │   │   ├── lib/                        # Local utilities, formatting, Dexie DB instance
│   │   │   │   ├── db/                     # Dexie.js offline schema & migration scripts
│   │   │   │   ├── hardware/               # Thermal printer ESC/POS driver, WebSerial scale
│   │   │   │   └── sync/                   # Sync engine worker manager
│   │   │   ├── stores/                     # Zustand stores
│   │   │   │   ├── cart.store.ts           # POS cart state machine
│   │   │   │   ├── session.store.ts        # Fast cashier switch & PIN state
│   │   │   │   ├── sync.store.ts           # Network status & queue telemetry
│   │   │   │   └── hardware.store.ts       # Connected devices status
│   │   │   └── messages/                   # next-intl localization dictionaries
│   │   │       ├── en.json
│   │   │       └── bn.json
│   │   ├── next.config.mjs                 # Next.js config with PWA & Webpack WASM
│   │   ├── tailwind.config.ts              # Tailwind theme configuration
│   │   └── tsconfig.json
│   └── api/                                # NestJS Enterprise REST/WebSocket Backend
│       ├── src/
│       │   ├── common/                     # Cross-cutting concerns
│       │   │   ├── decorators/             # @CurrentTenant(), @CurrentUser(), @Permissions()
│       │   │   ├── filters/                # GlobalHttpFilter, PrismaExceptionFilter
│       │   │   ├── guards/                 # JwtAuthGuard, TenantGuard, RolesGuard
│       │   │   ├── interceptors/           # TenantScopingInterceptor, AuditInterceptor
│       │   │   ├── middleware/             # RequestIdMiddleware, RateLimitMiddleware
│       │   │   └── pipes/                  # ZodValidationPipe
│       │   ├── config/                     # Environment configuration validation
│       │   ├── database/                   # Database module wrapping PrismaService
│       │   ├── gateways/                   # WebSocket Gateways (Orders, KDS, BDS)
│       │   ├── jobs/                       # BullMQ queues, processors, schedulers
│       │   ├── modules/                    # 42 Autonomous Domain Modules (detailed in Sec 5)
│       │   ├── app.module.ts               # Root NestJS IoC assembly module
│       │   └── main.ts                     # Application bootstrap & lifecycle management
│       ├── test/                           # End-to-end integration test suites
│       ├── nest-cli.json
│       └── tsconfig.json
├── packages/
│   ├── database/                           # Shared Database Layer
│   │   ├── prisma/
│   │   │   ├── schema.prisma               # Master PostgreSQL schema definition
│   │   │   ├── migrations/                 # Versioned SQL migration records
│   │   │   └── seeds/                      # Default chart of accounts, roles, modes
│   │   ├── src/
│   │   │   ├── client.ts                   # Exported Prisma client with RLS extensions
│   │   │   ├── rls.ts                      # SQL template tag helpers for tenant context
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── shared/                             # Universal Types, Enums & Math Engine
│   │   ├── src/
│   │   │   ├── constants/                  # Business constants, tax rules, limits
│   │   │   ├── enums/                      # IndustryMode, Role, OrderStatus, etc.
│   │   │   ├── types/                      # Common DTOs, API envelope wrappers
│   │   │   ├── utils/                      # Precise currency math (big.js), date helpers
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── ui/                                 # Shared Design System Component Library
│   │   ├── src/
│   │   │   ├── components/                 # Button, Input, Modal, Dropdown, Table
│   │   │   ├── styles/                     # Global CSS variables & token definitions
│   │   │   └── index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── validators/                         # Shared Zod Validation Schemas
│       ├── src/
│       │   ├── auth/                       # LoginSchema, PinSchema, RefreshSchema
│       │   ├── pos/                        # CartItemSchema, CheckoutPayloadSchema
│       │   ├── inventory/                  # StockAdjustmentSchema, TransferSchema
│       │   ├── accounting/                 # JournalEntrySchema, AccountCreateSchema
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── docker/                                 # Containerization specifications
│   ├── api.Dockerfile                      # Multi-stage production build for NestJS
│   ├── web.Dockerfile                      # Multi-stage production build for Next.js
│   ├── docker-compose.yml                  # Local development topology
│   └── docker-compose.prod.yml             # Swarm / Single-host production compose
├── docs/                                   # Architectural records & specifications
│   ├── SYSTEM_BLUEPRINT.md                 # This master blueprint document
│   ├── DATABASE_SCHEMA.md                  # Comprehensive entity relationship specs
│   └── API_SPECIFICATION.md                # OpenAPI 3.0 REST specification
├── infrastructure/                         # Infrastructure-as-Code (Terraform / K8s)
│   ├── terraform/                          # AWS / DigitalOcean infrastructure scripts
│   │   ├── modules/
│   │   │   ├── rds/                        # Aurora PostgreSQL with RLS setup
│   │   │   ├── elasticache/                # Redis cluster configuration
│   │   │   └── ecs/                        # Container task definitions & services
│   │   └── main.tf
│   └── k8s/                                # Kubernetes manifests (ingress, deployments)
├── scripts/                                # Maintenance & operational automation
│   ├── db-backup.sh                        # Automated Postgres dump & S3 encryption
│   ├── seed-tenant.ts                      # Tenant provisioning bootstrap utility
│   └── generate-openapi.ts                 # Export OpenAPI spec from NestJS metadata
├── .editorconfig
├── .gitignore
├── .prettierrc
├── eslint.config.mjs
├── package.json                            # Root workspace definition
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── turbo.json                              # Turborepo task pipeline configuration
```

---

## 4. Frontend Architecture (`apps/web`)

The frontend application is constructed to satisfy two opposing requirements: the operational fluidity of a desktop workstation running at 60 frames-per-second, and the cloud capabilities of a central management dashboard.

### 4.1 Next.js 14 App Router & Role-Based Layout Groups
Route segregation uses Next.js route groups without affecting URL pathing, wrapping distinct role contexts with dedicated authentication boundaries, navigation headers, and keyboard shortcut listeners:

```text
src/app/
├── (auth)/             # Minimalist layout; zero-distraction login, MFA, and recovery
├── (super-admin)/      # System governance dashboard; multi-tenant telemetry
├── (owner)/            # Multi-unit executive dashboard; analytics, P&L, strategic metrics
├── (manager)/          # Store back-office; stock counts, staff scheduling, daily reports
├── (cashier)/          # Highly optimized POS terminal view; touch & keyboard driven
└── (kitchen)/          # High-contrast, audio-enabled Kitchen and Bar Display Systems
```

### 4.2 State Management Architecture (Zustand & TanStack Query)
NEXORA POS enforces a clean division between **server state** and **transient client state**:
- **Transient Terminal State (Zustand)**:
  - `useCartStore`: Maintains line items, itemized discount overrides, modifier selections, tax snapshots, and split payment tenders. State changes are synchronous, deterministic, and calculate sub-totals instantly using arbitrary-precision math.
  - `useSessionStore`: Manages the active cashier shift, terminal lock state, and fast-PIN cashier switching without invalidating the underlying master terminal JWT.
  - `useSyncStore`: Tracks online/offline status, count of items pending sync in IndexedDB, current sync step, and telemetry.
  - `useHardwareStore`: Holds persistent connections to USB/Bluetooth thermal receipt printers, serial weight scales, and secondary customer-facing displays.
- **Server Cache & Mutation State (TanStack Query v5)**:
  - Query results (catalog categories, customer records, inventory lookup) are cached with aggressive `staleTime` (5 to 30 minutes).
  - Terminal operations execute optimistic mutations against local IndexedDB storage, immediately updating the UI while dispatching an asynchronous background sync action.

### 4.3 Design System & Ergonomics
The visual language balances sophistication with high-contrast utility under harsh retail lighting environments.

#### Color Palette
- **Deep Navy (`#0F1629`)**: Core canvas and structural framing; minimizes eye fatigue during extended 8-hour cashier shifts.
- **Champagne Gold (`#D4AF37`)**: Primary brand accents, active interactive highlights, focused state indicators.
- **Slate Charcoal (`#1E293B`)**: Card containers, elevated surfaces, modal backdrops.
- **Pure White (`#FFFFFF`)**: Primary text readability against dark containers.
- **Emerald Green (`#10B981`)**: Success states, settled payments, online network indicators.
- **Crimson Alert (`#EF4444`)**: Deletion, negative balances, offline errors, out-of-stock warnings.

#### Ergonomic POS Layout Rules
- All critical action tap targets are guaranteed >= 48px by 48px to prevent touch inaccuracies on 10-inch to 15-inch touchscreens.
- Keypad ergonomics: The virtual numpad is anchored on the right-hand side for standard right-hand thumb reach, with full mapping to physical 10-key numeric keypads (`NumPad0` through `NumPadEnter`).
- Standardized Global POS Hotkeys:
  - `F1`: Search catalog / Focus barcode input
  - `F2`: Customer lookup / Attach loyalty profile
  - `F3`: Apply bill discount
  - `F4`: Park / Hold current order
  - `F8`: Split payment modal
  - `F9`: Exact Cash Tender & Instant Print
  - `F12`: Open Cash Drawer
  - `ESC`: Clear line item / Dismiss modal

### 4.4 Offline-First Engine (Dexie.js & Service Worker)
The web client operates as a Progressive Web Application (PWA) with a local embedded transactional store powered by IndexedDB via **Dexie.js**:

```typescript
// apps/web/src/lib/db/dexie.ts
import Dexie, { Table } from 'dexie';

export interface LocalProduct {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  price: number;
  costPrice: number;
  taxRate: number;
  categoryId: string;
  modifierGroupIds: string[];
  trackInventory: boolean;
  stockLevel: number;
  updatedAt: string;
}

export interface LocalSyncQueueItem {
  id: string; // UUIDv7
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
  status: 'PENDING' | 'PROCESSING' | 'FAILED';
  lastError?: string;
}

export class NexoraLocalDatabase extends Dexie {
  products!: Table<LocalProduct, string>;
  syncQueue!: Table<LocalSyncQueueItem, string>;

  constructor() {
    super('NexoraLocalDB');
    this.version(1).stores({
      products: 'id, sku, barcode, categoryId, name',
      syncQueue: 'id, createdAt, status, retryCount',
    });
  }
}

export const localDb = new NexoraLocalDatabase();
```

The Service Worker operates on a dual-tier strategy:
1. **App Shell & Static Assets**: Cache-First with background revalidation (Workbox).
2. **Product Catalog & Settings**: Stale-While-Revalidate with continuous hydration into local IndexedDB.
3. **Transaction Submission**: Intercepted by the POS Sync Engine. When offline, transactions are committed to `localDb.syncQueue` and immediately acknowledged to the cashier as "Stored Locally".

### 4.5 Internationalization (i18n)
Managed through `next-intl` with zero layout shift during locale switching:
- **English (`en-US`)**: Standard Western retail conventions, Western Arabic numerals.
- **Bengali (`bn-BD`)**: Native Bengali typography (Hind Siliguri font rendering), Bengali numeral conversion (e.g., `১২,৩৪৫.০০ ৳`), South Asian numbering grouping (Lakh and Crore: `1,00,000.00`), and fiscal receipt generation conforming to the National Board of Revenue (NBR) formats.

---

## 5. Backend Architecture (`apps/api`)

The backend is developed as a modular enterprise system using NestJS with Fastify. It isolates domain boundaries while executing within a unified monolithic runtime, allowing effortless scaling into microservices if transaction volume demands.

### 5.1 Complete Domain Module Catalog (All 42 Modules)

| # | Module Name | Primary Responsibilities |
|---|-------------|--------------------------|
| 1 | `AuthModule` | JWT lifecycle, bcrypt hashing, PIN verification, MFA, session token invalidation. |
| 2 | `TenantModule` | Tenant provisioning, domain resolution, feature tier limits, subscription status. |
| 3 | `UserModule` | Staff management, credentials, user profiles, terminal assignments. |
| 4 | `RolePermissionModule` | RBAC engine, granular permission sets, role inheritance verification. |
| 5 | `ProductModule` | Master product catalog, SKU governance, barcodes, image assets, attributes. |
| 6 | `CategoryModule` | Hierarchical category taxonomy, display sorting, tax category bindings. |
| 7 | `BrandModule` | Brand entity management, manufacturer metadata, brand-specific reporting. |
| 8 | `UnitModule` | Units of Measurement (UOM), conversion matrices (e.g., grams to kilograms, case to unit). |
| 9 | `ModifierModule` | Product options, modifier groups, mandatory vs optional selections, price deltas. |
| 10 | `InventoryModule` | Real-time stock levels, multi-location stock tracking, reorder alert thresholds. |
| 11 | `StockMovementModule` | Auditable stock mutations: purchases, sales, adjustments, transfers, waste. |
| 12 | `WarehouseModule` | Physical storage zones, bin locations, aisle mapping, warehouse-to-store logic. |
| 13 | `SupplierModule` | Vendor directory, procurement contacts, credit terms, vendor ledger tracking. |
| 14 | `PurchaseOrderModule` | PO drafting, approval workflows, goods received notes (GRN), landed cost calculations. |
| 15 | `OrderModule` | Master order lifecycle, state machine transitions, park/resume, checkout processing. |
| 16 | `CartModule` | Server-validated price calculations, tax breakdowns, bundle discount evaluations. |
| 17 | `PaymentModule` | Multi-tender transaction orchestration: Cash, Card EMV, MFS (bKash/Nagad), Store Credit. |
| 18 | `RefundModule` | Return Merchandise Authorization (RMA), partial refunds, restock reconciliation. |
| 19 | `ShiftModule` | Cashier shift lifecycle, opening cash float, shift duration, closing cash declarations. |
| 20 | `CashDrawerModule` | Cash drop actions, pay-ins, pay-outs, discrepancy reporting, drawer kick triggers. |
| 21 | `CustomerModule` | Customer profiles, contact directories, credit balances, purchase history. |
| 22 | `LoyaltyModule` | Points accrual rules, tier promotions (Bronze/Silver/Gold), redemption pipelines. |
| 23 | `CouponPromotionModule` | Coupon codes, percentage/fixed discounts, BOGO rules, scheduled sales events. |
| 24 | `TableModule` | Restaurant floor layouts, visual table coordinates, occupancy timers, table merging. |
| 25 | `KitchenDisplayModule` | KDS ticket routing, preparation time monitors, bump bar updates, course timers. |
| 26 | `BarDisplayModule` | BDS drink order aggregation, beverage queue routing, bartender bump actions. |
| 27 | `AccountingModule` | Double-entry bookkeeping engine, trial balance generation, profit & loss, balance sheets. |
| 28 | `ChartOfAccountsModule` | Hierarchical COA tree (Assets, Liabilities, Equity, Revenue, Expense) setup. |
| 29 | `JournalEntryModule` | Immutable debit/credit journal entries, automated postings, contra-entry reversals. |
| 30 | `FinancialReportModule` | Fiscal year definitions, period locking, tax liability reports, audit extracts. |
| 31 | `TaxModule` | Compound taxes, inclusive vs exclusive VAT, NBR Mushak 6.3 calculation engine. |
| 32 | `InvoiceModule` | Sequential fiscal numbering, PDF invoice rendering, QR code fiscal verification. |
| 33 | `HardwareModule` | Peripheral configuration registry, network thermal printers, scale profiles. |
| 34 | `AuditLogModule` | Immutable mutation logging: actor, IP, timestamp, entity diff, action classification. |
| 35 | `NotificationModule` | Multi-channel alert dispatch: WebSockets, SMS gateways, email (SMTP/Resend). |
| 36 | `AnalyticsModule` | Real-time analytics, hourly velocity, basket size analysis, category heatmaps. |
| 37 | `AIInsightModule` | Predictive sales forecasting, inventory dead-stock warning, reorder intelligence. |
| 38 | `WebhookModule` | Outbound webhook dispatcher for third-party ERPs, signature verification. |
| 39 | `IntegrationModule` | Third-party food delivery aggregators (e.g., Foodpanda, UberEats), ecommerce sync. |
| 40 | `ExportImportModule` | High-volume streaming CSV/Excel import and export for products, customers, stock. |
| 41 | `SubscriptionBillingModule` | SaaS subscription plans, usage metering, license enforcement, feature gating. |
| 42 | `SystemConfigModule` | Global platform settings, runtime feature flags, localized currency/time defaults. |

### 5.2 Request Execution Lifecycle Pipeline

Every inbound HTTP request traverses a hardened middleware and interceptor pipeline before reaching domain business logic:

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client (Web POS / Terminal)
    participant RateLimit as RateLimitMiddleware
    participant ReqId as RequestIdMiddleware
    participant JwtGuard as JwtAuthGuard
    participant TenantGuard as TenantGuard
    participant RoleGuard as Roles & Permissions Guard
    participant Interceptor as TenantScopingInterceptor
    participant Controller as Domain Controller
    participant Service as Domain Service (Business Logic)
    participant Prisma as PrismaClient ($extends RLS)
    participant DB as PostgreSQL 16 (RLS Kernel)

    Client->>RateLimit: Inbound HTTP Request
    RateLimit->>ReqId: Rate limit OK (Token Bucket)
    ReqId->>JwtGuard: Injects X-Request-ID trace header
    JwtGuard->>TenantGuard: Validates JWT access token (RS256)
    TenantGuard->>RoleGuard: Resolves tenantId & validates tenant status
    RoleGuard->>Interceptor: Evaluates role hierarchy & resource:action permission
    Interceptor->>Controller: Injects TenantContext into async execution context
    Controller->>Service: Dispatches validated DTO
    Service->>Prisma: Database query via Prisma transaction
    Prisma->>DB: SET LOCAL app.current_tenant_id = 'tenant_xyz'
    Prisma->>DB: Executes parameterized SQL query
    DB-->>Prisma: Filtered row dataset (Guaranteed RLS boundary)
    Prisma-->>Service: Typed entity models
    Service-->>Controller: Business operation result
    Controller-->>Client: Standardized API Envelope { success: true, data: {...} }
```

### 5.3 WebSocket Gateways (Real-Time Subsystems)
Real-time messaging is decoupled across specialized Socket.io gateways powered by the `@socket.io/redis-adapter` for horizontal clustering:
- **`OrdersGateway` (`/ws/orders`)**: Dispatches order lifecycle state transitions to cashiers, waiters, and management consoles.
- **`KdsGateway` (`/ws/kds`)**: Routes kitchen tickets partitioned by preparation station (e.g., Grill, Fryer, Salad, Dessert). Supports live bump status and prep timers.
- **`BdsGateway` (`/ws/bds`)**: Specialized beverage display queue for barista and bartender stations.
- **`NotificationGateway` (`/ws/notifications`)**: Pushes operational alerts (low cash in drawer, stockout warnings, supervisor discount approval requests).

### 5.4 Asynchronous Background Job Queues (BullMQ)
Heavy, non-blocking, and reconciliation tasks are offloaded to Redis-backed BullMQ queues:
- `sync-reconciliation-queue`: Processes batches of offline orders uploaded when a terminal reconnects.
- `accounting-posting-queue`: Asynchronously creates balanced double-entry journal transactions for completed orders.
- `ai-inference-queue`: Runs scheduled analytical models for inventory demand forecasting and sales velocity.
- `report-generation-queue`: Streams large historical data exports to S3 and notifies the user with a pre-signed download link.

---

## 6. Database Architecture

NEXORA POS uses **PostgreSQL 16** with strict schema design, foreign key integrity, and hardware-accelerated relational operators.

### 6.1 Multi-Tenant Isolation: Row Level Security (RLS)
The database uses a **shared database, pooled schema** model. Every tenant-owned table contains a mandatory, indexed `tenant_id UUID` column. PostgreSQL Row Level Security enforces tenant isolation at the database kernel level:

```sql
-- PostgreSQL RLS Definition Example
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_levels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_entries" ENABLE ROW LEVEL SECURITY;

-- Create Tenant Isolation Policy
CREATE POLICY tenant_isolation_policy ON "orders"
    AS RESTRICTIVE
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE POLICY tenant_isolation_policy ON "order_items"
    AS RESTRICTIVE
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### 6.2 Prisma Client Multi-Tenant Extension
The backend interacts with PostgreSQL exclusively through a customized Prisma client extension that transparently initializes the RLS tenant context within an atomic transaction:

```typescript
// packages/database/src/client.ts
import { PrismaClient } from '@prisma/client';

export const createScopedPrismaClient = (tenantId: string) => {
  const prisma = new PrismaClient();

  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const [, result] = await prisma.$transaction([
            prisma.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`,
            query(args),
          ]);
          return result;
        },
      },
    },
  });
};
```

### 6.3 Core Entity Relationship Model

```mermaid
erDiagram
    TENANT ||--o{ STORE : owns
    TENANT ||--o{ USER : employs
    STORE ||--o{ CASH_DRAWER : contains
    STORE ||--o{ ORDER : processes
    STORE ||--o{ INVENTORY_LEVEL : stocks

    USER ||--o{ SHIFT : opens
    SHIFT ||--o{ ORDER : records
    SHIFT ||--o{ CASH_DRAWER_TRANSACTION : audits

    CATEGORY ||--o{ PRODUCT : classifies
    PRODUCT ||--o{ PRODUCT_VARIANT : defines
    PRODUCT ||--o{ MODIFIER_GROUP : associates
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : line_item
    PRODUCT_VARIANT ||--o{ INVENTORY_LEVEL : tracks

    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--|{ PAYMENT : tenders
    ORDER ||--o| INVOICE : generates
    ORDER ||--o{ JOURNAL_ENTRY : creates

    CUSTOMER ||--o{ ORDER : places
    CUSTOMER ||--o| LOYALTY_ACCOUNT : holds

    CHART_OF_ACCOUNTS ||--o{ JOURNAL_ENTRY_LINE : categorizes
    JOURNAL_ENTRY ||--|{ JOURNAL_ENTRY_LINE : balances
```

### 6.4 Key Entity Schema Design Principles
1. **Primary Keys**: Every distributed or offline-creatable entity uses **UUIDv7** (time-ordered, collision-free, index-friendly). Read-only lookup tables use standard enumerations or auto-incrementing integers.
2. **Audit Trails**: Every mutable entity includes `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`, `deleted_at TIMESTAMPTZ` (soft-delete), and `created_by_id UUID`.
3. **Monetary Storage**: Currency values are strictly stored as **64-bit BigInt in minor currency units** (e.g., Cents, Paisa, Poisha: $10.50 is stored as `1050`) to eliminate IEEE-754 floating-point rounding errors.

### 6.5 Redis Data Structure Allocation
Redis 7.2 serves five performance-critical architectural tiers:
1. **L2 Catalog Cache**: In-memory caching of store menus, modifier graphs, and category hierarchies keyed by `tenant:{tenantId}:store:{storeId}:catalog`.
2. **Session & Security Invalidation**: Active refresh token whitelist, revoked token blacklist (TTL matched to token expiry), and fast cashier switch PIN locks.
3. **Rate Limiting**: Sliding window counters using Redis Sorted Sets (`ZADD`, `ZREMRANGEBYSCORE`) preventing brute-force terminal attacks.
4. **WebSocket Pub/Sub Backbone**: Inter-node cluster broadcasting for real-time order states.
5. **Distributed Mutex Locks**: Redlock implementation (`SET resource_name my_random_value NX PX 30000`) guarding critical actions such as fiscal receipt sequence incrementing and end-of-day shift settlement.

---

## 7. Multi-Tenant Architecture

NEXORA POS enforces a strict logical multi-tenancy model capable of scaling to tens of thousands of individual business accounts while maintaining low operational overhead.

```mermaid
flowchart LR
    Request[Inbound Request] --> Resolution{Tenant Resolution}
    Resolution -->|Subdomain| M1[slug.nexorapos.com]
    Resolution -->|Custom Domain| M2[pos.merchant.com]
    Resolution -->|JWT Claim| M3[Bearer Token tenantId]
    Resolution -->|API Header| M4[X-Tenant-ID Header]

    M1 --> Inject[Tenant Resolution Middleware]
    M2 --> Inject
    M3 --> Inject
    M4 --> Inject

    Inject --> Validate[Validate Tenant Status in Redis Cache]
    Validate --> Context[Set AsyncLocalStorage Context]
    Context --> DB[(Execute via Prisma with RLS Session Variable)]
```

### 7.1 Tenant Resolution Strategies
The incoming request is resolved to a verified tenant context through four cascading mechanisms:
1. **Subdomain Extraction**: Identifying the tenant slug from `https://{tenant-slug}.nexorapos.com`.
2. **Custom Domain Mapping**: Reverse proxy lookup resolving vanity domains (e.g., `pos.brandcoffee.com`) to internal tenant IDs via an in-memory Redis edge cache.
3. **JWT Claims Parsing**: Authenticated POS and dashboard requests decode the cryptographic `tenantId` stored inside the verified RS256 JWT.
4. **Service-to-Service API Header**: Webhooks and external integrations supply `X-Tenant-ID` accompanied by an authorized API key secret.

### 7.2 Tenant Bootstrapping Process
When a new organization registers on NEXORA POS, an automated provisioning saga executes within an atomic transaction:
1. **Tenant Entity Record**: Generates the root tenant model with chosen subscription tier and industry mode.
2. **Default Store & Cash Drawer**: Spawns the primary store branch location, registers default cash drawer #1.
3. **Standard Chart of Accounts (COA)**: Seeds industry-specific accounting ledgers (Assets, Liabilities, Equity, Revenue, Expense) tailored to the vertical.
4. **Role & Permission Matrix**: Instantiates baseline roles (`TENANT_OWNER`, `MANAGER`, `CASHIER`, `KITCHEN_STAFF`, `INVENTORY_CLERK`).
5. **Fiscal & Tax Settings**: Seeds default tax brackets based on selected country/jurisdiction (e.g., 5% Standard GST, 15% NBR VAT).

---

## 8. Authentication & Authorization

Security at NEXORA POS combines standard cloud authentication protocols with high-speed POS terminal operational ergonomics.

### 8.1 Token Lifecycle & Cryptographic Specifications
- **Access Tokens**:
  - Format: RS256 signed JSON Web Tokens (JWT).
  - Lifetime: 15 minutes.
  - Payload:
    ```json
    {
      "sub": "usr_01HZX89...",
      "tenantId": "tnt_01HZX78...",
      "storeId": "str_01HZX65...",
      "role": "CASHIER",
      "permissions": ["pos:order:create", "pos:cart:discount", "pos:payment:process"],
      "iat": 1716550000,
      "exp": 1716550900
    }
    ```
- **Refresh Tokens**:
  - Format: Cryptographically secure 256-bit random string.
  - Storage: Stored inside an `HttpOnly`, `Secure`, `SameSite=Strict` cookie.
  - Persistence: SHA-256 hashed and stored in Redis with a 7-day TTL. Enforces family rotation to immediately detect token theft and revoke compromised session lineages.

### 8.2 Role Hierarchy & RBAC Matrix
The system provides a hierarchical role inheritance model, augmented with resource-level fine-grained permission evaluation:

```mermaid
graph TD
    SuperAdmin[Super Admin (Platform Staff)] --> TenantOwner[Tenant Owner]
    TenantOwner --> GeneralManager[General Manager]
    GeneralManager --> StoreManager[Store Manager]
    StoreManager --> Cashier[Cashier / POS Operator]
    StoreManager --> KitchenStaff[Kitchen / Bar Staff]
    StoreManager --> InventoryClerk[Inventory Clerk]
```

### 8.3 Fine-Grained Permission Syntax
Permissions are strings formatted as: `domain:resource:action`:
- `pos:order:create`: Initiate cart and process checkout.
- `pos:discount:override`: Apply discretionary discounts exceeding 10% (prompts for manager PIN).
- `inventory:stock:adjust`: Manually increment or decrement stock on hand.
- `accounting:journal:post`: Commit manual journal vouchers.
- `system:tenant:manage`: Modify subscription and global tenant configurations.

### 8.4 Terminal Fast Cashier Switch (PIN Verification)
In high-throughput environments, multiple cashiers share the same physical POS terminal workstation:
1. The terminal remains authenticated to the cloud via a long-lived machine-level session.
2. Individual cashiers switch active context by typing a 4-to-6 digit numeric PIN on the numpad.
3. The PIN is evaluated locally against PBKDF2 salt-hashes cached in encrypted IndexedDB storage.
4. Switching active cashier profiles takes < 200ms, immediately re-tagging current cart transactions and cash drawer shifts without requiring full browser reload or cloud token roundtrips.

---

## 9. Industry Modes

NEXORA POS achieves operational versatility without codebase fragmentation by leveraging an **Industry Feature Engine**. The core accounting, inventory, and order engines remain universal, while UI presentations and workflows dynamically adjust based on the tenant's active mode.

```mermaid
graph TD
    Core[NEXORA Universal Core Engine\nOrders, Inventory, Accounting, Payments, Users]
    Core --> Cafe[CAFE MODE\nModifiers, Speed-Dial, BDS, Counter Call]
    Core --> Restaurant[RESTAURANT MODE\nTable Map, Course Pacing, KDS, Split Checks]
    Core --> Supermarket[SUPERMARKET MODE\nScale Integration, Multi-Lane, Cash Drops, Fast Scan]
    Core --> Retail[RETAIL MODE\nMatrix Variants, RMA, Layaway, Serial Numbers]
```

### 9.1 Café Mode
- **Speed-Dial Favorites Grid**: High-frequency products organized on a touch-optimized speed grid with color-coded drink classifications.
- **Advanced Modifier Matrices**: Nested modifier sets (e.g., Size -> Milk Type -> Sweetness Level -> Espresso Shots -> Temperature).
- **Bar Display System (BDS)**: Specialized routing sending drink tickets directly to the barista counter with espresso timer alerts.
- **Customer Pickup Screen**: Order number callout integration driving customer-facing pickup monitors.

### 9.2 Restaurant Mode
- **Visual Table & Floor Plan Management**: Interactive graphical floor editor allowing drag-and-drop table layouts, sections (Main Dining, Patio, Bar), and real-time status indication (Available, Seated, Order Placed, Billed, Dirty).
- **Course Pacing & Firing**: Items tagged by course (`Appetizer`, `Main`, `Dessert`, `Beverage`). Waiters can hold and fire individual courses on demand.
- **Kitchen Display System (KDS)**: Kitchen order tickets color-code dynamically based on target prep elapsed times (Green: < 10m, Amber: 10-20m, Red: > 20m).
- **Check Splitting**: Complex split-billing engine supporting split-by-seat, split-by-item, or equal fraction splitting across multiple payment methods.
- **Tip & Gratuity Governance**: Automated tip allocation rules with server cash-out reporting at shift close.

### 9.3 Supermarket & Grocery Mode
- **High-Velocity Barcode Workflow**: Continuous camera/hardware scanner listener capable of registering 60 items per minute with duplicate scan prevention.
- **Digital Scale Integration**: WebSerial and HID scale protocol integration for weighted produce:
  - Automatic tare weight subtraction.
  - Price-Embedded Barcode parsing (e.g., EAN-13 barcodes containing embedded weight/price: `20XXXXXWWWWWC`).
- **Multi-Lane Shift Governance**: Automated prompts for mid-shift cash drops when physical cash in drawer exceeds configured insurance ceilings (e.g., prompt drop at $2,000 threshold).
- **Price Verification Mode**: Instant handheld scanner lookup mode for shelf-edge audits.

### 9.4 Retail Mode
- **Matrix Variant Management**: Dynamic 2D/3D variant matrices handling Size x Color x Material with unified parent SKU tracking.
- **Serialized & IMEI Tracking**: Mandatory capture of serial numbers or IMEI identifiers at the time of receiving and sale for electronics warranty management.
- **Layaway & Partial Deposit**: Flexible deferred payment workflows holding goods in a reserved stock status until final installment settlement.
- **Return Merchandise Authorization (RMA)**: Return validation enforcing original receipt scanning, reason codes, condition grading, and automated store credit issuance.

---

## 10. Offline Architecture

Offline resilience is a core requirement of NEXORA POS. Outages of the public cloud, local ISPs, or cellular backups must not halt checkout lanes.

### 10.1 Offline Synchronization Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Cashier as Cashier
    participant UI as POS Terminal UI (apps/web)
    participant LocalDB as IndexedDB (Dexie.js)
    participant SyncWorker as Background Sync Engine
    participant API as Cloud API (apps/api)
    participant DB as PostgreSQL Core

    Cashier->>UI: Scan Items & Complete Tender
    Note over UI: Internet Connection Down (OFFLINE)
    UI->>LocalDB: Generate Transaction (UUIDv7)
    UI->>LocalDB: Commit Order to local "orders" table
    UI->>LocalDB: Decrement local stock level
    UI->>LocalDB: Append mutation payload to "syncQueue"
    UI->>Cashier: Print Thermal Receipt (ESC/POS)
    Note over Cashier,UI: Checkout Complete (< 50ms)

    Note over SyncWorker: Network Restored (ONLINE)
    SyncWorker->>LocalDB: Poll uncommitted records from "syncQueue"
    LocalDB-->>SyncWorker: Batch of offline orders
    SyncWorker->>API: POST /api/v1/sync/batch (with Idempotency-Key)
    API->>DB: Validate Idempotency & Open Transaction
    API->>DB: Insert Orders & Post Journal Entries
    API->>DB: Apply Inventory Delta (Compensating Adjustment)
    DB-->>API: Transaction Committed
    API-->>SyncWorker: Sync Acknowledged (200 OK)
    SyncWorker->>LocalDB: Update syncQueue status to SYNC_COMPLETE
    SyncWorker->>UI: Update UI status indicator to GREEN
```

### 10.2 Sync Status State Machine
The client terminal sync engine transitions deterministically across five operational states:

```mermaid
stateDiagram-v2
    [*] --> ONLINE
    ONLINE --> OFFLINE : Network Connectivity Lost
    OFFLINE --> SYNCING : Network Connectivity Restored
    SYNCING --> SYNC_COMPLETE : Batch Sync Successfully Acknowledged
    SYNC_COMPLETE --> ONLINE : Queue Drained
    SYNCING --> SYNC_FAILED : Error Encountered (5xx, Conflict, Timeout)
    SYNC_FAILED --> SYNCING : Exponential Backoff Retry (Max 5 attempts)
    SYNC_FAILED --> MANUAL_REVIEW : Poison Pill / Validation Failure
```

### 10.3 Idempotency & Deduplication
To guarantee that network drops during payload transit never result in duplicate orders or double-charged accounts:
- Every offline order generates a **UUIDv7 transaction ID** on the client terminal at the exact millisecond the cashier hits tender.
- The cloud backend enforces an `Idempotency-Key` interceptor backed by Redis and PostgreSQL.
- If an order with the same transaction ID is received again, the backend bypasses execution and returns the cached confirmation payload.

### 10.4 Conflict Resolution Strategies
- **Sales Transactions**: **Additive Append-Only**. Sales created offline are immutable historical facts. The server never rejects an offline sale because an item was depleted online; it accepts the sale and adjusts inventory.
- **Inventory Reconciliation**: The server processes offline stock deductions via **negative delta adjustments**. If two terminals sell the last unit of an item simultaneously while offline, the cloud inventory balance correctly decrements to `-1`, immediately dispatching an urgent stock discrepancy alert to the Store Manager.
- **Customer Loyalty Points**: Local terminals optimistically deduct loyalty points. The cloud engine reconciles the centralized ledger using serial queue processing, recalculating point balances without disrupting completed customer transactions.

---

## 11. POS Terminal Architecture

The terminal application is engineered for hardware integration, transactional integrity, and extreme speed.

### 11.1 Cart Finite State Machine
The cart state machine strictly governs checkout flow transitions:

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> ITEM_ADDED : Scan Barcode / Select Product
    ITEM_ADDED --> ITEM_MODIFIED : Select Modifiers / Adjust Qty
    ITEM_MODIFIED --> DISCOUNT_APPLIED : Apply Item or Bill Discount
    DISCOUNT_APPLIED --> TENDER_OPEN : Initiate Checkout
    ITEM_ADDED --> TENDER_OPEN : Initiate Checkout
    TENDER_OPEN --> PARTIAL_PAID : Split Payment Tendered
    PARTIAL_PAID --> TENDER_OPEN : Awaiting Balance Tender
    TENDER_OPEN --> FULLY_PAID : Exact / Overpayment Received
    FULLY_PAID --> RECEIPT_PRINTING : Trigger ESC/POS Print
    RECEIPT_PRINTING --> CASH_DRAWER_KICK : Trigger 24V Solenoid Pulse
    CASH_DRAWER_KICK --> ORDER_SETTLED : Save to DB & Sync Queue
    ORDER_SETTLED --> IDLE : Reset Cart
```

### 11.2 Split Payment Engine
The checkout engine natively supports split tenders across disparate payment rails within a single transaction:
- **Cash Tendered**: Calculates change due using arbitrary-precision math.
- **Integrated Card Terminal (EMV)**: Communicates with payment terminals via WebUSB, local TCP/IP socket, or cloud payment intent webhooks.
- **Mobile Financial Services (MFS)**: Renders dynamic, transaction-bound QR codes on the customer-facing display (e.g., bKash Merchant Payment, Nagad). Listens for payment webhook notifications over WebSockets.
- **Store Credit / Account Receivable**: Verifies customer credit limits before tender validation.

### 11.3 Receipt Generation & Hardware Abstraction Layer
NEXORA POS abstracts hardware interaction through a modular browser driver layer utilizing the **WebUSB**, **WebSerial**, and **WebBluetooth** standards.

#### ESC/POS Thermal Printing Driver Pipeline
Rather than relying on browser HTML printing dialogs (which introduce latency and driver inconsistencies), NEXORA compiles raw ESC/POS binary buffers directly in client TypeScript:

```typescript
// packages/shared/src/hardware/escpos.ts
export class EscPosBuilder {
  private buffer: number[] = [];

  initialize(): this {
    this.buffer.push(0x1B, 0x40); // ESC @ (Initialize printer)
    return this;
  }

  alignCenter(): this {
    this.buffer.push(0x1B, 0x61, 0x01); // ESC a 1
    return this;
  }

  bold(enable: boolean): this {
    this.buffer.push(0x1B, 0x45, enable ? 0x01 : 0x00); // ESC E
    return this;
  }

  text(str: string): this {
    const encoder = new TextEncoder();
    this.buffer.push(...Array.from(encoder.encode(str)));
    return this;
  }

  newLine(): this {
    this.buffer.push(0x0A); // LF
    return this;
  }

  cutPaper(): this {
    this.buffer.push(0x1D, 0x56, 0x41, 0x03); // GS V 65 3
    return this;
  }

  kickDrawer(): this {
    this.buffer.push(0x1B, 0x70, 0x00, 0x19, 0xFA); // ESC p 0 25 250
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.buffer);
  }
}
```

#### Dual-Screen Customer Facing Display (CFD)
When a secondary customer screen is connected:
- The cashier terminal opens a child display instance or connects to a paired display URL.
- The two browser viewports synchronize state in real time (< 10ms latency) using the browser `BroadcastChannel` API (or local WebSocket fallback).
- The CFD dynamically renders:
  - Live itemized shopping cart with tax breakdowns.
  - Active promotional video loops when idle.
  - Dynamic payment QR codes during the tender state.
  - Change due and localized digital receipt QR codes upon settlement.

---

## 12. Accounting Engine

NEXORA POS embeds an immutable, audit-ready **Double-Entry Bookkeeping Engine** conforming strictly to International Financial Reporting Standards (IFRS) and GAAP.

```mermaid
flowchart LR
    Event[Commercial Event\nSale, Refund, Purchase, Stock Loss] --> Hook[Accounting Posting Hook]
    Hook --> RuleEngine{Posting Rule Engine}
    RuleEngine --> Journal[Construct Balanced Journal Entry]
    Journal --> Validate{Debit == Credit Check}
    Validate -->|True| Post[Append to Immutable Journal Ledger]
    Validate -->|False| Raise[Throw JournalImbalanceException]
    Post --> TrialBalance[Update Real-Time Trial Balance]
```

### 12.1 Core Double-Entry Invariants
1. **Mathematical Balance**: For every journal entry:
   $$\sum \text{Debit} \equiv \sum \text{Credit}$$
2. **Immutability**: Records in `journal_entries` and `journal_entry_lines` are strictly write-once. Updates and deletions are blocked at the database trigger level. Corrections require contra-journal reversal entries.

### 12.2 Standard Chart of Accounts (COA) Architecture
The platform seeds a hierarchical 4-digit Chart of Accounts across five root classes:

| Class Range | Class Category | Account Examples |
|-------------|----------------|------------------|
| `1000 - 1999` | **Assets** | `1010 Cash on Hand`, `1020 Bank Clearing Account`, `1030 Undeposited Card Funds`, `1050 Inventory Asset`, `1100 Accounts Receivable` |
| `2000 - 2999` | **Liabilities** | `2010 Accounts Payable (Suppliers)`, `2020 VAT/Tax Output Liability`, `2030 Customer Deposits & Gift Card Balances` |
| `3000 - 3999` | **Equity** | `3010 Owner's Capital`, `3020 Retained Earnings`, `3030 Current Year Earnings` |
| `4000 - 4999` | **Revenue** | `4010 General Merchandise Sales`, `4020 Food & Beverage Sales`, `4030 Service Revenue`, `4090 Sales Discounts Allowed (Contra)` |
| `5000 - 5999` | **Cost of Goods Sold** | `5010 Direct Cost of Inventory Sold`, `5020 Inventory Shrinkage & Spoilage Expense` |
| `6000 - 6999` | **Operating Expenses** | `6010 Cash Over/Short Expense`, `6020 Merchant Payment Gateway Processing Fees`, `6030 Store Rent & Utilities` |

### 12.3 Automated Journal Entry Flow Examples

#### 1. Standard Cash Sale ($100 Item with 15% VAT, Item Cost $60)
- **Dr.** `1010 Cash on Hand`: **$115.00**
- **Cr.** `4010 Merchandise Sales`: **$100.00**
- **Cr.** `2020 VAT/Tax Output Liability`: **$15.00**
*(Simultaneous Cost of Goods Sold Entry)*:
- **Dr.** `5010 Cost of Goods Sold`: **$60.00**
- **Cr.** `1050 Inventory Asset`: **$60.00**

#### 2. Card Sale with 2% Gateway Processing Fee
- **Dr.** `1030 Undeposited Card Funds`: **$112.70**
- **Dr.** `6020 Merchant Payment Gateway Processing Fees`: **$2.30**
- **Cr.** `4010 Merchandise Sales`: **$100.00**
- **Cr.** `2020 VAT/Tax Output Liability`: **$15.00**

#### 3. Cash Drawer End-of-Day Shortage ($5 Discrepancy)
- **Dr.** `6010 Cash Over/Short Expense`: **$5.00**
- **Cr.** `1010 Cash on Hand`: **$5.00**

### 12.4 Financial Period Management
The platform provides strict monthly and fiscal year locking mechanisms. Once an accounting period is transitioned to `LOCKED` by the Tenant Controller, no historical transactions, offline back-dated orders, or journal adjustments may post into that period.

---

## 13. AI Integration Layer

The AI subsystem functions as an intelligent copilot for business owners and managers. It provides predictive intelligence while enforcing architectural boundaries that prevent unauthorized mutations.

### 13.1 AI Architecture & Provider Abstraction

```mermaid
flowchart TB
    subgraph Execution Context
        ManagerUser[Store Manager / Owner] --> Prompt[User Inquiry / Scheduled Trigger]
    end

    subgraph NEXORA AI Gateway
        Prompt --> Sanitizer[PII Masking & Sanitization Engine]
        Sanitizer --> ContextBuilder[Tenant Context Assembly]
        ContextBuilder --> RAG[Isolated SQL Aggregations & RAG Retrieval]
        RAG --> ProviderAdapter{AI Provider Router}
        ProviderAdapter -->|Primary| Gemini[Google Gemini 1.5 Pro / Flash]
        ProviderAdapter -->|Fallback| OpenAI[OpenAI GPT-4o]
        Gemini --> ResponseValidator[Strict JSON Schema Validator]
        OpenAI --> ResponseValidator
    end

    subgraph Output Governance
        ResponseValidator --> Presentation[Insight Cards & Recommendation UI]
        ResponseValidator -.->|BLOCKED| Mutation[Database Mutation / Posting Engine]
    end
```

### 13.2 Privacy & Tenant Data Isolation
- **No Cross-Tenant Contamination**: All data retrieval tools executed by the AI pipeline pass through the Prisma RLS layer. Models are never trained on tenant operational data.
- **Strict PII Masking**: Customer names, phone numbers, email addresses, credit card fragments, and staff residential addresses are tokenized or stripped before prompt assembly.

### 13.3 Analytical Pipelines & Use Cases
1. **Predictive Inventory Replenishment**: Analyzes 90-day rolling sales velocities, seasonal trends, and supplier lead times to suggest precise Purchase Order quantities before stockouts occur.
2. **Menu Engineering & Matrix Analysis**: Classifies restaurant items into standard Boston Consulting Group matrices (Stars, Workhorses, Puzzles, Dogs) based on margin contribution and popularity.
3. **Theft & Anomaly Detection**: Highlights suspicious cash drawer activity, unusual patterns of voided items, discounts applied right before cash settlement, or off-hour stock adjustments.

### 13.4 Safety Boundaries
- **Strict Read-Only Sandboxing**: The AI integration layer is granted exclusively read-only database credentials.
- **Zero Direct Mutation Authority**: The AI subsystem cannot write to the database, post journal entries, modify prices, or alter inventory balances. It may only produce structured draft recommendations (e.g., "Draft Purchase Order #1042") which require explicit human supervisor approval and authenticated PIN verification to execute.

---

## 14. Security Architecture

NEXORA POS follows a comprehensive **Defense-in-Depth** model protecting data across rest, transit, and runtime execution.

```mermaid
flowchart TD
    Edge["Tier 1: Edge & Perimeter (Cloudflare WAF, DDoS Protection, TLS 1.3)"]
    Network["Tier 2: Network & Ingress (Traefik Gateway, IP Whitelisting, Rate Limiting)"]
    App["Tier 3: Application Runtime (NestJS Guards, Zod Validation, RBAC)"]
    Data["Tier 4: Data Layer (Postgres RLS, Schema Constraints, Column Encryption)"]
    Physical["Tier 5: Storage & Backups (AES-256 Volume Encryption, S3 Immutable Locks)"]

    Edge --> Network
    Network --> App
    App --> Data
    Data --> Physical
```

### 14.1 Input Validation & Type Safety
- **Universal Zod Validation**: Every API endpoint enforces strict validation pipelines via NestJS pipes backed by shared Zod schemas. Payloads containing unexpected keys are stripped or rejected.
- **SQL Injection Prevention**: Parameterized queries via Prisma ORM completely prevent SQL injection vulnerabilities. Direct `$queryRaw` statements are audited and restricted to strictly controlled internal database extensions.
- **XSS & CSRF Mitigation**: Next.js and NestJS enforce rigid Content Security Policies (CSP), sanitize HTML output via DOMPurify, and store session tokens in `HttpOnly`, `SameSite=Strict` cookies.

### 14.2 Secrets Management & Sensitive Data Encryption
- Production secrets are managed via AWS Secrets Manager / HashiCorp Vault.
- Passwords are encrypted using **bcrypt** with a minimum work factor of 12.
- Local cashier PINs are hashed using PBKDF2 with unique cryptographic salt per user.
- Sensitive tenant credentials (e.g., third-party payment gateway secret keys) are encrypted at rest in PostgreSQL using **AES-256-GCM** before column writes.

### 14.3 Tamper-Evident Audit Logging
Every mutable action records an immutable audit log entry containing:
- `actor_id`: User initiating the action.
- `tenant_id` & `store_id`: Originating business scope.
- `action`: Domain action identifier (e.g., `ORDER_VOIDED`, `CASH_DROP`).
- `before_state` & `after_state`: JSON diff capturing modified columns.
- `ip_address` & `user_agent`: Client network fingerprints.
- `timestamp`: NTP-synchronized UTC millisecond timestamp.

---

## 15. Infrastructure & DevOps

The infrastructure is designed for low operational overhead during initial stages, with a direct pathway to multi-region cloud deployment.

### 15.1 Local & Staging Docker Compose Topology

```yaml
# docker/docker-compose.yml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: nexora-postgres
    restart: always
    environment:
      POSTGRES_USER: nexora_admin
      POSTGRES_PASSWORD: dev_secure_password
      POSTGRES_DB: nexora_pos
    ports:
      - '5432:5432'
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U nexora_admin -d nexora_pos']
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7.2-alpine
    container_name: nexora-redis
    restart: always
    command: redis-server --appendonly yes --requirepass dev_redis_password
    ports:
      - '6379:6379'
    volumes:
      - redisdata:/data
    healthcheck:
      test: ['CMD', 'redis-cli', '-a', 'dev_redis_password', 'ping']
      interval: 5s
      timeout: 5s
      retries: 5

  api:
    build:
      context: ..
      dockerfile: docker/api.Dockerfile
    container_name: nexora-api
    restart: always
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://nexora_admin:dev_secure_password@postgres:5432/nexora_pos?schema=public
      REDIS_URL: redis://:dev_redis_password@redis:6379/0
      PORT: 4000
    ports:
      - '4000:4000'
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  web:
    build:
      context: ..
      dockerfile: docker/web.Dockerfile
    container_name: nexora-web
    restart: always
    environment:
      NODE_ENV: development
      NEXT_PUBLIC_API_URL: http://localhost:4000
    ports:
      - '3000:3000'
    depends_on:
      - api

volumes:
  pgdata:
  redisdata:
```

### 15.2 Production CI/CD Pipeline
The deployment pipeline is fully automated via GitHub Actions:

```mermaid
flowchart TD
    Push[Code Push / PR to main] --> Lint[Lint & Typecheck Workspace]
    Lint --> UnitTests[Unit & Domain Tests]
    UnitTests --> E2E[Playwright POS E2E Suite]
    E2E --> BuildImages[Build Multi-Stage Docker Images]
    BuildImages --> SecurityAudit[Trivy Vulnerability Scan]
    SecurityAudit --> MigrationCheck[Prisma Migration Dry-Run]
    MigrationCheck --> BlueGreen[Blue/Green Rolling Deploy to ECS/K8s]
    BlueGreen --> HealthVerify[Synthetic Smoke Test & Health Check]
    HealthVerify --> TrafficSwitch[Promote Traffic to New Release]
```

### 15.3 Backup Strategy & Disaster Recovery
- **Continuous Point-in-Time Recovery (PITR)**: Production PostgreSQL runs with continuous Write-Ahead Log (WAL) archiving to an encrypted S3 bucket, enabling restoration to any millisecond within the preceding 35 days.
- **Daily Automated Physical Snapshots**: Full automated EBS snapshots executed daily at 03:00 UTC with cross-region replication.
- **Disaster Recovery Metrics**:
  - **Recovery Point Objective (RPO)**: < 1 minute for cloud backend data.
  - **Recovery Time Objective (RTO)**: < 15 minutes via automated CloudFormation / Terraform IaC rebuilds.
- **Quarterly Disaster Recovery Drills**: Scheduled automated test runs restoring full production databases into an isolated staging environment to verify backup integrity and validate recovery timings.

---

*End of System Architecture Blueprint.*  
**NEXORA POS — The Operating System for Modern Commerce.**
