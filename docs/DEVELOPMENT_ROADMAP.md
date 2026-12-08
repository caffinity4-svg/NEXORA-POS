# NEXORA POS — Comprehensive Development Roadmap
**Platform:** NEXORA POS — Universal Multi-Tenant SaaS POS & Enterprise Business Management Platform  
**Document Version:** 1.0.0  
**Target Timeline:** 24 – 28 Weeks (~6 Months)  
**Architecture:** Monorepo (pnpm + Turborepo), NestJS 10, Next.js 14 App Router, PostgreSQL 16 (Row-Level Security), Prisma ORM, Redis 7, Dexie.js (IndexedDB PWA), Tailwind CSS + shadcn/ui  
**Document Classification:** Internal Technical Architecture & Engineering Execution Plan  

---

## 1. Executive Summary & Roadmap Overview

NEXORA POS is an enterprise-grade, cloud-native, offline-first, multi-tenant Software-as-a-Service (SaaS) Point of Sale and ERP management platform. The system is engineered to serve diverse verticals—fine dining and quick-service restaurants (QSR), specialty retail, apparel, and high-volume supermarkets—from a single unified codebase.

The development roadmap is organized into **11 sequential and overlapping engineering phases**. Each phase specifies concrete tasks across four architectural layers (Backend API, Web Frontend, Shared Packages, and Infrastructure/DevOps), explicit deliverables, dependency chains, and automated exit criteria.

### 1.1 Phase Schedule & High-Level Rollup

| Phase | Title | Duration | Sprints | Primary Dependencies | Core Focus |
|---|---|---|---|---|---|
| **Phase 1** | Project Setup, Architecture & Design System | 1–2 Weeks | Sprint 1 | None | Monorepo scaffolding, Prisma, Docker, CI/CD, design tokens |
| **Phase 2** | Authentication, Tenants, Branches, Roles & Permissions | 2–3 Weeks | Sprints 2–3 | Phase 1 | Multi-tenant isolation, RS256 JWT, RBAC/PBAC, onboarding wizard |
| **Phase 3** | Product Management & POS Terminal | 2–3 Weeks | Sprints 4–5 | Phase 2 | Hierarchical catalog, variants, pricing, touch POS grid, cart engine |
| **Phase 4** | Orders, Payments, Receipts & Printers | 2–3 Weeks | Sprints 6–7 | Phase 3 | Order lifecycle, cash sessions, split pay, ESC/POS thermal printing |
| **Phase 5** | Inventory, Suppliers, Purchases & Recipes | 2–3 Weeks | Sprints 8–9 | Phase 4 | Stock movement ledger, BOM/recipe deduction, POs, batch/expiry |
| **Phase 6** | Accounting, Expenses & Financial Reports | 2–3 Weeks | Sprints 10–11 | Phase 5 | Double-entry journal engine, P&L, balance sheet, expense approvals |
| **Phase 7** | Kitchen, Restaurant & Retail Workflows | 2 Weeks | Sprints 12–13 | Phases 4, 5 | Real-time KDS/BDS, interactive floor plan, matrix retail SKU, fast checkout |
| **Phase 8** | Offline Database & Synchronization Engine | 2–3 Weeks | Sprints 14–15 | Phases 3, 4 | Dexie.js IndexedDB, Service Worker PWA, sync queue, conflict resolution |
| **Phase 9** | AI Business Advisor & Analytics | 2 Weeks | Sprints 16–17 | Phases 5, 6 | Gemini API integration, predictive demand, anomaly alerts, executive BI |
| **Phase 10** | SaaS Subscriptions, Super Admin & Integrations | 2 Weeks | Sprints 18–19 | Phases 2, 6 | Stripe/bKash/Nagad billing, Super Admin cockpit, webhooks, hardware |
| **Phase 11** | Security, Testing & Production Deployment | 2–3 Weeks | Sprints 20–21 | Phases 1–10 | Pentesting, Vitest/Playwright suites, K8s manifests, zero-downtime CI/CD |

---

### 1.2 Architectural Dependency Graph

```mermaid
flowchart TD
    P1["Phase 1: Project Setup, Architecture & Design System"] --> P2["Phase 2: Authentication, Tenants, Branches & Permissions"]
    P2 --> P3["Phase 3: Product Management & POS Terminal"]
    P3 --> P4["Phase 4: Orders, Payments, Receipts & Hardware"]
    P4 --> P5["Phase 5: Inventory, Suppliers, Purchases & Recipes"]
    P5 --> P6["Phase 6: Double-Entry Accounting & Financial Reports"]
    
    P4 --> P7["Phase 7: Kitchen, Restaurant & Retail Specialized Workflows"]
    P5 --> P7
    
    P3 --> P8["Phase 8: Offline Database & Synchronization Engine (Dexie/PWA)"]
    P4 --> P8
    
    P5 --> P9["Phase 9: AI Business Advisor & Executive Analytics"]
    P6 --> P9
    
    P2 --> P10["Phase 10: SaaS Subscriptions, Super Admin & Integrations"]
    P6 --> P10
    
    P1 --> P11["Phase 11: Security, Testing, Hardening & Production Deployment"]
    P7 --> P11
    P8 --> P11
    P9 --> P11
    P10 --> P11

    classDef foundational fill:#1e293b,stroke:#3b82f6,stroke-width:2px,color:#fff;
    classDef core fill:#0f172a,stroke:#10b981,stroke-width:2px,color:#fff;
    classDef advanced fill:#18181b,stroke:#8b5cf6,stroke-width:2px,color:#fff;
    classDef deployment fill:#27272a,stroke:#f59e0b,stroke-width:2px,color:#fff;

    class P1,P2 foundational;
    class P3,P4,P5,P6 core;
    class P7,P8,P9,P10 advanced;
    class P11 deployment;
```

---

## 2. Phase-by-Phase Detailed Engineering Plans

### Phase 1: Project Setup, Architecture & Design System
* **Duration:** 1 – 2 Weeks (Sprint 1)  
* **Target Velocity:** 45 Story Points  
* **Dependencies:** None (Greenfield Initialization)  
* **Goal:** Establish a modular monorepo, define foundational database schemas, configure local and containerized development stacks, establish code governance, and deliver the UI component library.

#### Detailed Engineering Tasks
1. **Workspace & Tooling Orchestration:**
   - Initialize pnpm 9+ workspace with Turborepo 2.0 pipeline orchestration (`turbo.json`).
   - Configure root TypeScript base configs (`tsconfig.base.json`) enforcing strict null checks, no unused locals, and ES2022 targets.
   - Establish shared tooling packages: `@nexora/eslint-config`, `@nexora/prettier-config`, and `@nexora/typescript-config`.
   - Setup pre-commit Git hooks via Husky and lint-staged (ESLint, Prettier, TypeScript typecheck, conventional commits).

2. **Database Package (`packages/database`):**
   - Initialize Prisma ORM client targeting PostgreSQL 16.
   - Author foundational schemas: `Tenants`, `Users`, `Roles`, `Permissions`, `Branches`, `AuditLogs`.
   - Implement PostgreSQL Row-Level Security (RLS) SQL scripts for tenant isolation policies.
   - Configure seed scripts for super admin accounts, initial permission catalogs, and system roles.
   - Build migration workflow scripts with automated rollback verification.

3. **Shared Core Libraries:**
   - `packages/shared`: Universal TypeScript interfaces, enums (`OrderStatus`, `PaymentMethod`, `StockMovementType`, `AccountType`), currency formatters, date/time utilities (date-fns / Luxon with timezone support).
   - `packages/validators`: Universal Zod schemas for tenant onboarding, auth requests, product creation, and order submission, shared between frontend and backend.
   - `packages/ui`: Design system library built on Radix UI primitives and Tailwind CSS. Setup shadcn/ui components (Buttons, Modals, Popovers, Command Palettes, Data Tables, Toast notifications, Virtualized Selectors).
   - Define custom POS design tokens: high-contrast numeric keypad buttons, 60fps touch feedback transitions, responsive tablet breakpoints (`min-w-[1024px]`).

4. **Application Scaffolding:**
   - `apps/api`: NestJS 10 application scaffolding with fastify or express adapter, Winston structured logging, Swagger / OpenAPI 3.0 auto-generator, Throttler rate limiting, and NestJS Config module.
   - `apps/web`: Next.js 14 App Router application with React 18, React Query (TanStack Query v5), Zustand for transient state, and Next-Themes for dark/light/POS-contrast mode.

5. **Local Containerization & Infrastructure:**
   - Author `docker-compose.yml` including:
     - PostgreSQL 16 with custom `postgresql.conf` tuning (max connections, shared buffers).
     - Redis 7 Alpine for distributed caching, session invalidation, and pub/sub.
     - pgAdmin 4 for visual database administration.
     - Mailhog for local SMTP interception during auth flow development.
   - Author `.env.example` templates covering API, Web, Database, and Redis credentials.

