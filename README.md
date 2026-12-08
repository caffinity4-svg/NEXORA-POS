# NEXORA POS

<div align="center">

![NEXORA POS Banner](https://img.shields.io/badge/NEXORA-POS-2563EB?style=for-the-badge&logo=shopify&logoColor=white)

### **One Platform. Every Business.**

**The Universal, Offline-First, Multi-Tenant SaaS Point of Sale & Enterprise Management Platform**

[![Next.js](https://img.shields.io/badge/Next.js-14_App_Router-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=flat-square&logo=nestjs)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_RLS-4169E1?style=flat-square&logo=postgresql)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis)](https://redis.io/)
[![Turborepo](https://img.shields.io/badge/Turborepo-Monorepo-EF4444?style=flat-square&logo=turborepo)](https://turbo.build/)
[![License](https://img.shields.io/badge/License-Enterprise_Commercial-blue?style=flat-square)](#license)

</div>

---

## 📖 Overview

**NEXORA POS** is a next-generation, cloud-native Point of Sale (POS) and business management system engineered to solve the fragmented software problem in modern commerce. Unlike traditional single-vertical registers, NEXORA POS delivers an adaptable **universal engine** capable of powering high-throughput retail, full-service dining, quick-service hospitality, grocery supermarkets, and multi-warehouse wholesale distribution from a single codebase.

Built on an **offline-first edge architecture**, NEXORA POS continues processing transactions, printing receipts, and managing inventory even during prolonged internet outages. Once connectivity is restored, the platform reconciles all data seamlessly using transactional idempotency and intelligent conflict resolution.

---

## 🎯 Target Industries

NEXORA POS adapts its user interface and operational workflows dynamically to fit the specific demands of diverse industries:

| Vertical | Specialized Workflows & Capabilities |
| :--- | :--- |
| **Retail & Apparel** | Multi-attribute variant matrices (Size/Color/Fit), barcode generation, serialized inventory, layaway, store credit, omni-channel loyalty. |
| **Restaurants & Bars** | Interactive floor plan designer, table management, seat/item split checks, kitchen display systems (KDS), course pacing, tip tracking, bar tabs. |
| **Quick Service (QSR) & Cafes** | High-speed touch registers, combo builders, conversational modifier menus, drive-thru order timers, headset queue management. |
| **Grocery & Supermarkets** | Integrated RS-232/USB scales, tare weight deductions, GS1 DataBar scanning, perishable lot tracking with expiration alerts (FIFO/FEFO). |
| **Wholesale & Distribution** | Tiered B2B pricing catalogs, credit accounts, volume discounts, multi-warehouse stock allocations, purchase orders with landed cost. |
| **Services & Hospitality** | Staff appointment calendars, commission tracking by service technician, rental equipment tracking, tipping workflows. |

---

## ✨ Key Platform Features

### 🛒 High-Throughput Universal Register
- **Sub-Second Item Additions:** Optimized keyboard shortcuts, instant barcode lookup (<10ms), and full-text fuzzy product search.
- **Split Tenders & Flexible Payments:** Split bills across cash, EMV card, QR code wallets, gift cards, loyalty points, and customer store credit.
- **Cash Management & Shifts:** Blind drawer closes, shift floats, cash drops, petty cash vouchers, X-Reports, and Z-Reports.

### ⚡ Offline-First Resilience
- **Zero Downtime:** Operates completely offline for up to 48 hours via local IndexedDB (Dexie.js) storage and Service Workers.
- **Automated Sync Engine:** Queues all transactions locally and synchronizes atomically with the cloud backend upon reconnection.
- **Conflict Resolution:** Deterministic reconciliation algorithms resolve inventory competition without manual cashier interruption.

### 📦 Multi-Location Inventory & Supply Chain
- **Unified Inventory:** Real-time visibility across physical stores, central warehouses, and stock in-transit.
- **Bill of Materials (BOM) & Recipes:** Automatic deduction of raw ingredients (e.g., espresso beans, milk, packaging) upon sale of finished menu items.
- **Procurement Automation:** Vendor purchase order generation, goods received notes (GRN), and predictive reordering based on sales velocity.

### 🍳 Real-Time Kitchen Display System (KDS)
- **Instant Order Dispatch:** Real-time WebSocket order routing to kitchen stations (Hot Prep, Cold/Salad, Bar, Expediter).
- **Course Management:** Fire appetizers, mains, and desserts sequentially or on-demand.
- **Color-Coded Timers:** Visual cues for target prep times and automated delay notifications.

### 📊 Double-Entry Accounting & Fiscal Compliance
- **Automated General Ledger:** Every sale, refund, purchase, and inventory adjustment posts balanced journal entries ($\sum \text{Debits} = \sum \text{Credits}$).
- **Global Tax Engine:** Inclusive/exclusive VAT, GST, multi-tier state sales tax, and automated fiscalization receipt signatures.
- **Financial Statements:** Instant real-time Trial Balance, Profit & Loss (Income Statement), and Balance Sheet reporting.

### 🎁 CRM, Loyalty & Dynamic Promotions
- **360° Customer Profiles:** Unified purchase histories, outstanding balances, preferences, and RFM segmentation.
- **Tiered Loyalty & Rewards:** Points-for-spend accrual, VIP tiers (Silver, Gold, Platinum), and automated cashback wallets.
- **Rule-Based Promotions:** Buy X Get Y (BOGO), basket-threshold discounts, happy-hour time-based discounts, and coupon redemption.

### 🖨️ Peripheral & Hardware Integrations
- Direct driverless printing to ESC/POS thermal receipt and kitchen printers (Network, USB, Bluetooth).
- Customer Display Screens (CDS) with digital signatures and loyalty prompts.
- Pole displays, electronic cash drawers, barcode scanners, and weighing scales.

---

## 🛠️ Technology Stack

| Domain | Technology | Description |
| :--- | :--- | :--- |
| **Monorepo** | [Turborepo](https://turbo.build/) & [pnpm](https://pnpm.io/) | High-performance build system and workspaces |
| **Web Frontend** | [Next.js 14](https://nextjs.org/) (App Router) | Modern React 19 framework with SSR & Streaming |
| **State & Cache** | [TanStack Query v5](https://tanstack.com/query) & [Zustand](https://github.com/pmndrs/zustand) | Server cache synchronization & lightweight client stores |
| **UI Components** | [Tailwind CSS](https://tailwindcss.com/) & [shadcn/ui](https://ui.shadcn.com/) | Accessible design system built on Radix UI primitives |
| **Offline Storage** | [Dexie.js](https://dexie.org/) & [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) | Client-side reactive transactional database |
| **Backend API** | [NestJS 10](https://nestjs.com/) | Enterprise modular monolith with TypeScript |
| **Realtime** | [Socket.io](https://socket.io/) | Low-latency WebSockets for KDS, CDS, and notifications |
| **Database** | [PostgreSQL 16](https://www.postgresql.org/) | Relational database with Row-Level Security (RLS) |
| **ORM & Schema** | [Prisma](https://www.prisma.io/) | Type-safe database queries and versioned migrations |
| **In-Memory Cache** | [Redis 7](https://redis.io/) | Session storage, rate limiting, and distributed pub/sub |
| **Financial Math** | [Decimal.js](https://mikemcl.github.io/decimal.js/) | Arbitrary-precision decimal arithmetic (no floats) |
| **Validation** | [Zod](https://zod.dev/) & [class-validator](https://github.com/typestack/class-validator) | Runtime schema validation across frontend and backend |
| **Testing** | [Vitest](https://vitest.dev/) & [Playwright](https://playwright.dev/) | Lightning-fast unit tests and cross-browser E2E suites |

---

## 🏗️ Architecture Overview

NEXORA POS uses a **Modular Monolith** architecture with strict multi-tenancy enforced at both the application and database layers:

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer (Edge & Browser)"]
        WEB["Next.js Web Register & Backoffice"]
        MPOS["Mobile POS / Tablet"]
        KDS_CLIENT["Kitchen Display App"]
        CDS_CLIENT["Customer Display Screen"]
        DEXIE["Dexie.js IndexedDB (Offline Store)"]
        SW["Service Worker & Sync Queue"]
    end

    subgraph GatewayLayer ["API Gateway & Transport"]
        REST["NestJS REST Controllers"]
        WS["WebSocket Gateways (Socket.io)"]
        RL["Redis Rate Limiter & Token Auth"]
    end

    subgraph ServiceLayer ["Modular Monolith Feature Modules"]
        AUTH["Auth & RBAC"]
        POS_SRV["Register & Orders Engine"]
        INV_SRV["Inventory & Supply Chain"]
        KDS_SRV["KDS Real-Time Dispatch"]
        ACCT_SRV["Double-Entry Accounting"]
        CRM_SRV["CRM & Loyalty Program"]
        HARDWARE_SRV["Hardware & Device Drivers"]
    end

    subgraph DataLayer ["Data & Persistence Layer"]
        PG[(PostgreSQL 16 Multi-Tenant RLS)]
        REDIS[(Redis 7 Pub/Sub & Cache)]
    end

    WEB --> DEXIE
    WEB --> SW
    DEXIE <--> SW
    SW <==> REST
    MPOS --> REST
    KDS_CLIENT <==> WS
    CDS_CLIENT <==> WS

    REST --> RL
    WS --> RL
    RL --> AUTH
    RL --> POS_SRV
    RL --> INV_SRV
    RL --> KDS_SRV
    RL --> ACCT_SRV
    RL --> CRM_SRV
    RL --> HARDWARE_SRV

    POS_SRV --> PG
    INV_SRV --> PG
    ACCT_SRV --> PG
    CRM_SRV --> PG
    KDS_SRV --> REDIS
    POS_SRV --> REDIS
```

### Multi-Tenancy & Data Isolation Model
- **Row-Level Security (RLS):** Every database table includes a `tenant_id` foreign key. Database queries are dynamically scoped by setting the session variable:
  ```sql
  SET LOCAL app.current_tenant_id = 'tenant-uuid';
  ```
- **Context Injection:** Tenant context is verified via cryptographic JWT claims on the server and injected into the request lifecycle using NestJS AsyncLocalStorage.
- **Tenant ID is Never Trusted From Client Input:** Endpoints never accept `tenant_id` from query strings or request bodies.

---

## 📂 Project Structure

```
nexora-pos/
├── apps/
│   ├── web/                     # Frontend Next.js 14 App Router application
│   │   ├── src/
│   │   │   ├── app/             # Route layouts, pages, and server components
│   │   │   ├── components/      # UI components (registers, cart, KDS, floor plans)
│   │   │   ├── hooks/           # Custom React hooks (useRegister, useOfflineSync)
│   │   │   ├── stores/          # Zustand client state stores (cart, register, user)
│   │   │   ├── services/        # Typed API service clients
│   │   │   └── lib/             # Dexie offline DB, hardware drivers, currency formatters
│   │   └── public/              # Static assets, Web App Manifest, Service Worker
│   │
│   └── api/                     # Backend NestJS enterprise API
│       ├── src/
│       │   ├── common/          # Global filters, interceptors, guards, decorators
│       │   ├── config/          # Environment configuration & validation
│       │   ├── database/        # Prisma service & RLS context manager
│       │   ├── modules/         # 42 domain-driven modular monolith feature modules
│       │   └── main.ts          # Application bootstrap & WebSocket configuration
│       └── test/                # Supertest integration test suites
│
├── packages/
│   ├── database/                # Database layer
│   │   ├── prisma/              # Prisma schema, SQL migrations, seed scripts
│   │   └── src/                 # Generated Prisma client & connection pools
│   │
│   ├── shared/                  # Universal code shared between frontend & backend
│   │   ├── src/constants/       # Permissions, system enums, error codes
│   │   ├── src/types/           # Shared entity models & DTO contracts
│   │   ├── src/schemas/         # Zod input validation schemas
│   │   └── src/math/            # Exact Decimal financial calculation utilities
│   │
│   └── ui/                      # Design system
│       ├── src/components/      # Atomic UI components (Buttons, Modals, Tables)
│       └── src/styles/          # Shared Tailwind CSS presets and tokens
│
├── docker/                      # Docker Compose definitions (Postgres 16, Redis 7)
├── turbo.json                   # Turborepo task pipeline configuration
├── pnpm-workspace.yaml          # Monorepo workspace configuration
└── package.json                 # Monorepo root scripts & dev dependencies
```

---

## 🚀 Quick Start Instructions

Follow these steps to set up and run NEXORA POS locally in development mode:

### 1. Prerequisites
- **Node.js:** `v20.14.0` or higher (LTS recommended)
- **pnpm:** `v9.0.0` or higher (`npm install -g pnpm` or `corepack enable pnpm`)
- **Docker & Docker Compose:** Installed and running

### 2. Clone and Install Dependencies
```bash
# Clone the repository
git clone https://github.com/nexora-pos/nexora-pos.git
cd nexora-pos

# Install workspace dependencies via pnpm
pnpm install
```

### 3. Spin Up Infrastructure
Start local PostgreSQL 16 and Redis 7 containers:
```bash
docker compose up -d
```

### 4. Configure Environment Variables
Copy the sample environment files:
```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env
```

Ensure your `apps/api/.env` points to the local database:
```env
DATABASE_URL="postgresql://nexora_user:nexora_secret@localhost:5432/nexora_pos?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="nexora-super-secure-jwt-secret-key-32-chars-min"
PORT=4000
```

### 5. Initialize the Database
Generate the Prisma client, run SQL migrations, and seed initial demo data:
```bash
pnpm --filter @nexora/database db:migrate
pnpm --filter @nexora/database db:seed
```

### 6. Start Development Servers
Run the web application and backend API concurrently using Turborepo:
```bash
pnpm dev
```

### 7. Access Applications & Consoles
- **POS Register & Backoffice:** [http://localhost:3000](http://localhost:3000)
- **Backend API Server:** [http://localhost:4000](http://localhost:4000)
- **Interactive Swagger Documentation:** [http://localhost:4000/docs](http://localhost:4000/docs)
- **Prisma Studio (Database GUI):** `pnpm --filter @nexora/database db:studio` (Runs at [http://localhost:5555](http://localhost:5555))

### 8. Default Seed Credentials
```
Email:     admin@nexora.local
Password:  NexoraAdmin2026!
Cashier PIN: 1234
Tenant:    demo-retail-store
```

---

## 🗓️ Development Phases Overview

NEXORA POS follows a structured 11-phase development roadmap:

| Phase | Title | Key Deliverables | Status |
| :---: | :--- | :--- | :---: |
| **01** | **Foundation & Multi-Tenancy** | Monorepo scaffolding, PostgreSQL RLS schema, JWT auth, RBAC permissions, shared contracts | ✅ Complete |
| **02** | **Catalog & Master Data** | Products, variant matrix, barcodes, unit conversions, categories, bulk CSV imports | ✅ Complete |
| **03** | **Core Register & Checkout** | Fast POS interface, cart state, split payments, receipts, shift drawer reconciliation | ✅ Complete |
| **04** | **Offline Engine & Hardware** | Dexie.js offline database, background sync queue, ESC/POS printer & scale drivers | 🚀 Active |
| **05** | **Multi-Location Inventory** | Central warehouse tracking, purchase orders, goods receipt (GRN), Bill of Materials | 🔄 In Progress |
| **06** | **Industry Verticals** | Table floor plan designer, Kitchen Display System (KDS), QSR drive-thru timer | 📅 Scheduled |
| **07** | **CRM, Loyalty & Promotions** | Customer 360, tiered rewards points, gift cards, coupons, rule-based discounts | 📅 Scheduled |
| **08** | **Financials & Accounting** | Double-entry general ledger, automated journal entries, VAT/GST fiscal printing | 📅 Scheduled |
| **09** | **Omnichannel & Fulfillment** | In-store pickup, courier dispatch, Shopify & WooCommerce bi-directional sync | 📅 Scheduled |
| **10** | **Advanced Analytics & BI** | Real-time sales velocity, profitability heatmaps, predictive AI stock replenishment | 📅 Scheduled |
| **11** | **Enterprise Scalability & API** | Public REST/GraphQL APIs, developer portal, webhooks, plugin marketplace, SSO | 📅 Scheduled |

---

## 🧪 Testing & Quality Assurance

We maintain strict quality gates across the entire platform:

```bash
# Run unit tests across all workspaces
pnpm test

# Run unit tests in watch mode
pnpm test:watch

# Execute backend integration tests
pnpm --filter @nexora/api test:e2e

# Run Playwright End-to-End browser tests
pnpm test:playwright

# Check TypeScript typing across all packages
pnpm type-check

# Run ESLint and Prettier checks
pnpm lint
```

---

## 🤝 Contributing Guidelines

We welcome contributions from internal teams and certified engineering partners. Please adhere to these guidelines:

1. **Review AGENTS.md:** Read the detailed developer and agent guidelines in [`AGENTS.md`](./AGENTS.md).
2. **Branch Naming:** Create feature branches from `main` using:
   - `feature/<module>-<description>`
   - `bugfix/<issue-number>-<description>`
3. **Conventional Commits:** Format all commit messages according to the Conventional Commits specification:
   ```
   feat(register): add support for dual-screen customer display
   fix(offline): handle concurrent sync queue lock release
   ```
4. **Financial Arithmetic:** Always use `Decimal` for currency and tax arithmetic. Never use JavaScript floating-point numbers.
5. **Pull Requests:** Ensure all tests, linter checks, and TypeScript compilations pass cleanly before opening a PR.

---

## 🔒 Security & Data Protection

- **Tenant Isolation:** Enforced at the PostgreSQL query level using Row-Level Security (RLS). Cross-tenant access is structurally impossible.
- **Zero Card Data Storage:** Fully compliant with PCI-DSS guidelines. NEXORA POS never handles or stores unencrypted PANs, CVVs, or track data. All card operations use PCI-validated P2PE terminals or tokenized provider gateways.
- **Audit Trails:** Every sensitive action (price override, cash drop, refund, user permission change) creates an immutable, timestamped audit log.
- **Reporting Vulnerabilities:** Please report security vulnerabilities privately to [security@nexorapos.com](mailto:security@nexorapos.com).

---

## 📄 License

NEXORA POS is proprietary enterprise software. Commercial licenses are available for SaaS cloud hosting, on-premises enterprise deployments, and OEM white-label distributions.

For licensing inquiries, contact [licensing@nexorapos.com](mailto:licensing@nexorapos.com).

---

## 📞 Support & Community

- **Technical Documentation:** [https://docs.nexorapos.com](https://docs.nexorapos.com)
- **Developer Portal & API Docs:** [https://developer.nexorapos.com](https://developer.nexorapos.com)
- **Issue Tracker:** [GitHub Issues](https://github.com/nexora-pos/nexora-pos/issues)
- **Enterprise Support:** [support@nexorapos.com](mailto:support@nexorapos.com)

---

<div align="center">
  <sub>Designed and built with precision for modern commerce. © 2026 NEXORA Systems, Inc. All rights reserved.</sub>
</div>