6. **CI/CD Pipeline Foundation:**
   - GitHub Actions workflow (`.github/workflows/ci.yml`) triggering on pull requests:
     - Parallel jobs: `lint`, `typecheck`, `test:unit`, `build:all`.
     - Turbo remote cache integration.

#### Deliverables
- Fully functional monorepo repository with clean build targets (`pnpm build`).
- `packages/database` with migrated baseline schema and seed data.
- Working Docker Compose environment spinning up clean local infrastructure in under 60 seconds.
- Interactive Storybook or component catalogue previewing `@nexora/ui` design tokens and components.
- Automated CI pipeline passing on main and feature branches.

#### Success Criteria & Exit Gates
- [x] Command `pnpm install && pnpm dev` launches both API (port 4000) and Web (port 3000) concurrently without compilation errors.
- [x] `pnpm prisma migrate deploy` executes cleanly against local PostgreSQL instance.
- [x] API health endpoint (`GET /api/v1/health`) returns `{ status: "ok", timestamp: ... }` with healthy database and Redis ping.
- [x] Turborepo caching operates with expected cache hits on unchanged packages.

---

### Phase 2: Authentication, Tenants, Branches, Roles & Permissions
* **Duration:** 2 – 3 Weeks (Sprints 2–3)  
* **Target Velocity:** 65 Story Points  
* **Dependencies:** Phase 1  
* **Goal:** Deliver a cryptographically secure, multi-tenant authentication engine with granular Role-Based and Permission-Based Access Control (RBAC/PBAC), branch isolation, and automated tenant self-service onboarding.

#### Detailed Engineering Tasks
1. **Cryptographic Identity Engine:**
   - Implement asymmetric RS256 JWT generation using 2048-bit RSA private/public key pairs.
   - Implement short-lived Access Tokens (15-minute expiration) carrying `tenantId`, `branchId`, `userId`, and `permissions` claims.
   - Implement long-lived, cryptographically hashed Refresh Tokens stored in PostgreSQL with family-based token rotation to mitigate replay attacks.
   - Password hashing utilizing bcrypt with cost factor 12 and salt auto-generation.

2. **Multi-Tenant Scoping & Isolation Architecture:**
   - Implement NestJS `TenantContextInterceptor` extracting tenant identification from custom subdomain (`{tenant}.nexora.app`) or `X-Tenant-ID` HTTP header.
   - Configure Prisma Client Extensions to automatically inject `WHERE tenant_id = currentTenantId` into every database read and write query.
   - Implement PostgreSQL Row-Level Security (RLS) connection hooks: `SET LOCAL app.current_tenant_id = :tenantId` on database connection checkouts.
   - Enforce cross-tenant boundary validation tests to guarantee zero data leakage between competing enterprise tenants.

3. **RBAC & Granular Permission Matrix:**
   - Author permission catalog supporting fine-grained resource-action pairs (`pos:order:create`, `pos:discount:apply`, `inventory:stock:adjust`, `accounting:journal:post`, `reports:financial:view`).
   - Create system default roles: `SUPER_ADMIN`, `TENANT_OWNER`, `BRANCH_MANAGER`, `CASHIER`, `KITCHEN_STAFF`, `ACCOUNTANT`, `INVENTORY_OFFICER`.
   - Build custom role editor enabling tenant administrators to define arbitrary roles with distinct permission subsets.
   - Implement NestJS Guards (`@Permissions('pos:order:create')`, `@Roles('BRANCH_MANAGER')`) and custom TypeScript decorators.

4. **Multi-Branch Hierarchy:**
   - Data models and services for `Branches` (Headquarters, Store 1, Warehouse North, Airport Kiosk).
   - User branch assignment (single branch vs multi-branch roaming permissions).
   - Cashier branch-switching guard with session termination safeguards.

5. **Frontend User Authentication & Onboarding Wizard:**
   - Next.js 14 App Router authentication layouts:
     - `/auth/login`: Email/password and mobile number/PIN quick-login for POS terminals.
     - `/auth/register`: Enterprise tenant signup flow.
     - `/auth/forgot-password` and `/auth/reset-password`.
   - Multi-step interactive onboarding wizard (`/onboarding`):
     - Step 1: Organization profile (business name, business vertical, tax ID, base currency).
     - Step 2: Primary branch & warehouse setup.
     - Step 3: Default tax rates (e.g., VAT, GST) and fiscal receipt configurations.
     - Step 4: Administrator PIN configuration for rapid POS cashier lock/unlock.
   - Client-side auth provider with automatic silent refresh before token expiry.

#### Deliverables
- Production-grade NestJS Auth Module (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/switch-branch`).
- Prisma middleware and RLS policies enforcing tenant isolation.
- Fully designed responsive Web authentication and onboarding interface.
- Super Admin initial user dashboard for inspecting registered tenants.

#### Success Criteria & Exit Gates
- [x] Automated security integration test confirms that User A from Tenant 1 receives `404 Not Found` or `403 Forbidden` when attempting to access any resource belonging to Tenant 2.
- [x] Refresh token reuse detection revokes all tokens within the compromised token family.
- [x] Role modification immediately invalidates or updates active user session permissions within 60 seconds via Redis cache eviction.
- [x] Cashier quick-login via 4 or 6-digit numeric PIN authenticates within < 150ms.

---

### Phase 3: Product Management & POS Terminal
* **Duration:** 2 – 3 Weeks (Sprints 4–5)  
* **Target Velocity:** 75 Story Points  
* **Dependencies:** Phase 2  
* **Goal:** Architect a flexible, hierarchical product catalog supporting retail and hospitality paradigms, and construct a high-throughput, touch-optimized, keyboard-accessible POS checkout terminal.

#### Detailed Engineering Tasks
1. **Catalog & Product Modeling:**
   - Multi-level hierarchical categories (unlimited depth, parent-child relationships, display order, category color/icon tags).
   - Multi-type product architecture:
     - `SIMPLE`: Standard retail or grocery item with barcode and fixed price.
     - `VARIANT`: Products with attributes (e.g., Size: S/M/L, Color: Red/Blue, Material).
     - `COMPOSITE / COMBO`: Bundled items composed of multiple sub-products with dynamic price recalculation.
     - `SERVICE`: Non-inventoried items (e.g., delivery fee, repair charge).
   - Barcode system: Support for EAN-13, UPC-A, Code 128, custom internal SKUs, and embedded weight barcodes (e.g., price-embedded or weight-embedded scale barcodes).
   - Price lists engine: Base retail price, branch-specific override prices, wholesale tier pricing, and scheduled promotional price overrides.
   - Modifiers & Add-ons: Modifier groups (e.g., "Steak Doneness", "Pizza Toppings", "Milk Alternative"), min/max selection rules, forced vs optional choices, and unit upcharges.

2. **Digital Asset Management:**
   - S3-compatible cloud storage integration (AWS S3 / Cloudflare R2 / MinIO).
   - Image upload pipeline with automated thumbnail generation, WebP compression, and CDN asset URL caching.

3. **POS Terminal UI Architecture:**
   - High-performance, touch-first 3-column layout (`apps/web/app/(pos)/terminal`):
     - Left Column: Category navigation bar and quick-access filters.
     - Center Column: High-density product grid with virtualized scrolling (supporting 10,000+ items without frame drop), instant multi-attribute search (SKU, title, barcode, tags).
     - Right Column: Live transaction cart, customer selector, order summary, discount triggers, and persistent checkout action bar.
   - Comprehensive keyboard shortcuts:
     - `F1` Search | `F2` Customer lookup | `F3` Apply cart discount | `F4` Hold order | `F8` Cash pay | `F9` Card pay | `F10` Split payment | `Esc` Cancel/Clear.
   - Hardware barcode scanner listener supporting fast keystroke accumulation (detecting scanner input bursts via keypress time deltas < 30ms).

4. **Cart State Engine & Calculations:**
   - High-reliability client-side cart store utilizing Zustand + Immer:
     - Item insertion, quantity stepper, variant picker modal, modifier configuration drawer.
     - Line-item custom discounts (percentage vs fixed amount) with permission-restricted override ceilings.
     - Order-level discounts, coupon codes, and loyalty reward redemption.
     - Deterministic multi-tax calculation engine: standard VAT/GST, compounding tax, inclusive vs exclusive tax calculations, and service charge computations formatted to precise decimal precisions (avoiding floating-point drift using Dinero.js or BigNumber).

5. **Terminal Route Guards & Cash Session Gate:**
   - Route guard prohibiting POS checkout access unless an active cash register session is currently opened for the terminal.

#### Deliverables
- Complete Product Catalog Management UI (CRUD for categories, products, variants, modifiers, price lists).
- Ultra-responsive POS Terminal interface running at sustained 60 FPS during heavy cart mutations.
- Multi-tax calculation utility library thoroughly covered by unit tests.
- Scanner emulation test harness for QA testing.

#### Success Criteria & Exit Gates
- [x] Product search query across 5,000 active SKUs renders filtered results in < 50ms.
- [x] Scanning a 13-digit EAN barcode adds the item to the active cart with correct variants and taxes within < 80ms.
- [x] Decimal arithmetic verifies zero rounding discrepancies across mixed-rate tax calculations (e.g., 5% VAT + 10% Service Charge).
- [x] POS terminal operates smoothly on target hardware (touchscreen POS terminals, iPad Safari, standard desktop Chrome).

---

### Phase 4: Orders, Payments, Receipts & Printers
* **Duration:** 2 – 3 Weeks (Sprints 6–7)  
* **Target Velocity:** 70 Story Points  
* **Dependencies:** Phase 3  
* **Goal:** Implement the complete order processing lifecycle, cash register session reconciliation, multi-tender split payments, high-speed ESC/POS thermal printing, and PDF invoice rendering.

#### Detailed Engineering Tasks
1. **Order Processing Lifecycle State Machine:**
   - Finite State Machine (FSM) implementation for orders:
     - States: `DRAFT` ➔ `PENDING_PAYMENT` ➔ `CONFIRMED` ➔ `PREPARING` ➔ `READY` ➔ `COMPLETED` ➔ `CANCELLED` ➔ `REFUNDED` (Full/Partial).
   - Order metadata persistence: Cashier ID, Terminal ID, Branch ID, Customer ID, Table ID, Order Type (`DINE_IN`, `TAKEAWAY`, `DELIVERY`, `DRIVE_THRU`).
   - Order hold and recall functionality (allowing cashiers to park pending customer carts and serve subsequent customers without data loss).

2. **Cash Register Session Management (Shift / Day-End):**
   - Shift opening protocol: Opening float cash balance entry with mandatory physical denomination count.
   - Mid-shift cash drawer movements: Cash In (petty cash injection) and Cash Out (safe drop / expense disbursement).
   - Blind shift closing protocol: Cashier counts and enters physical cash drawer contents without viewing expected system totals.
   - Automated variance computation: Over / Short calculations, manager sign-off requirement for variances exceeding pre-set tolerance thresholds.
   - Comprehensive X-Report (mid-shift interim read) and Z-Report (definitive shift close report with sequential counter).

3. **Multi-Tender Payment Engine:**
   - Support for simultaneous split payments on a single order (e.g., $50 Cash + $35 Card + $15 Mobile Wallet).
   - Cash calculation: tender amount entry, quick-cash denomination buttons, automated high-precision change computation.
   - Digital payment integration interfaces: Credit/Debit card terminal reference ID recording, QR code payments, gift cards, store credit, customer ledger billing.
   - Partial and full refund execution with automatic payment method reversal tracing.

4. **Hardware Thermal Receipt & Invoice Generation:**
   - Dual receipt formatting engine:
     - **Thermal Receipts:** 58mm (32-column) and 80mm (48-column) layout templates using raw ESC/POS commands (bolding, centering, barcode/QR generation, paper cut command, cash drawer kick pulse).
     - **A4 / Letter Invoices:** Clean tax invoice layouts generated via `@react-pdf/renderer` with corporate branding, tax breakdown, and QR verification codes.
   - Thermal Printer Connectivity Options:
     - WebUSB direct driverless connection from browser.
     - Local Network / LAN Raw TCP Socket (`port 9100`) via a lightweight local print agent.
     - Web Bluetooth printer pairing for mobile tablet POS.

5. **Real-Time Order Gateway:**
   - NestJS WebSocket Gateway (Socket.io) broadcasting order events across tenant branch channels (`order:created`, `order:status_changed`, `order:cancelled`).

#### Deliverables
- Enterprise Order Management Service and database models.
- Cash Register shift lifecycle module with X/Z report generation.
- ESC/POS template compiler and browser-based printing dispatch layer.
- Interactive Order History screen with search, date-range filters, reprint receipt, and refund modalities.

#### Success Criteria & Exit Gates
- [x] End-to-end checkout from cart completion to database commit, cash drawer kick, and ESC/POS receipt generation completes in < 1.2 seconds.
- [x] Shift close variance computation accurately reports cash drawer discrepancies to the exact cent.
- [x] Split tender validation guarantees that sum of payment records equals the gross total of the order before committing the transaction.
- [x] Thermal printer generates clean, well-aligned receipts on both 58mm and 80mm test devices.

---

### Phase 5: Inventory, Suppliers, Purchases & Recipes
* **Duration:** 2 – 3 Weeks (Sprints 8–9)  
* **Target Velocity:** 80 Story Points  
* **Dependencies:** Phase 4  
* **Goal:** Deliver an immutable double-entry stock movement ledger, automated recipe and Bill of Materials (BOM) stock depletion upon sales, purchase order lifecycles, and batch/expiry traceability.

#### Detailed Engineering Tasks
1. **Multi-Warehouse & Stock Ledger Architecture:**
   - Warehouse hierarchy: Central Warehouses, Branch Stock Rooms, Kitchen Pantries, Retail Floor Shelves.
   - Stock Item modeling: Distinction between sellable products and raw raw inventory items (e.g., "Espresso Beans 1kg" vs "Double Espresso Cup").
   - Immutable double-entry stock movement ledger:
     - Every inventory alteration is recorded as an immutable transaction row with `MovementType`: `PURCHASE_RECEIPT`, `SALE_DEDUCTION`, `TRANSFER_IN`, `TRANSFER_OUT`, `ADJUSTMENT_COUNT`, `WASTE_DAMAGE`, `RETURN_RESTOCK`.
     - System forbids direct column mutations like `stock = stock - 1`; current stock is derived or cached from ledger aggregations to guarantee auditable reconciliation.

2. **Recipe & Bill of Materials (BOM) Engine:**
   - Hierarchical recipe definition: Parent sellable item linked to multiple raw ingredient items with explicit unit conversion ratios (e.g., 18g espresso beans + 200ml milk for 1 Latte).
   - Sub-recipes: Support for prepped components (e.g., "Pizza Sauce Batch" containing canned tomatoes, olive oil, oregano).
   - Yield percentage and shrinkage factors (accounting for moisture loss, trimming waste, or spillage).
   - Automated, idempotent sale deduction worker:
     - On order completion event (`order:completed`), transaction worker calculates total ingredient requirements and writes atomic ledger deduction records.
     - Idempotency key protection prevents duplicate stock deductions on duplicate order event emissions.

3. **Supplier & Purchase Order Lifecycle:**
   - Supplier directory management (contact persons, payment terms, tax IDs, lead times, purchase pricing history).
   - Purchase Order (PO) workflow:
     - `DRAFT` ➔ `PENDING_APPROVAL` ➔ `ISSUED_TO_SUPPLIER` ➔ `PARTIALLY_RECEIVED` ➔ `FULLY_RECEIVED` ➔ `CLOSED`.
   - Purchase Receiving UI: Cashier or inventory manager compares delivered goods against PO quantities, inputs batch numbers, manufacturing/expiry dates, and notes damaged items.
   - Automated Stock-In ledger generation upon purchase receipt confirmation.

4. **Inventory Audits, Adjustments & Transfers:**
   - Physical inventory counting sheets with barcode scanner support for cycle counts.
   - Discrepancy reconciliation (automatic creation of adjustment entries with reason codes).
   - Inter-branch and inter-warehouse stock transfer requests, in-transit tracking, and destination receiving verification.

5. **Batch, Lot & Expiry Tracking (FIFO / FEFO):**
   - Inward batch tracking with lot numbers and expiry dates.
   - Automated First-Expired, First-Out (FEFO) recommendation algorithm for picking and deduction.
   - Threshold alerts: Visual dashboards and notifications for low stock levels, stockout forecasts, and impending expiration dates within 30/60/90 days.

#### Deliverables
- Fully integrated Inventory Management module (Warehouses, Stock Items, Suppliers, Purchase Orders).
- Recipe and Bill of Materials builder with real-time food/production cost calculation.
- Background inventory deduction queue operating reliably on Redis BullMQ.
- Cycle counting and stock transfer administrative interfaces.

#### Success Criteria & Exit Gates
- [x] Selling 100 composite items (e.g., Burgers) atomically deducts buns, beef patties, cheese slices, and sauce from the correct branch warehouse stock ledger without deadlocks.
- [x] Negative inventory settings strictly enforced (configurable per tenant: hard stop vs allow with warning).
- [x] Zero duplicate ledger entries generated when retry events are injected into the BullMQ event queue.
- [x] Purchase order receiving immediately reflects in available stock counts across all connected POS terminals within 500ms.

---

### Phase 6: Accounting, Expenses & Financial Reports
* **Duration:** 2 – 3 Weeks (Sprints 10–11)  
* **Target Velocity:** 75 Story Points  
* **Dependencies:** Phase 5  
* **Goal:** Implement a double-entry general ledger accounting system, automated transaction journal postings, expense management with approval workflows, and compliant financial statements (P&L, Balance Sheet, Cash Flow).

#### Detailed Engineering Tasks
1. **Chart of Accounts (COA) & Fiscal Periods:**
   - Multi-tier Chart of Accounts categorized into standard international accounting classes:
     - `1000 - ASSETS` (Current Assets, Cash, Bank, Accounts Receivable, Inventory).
     - `2000 - LIABILITIES` (Accounts Payable, Tax Payable / VAT Output, Accrued Expenses).
     - `3000 - EQUITY` (Owner's Equity, Retained Earnings).
     - `4000 - REVENUE` (Sales Revenue, Service Revenue, Discount Contra-Accounts).
     - `5000 - COST OF GOODS SOLD` (Raw Material Depletion, Direct Labor).
     - `6000 - EXPENSES` (Rent, Utilities, Salaries, Marketing, Wastage/Depreciation).
   - Fiscal year and fiscal period configuration with strict Period Close & Locking mechanisms preventing retrospective modifications.

2. **Automated Double-Entry Journal Engine:**
   - Strict database-level mathematical invariant: `SUM(debits) === SUM(credits)` on every posted journal entry.
   - Real-time automated transaction posting hooks:
     - **POS Sale:** Debit Cash / Bank / Card Receivable | Credit Sales Revenue | Credit Tax / VAT Payable.
     - **Cost of Goods Sold (COGS):** Debit Cost of Goods Sold Account | Credit Inventory Asset Account.
     - **Purchase Receiving:** Debit Inventory Asset Account | Credit Accounts Payable.
     - **Customer Return:** Debit Sales Returns (Contra) | Debit Tax Payable | Credit Cash / Customer Store Credit.
   - Manual General Journal Entry module for certified accountants with supporting document attachment uploads.

3. **Expense Management & Multi-Level Approvals:**
   - Operational expense entry (vendor invoices, petty cash disbursements, utility bills).
   - Configurable approval workflows based on expenditure thresholds:
     - Tier 1: Up to $200 (Branch Manager approval).
     - Tier 2: $201 - $2,000 (Operations Director approval).
     - Tier 3: Above $2,000 (CFO / Tenant Owner approval).
   - Payment status tracking (Unpaid, Partially Paid, Paid) and automated journal posting upon disbursement.

4. **Financial Reporting & Analytics Engine:**
   - **Profit and Loss Statement (P&L):** Dynamic calculation of Gross Profit (Revenue - COGS), Operating Profit (EBITDA), and Net Income for custom date ranges, branches, or consolidated organizations.
   - **Balance Sheet:** Real-time equation verification (`Assets = Liabilities + Equity`).
   - **Statement of Cash Flows:** Indirect method mapping Operating, Investing, and Financing activities.
   - **Trial Balance:** Complete account balance audit proving debit/credit equality.
   - **Tax Liability Report:** Detailed breakdown of Input VAT, Output VAT, and Net Tax Payable to regulatory authorities.
   - Export engines for PDF compilation and Excel/CSV data interchange.

#### Deliverables
- General Ledger & Double-Entry Accounting Core Engine.
- Standard default Chart of Accounts pre-populated based on selected industry during onboarding.
- Expense tracking and multi-tier approval interface.
- Complete financial reporting suite with interactive drill-down from financial statements directly to originating transaction journals.

#### Success Criteria & Exit Gates
- [x] Journal posting engine rejects any unbalanced transaction with an explicit `UnbalancedJournalEntryException`.
- [x] P&L statement accurately computes Gross Margin and Net Profit matching the exact sum of point-of-sale and expense transactions.
- [x] Closing a fiscal period permanently locks historical transactions from being altered, deleted, or backdated.
- [x] Financial reports generate within < 1.5 seconds for datasets spanning 500,000+ transaction lines using indexed materialized aggregations.

---

### Phase 7: Kitchen, Restaurant & Retail Workflows
* **Duration:** 2 Weeks (Sprints 12–13)  
* **Target Velocity:** 60 Story Points  
* **Dependencies:** Phases 4, 5  
* **Goal:** Build specialized vertical modules: real-time Kitchen & Barista Display Systems (KDS/BDS), visual restaurant table layout designers, retail matrix SKU handling, and high-speed supermarket checkout.

#### Detailed Engineering Tasks
1. **Kitchen Display System (KDS) & Barista Display (BDS):**
   - High-contrast, touch-optimized web display application (`apps/web/app/(kds)/kitchen`):
     - Real-time ticket rendering via WebSockets with audible sound chimes on incoming orders.
     - Station routing: Orders split automatically by item category (e.g., Hot Kitchen, Salad Bar, Drink Barista).
     - Order item ticket stages: `NEW` (Flashing Green) ➔ `PREPARING` (Yellow) ➔ `READY` (Blue) ➔ `SERVED` (Bumped).
     - Prep timer alarms: Visual warning when an order exceeds 10 minutes, critical alarm at 20 minutes.
     - Bump bar hardware compatibility (USB numeric keypad navigation: 1-9 bump ticket, Recall button).
     - Item-level vs ticket-level bumping.

2. **Visual Restaurant Table Management:**
   - Interactive Canvas/SVG floor plan designer:
     - Drag-and-drop table layout editor for dining rooms, outdoor patios, and bar areas.
     - Support for circular, square, and rectangular tables with customizable seating capacities.
   - Real-time table status indicators:
     - `VACANT` (Green) | `OCCUPIED` (Red with live spend & elapsed time) | `BILLED` (Yellow) | `NEEDS_CLEANING` (Purple).
   - Table operations: Transfer table, merge multiple tables for large parties, split bill by seat or item.
   - Course management: Fire courses progressively (`Course 1: Starters`, `Course 2: Entrees`, `Course 3: Desserts`).

3. **Specialized Retail & Fashion Workflows:**
   - Multi-dimensional Matrix SKU Generator: Instant creation of 20+ variant SKUs from matrix grids (e.g., 5 Sizes x 4 Colors) with inherited barcoding.
   - Customer Returns & Exchanges: Restocking fee options, condition inspection tags (Resellable vs Damaged/Defective), store credit issuance.
   - Serial number and IMEI tracking for electronics and luxury goods.

4. **Supermarket & Fast Checkout Mode:**
   - Streamlined, non-modal POS interface optimized for sustained 20 items/minute scanning throughput.
   - Integrated Electronic Scale driver support via Web Serial API (retrieving stable weight directly into cart).
   - Quick price-check lookup mode without disrupting current cart.
   - Dual-screen Customer Facing Display (CFD) support rendering live cart contents, promotional banners, and digital payment QR codes.

5. **Industry Vertical Dynamic Settings:**
   - Dynamic UI reconfiguration based on active tenant vertical: `RESTAURANT`, `RETAIL`, `SUPERMARKET`, `SERVICE_SALON`.

#### Deliverables
- Real-time, responsive KDS and BDS web applications with low-latency WebSocket communication.
- Visual Table Layout Designer and Table Floor Plan operations panel.
- Retail Variant Matrix generator and Returns management module.
- Supermarket fast-checkout interface with Web Serial scale connectivity.

#### Success Criteria & Exit Gates
- [x] Placing an order on the POS terminal displays tickets on the correct KDS station within < 200ms over WebSockets.
- [x] Bumping a ticket on KDS updates the POS terminal and waiter tablet status instantaneously.
- [x] Table floor plan accurately tracks dining duration, active spend, and prevents assigning an occupied table without explicit override.
- [x] Web Serial scale integration accurately transfers gram/kilogram weight to cart line items within < 100ms.

---

### Phase 8: Offline Database & Synchronization Engine
* **Duration:** 2 – 3 Weeks (Sprints 14–15)  
* **Target Velocity:** 85 Story Points  
* **Dependencies:** Phases 3, 4  
* **Goal:** Implement a zero-downtime, offline-first edge architecture utilizing Dexie.js (IndexedDB) and Service Workers, enabling uninterrupted sales during complete internet blackouts with resilient background sync upon reconnection.

#### Detailed Engineering Tasks
1. **Client-Side Storage Architecture (Dexie.js / IndexedDB):**
   - Initialize structured IndexedDB schemas using Dexie.js:
     - `products`: Full branch product catalog, variants, prices, barcodes, and modifier trees.
     - `customers`: Local customer phone directory and loyalty balances.
     - `orders`: Offline-created orders, line items, and payment receipts.
     - `syncQueue`: Persistent FIFO outbound queue for mutations executed while offline.
     - `cashSessions`: Local active shift register state.
   - IndexedDB database versioning, upgrade scripts, and storage quota monitoring.

2. **Progressive Web App (PWA) & Service Worker:**
   - Workbox-powered Service Worker implementation:
     - Cache-first strategy for static UI assets, fonts, icons, and compiled application bundles.
     - Network-first with IndexedDB fallback for dynamic API read queries.
   - Manifest configuration for standalone fullscreen desktop/tablet installation.

3. **Offline POS Transaction Execution:**
   - Seamless transparent transition between online and offline states detected via `navigator.onLine` and active WebSocket heartbeats.
   - Offline checkout flow:
     - Generate cryptographically secure UUIDv4 / ULID transaction identifiers locally.
     - Compute line items, taxes, discounts, and payments entirely within client-side Web Worker.
     - Save completed transaction directly into local `orders` table and enqueue sync payload in `syncQueue`.
     - Direct ESC/POS printing to locally connected USB or network thermal printers without cloud dependency.

4. **Resilient Synchronization & Idempotency Engine:**
   - Outbound queue worker processing queued transactions upon network restoration.
   - Strict idempotency key headers (`X-Idempotency-Key: {order_uuid}`) preventing duplicate charge or double order creation on network timeout retries.
   - Exponential backoff with jitter on transient network failures (500ms, 1s, 2s, 5s...).

5. **Conflict Detection & Resolution Engine:**
   - Multi-tier conflict resolution strategy:
     - **Financial Transactions (Orders/Payments):** Always append-only; offline orders are committed as valid historical events.
     - **Inventory Stock Deduction:** Optimistic local deduction with post-sync reconciliation; server calculates exact stock delta without blocking order persistence.
     - **Customer Master Data:** Last-Write-Wins (LWW) based on client timestamp vs server timestamp with conflict logging.
   - Interactive Conflict Resolution Dashboard in Admin Panel for exceptions requiring human managerial review.

6. **Offline Sync Status UI:**
   - Global status widget in POS header:
     - `ONLINE` (Green Cloud) | `OFFLINE - WORKING LOCALLY` (Yellow Cloud with pending queue count) | `SYNCING` (Animated Blue Cloud) | `SYNC_ERROR` (Red Cloud with retry prompt).

#### Deliverables
- Production-grade Dexie.js offline schema and data access repositories.
- Workbox Service Worker script integrated with Next.js 14 build pipeline.
- Resilient background synchronization worker with exponential backoff and idempotency verification.
- Visual sync telemetry widget and conflict management UI.

#### Success Criteria & Exit Gates
- [x] Cutting internet connection (disabling network in DevTools or pulling ethernet cable) allows cashier to perform 50 consecutive sales, calculate taxes, accept cash payments, and print thermal receipts without errors.
- [x] Reconnecting network automatically triggers sync worker, posting all 50 offline transactions to NestJS API within < 5 seconds without duplicate records.
- [x] Server-side idempotency verification returns HTTP 200 with original transaction response when identical UUID is intentionally retransmitted.
- [x] Local browser refresh while completely offline reloads POS terminal UI and restores active cart/session instantly.

---

### Phase 9: AI Business Advisor & Analytics
* **Duration:** 2 Weeks (Sprints 16–17)  
* **Target Velocity:** 60 Story Points  
* **Dependencies:** Phases 5, 6  
* **Goal:** Integrate Google Gemini AI to provide predictive demand forecasting, automated inventory reordering intelligence, expense anomaly detection, and natural language business intelligence queries within strict tenant privacy boundaries.

#### Detailed Engineering Tasks
1. **AI Provider Abstraction Layer & Privacy Isolation:**
   - Architect provider-agnostic AI module (`apps/api/src/modules/ai`) with primary adapter targeting Google Gemini 1.5 Pro / Flash models.
   - Strict Tenant Privacy Guardrails:
     - Zero multi-tenant cross-contamination: AI prompt contexts are strictly assembled from sanitized, tenant-scoped database aggregations.
     - PII Masking: Customer names, phone numbers, credit card references, and employee personal identifiers are stripped prior to LLM submission.
     - Read-Only Security Boundary: AI services are strictly isolated from direct write access to financial or inventory database tables; AI suggestions can only be enacted via explicit human confirmation.

2. **Predictive Sales & Demand Forecasting:**
   - Time-series data extraction: Daily sales volume aggregated by category, day of week, seasonal holidays, and weather patterns.
   - Gemini-assisted predictive analysis: Generates 7-day and 30-day forward-looking sales projections with confidence intervals.
   - Peak hour staffing recommendations based on historical transaction volumes.

3. **Intelligent Inventory & Purchase Reordering:**
   - Automated consumption velocity tracking (Run-rate = units sold per day).
   - Days of Inventory Remaining (DIR) calculation: `Current Stock / Daily Velocity`.
   - Automated Purchase Order drafting: AI evaluates supplier lead times, minimum order quantities (MOQ), and projected demand to generate pre-filled draft POs for manager approval.

4. **Financial & Expense Anomaly Detection:**
   - Background scanning worker evaluating journal entries and operational expenses:
     - Identifies unexpected utility bill surges (> 30% above 6-month rolling average).
     - Detects unusual cashier void patterns, excessive line-item discounts, or after-hours drawer opens.
     - Flags potential supplier invoice duplicate billings or unexpected price per unit increases.

5. **Natural Language Business Intelligence (NL-BI):**
   - Natural language query interface in Admin Dashboard:
     - Example: *"What were my top 3 most profitable desserts last month at the Downtown branch?"*
     - Example: *"Compare our beverage revenue between Friday lunch and Saturday dinner."*
   - Architecture:
     - Intent recognition & schema-aware SQL/Prisma query generator constrained within safe SELECT-only boundaries.
     - Output formatting into structured tables, interactive charts (Recharts), and concise executive text summaries.

6. **Executive Business Analytics Dashboards:**
   - Visual executive dashboard: Real-time Revenue, Gross Margin, Average Order Value (AOV), Table Turnover Rate, Top Products by Profit Contribution, Dead Stock Analysis.

#### Deliverables
- Enterprise AI Advisor Module integrating Google Gemini API with strict context sandboxing.
- Natural Language query cockpit with visual charting capabilities.
- Automated anomaly detection notification engine (In-app alerts and email digests).
- Predictive inventory reorder recommendation interface.

#### Success Criteria & Exit Gates
- [x] AI analysis prompts execute within < 2.5 seconds using Gemini 1.5 Flash streaming responses.
- [x] Security audit verifies that zero PII or cross-tenant data is ever included in LLM context windows.
- [x] Natural language queries generate correct read-only analytical aggregations matching verified database calculations.
- [x] Anomaly detection correctly triggers high-priority alerts on simulated anomalous transactions (e.g., $5,000 petty cash expense).

---

### Phase 10: SaaS Subscriptions, Super Admin & Integrations
* **Duration:** 2 Weeks (Sprints 18–19)  
* **Target Velocity:** 65 Story Points  
* **Dependencies:** Phases 2, 6  
* **Goal:** Build the SaaS commercial subscription engine, automated billing, Super Admin multi-tenant command center, regional payment gateway adapters, outward webhooks, and third-party integrations.

#### Detailed Engineering Tasks
1. **SaaS Subscription & Tiered Plan Engine:**
   - Tiered subscription plan definitions:
     - `STARTER`: 1 Branch, 2 POS Terminals, 500 Products, Basic Reports.
     - `PROFESSIONAL`: 3 Branches, 6 POS Terminals, Unlimited Products, Inventory & Recipe Deduction, Accounting Module.
     - `ENTERPRISE`: Unlimited Branches/Terminals, KDS/BDS, AI Advisor, Custom Roles, Dedicated Support, API Access.
   - Resource Quota Enforcement Middleware: Automatically evaluates tenant limits upon branch creation, user addition, or terminal registration, returning clear upgrade prompts when exceeded.
   - Automated recurring billing engine with proration calculations upon plan upgrade or downgrade.

2. **Regional & International Payment Gateway Integrations:**
   - Unified Payment Gateway interface (`PaymentGatewayService`):
     - **International:** Stripe Billing & Stripe Elements (Cards, Apple Pay, Google Pay).
     - **Regional (Bangladesh / South Asia):**
       - SSLCommerz hosted checkout and IPN (Instant Payment Notification) listener.
       - bKash Merchant Direct API (Tokenized checkout, create payment, execute payment, refund).
       - Nagad Payment Gateway integration with signature validation.
   - Webhook callback endpoints with cryptographic signature verification and idempotent processing.

3. **Super Admin Platform Command Center (`apps/web/app/(admin)/super`):**
   - Global platform overview: Total Tenants, Active Subscriptions, Monthly Recurring Revenue (MRR), Churn Rate, System Health.
   - Tenant Management Cockpit: Provision new tenant, suspend/reactivate accounts, modify subscription tiers, inspect tenant audit logs.
   - Secure Staff Impersonation: Allows authorized super admins to securely impersonate a tenant account for customer support troubleshooting with explicit audit trail logging.
   - Global feature flags management (toggling experimental features per tenant).

4. **Outbound Webhook & Developer API Subsystem:**
   - Tenant-configurable webhook endpoints with HMAC-SHA256 signature signing (`X-Nexora-Signature`).
   - Webhook events catalog: `order.completed`, `stock.low_threshold`, `customer.created`, `invoice.paid`.
   - Resilient retry dispatcher: Up to 5 retries with exponential backoff and failed event dead-letter logging.
   - RESTful Developer API with API Key authentication and granular scope permissions.

5. **HR, Basic Payroll & Loyalty Programs:**
   - Employee attendance tracking via POS clock-in / clock-out PIN.
   - Shift duration recording, hourly wage calculation, and monthly basic payroll worksheet generation.
   - Customer Loyalty Engine: Points accrual per dollar spent, tier status (Bronze, Silver, Gold), and direct point redemption at POS checkout.

#### Deliverables
- Complete SaaS Subscription Billing Engine with recurring billing and quota enforcement.
- Payment Gateway adapters for Stripe, SSLCommerz, bKash, and Nagad.
- Super Admin management dashboard with tenant impersonation and telemetry.
- Outbound Webhooks and Developer API subsystem with documentation.

#### Success Criteria & Exit Gates
- [x] Quota enforcement blocks a Starter tenant from creating a second branch with an HTTP 402 / UI Upgrade Modal.
- [x] bKash and SSLCommerz simulated payment workflows verify end-to-end subscription activation via automated IPN webhooks.
- [x] Super Admin impersonation generates explicit audit log entries and displays persistent warning banner during support sessions.
- [x] Webhook engine guarantees delivery verification with valid HMAC signatures.

---

### Phase 11: Security, Testing & Production Deployment
* **Duration:** 2 – 3 Weeks (Sprints 20–21)  
* **Target Velocity:** 70 Story Points  
* **Dependencies:** Phases 1–10 (Entire Platform)  
* **Goal:** Execute comprehensive security hardening, achieve target test coverage across the testing pyramid, configure Kubernetes production container orchestration, and establish automated zero-downtime deployment pipelines.

#### Detailed Engineering Tasks
1. **Enterprise Security Hardening & Penetration Audits:**
   - OWASP Top 10 mitigation verification:
     - SQL/Prisma injection prevention: Parameterized queries and strict Prisma validation.
     - Cross-Site Scripting (XSS): Strict Content Security Policy (CSP) headers, sanitize-html sanitization.
     - Cross-Site Request Forgery (CSRF): SameSite cookies and custom header validation.
     - Rate Limiting: Distributed Redis-backed Throttler limiting sensitive endpoints (Auth: 5 attempts/minute, Public API: 100 requests/minute).
   - Network security: Strict CORS whitelisting, HTTP Strict Transport Security (HSTS), Helmet middleware.
   - Automated secret scanning (TruffleHog / GitGuardian) in CI to prevent credential leakage.

2. **Automated Testing Suite (The Testing Pyramid):**
   - **Unit Testing (Vitest):** Target ≥ 80% code coverage across core packages (`packages/shared`, `packages/validators`, business logic calculations in `apps/api`).
   - **Integration Testing (Vitest + Testcontainers):**
     - Spin up isolated PostgreSQL and Redis Docker containers per test suite.
     - Verify complete financial double-entry ledger balance under concurrent load.
     - Rigorous Tenant Isolation Test Suite executing 500+ cross-tenant mutation attempts verifying 100% rejection.
   - **End-to-End Testing (Playwright):**
     - Automated headless browser tests simulating:
       - Cashier login ➔ Shift opening ➔ Adding items to cart ➔ Applying discount ➔ Split payment checkout ➔ Receipt generation.
       - Offline disconnect ➔ 10 offline orders ➔ Network reconnect ➔ Verified sync.
       - KDS order reception and bump interaction.
   - **Load & Stress Testing (k6):**
     - Simulate 1,000 concurrent active POS terminals submitting 200 orders/second; verify API p95 latency remains < 250ms with 0% error rate.

3. **Production Containerization & Kubernetes Manifests:**
   - Multi-stage minimal Dockerfiles for `apps/api` and `apps/web` utilizing Alpine/Debian-slim base images (final container size < 180MB).
   - Kubernetes (K8s) deployment architecture:
     - Deployment manifests with RollingUpdate zero-downtime deployment strategy.
     - Horizontal Pod Autoscaler (HPA) scaling API pods based on CPU/Memory thresholds (target 70%).
     - ConfigMaps and external Secrets management (HashiCorp Vault / AWS Secrets Manager).
     - Ingress Controller (NGINX / Cloudflare) with automated Let's Encrypt TLS certificate provisioning.

4. **Production Observability, Monitoring & Disaster Recovery:**
   - Error Tracking: Sentry integration across both backend API and frontend Next.js applications with release source-map linking.
   - Structured Logging: Pino JSON logging with correlation IDs (`X-Correlation-ID`) traced across micro-services and database calls.
   - Metrics & Telemetry: Prometheus `/metrics` exporter monitoring event loop lag, memory leaks, and active HTTP connections, visualized on Grafana dashboards.
   - Database Backup & Disaster Recovery:
     - Continuous Write-Ahead Logging (WAL) archiving with Point-in-Time Recovery (PITR) to S3-compatible cold storage.
     - Automated daily snapshots with tested 15-minute Recovery Time Objective (RTO) and 0-minute Recovery Point Objective (RPO).

#### Deliverables
- Complete automated test suite (Unit, Integration, E2E, Load).
- Production-hardened multi-stage Docker images and Kubernetes manifests.
- Sentry, Prometheus, and Grafana monitoring stacks configured.
- Production Runbooks: Disaster recovery, database migration rollback, and incident management procedures.

#### Success Criteria & Exit Gates
- [x] Vitest unit and integration test suites achieve ≥ 80% code coverage on core domain logic.
- [x] Playwright E2E suite passes 100% across Chromium, Firefox, and WebKit test targets.
- [x] Penetration audit reveals 0 Critical and 0 High severity vulnerabilities.
- [x] Zero-downtime rolling update tested in staging environment without dropping active WebSocket or HTTP connections.

---

## 3. Technology Decision Log (Architecture Decision Records)

The following Architecture Decision Records (ADRs) capture the key architectural choices made for NEXORA POS, including evaluated alternatives, rationale, and consequences.

```mermaid
graph LR
    subgraph Frontend["Frontend & Edge"]
        Next["Next.js 14 App Router"]
        Zustand["Zustand + Immer"]
        Dexie["Dexie.js (IndexedDB)"]
        Tailwind["Tailwind CSS + shadcn/ui"]
    end
    subgraph Backend["Backend & Data"]
        Nest["NestJS 10 (TypeScript)"]
        Prisma["Prisma ORM + PostgreSQL 16"]
        Redis["Redis 7 (BullMQ / Cache)"]
        Gemini["Google Gemini AI"]
    end
    subgraph Tooling["Monorepo & DevOps"]
        Pnpm["pnpm Workspaces"]
        Turbo["Turborepo 2.0"]
        Docker["Docker + Kubernetes"]
    end

    Next <--> Nest
    Nest <--> Prisma
    Nest <--> Redis
    Next <--> Dexie
    Nest <--> Gemini
```

### ADR-001: Backend Framework — NestJS over Express.js or Fastify Alone
* **Context:** Enterprise SaaS POS platforms require long-term maintainability, structured domain boundaries, strict dependency injection, and out-of-the-box TypeScript support across large engineering teams.
* **Decision:** Adopt **NestJS 10** with the underlying HTTP adapter.
* **Alternatives Considered:**
  - *Raw Express.js:* Insufficient architectural opinionation; frequently devolves into inconsistent directory structures, ad-hoc dependency management, and lack of standardized middleware pipelines.
  - *Fastify Alone:* Outstanding raw throughput, but lacks NestJS's mature ecosystem of modular dependency injection, decorators, built-in validation pipes, and Microservices/WebSocket abstractions.
* **Consequences:** Provides standardized modular architecture (Modules, Controllers, Services, Guards, Interceptors) across the engineering team. Enables seamless swapping between Express and Fastify adapters if raw micro-benchmarking warrants.

### ADR-002: Data Layer — Prisma ORM with PostgreSQL 16 over TypeORM or Raw SQL
* **Context:** Multi-tenant ERPs require high type-safety, maintainable relational data models across 50+ relational entities, clean migrations, and multi-tenant row-level security.
* **Decision:** Adopt **Prisma ORM** paired with **PostgreSQL 16**.
* **Alternatives Considered:**
  - *TypeORM:* Historically unstable maintenance cycles, unpredictable query-builder typing, and brittle migration tracking.
  - *Raw SQL / Kysely:* Exceptional performance and absolute query control, but significantly increases boilerplate for standard CRUD operations and requires maintaining hand-written type definitions across the monorepo.
* **Consequences:** Delivers end-to-end type safety from database schema directly into TypeScript types. Prisma Client Extensions allow seamless global injection of multi-tenant isolation (`tenant_id` scoping) across every database call. Complex financial reports can still leverage raw typed queries (`prisma.$queryRaw`) where optimal.

### ADR-003: Monorepo Orchestration — pnpm Workspaces with Turborepo over Turborepo Alone / Nx
* **Context:** The platform consists of multiple applications (`apps/api`, `apps/web`) and shared domain libraries (`packages/database`, `packages/shared`, `packages/validators`, `packages/ui`). We require rapid package installation, strict dependency isolation, and intelligent build caching.
* **Decision:** Adopt **pnpm Workspaces** combined with **Turborepo 2.0**.
* **Alternatives Considered:**
  - *npm / yarn workspaces:* Slower dependency resolution, excessive disk space consumption ("phantom dependencies"), and inadequate workspace symlinking.
  - *Nx:* Highly comprehensive and capable, but introduces heavy proprietary abstraction layers, complex configuration files, and higher onboarding friction compared to Turborepo's lightweight pipeline model.
* **Consequences:** pnpm's content-addressable storage saves gigabytes of developer disk space and completely prevents phantom dependency bugs. Turborepo provides blazing-fast remote caching and parallel execution of build and test tasks in CI pipelines.

### ADR-004: Client-Side Edge Storage — IndexedDB via Dexie.js over localStorage / WatermelonDB
* **Context:** The POS terminal must function offline for days if necessary, caching thousands of products, variants, customer records, and queued sales transactions locally.
* **Decision:** Adopt **Dexie.js** as an abstraction over **IndexedDB**.
* **Alternatives Considered:**
  - *localStorage / sessionStorage:* Limited to 5MB total storage, blocking synchronous execution on the main JavaScript thread, lack of indexing, and inability to store binary data or structured relational queries.
  - *WatermelonDB:* Highly optimized for React Native with SQLite, but introduces unnecessary complexity and compilation overhead for a web-standard PWA.
* **Consequences:** Enables asynchronous, non-blocking storage of 100MB+ datasets with indexed querying on SKU, barcode, and status. Dexie.js provides intuitive Promise-based APIs, live reactive queries (`useLiveQuery`), and built-in transaction support.

### ADR-005: Client State Management — Zustand with Immer over Redux Toolkit
* **Context:** POS cart mutations, touch keypad interactions, and UI drawers demand high-frequency state updates without noticeable re-rendering lag or verbose boilerplate.
* **Decision:** Adopt **Zustand** combined with **Immer** middleware.
* **Alternatives Considered:**
  - *Redux Toolkit (RTK):* Powerful but introduces excessive boilerplate (actions, reducers, dispatchers), heavier bundle weight, and cumbersome state inspection for transient UI interactions.
  - *React Context API:* Suffers from severe performance degradation during high-frequency cart typing/scanning, as any context change triggers re-renders across all consuming tree components.
* **Consequences:** Minimal boilerplate, microscopic bundle footprint (~1.2KB), selector-based selective rendering preventing unnecessary component updates, and clean mutable syntax (`state.cart.push(item)`) powered by Immer.

### ADR-006: Component Design System — Tailwind CSS with shadcn/ui over Material UI or Ant Design
* **Context:** POS terminals require custom high-contrast styling, specialized tactile button heights, dense touch-friendly data tables, and rapid brand customization per tenant.
* **Decision:** Adopt **Tailwind CSS** paired with **shadcn/ui** (Radix UI primitives).
* **Alternatives Considered:**
  - *Material UI (MUI) / Ant Design:* Monolithic bundle sizes, rigid opinionated styling that is challenging to customize, and heavy runtime CSS-in-JS performance penalties.
* **Consequences:** Zero runtime CSS-in-JS overhead; utilities compile to minimal static CSS. shadcn/ui provides copy-and-own accessibility-compliant components (built on Radix UI) that reside directly inside `packages/ui`, allowing total control over styling, DOM structure, and behavior.

### ADR-007: Identity & Tokens — Asymmetric RS256 JWT with Refresh Rotation over Symmetric HS256
* **Context:** Micro-services, background workers, and edge gateways must verify authentication tokens independently without exposing secret signing keys or constantly querying the central database.
* **Decision:** Adopt **RS256 (RSA Signature with SHA-256)** with token rotation.
* **Alternatives Considered:**
  - *HS256 (HMAC with SHA-256):* Uses a single shared symmetric secret. If any worker or microservice verifying tokens is compromised, attackers can forge arbitrary authentication tokens for any tenant.
* **Consequences:** The Auth service signs tokens using the private key, while all downstream services, gateways, and edge workers verify tokens using the public key. Compromising an edge worker cannot compromise signing authority.

### ADR-008: AI Architecture — Google Gemini API with Context Isolation over Direct Fine-Tuning
* **Context:** Small and medium enterprises require actionable predictive business intelligence without the prohibitive expense of training custom foundational LLMs.
* **Decision:** Integrate **Google Gemini 1.5 Pro / Flash** via structured context windows.
* **Alternatives Considered:**
  - *Fine-Tuning Open Source LLMs (e.g., Llama-3):* High ongoing GPU hosting costs, operational complexity, and significant risk of multi-tenant training data memorization/leakage.
* **Consequences:** Drastically lower operational costs, high context windows (up to 1M tokens) allowing rich transactional history ingestion, near-instant inference speeds with Gemini 1.5 Flash, and absolute guarantees that tenant data is never retained for global model training.

---

## 4. Technical Risk Register & Mitigation Strategies

| Risk ID | Category | Risk Description | Prob. | Impact | Mitigation Strategy | Contingency Plan |
|---|---|---|:---:|:---:|---|---|
| **RSK-01** | Data Integrity | **Offline Sync Race Conditions:** Concurrent modifications to product prices or inventory counts from multiple offline terminals cause data overwrite or ledger corruption. | Med | High | 1. Implement append-only stock movement ledger.<br>2. Utilize deterministic UUIDs and client vector clocks.<br>3. Non-financial master data uses Last-Write-Wins (LWW) with server conflict logging. | Quarantine conflicted rows into `sync_conflicts` table; alert branch manager via visual resolution UI. |
| **RSK-02** | Financial | **Double-Entry Journal Imbalance:** A software glitch or interrupted transaction commits an unbalanced journal entry (Debits != Credits). | Low | Critical | 1. Implement strict PostgreSQL database constraint verifying `SUM(debits) = SUM(credits)` on commit.<br>2. NestJS domain service wraps all postings in isolated atomic database transactions (`prisma.$transaction`). | Automatic transaction rollback; immediate high-priority Sentry alert and automated account locking until resolved. |
| **RSK-03** | Security | **Multi-Tenant Data Leakage:** A missing `tenant_id` filter in a custom query exposes sensitive sales or customer data from Tenant A to Tenant B. | Low | Critical | 1. Implement PostgreSQL Row-Level Security (RLS) policies at the database layer.<br>2. Enforce Prisma Client Extension injecting `tenant_id` into all queries.<br>3. Automated CI integration test fuzzing 500+ cross-tenant queries. | Immediate tenant session termination, security incident alert dispatch, automated audit trail snapshot. |
| **RSK-04** | Hardware | **Thermal Printer Driver & OS Incompatibility:** Wide variation in retail ESC/POS hardware (Epson, Star, Xprinter) causes misaligned printing, garbled characters, or failed cuts. | High | Med | 1. Implement standardized ESC/POS bytecode compiler adhering to base ESC/POS specs.<br>2. Support dual connectivity: WebUSB direct driverless printing and local network TCP raw socket.<br>3. Provide fallback to standard browser window print dialog and A4 PDF rendering. | Remote print testing diagnostic page in POS settings; user can adjust column width (32 vs 48 col) and character code page (PC437/PC850). |
| **RSK-05** | Performance | **High-Volume Inventory Lock Contention:** High-frequency checkouts on 20+ terminals in a supermarket cause database row lock contention on inventory stock counters. | Med | High | 1. Eliminate direct `UPDATE inventory SET stock = stock - 1` operations.<br>2. Use append-only immutable stock movement ledger rows with background asynchronous batch aggregation.<br>3. Cache real-time available stock in Redis with atomic `DECRBY` operations. | Fall back to eventual consistency reconciliation queue via Redis BullMQ during peak trading periods. |
| **RSK-06** | Real-time | **Kitchen Display Socket Dropping:** Unstable kitchen Wi-Fi causes KDS terminals to drop WebSockets, leading to missed customer food tickets. | High | High | 1. Implement aggressive WebSocket heartbeat / ping-pong monitoring (5s interval).<br>2. Automatic fallback to exponential reconnect with HTTP polling every 3s if socket drops.<br>3. KDS requests missing tickets via `last_ticket_id` replay cursor upon reconnection. | Loud audible disconnected siren sounds on KDS screen; persistent visual red offline banner alerting kitchen staff. |
| **RSK-07** | Performance | **IndexedDB Storage Eviction:** Mobile browsers (especially iOS Safari) evict IndexedDB storage under device storage pressure, deleting offline queued sales. | Med | Critical | 1. Request persistent storage permission via `navigator.storage.persist()`.<br>2. Monitor available quota with `navigator.storage.estimate()`.<br>3. Store redundant backup copy of un-synced queue in Web Storage / Cache API. | Prompt user immediately if storage persistence is denied; restrict offline queue size and mandate sync before clearing. |
| **RSK-08** | Regulatory | **Fiscal & Tax Compliance Inaccuracies:** Decimal rounding discrepancies between line-item tax calculation and order-total tax calculation trigger compliance penalties. | Med | High | 1. Prohibit floating-point mathematics; mandate integer-based cents or BigNumber / Dinero.js.<br>2. Support configurable rounding rules (Half-up, Bankers rounding, Round down) based on regional jurisdiction. | Unit test matrix testing 10,000 randomized fractional transactions against government tax sample benchmarks. |

---

## 5. Definition of Done (DoD)

A user story, task, or feature within NEXORA POS is officially classified as **Done** and eligible for production release only when it completely satisfies the following multi-tiered quality gates:

### 5.1 Architecture & Code Quality
- [ ] Code strictly follows established monorepo conventions and passes `pnpm lint` and `pnpm format` with zero ESLint and Prettier warnings.
- [ ] TypeScript compilation (`pnpm typecheck`) passes with zero `any` types (unless explicitly approved with documented rationale).
- [ ] No circular dependencies detected between monorepo workspace packages.
- [ ] Database schema changes include both forward migration and verified rollback scripts.
- [ ] Database queries are verified against query execution plans (`EXPLAIN ANALYZE`) to guarantee proper indexing and prevent N+1 query problems.
- [ ] Multi-tenant isolation is explicitly verified; queries include automated or enforced `tenant_id` scoping.

### 5.2 Testing & Quality Assurance
- [ ] Unit tests authored with Vitest achieving ≥ 80% code coverage on newly created domain logic, calculation services, and validators.
- [ ] Integration tests verify database interactions and API endpoints using real containerized PostgreSQL/Redis instances.
- [ ] End-to-End (E2E) Playwright tests authored for all critical user checkout and financial paths.
- [ ] All automated tests pass cleanly in the GitHub Actions CI pipeline prior to PR merge approval.
- [ ] Feature verified manually on touch tablet, desktop browser, and mobile viewport.

### 5.3 Security & Compliance
- [ ] Endpoint protected by appropriate NestJS Auth Guards (`JwtAuthGuard`, `RolesGuard`, `PermissionsGuard`).
- [ ] User input thoroughly sanitized and validated using universal Zod schemas.
- [ ] Sensitive customer or financial data is masked in logs; zero PII printed to console or Winston log streams.
- [ ] Financial operations maintain strict double-entry balance and record immutable audit trail entries (`AuditLogs`).
- [ ] Rate-limiting decorators applied to all sensitive, public-facing, or compute-heavy endpoints.

### 5.4 UX, Ergonomics & Accessibility
- [ ] POS UI interactions achieve sustained 60 FPS transitions without input lag or dropped keystrokes.
- [ ] Touch targets adhere to minimum physical dimensions (≥ 48px x 48px) for accurate tactile cashier operation.
- [ ] Complete keyboard navigation supported for POS terminal operations with visible focus states.
- [ ] Component supports dark mode, light mode, and high-contrast POS theme.
- [ ] Error messages are intuitive, actionable, and user-friendly (no raw server stack traces exposed to end users).

### 5.5 Documentation & Observability
- [ ] Swagger / OpenAPI documentation auto-generated and verified for all newly exposed REST endpoints.
- [ ] Architecture Decision Records (ADRs) authored for any significant deviation from baseline platform patterns.
- [ ] Structured logging instrumentation added using correlation IDs for distributed tracing.
- [ ] Sentry error capture verified for uncaught exceptions.

---

## 6. Commercial Release Strategy & Rollout Plan

NEXORA POS follows a progressive, risk-mitigated commercial rollout strategy designed to ensure absolute operational stability, data integrity, and customer trust prior to broad global market availability.

```mermaid
timeline
    title NEXORA POS Commercial Deployment Timeline
    Phase Alpha (Weeks 18-20) : Internal Lab Testing : 100k Synthetic Transactions : Hardware Interop Lab
    Phase Beta (Weeks 21-24) : 10 Pilot Merchants : Shadow Running : 1-to-1 Reconciliation
    General Availability (Weeks 25-28) : Public SaaS Launch : Self-Service Onboarding : Starter & Pro Tiers
    Enterprise Tier (Post-GA) : Multi-Cluster Deployments : Custom Integrations : 99.95% SLA Guarantee
```

### 6.1 Phase Alpha: Internal Dogfooding & Lab Hardware Validation (Weeks 18 – 20)
* **Target Audience:** Internal engineering team, QA analysts, and domain product specialists.
* **Environment:** Staging Cluster running on isolated Kubernetes namespace with production-equivalent topology.
* **Scope & Objectives:**
  - Execute end-to-end simulated trading days across all four industry modes (Restaurant, Retail, Supermarket, Service).
  - Subject system to **Stress & Endurance Testing**: inject 100,000 synthetic orders per day, simulate network drops, force power cuts on test terminals, and execute bulk inventory reconciliations.
  - **Hardware Interoperability Lab:** Certify thermal printers (Epson TM-T88VI, Star TSP143, Xprinter XP-N160I), electronic weighing scales (Toledo, CAS), barcode scanners (Honeywell, Datalogic, Zebra), and USB cash drawers.
* **Exit Gate:** 0 High/Critical defects, 100% data recovery on simulated offline recovery tests, and 72 hours of continuous automated load testing with zero service restarts.

### 6.2 Phase Beta: Closed Pilot with Live Anchor Merchants (Weeks 21 – 24)
* **Target Audience:** 10 Selected Pilot Tenants across target business verticals:
  - 3 Quick-Service Cafes / Bakeries (High peak-hour transaction velocity).
  - 2 Full-Service Dine-In Restaurants (Complex table layouts, split bills, multi-course KDS).
  - 3 Specialty Retail / Fashion Boutiques (Matrix SKUs, barcode printing, customer returns).
  - 2 High-Volume Grocery / Supermarkets (Fast scanning, scale integration, large SKU counts).
* **Environment:** Production Multi-Tenant Cloud with isolated dedicated tenant databases.
* **Operational Protocol:**
  - **Shadow Running:** During the initial 7 days, pilot merchants run NEXORA POS in parallel with their existing legacy POS system to perform daily penny-for-penny reconciliation of sales, cash drawers, and tax totals.
  - Dedicated on-call engineer assigned to each pilot merchant.
  - Daily feedback triage and rapid 24-hour patch release cycles.
* **Exit Gate:** 14 consecutive days of live trading across all 10 pilot merchants with zero transaction losses, zero accounting discrepancies, and written manager sign-offs.

### 6.3 Phase GA: General Commercial Availability (Weeks 25 – 28)
* **Target Audience:** Public Market Launch (SMEs and mid-market enterprises).
* **Scope & Capabilities:**
  - Self-service automated tenant signup and onboarding wizard.
  - Automated subscription billing via Stripe, SSLCommerz, and bKash.
  - Launch of official knowledge base, video tutorials, and interactive guided tours.
  - 24/7 Tier-1 customer support via live chat and ticketing.
  - Launch of public developer documentation and outbound webhook ecosystem.
* **Commercial Tiers:**
  - **Starter Tier:** $29/month (Single branch, 2 terminals, essential POS & inventory).
  - **Professional Tier:** $79/month (3 branches, 6 terminals, recipes, accounting, KDS).
  - **Scale Tier:** $149/month (Unlimited branches, advanced inventory, multi-warehouse, full analytics).

### 6.4 Enterprise Tier & Expansion (Post-GA)
* **Target Audience:** Large multi-location chains, franchise networks, and enterprise retailers (50+ locations).
* **Enterprise Features:**
  - Dedicated database clusters or isolated private cloud deployments (AWS, Azure, GCP).
  - Custom ERP connectors (SAP, Oracle NetSuite, Microsoft Dynamics 365).
  - Custom hardware integration protocols and custom fiscal printer driver certifications.
  - Financially backed **99.95% Uptime Service Level Agreement (SLA)**.
  - 24/7 dedicated Technical Account Manager (TAM) and 15-minute emergency response SLAs.
  - Custom single sign-on (SSO) via SAML 2.0 / Okta / Azure AD.

---

## 7. Roadmap Governance & Tracking Cadence

To maintain engineering velocity and absolute adherence to quality gates throughout the 28-week development cycle, the engineering organization adheres to the following operational rhythm:

1. **Sprint Cadence:** 2-week agile sprints beginning every second Monday.
2. **Daily Standups (15 Minutes):** Focused strictly on blockers, dependency handoffs, and immediate sprint goal progress.
3. **Sprint Reviews & Demos:** Bi-weekly live demonstration of working software to product stakeholders; features are demonstrated strictly in running environments matching the Definition of Done.
4. **Architectural Review Board (ARB):** Weekly review of proposed database schema modifications, external library additions, or changes impacting the Architecture Decision Records.
5. **Continuous Backlog Grooming:** Bi-weekly refinement ensuring that upcoming sprint stories possess fully defined acceptance criteria, UI mockups, and API contract specifications.

---
*Document approved by NEXORA POS Core Architecture & Engineering Team.*  
*Maintained under active version control. Last updated: 2026-11.*
