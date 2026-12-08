# NEXORA POS — Database Schema Architecture & Specification

> **Platform:** NEXORA POS Universal Multi-Tenant SaaS & Business Management System  
> **Database Engine:** PostgreSQL 16+ with extensions (`pgcrypto`, `uuid-ossp`, `pg_trgm`, `btree_gist`)  
> **ORM & Data Layer:** Prisma ORM 5.x / 6.x with Prisma Client Extensions  
> **Architecture:** Multi-Tenant Shared Database with Row-Level Security (RLS) and Composite Isolation  
> **Document Version:** 1.0.0 (Production Master Specification)

---

## Table of Contents

1. [Architectural Overview & Core Design Principles](#1-architectural-overview--core-design-principles)
2. [Prisma & PostgreSQL Type Standards](#2-prisma--postgresql-type-standards)
3. [Global Enums & Custom Types](#3-global-enums--custom-types)
4. [Entity Group 1: SaaS & Platform](#entity-group-1-saas--platform)
5. [Entity Group 2: Users & Authentication](#entity-group-2-users--authentication)
6. [Entity Group 3: Business Structure & Branches](#entity-group-3-business-structure--branches)
7. [Entity Group 4: Products & Catalog](#entity-group-4-products--catalog)
8. [Entity Group 5: Recipes & Food Production](#entity-group-5-recipes--food-production)
9. [Entity Group 6: Inventory & Multi-Warehouse Management](#entity-group-6-inventory--multi-warehouse-management)
10. [Entity Group 7: Suppliers & Purchasing](#entity-group-7-suppliers--purchasing)
11. [Entity Group 8: Customers & CRM](#entity-group-8-customers--crm)
12. [Entity Group 9: Tables & Dining Management](#entity-group-9-tables--dining-management)
13. [Entity Group 10: Orders & POS Transactions](#entity-group-10-orders--pos-transactions)
14. [Entity Group 11: Payments & Financial Settlements](#entity-group-11-payments--financial-settlements)
15. [Entity Group 12: Receipts & Fiscal Invoices](#entity-group-12-receipts--fiscal-invoices)
16. [Entity Group 13: Employees & HR Management](#entity-group-13-employees--hr-management)
17. [Entity Group 14: Operating Expenses & Petty Cash](#entity-group-14-operating-expenses--petty-cash)
18. [Entity Group 15: Double-Entry Accounting Engine](#entity-group-15-double-entry-accounting-engine)
19. [Entity Group 16: Offline Edge Sync & Conflict Resolution](#entity-group-16-offline-edge-sync--conflict-resolution)
20. [Entity Group 17: Notifications & AI Intelligence](#entity-group-17-notifications--ai-intelligence)
21. [Row-Level Security (RLS) Policy Patterns](#row-level-security-rls-policy-patterns)
22. [Zero-Downtime Migration Strategy](#zero-downtime-migration-strategy)
23. [Seed Data Structure & System Bootstrap](#seed-data-structure--system-bootstrap)
24. [High-Throughput Performance & Partitioning Considerations](#high-throughput-performance--partitioning-considerations)

---

## 1. Architectural Overview & Core Design Principles

NEXORA POS is an enterprise-grade, multi-tenant Point-of-Sale (POS) and Enterprise Resource Planning (ERP) platform designed for omnichannel retail, quick-service and fine-dining restaurants, pharmacies, and service businesses. The persistence architecture is anchored on PostgreSQL 16+ and Prisma ORM, engineered around seven non-negotiable architectural mandates:

### 1.1 Universal UUID Primary Keys
All primary keys use UUIDs (`UUIDv7` or `UUIDv4`). Primary keys are generated either at the application layer or via PostgreSQL default expressions (`gen_random_uuid()`).
- **Offline Resilience:** Distributed POS terminals and mobile handhelds can mint globally unique IDs while offline without coordinating with the central database or risking key collisions upon sync.
- **Security:** Non-sequential IDs prevent enumeration attacks against client APIs and public-facing order URLs.

### 1.2 Strict Financial Precision (No Floating-Point Storage)
Floating-point data types (`FLOAT`, `DOUBLE PRECISION`, `REAL`) are strictly banned from all transactional, monetary, tax, and inventory count columns.
- **Monetary Values:** `Decimal(18, 4)` (PostgreSQL `NUMERIC(18, 4)`) provides 14 integer digits and 4 fractional decimal digits to handle micro-currency units, fractional currency rates, and multi-currency conversions without penny-rounding errors.
- **Quantities & Physical Measurements:** `Decimal(12, 4)` (PostgreSQL `NUMERIC(12, 4)`) to support fractional weights, volumes, and ingredient dosages (e.g., 0.0125 kg).
- **Percentages & Multipliers:** `Decimal(5, 4)` or `Decimal(5, 2)` (e.g., 0.1500 for 15% VAT).

### 1.3 Soft Deletion with Partial Index Optimization
Entities with operational relevance (products, categories, users, branches, accounts) support soft deletion via:
```sql
deleted_at TIMESTAMPTZ NULL,
deleted_by UUID REFERENCES users(id) NULL
```
- Active records carry `deleted_at IS NULL`.
- Unique constraints are enforced using **partial unique indexes** (e.g., `CREATE UNIQUE INDEX idx_products_tenant_sku_active ON products(tenant_id, sku) WHERE deleted_at IS NULL;`) allowing historical or soft-deleted records to retain SKUs while preventing duplicates among active catalog entries.

### 1.4 Double-Entry Immutable Accounting
The financial core is strictly append-only.
- Journal entries and general ledger lines marked as `POSTED` cannot be mutated or deleted.
- Cancellations, chargebacks, and adjustments are accomplished exclusively by generating a reversing counter-entry (`status = REVERSED`) linking back to the originating entry via `reference_id`.
- Foreign key delete cascade actions on posted financial tables are set to `ON DELETE RESTRICT`.

### 1.5 Composite Tenant-Aware Isolation & Foreign Keys
Data bleeding between SaaS tenants is prevented at the schema, database, and application levels:
- Every tenant-scoped entity carries a `tenant_id UUID NOT NULL` column.
- Composite foreign keys enforce intra-tenant integrity (e.g., table foreign keys reference `(id, tenant_id)` on the parent table rather than just `id`). This guarantees that an order line item in Tenant A cannot mistakenly reference a product variant belonging to Tenant B.

### 1.6 Universal Audit Trails
Every operational table maintains continuous auditability:
- `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`
- `created_by UUID NULL REFERENCES users(id) ON DELETE SET NULL`
- `updated_by UUID NULL REFERENCES users(id) ON DELETE SET NULL`
- `version INT NOT NULL DEFAULT 1` (Optimistic Concurrency Control counter)

### 1.7 Defense-in-Depth Row-Level Security (RLS)
PostgreSQL native Row-Level Security (RLS) is enabled on all tenant-owned tables. Even if an application bug omits a `WHERE tenant_id = ?` clause or an SQL injection vulnerability occurs, the database engine guarantees that tenant isolation cannot be breached.

---

## 2. Prisma & PostgreSQL Type Standards

| Standard | PostgreSQL Native Type | Prisma Schema Type | Justification / Usage |
| :--- | :--- | :--- | :--- |
| **Primary Key** | `UUID` | `String @id @default(uuid()) @db.Uuid` | Distributed, collision-free, offline minting. |
| **Tenant Reference** | `UUID` | `String @db.Uuid` | Tenant isolation key present on every tenant record. |
| **Financial Amounts** | `NUMERIC(18, 4)` | `Decimal @db.Decimal(18, 4)` | Currency precision, unit prices, taxes, total margins. |
| **Inventory Quantities**| `NUMERIC(12, 4)` | `Decimal @db.Decimal(12, 4)` | Bulk units, fractional weights, recipes, stock levels. |
| **Percentages / Rates**| `NUMERIC(7, 4)` | `Decimal @db.Decimal(7, 4)` | Tax rates, loyalty multipliers, discount percentages. |
| **Short String / Slugs**| `VARCHAR(100)` | `String @db.VarChar(100)` | Usernames, slugs, codes, SKUs, identifiers. |
| **Medium Text** | `VARCHAR(255)` | `String @db.VarChar(255)` | Titles, product names, email addresses. |
| **Long Text / Notes** | `TEXT` | `String @db.Text` | Descriptions, raw receipts, terms, audit notes. |
| **Timestamps** | `TIMESTAMPTZ` | `DateTime @db.Timestamptz(6)` | All temporal data stored in UTC with timezone offset. |
| **Booleans** | `BOOLEAN` | `Boolean @default(false)` | Active flags, system locks, default toggles. |
| **JSON Metadata** | `JSONB` | `Json @db.JsonB` | Unstructured settings, dynamic attributes, payloads. |

---

## 3. Global Enums & Custom Types

```prisma
enum TenantStatus {
  TRIAL
  ACTIVE
  PAST_DUE
  SUSPENDED
  CANCELLED
}

enum SubscriptionStatus {
  TRIALING
  ACTIVE
  PAST_DUE
  CANCELED
  EXPIRED
}

enum BillingCycle {
  MONTHLY
  QUARTERLY
  ANNUAL
}

enum UserStatus {
  PENDING_ACTIVATION
  ACTIVE
  SUSPENDED
  DEACTIVATED
}

enum BranchType {
  HEADQUARTERS
  STANDALONE_RETAIL
  RESTAURANT_DINE_IN
  QSR_EXPRESS
  DARK_KITCHEN
  WAREHOUSE_DISTRIBUTION
  POPUP_KIOSK
}

enum DeviceType {
  POS_REGISTER
  KDS_SCREEN
  WAITER_HANDHELD
  CUSTOMER_KIOSK
  BARCODE_SCANNER_TERMINAL
  CUSTOMER_FACING_DISPLAY
}

enum DeviceStatus {
  UNPAIRED
  ONLINE
  OFFLINE
  DECOMMISSIONED
}

enum IndustryMode {
  RETAIL
  RESTAURANT_FNB
  PHARMACY
  SERVICE_APPOINTMENT
  HYBRID
}

enum ProductType {
  SIMPLE
  VARIANT
  COMPOSITE
  SERVICE
  DIGITAL
}

enum ProductionOrderStatus {
  PLANNED
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

enum WarehouseType {
  MAIN_DISTRIBUTION
  BRANCH_STOREFRONT
  KITCHEN_PANTRY
  COLD_STORAGE
  TRANSIT_BUFFER
}

enum StockMovementType {
  IN_PURCHASE
  IN_PRODUCTION
  IN_TRANSFER
  OUT_SALE
  OUT_WASTAGE
  OUT_PRODUCTION
  OUT_TRANSFER
  ADJUSTMENT
  RETURN_CUSTOMER
  RETURN_SUPPLIER
}

enum PurchaseOrderStatus {
  DRAFT
  ISSUED
  PARTIALLY_RECEIVED
  FULLY_RECEIVED
  CANCELLED
  CLOSED
}

enum SupplierPaymentMethod {
  BANK_TRANSFER
  CHECK
  CASH
  LETTER_OF_CREDIT
  CORPORATE_CARD
}

enum LoyaltyTxType {
  EARN_PURCHASE
  EARN_BONUS
  REDEEM_PURCHASE
  EXPIRE
  ADJUSTMENT_MANUAL
}

enum DiningTableStatus {
  AVAILABLE
  RESERVED
  OCCUPIED
  BILL_PRINTED
  CLEANING
  OUT_OF_SERVICE
}

enum ReservationStatus {
  CONFIRMED
  SEATED
  COMPLETED
  NO_SHOW
  CANCELLED
}

enum OrderType {
  DINE_IN
  TAKEAWAY
  DELIVERY_DIRECT
  DELIVERY_THIRD_PARTY
  DRIVE_THRU
  ONLINE_ORDER
  CURBSIDE
}

enum OrderStatus {
  DRAFT
  HELD
  KITCHEN_PENDING
  IN_PREPARATION
  READY_FOR_PICKUP
  SERVED
  COMPLETED
  CANCELLED
  VOIDED
}

enum OrderItemStatus {
  PENDING
  SENT_TO_KITCHEN
  PREPARING
  SERVED
  REJECTED
  VOIDED
}

enum CashSessionStatus {
  OPEN
  SUSPENDED
  CLOSED
  AUDITED
}

enum PaymentType {
  CASH
  CREDIT_CARD
  DEBIT_CARD
  MOBILE_BANKING
  STORE_CREDIT
  LOYALTY_POINTS
  GIFT_CARD
  SPLIT
}

enum PaymentStatus {
  PENDING
  AUTHORIZED
  PROCESSING
  COMPLETED
  FAILED
  REFUNDED
  PARTIALLY_REFUNDED
  VOIDED
}

enum ReceiptType {
  THERMAL_58MM
  THERMAL_80MM
  A4_INVOICE
  DIGITAL_PDF
  E_RECEIPT_SMS
}

enum SalaryType {
  MONTHLY
  HOURLY
  DAILY
  COMMISSION_ONLY
}

enum AttendanceType {
  REGULAR
  OVERTIME
  WEEKEND
  HOLIDAY
}

enum LeaveStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}

enum AccountClassification {
  ASSET
  LIABILITY
  EQUITY
  REVENUE
  EXPENSE
  COGS
}

enum NormalBalance {
  DEBIT
  CREDIT
}

enum AccountingPeriodStatus {
  OPEN
  CLOSED
  LOCKED
}

enum JournalEntryStatus {
  DRAFT
  POSTED
  REVERSED
}

enum SyncEventStatus {
  PENDING
  PROCESSING
  SYNCED
  FAILED
  CONFLICT
}
```

---

## Entity Group 1: SaaS & Platform

Multi-tenant management, subscription lifecycles, global configuration, and resource metering.

```
+---------------+        1:N        +-------------------+
|     Plans     |-------------------|   Subscriptions   |
+---------------+                   +-------------------+
        |                                     |
        | 1:N (Default)                       | N:1
        v                                     v
+---------------+        1:N        +-------------------+
|    Tenants    |-------------------|   SystemSettings  | (Global/Tenant)
+---------------+                   +-------------------+
```

### 1.1 `tenants`
The top-level root organization partition. All SaaS tenant data cascades from this record.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Registered enterprise legal / business name. |
| `slug` | `VARCHAR(60)` | `UNIQUE NOT NULL` | URL subdomain and tenant tenant-key (e.g., `acme-retail`). |
| `plan_id` | `UUID` | `NOT NULL` | Reference to active SaaS tier `plans(id)`. |
| `status` | `TenantStatus` | `NOT NULL @default(TRIAL)` | Current SaaS operational lifecycle status. |
| `custom_domain`| `VARCHAR(255)` | `UNIQUE NULL` | Verified custom domain (e.g., `pos.acmestore.com`). |
| `currency` | `VARCHAR(3)` | `NOT NULL @default("USD")` | ISO 4217 primary operational currency. |
| `timezone` | `VARCHAR(50)` | `NOT NULL @default("UTC")`| IANA Time Zone identifier (e.g., `America/New_York`). |
| `settings` | `JSONB` | `NOT NULL @default("{}")` | Localization, fiscal printer rules, global POS options. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of account creation. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Record last updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (slug)`
  - `CREATE INDEX idx_tenants_status ON tenants(status) WHERE deleted_at IS NULL;`
  - `CREATE INDEX idx_tenants_plan ON tenants(plan_id);`
- **Constraints:**
  - `CHECK (char_length(slug) >= 3 AND slug ~ '^[a-z0-9-]+$')`

---

### 1.2 `plans`
SaaS product tiers governing platform capabilities, branch limits, and features.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `name` | `VARCHAR(100)` | `NOT NULL UNIQUE` | Plan display title (e.g., "Professional", "Enterprise"). |
| `code` | `VARCHAR(50)` | `NOT NULL UNIQUE` | Programmatic reference (e.g., `PLAN_PRO_2026`). |
| `features` | `JSONB` | `NOT NULL @default("{}")` | Feature flags: `{ "ai_insights": true, "kds": true }`. |
| `monthly_price`| `NUMERIC(18, 4)`| `NOT NULL` | Base recurring fee per month. |
| `annual_price` | `NUMERIC(18, 4)`| `NOT NULL` | Discounted upfront annual subscription price. |
| `max_branches` | `INT` | `NOT NULL @default(1)` | Maximum permitted physical branches (-1 for unlimited). |
| `max_users` | `INT` | `NOT NULL @default(5)` | Maximum permitted staff accounts (-1 for unlimited). |
| `max_devices` | `INT` | `NOT NULL @default(2)` | Active hardware POS terminals permitted. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Whether plan is currently available for purchase. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of creation. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of update. |

- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (code)`
  - `INDEX idx_plans_active (is_active)`
- **Constraints:**
  - `CHECK (monthly_price >= 0 AND annual_price >= 0)`
  - `CHECK (max_branches >= -1 AND max_users >= -1 AND max_devices >= -1)`

---

### 1.3 `subscriptions`
Billing contracts binding a tenant to a commercial plan.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Target tenant identifier. |
| `plan_id` | `UUID` | `NOT NULL` | Subscribed plan identifier. |
| `status` | `SubscriptionStatus` | `NOT NULL @default(TRIALING)` | Current status. |
| `billing_cycle`| `BillingCycle` | `NOT NULL @default(MONTHLY)` | Invoicing frequency. |
| `start_date` | `TIMESTAMPTZ` | `NOT NULL` | Current coverage window start. |
| `end_date` | `TIMESTAMPTZ` | `NOT NULL` | Expiration / renewal target timestamp. |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Billed amount for current cycle. |
| `gateway_customer_id` | `VARCHAR(100)` | `NULL` | External Stripe/Adyen customer ID. |
| `gateway_sub_id` | `VARCHAR(100)` | `NULL` | External Stripe/Adyen subscription ID. |
| `auto_renew` | `BOOLEAN` | `NOT NULL @default(true)`| Auto-rebill toggle. |
| `cancelled_at` | `TIMESTAMPTZ` | `NULL` | Cancellation initiation timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Last updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_subscriptions_tenant_status (tenant_id, status)`
  - `INDEX idx_subscriptions_end_date (end_date)`
- **Constraints:**
  - `CHECK (end_date >= start_date)`
  - `CHECK (amount >= 0)`

---

### 1.4 `system_settings`
Global system-wide configuration keys alongside tenant-override key-value parameters.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NULL` | `NULL` indicates system-level global default. |
| `key` | `VARCHAR(100)` | `NOT NULL` | Parameter identifier (e.g., `TAX_ROUNDING_STRATEGY`). |
| `value` | `JSONB` | `NOT NULL` | Configuration value object. |
| `description` | `TEXT` | `NULL` | Engineering notes and usage instructions. |
| `is_readonly` | `BOOLEAN` | `NOT NULL @default(false)`| Prevents admin override if true. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_system_settings_unique_key ON system_settings(COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), key);`

---

## Entity Group 2: Users & Authentication

Role-Based Access Control (RBAC) with branch-level scoping, token rotation, and immutable audit logging.

```
       +---------------+             +-----------------+
       |  Permissions  |             |      Users      |
       +---------------+             +-----------------+
              |                               |
              | N:M                           | 1:N
              v                               v
       +-----------------+           +-----------------+
       | RolePermissions |           |  UserRoles      | (branch-specific)
       +-----------------+           +-----------------+
              ^                               ^
              | N:M                           |
       +---------------+                      |
       |     Roles     |----------------------+
       +---------------+
```

### 2.1 `users`
Identity principals authenticating against the NEXORA platform.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Home tenant context. |
| `email` | `VARCHAR(255)` | `NOT NULL` | Primary login email address. |
| `password_hash`| `VARCHAR(255)` | `NOT NULL` | Argon2id / bcrypt salted password hash. |
| `pin_hash` | `VARCHAR(255)` | `NULL` | Fast POS quick-switch 4-to-6 digit hashed PIN. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Full legal or operational staff name. |
| `phone` | `VARCHAR(30)` | `NULL` | E.164 formatted international telephone. |
| `status` | `UserStatus` | `NOT NULL @default(ACTIVE)` | Account status. |
| `is_super_admin`|`BOOLEAN` | `NOT NULL @default(false)`| Platform level super-administrator flag. |
| `avatar_url` | `VARCHAR(500)` | `NULL` | CDN URL for profile avatar image. |
| `last_login_at`| `TIMESTAMPTZ` | `NULL` | Most recent successful authentication. |
| `failed_attempts`|`INT` | `NOT NULL @default(0)` | Sequential failed login attempts (lockout trigger).|
| `locked_until` | `TIMESTAMPTZ` | `NULL` | Account lockout expiration timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Account creation timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Profile last update timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_users_tenant_email_active ON users(tenant_id, LOWER(email)) WHERE deleted_at IS NULL;`
  - `INDEX idx_users_tenant_status (tenant_id, status)`

---

### 2.2 `roles`
Permission grouping definitions within a tenant.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Tenant ownership ID. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Role label (e.g., "Cashier", "Shift Manager"). |
| `description` | `TEXT` | `NULL` | Role purpose and scope summary. |
| `is_system` | `BOOLEAN` | `NOT NULL @default(false)`| System-default role (cannot be modified/deleted).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`

---

### 2.3 `permissions`
Granular operation authorization primitives defined system-wide.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `resource` | `VARCHAR(60)` | `NOT NULL` | Target entity (e.g., `ORDER`, `INVENTORY`, `REPORT`). |
| `action` | `VARCHAR(40)` | `NOT NULL` | Action verb (`CREATE`, `READ`, `UPDATE`, `VOID`, `DISCOUNT`).|
| `description` | `TEXT` | `NOT NULL` | Human-readable explanation for permission matrix. |

- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (resource, action)`

---

### 2.4 `role_permissions`
Cross-table mapping roles to assigned granular permissions.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `role_id` | `UUID` | `NOT NULL` | Reference to `roles(id)`. |
| `permission_id`| `UUID` | `NOT NULL` | Reference to `permissions(id)`. |

- **Foreign Keys:**
  - `FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE`
  - `FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (role_id, permission_id)`
  - `INDEX idx_role_permissions_perm (permission_id)`

---

### 2.5 `user_roles`
Tenant staff assignment of roles, scoped either globally or restricted to specific branches.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `user_id` | `UUID` | `NOT NULL` | Assigned user. |
| `role_id` | `UUID` | `NOT NULL` | Assigned role. |
| `branch_id` | `UUID` | `NULL` | If `NULL`, role applies to all tenant branches. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Assignment timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
  - `FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_user_roles_unique ON user_roles(user_id, role_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid));`

---

### 2.6 `refresh_tokens`
Long-lived cryptographic session tokens supporting rotating authorization token exchange.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `user_id` | `UUID` | `NOT NULL` | Token holder reference. |
| `device_id` | `UUID` | `NULL` | POS terminal binding hardware reference. |
| `token_hash` | `VARCHAR(255)` | `NOT NULL UNIQUE` | SHA-256 hashed refresh token string. |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Absolute token revocation deadline. |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Explicit logout or rotation revocation timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of generation. |
| `ip_address` | `VARCHAR(45)` | `NULL` | IPv4 or IPv6 client origin. |
| `user_agent` | `TEXT` | `NULL` | Client browser / POS native shell header. |

- **Foreign Keys:**
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
  - `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_refresh_tokens_user (user_id)`
  - `INDEX idx_refresh_tokens_expires (expires_at) WHERE revoked_at IS NULL;`

---

### 2.7 `audit_logs`
Immutable compliance and forensic change-tracking log for every sensitive operation.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `user_id` | `UUID` | `NULL` | Actor user ID (`NULL` indicates system daemon). |
| `branch_id` | `UUID` | `NULL` | Branch context where operation occurred. |
| `action` | `VARCHAR(50)` | `NOT NULL` | Executed operation (e.g., `PRICE_OVERRIDE`, `VOID_ORDER`).|
| `resource` | `VARCHAR(50)` | `NOT NULL` | Target table or domain model (e.g., `orders`, `products`). |
| `resource_id`| `VARCHAR(100)` | `NOT NULL` | ID of the mutated record. |
| `old_value` | `JSONB` | `NULL` | Complete snapshot before state change. |
| `new_value` | `JSONB` | `NULL` | Complete snapshot after state change. |
| `ip` | `VARCHAR(45)` | `NULL` | Client IP address. |
| `user_agent` | `TEXT` | `NULL` | Client client software string. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Event occurrence timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_audit_logs_tenant_created (tenant_id, created_at DESC)`
  - `INDEX idx_audit_logs_resource (tenant_id, resource, resource_id)`

---

## Entity Group 3: Business Structure & Branches

Storefronts, cloud kitchens, hardware peripherals, and store-specific operational policies.

### 3.1 `branches`
Physical or virtual outlets operated by a tenant.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Branch name (e.g., "Downtown Bistro #04"). |
| `code` | `VARCHAR(50)` | `NOT NULL` | Store internal code (e.g., `STORE-004`). |
| `type` | `BranchType` | `NOT NULL @default(STANDALONE_RETAIL)` | Operating model. |
| `address` | `JSONB` | `NOT NULL @default("{}")` | Street address, city, state, postal code, coordinates. |
| `phone` | `VARCHAR(30)` | `NULL` | Direct contact telephone number. |
| `timezone` | `VARCHAR(50)` | `NOT NULL @default("UTC")`| IANA Time Zone for local trade day and tax cutoffs. |
| `settings` | `JSONB` | `NOT NULL @default("{}")` | Receipt headers, kitchen routing, service charge %. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Operational availability flag. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of creation. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Timestamp of update. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, code)`
  - `INDEX idx_branches_tenant_active (tenant_id, is_active) WHERE deleted_at IS NULL;`

---

### 3.2 `devices`
Physical hardware stations (touchscreens, tablets, barcode guns, kitchen screens).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Physical branch where device is deployed. |
| `type` | `DeviceType` | `NOT NULL` | Hardware terminal category. |
| `identifier` | `VARCHAR(100)` | `NOT NULL` | Hardware MAC / UUID / Android Serial number. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Friendly name (e.g., "Counter 01 POS", "Bar KDS"). |
| `pairing_code`| `VARCHAR(20)` | `NULL` | 6-character ephemeral pairing PIN. |
| `status` | `DeviceStatus` | `NOT NULL @default(UNPAIRED)` | Connectivity and operational state. |
| `settings` | `JSONB` | `NOT NULL @default("{}")` | Printer IP assignments, scale calibration settings. |
| `last_seen_at`| `TIMESTAMPTZ` | `NULL` | Heartbeat pulse timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Device registration timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Record last updated. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, identifier)`
  - `INDEX idx_devices_branch (branch_id, status)`

---

### 3.3 `business_settings`
Hierarchical settings supporting branch-level overrides of tenant default configurations.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant. |
| `branch_id` | `UUID` | `NULL` | `NULL` applies as tenant-wide default. |
| `key` | `VARCHAR(100)` | `NOT NULL` | Setting identifier key. |
| `value` | `JSONB` | `NOT NULL` | Typed configuration payload. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_business_settings_key ON business_settings(tenant_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid), key);`

---

## Entity Group 4: Products & Catalog

Hierarchical category taxonomies, matrix product variants, multi-tier price books, item modifiers, and GTIN barcodes.

```
       +------------------+ 1:N
       |    Categories    |------+ (Self-referencing tree)
       +------------------+      |
               | 1:N             |
               v                 v
       +------------------+ 1:N  +------------------+
       |     Products     |----->|  ProductVariants |
       +------------------+      +------------------+
         |             |                |          |
     N:M |         1:N |            1:N |      1:N |
         v             v                v          v
+---------------+  +----------+  +------------+  +---------+
|   Modifiers   |  | Barcodes |  |ProductPrices|  | Recipes |
+---------------+  +----------+  +------------+  +---------+
```

### 4.1 `categories`
Hierarchical product taxonomy supporting nested sub-categories.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `parent_id` | `UUID` | `NULL` | Recursive self-reference for tree hierarchy. |
| `name` | `VARCHAR(120)` | `NOT NULL` | Category name (e.g., "Hot Beverages"). |
| `slug` | `VARCHAR(140)` | `NOT NULL` | URL-safe slug. |
| `sort_order` | `INT` | `NOT NULL @default(0)` | Screen display sort index. |
| `image` | `VARCHAR(500)` | `NULL` | Category tile visual asset URL. |
| `color_hex` | `VARCHAR(9)` | `NULL` | POS grid tile color code (e.g., `#FF5733`). |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Visibility status in POS. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_categories_tenant_parent (tenant_id, parent_id)`
  - `INDEX idx_categories_sort (tenant_id, sort_order)`

---

### 4.2 `products`
Master catalog items representing sellable merchandise, menu items, or billable services.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `category_id`| `UUID` | `NULL` | Primary category classification. |
| `name` | `VARCHAR(200)` | `NOT NULL` | Commercial name of item. |
| `type` | `ProductType` | `NOT NULL @default(SIMPLE)`| Catalog archetype. |
| `industry_mode`|`IndustryMode` | `NOT NULL @default(RETAIL)`| Industry operational flag. |
| `sku` | `VARCHAR(100)` | `NULL` | Master SKU (default variant SKU if simple). |
| `barcode` | `VARCHAR(100)` | `NULL` | Primary UPC / EAN / ISBN barcode. |
| `description` | `TEXT` | `NULL` | Customer-facing and receipt description. |
| `image` | `VARCHAR(500)` | `NULL` | Master product visual URL. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active sale flag. |
| `is_favorite`| `BOOLEAN` | `NOT NULL @default(false)`| Fast-access POS pin flag. |
| `track_stock`| `BOOLEAN` | `NOT NULL @default(true)`| Deduct inventory on sale if true. |
| `tax_rate` | `NUMERIC(7, 4)` | `NOT NULL @default(0.0000)`| Default sales tax rate (e.g., 0.0825 for 8.25%).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE INDEX idx_products_tenant_name_trgm ON products USING gin (name gin_trgm_ops);`
  - `CREATE UNIQUE INDEX idx_products_tenant_sku ON products(tenant_id, sku) WHERE deleted_at IS NULL AND sku IS NOT NULL;`
  - `INDEX idx_products_tenant_barcode (tenant_id, barcode) WHERE deleted_at IS NULL;`

---

### 4.3 `product_variants`
SKU-level variant dimensions (Size, Color, Flavor, Dosage, Material).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `product_id` | `UUID` | `NOT NULL` | Parent master product reference. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Variant title (e.g., "Large / Blue"). |
| `sku` | `VARCHAR(100)` | `NOT NULL` | Unique stock keeping unit. |
| `barcode` | `VARCHAR(100)` | `NULL` | Unique variant EAN/UPC barcode. |
| `price` | `NUMERIC(18, 4)`| `NOT NULL` | Standard selling retail price. |
| `cost` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Weighted average cost of goods (COGS). |
| `stock_qty` | `NUMERIC(12, 4)`| `NOT NULL @default(0)` | Aggregated network-wide physical stock cache. |
| `attributes` | `JSONB` | `NOT NULL @default("{}")` | Key-value attributes: `{"size": "XL", "color": "Navy"}`. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE`
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_variants_tenant_sku ON product_variants(tenant_id, sku) WHERE deleted_at IS NULL;`
  - `INDEX idx_variants_barcode (tenant_id, barcode) WHERE barcode IS NOT NULL;`
  - `INDEX idx_variants_product (product_id)`

---

### 4.4 `price_lists`
Multi-tier customer pricing books (Wholesale, VIP, Happy Hour, Delivery Aggregator).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Name of price tier (e.g., "UberEats Menu Tier"). |
| `currency` | `VARCHAR(3)` | `NOT NULL @default("USD")` | Operating currency for list. |
| `is_default` | `BOOLEAN` | `NOT NULL @default(false)`| Base pricing fallback list. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`

---

### 4.5 `product_prices`
Time-bound or list-specific price overrides per product or variant.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `price_list_id`| `UUID` | `NOT NULL` | Parent price list reference. |
| `product_id` | `UUID` | `NOT NULL` | Target master product. |
| `variant_id` | `UUID` | `NULL` | Optional target specific variant. |
| `price` | `NUMERIC(18, 4)`| `NOT NULL` | Overridden selling price. |
| `start_date` | `TIMESTAMPTZ` | `NULL` | Promotional / schedule start cutoff. |
| `end_date` | `TIMESTAMPTZ` | `NULL` | Promotional / schedule end cutoff. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (price_list_id) REFERENCES price_lists(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE`
  - `FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_product_prices_lookup (price_list_id, product_id, variant_id)`

---

### 4.6 `modifiers`
Customization groups (e.g., "Steak Doneness", "Salad Dressing", "Add-on Extra Shot").

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Group title (e.g., "Pizza Toppings"). |
| `is_required` | `BOOLEAN` | `NOT NULL @default(false)`| Forces cashier selection if true. |
| `min_select` | `INT` | `NOT NULL @default(0)` | Minimum number of selections required. |
| `max_select` | `INT` | `NOT NULL @default(1)` | Maximum selections permitted. |
| `options` | `JSONB` | `NOT NULL @default("[]")`| Array of options: `[{"id": "opt-1", "name": "Bacon", "price": 1.50}]`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_modifiers_tenant (tenant_id)`

---

### 4.7 `product_modifiers`
Join table attaching modifier rule groups to specific sellable products.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `product_id` | `UUID` | `NOT NULL` | Target product reference. |
| `modifier_id` | `UUID` | `NOT NULL` | Assigned modifier group reference. |
| `sort_order` | `INT` | `NOT NULL @default(0)` | Screen sequence order. |

- **Foreign Keys:**
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE`
  - `FOREIGN KEY (modifier_id) REFERENCES modifiers(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (product_id, modifier_id)`

---

### 4.8 `barcodes`
Auxiliary multi-barcode registry supporting cases, crates, and supplier alternative codes.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `product_id` | `UUID` | `NOT NULL` | Parent master product reference. |
| `variant_id` | `UUID` | `NULL` | Specific variant reference. |
| `barcode` | `VARCHAR(100)` | `NOT NULL` | Unique scan code. |
| `type` | `VARCHAR(30)` | `NOT NULL @default("EAN13")`| Format (`UPC_A`, `EAN13`, `CODE128`, `QR`).|
| `multiplier` | `NUMERIC(12, 4)`| `NOT NULL @default(1.0)` | Pack count (e.g., scanning case of 24 = 24 units).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE`
  - `FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, barcode)`
  - `INDEX idx_barcodes_lookup (tenant_id, barcode)`

---

## Entity Group 5: Recipes & Food Production

Bill of Materials (BOM), raw material ingredient catalogs, batch sub-assembly, and commercial kitchen production runs.

```
       +--------------------+
       |    Ingredients     |
       +--------------------+
                 ^
                 | N:M via RecipeIngredients
                 |
       +--------------------+ 1:N +--------------------+
       |      Recipes       |---->| ProductionOrders  |
       +--------------------+     +--------------------+
                 |                          | 1:N
                 v                          v
       +--------------------+     +--------------------+
       |  ProductVariants   |     |  ProductionItems   |
       +--------------------+     +--------------------+
```

### 5.1 `ingredients`
Raw culinary or manufacturing materials (Flour, Milk, Beef Patty, Packaging Box).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `category_id`| `UUID` | `NULL` | Inventory category reference. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Material title (e.g., "Extra Virgin Olive Oil").|
| `unit` | `VARCHAR(20)` | `NOT NULL` | Standard Unit of Measure (`KG`, `L`, `G`, `PCS`). |
| `cost_per_unit`| `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Current acquisition cost per base unit. |
| `yield_percent`| `NUMERIC(5, 2)` | `NOT NULL @default(100.00)`| Usable portion efficiency (accounting for prep loss).|
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`

---

### 5.2 `recipes`
Bill of Materials specifications linking finished menu items to constituent ingredients.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `product_id` | `UUID` | `NOT NULL` | Output menu product. |
| `variant_id` | `UUID` | `NULL` | Specific output variant (e.g., 12oz size). |
| `name` | `VARCHAR(150)` | `NOT NULL` | Formula designation. |
| `yield` | `NUMERIC(12, 4)`| `NOT NULL @default(1.0)` | Units produced per batch run. |
| `unit` | `VARCHAR(20)` | `NOT NULL @default("PORTION")`| Yield measurement unit. |
| `prep_instructions`|`TEXT` | `NULL` | Standard operating procedure / kitchen guide. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE`
  - `FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_recipes_product (product_id, variant_id)`

---

### 5.3 `recipe_ingredients`
Components and quantities required for a single recipe batch.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `recipe_id` | `UUID` | `NOT NULL` | Parent recipe reference. |
| `ingredient_id`|`UUID` | `NOT NULL` | Consumed ingredient item. |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL` | Consumed amount per batch. |
| `unit` | `VARCHAR(20)` | `NOT NULL` | Component unit (`G`, `ML`, `PCS`). |
| `waste_percent`| `NUMERIC(5, 2)` | `NOT NULL @default(0.00)`| Expected cooking / trimming wastage percentage.|

- **Foreign Keys:**
  - `FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE`
  - `FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (recipe_id, ingredient_id)`

---

### 5.4 `production_orders`
Scheduled or executed internal preparation orders (e.g., baking 50 loaves of bread or butchery prep).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Preparing branch / central kitchen. |
| `recipe_id` | `UUID` | `NOT NULL` | Target manufacturing formula. |
| `order_number` | `VARCHAR(50)` | `NOT NULL` | Human-readable document number (`PRD-0021`). |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL` | Target planned batch quantity. |
| `status` | `ProductionOrderStatus`|`NOT NULL @default(PLANNED)`| Workflow stage. |
| `scheduled_at` | `TIMESTAMPTZ` | `NOT NULL` | Scheduled production start. |
| `completed_at` | `TIMESTAMPTZ` | `NULL` | Completion execution timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, order_number)`
  - `INDEX idx_production_orders_branch (branch_id, status)`

---

### 5.5 `production_items`
Material variance reconciliation recording expected vs actual ingredient consumption.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `production_order_id`|`UUID` | `NOT NULL` | Parent production run. |
| `ingredient_id`| `UUID` | `NOT NULL` | Consumed ingredient item. |
| `required_qty` | `NUMERIC(12, 4)`| `NOT NULL` | Mathematically calculated recipe need. |
| `actual_qty` | `NUMERIC(12, 4)`| `NOT NULL` | Actual logged material consumed by chef. |

- **Foreign Keys:**
  - `FOREIGN KEY (production_order_id) REFERENCES production_orders(id) ON DELETE CASCADE`
  - `FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_production_items_order (production_order_id)`

---

## Entity Group 6: Inventory & Multi-Warehouse Management

Warehouse distribution, stock-on-hand tracking with FIFO/FEFO batches, physical inventory counts, and auditable movement logs.

```
       +------------------+ 1:N +--------------------+
       |    Warehouses    |---->|     StockItems     |
       +------------------+     +--------------------+
                 |                        |
             1:N |                    1:N |
                 v                        v
       +------------------+     +--------------------+
       |  StockMovements  |     |    StockAlerts     |
       +------------------+     +--------------------+
                 ^
                 | 1:N
       +----------------------+ 1:N +--------------------------+
       | InventoryAdjustments |---->| InventoryAdjustmentItems |
       +----------------------+     +--------------------------+
```

### 6.1 `warehouses`
Storage nodes including retail backrooms, walk-in coolers, and regional distribution centers.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Branch owner context. |
| `name` | `VARCHAR(120)` | `NOT NULL` | Facility name (e.g., "Main Kitchen Cold Room").|
| `code` | `VARCHAR(50)` | `NOT NULL` | Internal warehouse code (`WH-001`). |
| `type` | `WarehouseType`| `NOT NULL @default(BRANCH_STOREFRONT)`| Facility type. |
| `is_default` | `BOOLEAN` | `NOT NULL @default(false)`| Default fulfillment node for branch orders. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, branch_id, code)`

---

### 6.2 `stock_items`
Real-time physical inventory balances partitioned by location, SKU, batch, and expiration.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `warehouse_id` | `UUID` | `NOT NULL` | Location holding the goods. |
| `product_id` | `UUID` | `NOT NULL` | Parent master product reference. |
| `variant_id` | `UUID` | `NULL` | Specific variant reference. |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL @default(0)` | Physically present stock balance. |
| `reserved_qty` | `NUMERIC(12, 4)`| `NOT NULL @default(0)` | Stock allocated to unfulfilled orders/holds. |
| `batch_number` | `VARCHAR(100)` | `NULL` | Manufacturer lot/batch identification. |
| `expiry_date` | `TIMESTAMPTZ` | `NULL` | Perishable expiration timestamp (FEFO). |
| `cost_price` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Unit valuation cost for this specific batch. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Last balance change timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_stock_items_batch ON stock_items(warehouse_id, product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(batch_number, 'DEFAULT'));`
  - `INDEX idx_stock_items_expiry (warehouse_id, expiry_date) WHERE expiry_date IS NOT NULL;`

---

### 6.3 `stock_movements`
Immutable, append-only ledger of every inventory mutation.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `warehouse_id` | `UUID` | `NOT NULL` | Target warehouse. |
| `product_id` | `UUID` | `NOT NULL` | Target product. |
| `variant_id` | `UUID` | `NULL` | Target variant. |
| `type` | `StockMovementType`| `NOT NULL` | Direction and business reason. |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL` | Movement delta (signed: + for in, - for out). |
| `cost_price` | `NUMERIC(18, 4)`| `NOT NULL` | Cost basis at time of transaction. |
| `reference_type`|`VARCHAR(50)` | `NOT NULL` | Source entity (`ORDER`, `PO`, `ADJUSTMENT`). |
| `reference_id` | `UUID` | `NOT NULL` | Primary key of source entity. |
| `batch_number` | `VARCHAR(100)` | `NULL` | Mutated batch code. |
| `expiry_date` | `TIMESTAMPTZ` | `NULL` | Batch expiration timestamp. |
| `notes` | `TEXT` | `NULL` | Operator explanations. |
| `created_by` | `UUID` | `NULL` | Operator user performing action. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Event timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_stock_movements_history (tenant_id, warehouse_id, product_id, created_at DESC)`
  - `INDEX idx_stock_movements_reference (reference_type, reference_id)`

---

### 6.4 `stock_alerts`
Automated low-inventory thresholds triggering reorder notices.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `warehouse_id` | `UUID` | `NOT NULL` | Monitored location. |
| `product_id` | `UUID` | `NOT NULL` | Master product reference. |
| `variant_id` | `UUID` | `NULL` | Specific variant reference. |
| `threshold` | `NUMERIC(12, 4)`| `NOT NULL` | Reorder alert trigger quantity. |
| `current_qty` | `NUMERIC(12, 4)`| `NOT NULL` | Cached stock count at alert event. |
| `is_dismissed` | `BOOLEAN` | `NOT NULL @default(false)`| Dismissal status by inventory manager. |
| `alerted_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Last alert trigger timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_stock_alerts_active (warehouse_id, is_dismissed) WHERE is_dismissed = false;`

---

### 6.5 `inventory_adjustments`
Physical stock count audits, write-offs, shrinkage reconciliation, and breakage claims.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `warehouse_id` | `UUID` | `NOT NULL` | Location audited. |
| `adjustment_no`| `VARCHAR(50)` | `NOT NULL` | Audit reference (`ADJ-2026-003`). |
| `reason` | `VARCHAR(150)` | `NOT NULL` | Business rationale (e.g., "Annual Stocktake"). |
| `status` | `VARCHAR(30)` | `NOT NULL @default("DRAFT")`| `DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED`.|
| `notes` | `TEXT` | `NULL` | Supporting commentary. |
| `created_by` | `UUID` | `NOT NULL` | Audit creator user. |
| `approved_by` | `UUID` | `NULL` | Authorizing manager user. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, adjustment_no)`

---

### 6.6 `inventory_adjustment_items`
Discrepancy rows comparing recorded system book quantities against counted physical stock.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `adjustment_id`| `UUID` | `NOT NULL` | Parent adjustment document. |
| `product_id` | `UUID` | `NOT NULL` | Counted product item. |
| `variant_id` | `UUID` | `NULL` | Counted variant item. |
| `expected_qty` | `NUMERIC(12, 4)`| `NOT NULL` | System book stock balance before audit. |
| `actual_qty` | `NUMERIC(12, 4)`| `NOT NULL` | Physical tally counted by staff. |
| `difference` | `NUMERIC(12, 4)`| `NOT NULL` | Delta (`actual_qty - expected_qty`). |
| `unit_cost` | `NUMERIC(18, 4)`| `NOT NULL` | Unit cost applied to write-off/write-on value. |

- **Foreign Keys:**
  - `FOREIGN KEY (adjustment_id) REFERENCES inventory_adjustments(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_adjustment_items_parent (adjustment_id)`

---

## Entity Group 7: Suppliers & Purchasing

Vendor procurement workflows: purchase orders, receiving docks, partial deliveries, and vendor bill settlements.

```
       +---------------+ 1:N +--------------------+
       |   Suppliers   |---->|   PurchaseOrders   |
       +---------------+     +--------------------+
               |                       |
               | 1:N               1:N |
               v                       v
       +------------------+  +---------------------+
       | SupplierPayments |  |  PurchaseOrderItems |
       +------------------+  +---------------------+
                                       |
                                   1:N |
                                       v
                             +---------------------+
                             |  PurchaseReceipts   |
                             +---------------------+
```

### 7.1 `suppliers`
External vendors supplying inventory, culinary produce, packaging, and store services.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Corporate vendor name. |
| `code` | `VARCHAR(50)` | `NOT NULL` | Vendor ledger identifier (`SUP-014`). |
| `contact_person`|`VARCHAR(120)` | `NULL` | Primary sales representative. |
| `email` | `VARCHAR(255)` | `NULL` | Ordering email address. |
| `phone` | `VARCHAR(40)` | `NULL` | Direct telephone number. |
| `address` | `JSONB` | `NOT NULL @default("{}")` | Headquarters address. |
| `payment_terms`| `VARCHAR(50)` | `NOT NULL @default("NET30")`| Credit terms (`COD`, `NET15`, `NET30`, `NET60`). |
| `tax_number` | `VARCHAR(100)` | `NULL` | Vendor Federal/State Tax Registration Number. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, code)`
  - `INDEX idx_suppliers_tenant_active (tenant_id, is_active)`

---

### 7.2 `purchase_orders`
Formal purchasing contracts generated to acquire merchandise from external vendors.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Receiving destination branch. |
| `supplier_id` | `UUID` | `NOT NULL` | Target vendor. |
| `po_number` | `VARCHAR(60)` | `NOT NULL` | PO tracking number (`PO-2026-0881`). |
| `status` | `PurchaseOrderStatus`| `NOT NULL @default(DRAFT)`| Procurement lifecycle state. |
| `order_date` | `TIMESTAMPTZ` | `NOT NULL` | Placement date. |
| `expected_date`| `TIMESTAMPTZ` | `NULL` | Promised dock delivery date. |
| `subtotal` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Net items total before tax/discount. |
| `discount_amount`|`NUMERIC(18, 4)`|`NOT NULL @default(0)` | Negotiated discount. |
| `tax_amount` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Incurred sales/import taxes. |
| `total_amount` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Grand payable total. |
| `notes` | `TEXT` | `NULL` | Delivery instructions, payment memos. |
| `created_by` | `UUID` | `NOT NULL` | PO creator user. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, po_number)`
  - `INDEX idx_po_status (tenant_id, status)`

---

### 7.3 `purchase_order_items`
Individual line item commitments within a purchase order.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `purchase_order_id`|`UUID` | `NOT NULL` | Parent PO reference. |
| `product_id` | `UUID` | `NOT NULL` | Ordered catalog product. |
| `variant_id` | `UUID` | `NULL` | Ordered product variant. |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL` | Contracted quantity ordered. |
| `unit_cost` | `NUMERIC(18, 4)`| `NOT NULL` | Negotiated unit buy price. |
| `total_cost` | `NUMERIC(18, 4)`| `NOT NULL` | Subtotal (`quantity * unit_cost`). |
| `received_qty` | `NUMERIC(12, 4)`| `NOT NULL @default(0)` | Cumulative quantity received at dock. |

- **Foreign Keys:**
  - `FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_po_items_po (purchase_order_id)`

---

### 7.4 `purchase_receipts`
Dock inspection and receiving logs fulfilling PO lines.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `purchase_order_id`|`UUID` | `NOT NULL` | Related PO reference. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `warehouse_id` | `UUID` | `NOT NULL` | Receiving warehouse dock. |
| `receipt_number`|`VARCHAR(60)` | `NOT NULL` | Inward Goods Slip (`GRN-1049`). |
| `received_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Physical receiving timestamp. |
| `received_by` | `UUID` | `NOT NULL` | Warehouse receiver user. |
| `notes` | `TEXT` | `NULL` | Delivery condition, damage notes. |

- **Foreign Keys:**
  - `FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, receipt_number)`

---

### 7.5 `supplier_payments`
Disbursements settling accounts payable owed to suppliers.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `supplier_id` | `UUID` | `NOT NULL` | Payee vendor. |
| `purchase_order_id`|`UUID` | `NULL` | Optional specific PO cleared by payment. |
| `payment_number`|`VARCHAR(60)` | `NOT NULL` | Payment voucher reference (`PV-0042`). |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Cleared disbursement amount. |
| `method` | `SupplierPaymentMethod`|`NOT NULL` | Clearing instrument. |
| `reference_no` | `VARCHAR(100)` | `NULL` | Bank wire confirmation / check number. |
| `paid_at` | `TIMESTAMPTZ` | `NOT NULL` | Value clearance date. |
| `notes` | `TEXT` | `NULL` | Remittance notes. |
| `created_by` | `UUID` | `NOT NULL` | Authorizing finance user. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, payment_number)`
  - `INDEX idx_supplier_payments_supplier (supplier_id, paid_at)`

---

## Entity Group 8: Customers & CRM

Customer profile management, group tiering, reward points, and loyalty ledger entries.

```
       +------------------+ 1:N +----------------------+
       |  CustomerGroups  |---->| CustomerGroupMembers |
       +------------------+     +----------------------+
                                           ^
                                       N:1 |
       +------------------+ 1:N +----------------------+
       |  LoyaltyPrograms |     |      Customers       |
       +------------------+     +----------------------+
                 |                         | 1:N
                 | 1:N                     v
                 +---------------->+---------------------+
                                   | LoyaltyTransactions |
                                   +---------------------+
```

### 8.1 `customers`
Customer entity for loyalty, credit accounts, and marketing.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Customer legal or preferred name. |
| `phone` | `VARCHAR(30)` | `NULL` | Primary mobile number for POS search / SMS. |
| `email` | `VARCHAR(255)` | `NULL` | Marketing & digital receipt email address. |
| `address` | `JSONB` | `NOT NULL @default("{}")` | Residential / delivery dispatch address. |
| `loyalty_points`|`NUMERIC(12, 2)`| `NOT NULL @default(0.00)`| Real-time available reward points balance. |
| `total_spent` | `NUMERIC(18, 4)`| `NOT NULL @default(0.0000)`| Lifetime spend across all branches. |
| `visit_count` | `INT` | `NOT NULL @default(0)` | Total completed transactions counter. |
| `credit_limit` | `NUMERIC(18, 4)`| `NOT NULL @default(0.0000)`| House account credit limit. |
| `notes` | `TEXT` | `NULL` | Dietary preferences, VIP instructions. |
| `tags` | `TEXT[]` | `NOT NULL @default("{}")`| Segmentation labels (`["VIP", "WHOLESALE"]`).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Profile creation timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Profile update timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `CREATE UNIQUE INDEX idx_customers_tenant_phone ON customers(tenant_id, phone) WHERE deleted_at IS NULL AND phone IS NOT NULL;`
  - `CREATE INDEX idx_customers_name_trgm ON customers USING gin (name gin_trgm_ops);`
  - `INDEX idx_customers_tenant_email (tenant_id, email)`

---

### 8.2 `customer_groups`
Segmentation categories (e.g., "Corporate Staff", "VIP Gold", "Distributor Tier 1").

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Tier / segment title. |
| `discount_percent`|`NUMERIC(5, 2)`|`NOT NULL @default(0.00)`| Universal discount granted to group members. |
| `loyalty_multiplier`|`NUMERIC(5, 2)`|`NOT NULL @default(1.00)`| Point accumulation multiplier (e.g., 1.5x points).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`

---

### 8.3 `customer_group_members`
Association linking customers into membership groups.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `customer_id` | `UUID` | `NOT NULL` | Member customer. |
| `group_id` | `UUID` | `NOT NULL` | Assigned group. |
| `joined_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Enrollment timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE`
  - `FOREIGN KEY (group_id) REFERENCES customer_groups(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (customer_id, group_id)`

---

### 8.4 `loyalty_programs`
Rules defining points accrual and redemption rates.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Scheme name (e.g., "Nexora Star Rewards"). |
| `points_per_amount`|`NUMERIC(10, 4)`|`NOT NULL @default(1.00)`| Points awarded per $1.00 spent. |
| `redemption_rate`|`NUMERIC(10, 4)`|`NOT NULL @default(0.01)`| Dollar value per 1 redeemed point ($0.01 = 1 cent).|
| `min_redemption` |`NUMERIC(10, 2)`|`NOT NULL @default(100)` | Minimum point threshold before redemption. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Operational status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_loyalty_programs_tenant (tenant_id, is_active)`

---

### 8.5 `loyalty_transactions`
Auditable points ledger tracking points earned, redeemed, expired, or manually adjusted.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `customer_id` | `UUID` | `NOT NULL` | Loyalty member account. |
| `program_id` | `UUID` | `NULL` | Applicable loyalty program. |
| `type` | `LoyaltyTxType`| `NOT NULL` | Movement reason. |
| `points` | `NUMERIC(12, 2)`| `NOT NULL` | Points delta (+ earn, - redemption). |
| `reference_id` | `UUID` | `NULL` | Source transaction ID (e.g., order ID). |
| `notes` | `TEXT` | `NULL` | Description for customer receipt. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Transaction timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_loyalty_tx_customer (customer_id, created_at DESC)`

---

## Entity Group 9: Tables & Dining Management

Floor plans, physical table states, digital ordering QR codes, and guest seat reservations.

```
       +------------------+ 1:N +------------------+
       |   DiningAreas    |---->|      Tables      |
       +------------------+     +------------------+
                                         | 1:N
                                         v
                                +------------------+
                                |   Reservations   |
                                +------------------+
```

### 9.1 `dining_areas`
Floor sections (e.g., "Main Dining Room", "Patio Terrace", "Rooftop Bar").

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Location branch. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Section title. |
| `capacity` | `INT` | `NOT NULL @default(50)`| Maximum seating capacity for area. |
| `sort_order` | `INT` | `NOT NULL @default(0)` | Floor plan layout tab sequence. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_dining_areas_branch (branch_id, sort_order)`

---

### 9.2 `tables`
Individual dining tables, counter barstools, or private dining suites.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Location branch. |
| `area_id` | `UUID` | `NOT NULL` | Section where table is located. |
| `number` | `VARCHAR(30)` | `NOT NULL` | Table identifier (e.g., "T-14", "Bar-02"). |
| `capacity` | `INT` | `NOT NULL @default(4)` | Standard guest seat count. |
| `status` | `DiningTableStatus`| `NOT NULL @default(AVAILABLE)`| Real-time floor occupancy. |
| `qr_code` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Unique token embedded in tabletop QR code. |
| `pos_x` | `INT` | `NOT NULL @default(0)` | Graphic floor-plan canvas X coordinate. |
| `pos_y` | `INT` | `NOT NULL @default(0)` | Graphic floor-plan canvas Y coordinate. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
  - `FOREIGN KEY (area_id) REFERENCES dining_areas(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (branch_id, number)`
  - `INDEX idx_tables_status (branch_id, status)`

---

### 9.3 `reservations`
Guest booking schedule for dining tables.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Host branch. |
| `table_id` | `UUID` | `NULL` | Assigned table (`NULL` if unassigned waitlist). |
| `customer_id` | `UUID` | `NULL` | Guest customer profile. |
| `guest_name` | `VARCHAR(150)` | `NOT NULL` | Party name for reservation. |
| `guest_phone` | `VARCHAR(40)` | `NOT NULL` | Notification phone number. |
| `party_size` | `INT` | `NOT NULL @default(2)` | Number of dining guests. |
| `scheduled_at` | `TIMESTAMPTZ` | `NOT NULL` | Booking date & arrival time. |
| `status` | `ReservationStatus`| `NOT NULL @default(CONFIRMED)`| Reservation status. |
| `notes` | `TEXT` | `NULL` | High-chair needs, anniversary, allergies. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
  - `FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL`
  - `FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_reservations_schedule (branch_id, scheduled_at, status)`

---

## Entity Group 10: Orders & POS Transactions

Order headers, line items, item modifier choices, and register cash drawer reconciliation sessions.

```
       +------------------+ 1:N +------------------+
       |   CashSessions   |     |      Orders      |
       +------------------+     +------------------+
                                         | 1:N
                                         v
                                +------------------+
                                |    OrderItems    |
                                +------------------+
                                         | 1:N
                                         v
                                +----------------------+
                                |  OrderItemModifiers  |
                                +----------------------+
```

### 10.1 `orders`
Master sales ticket and financial contract header across all channels.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Storefront location. |
| `order_number` | `VARCHAR(50)` | `NOT NULL` | Daily human-readable invoice (`ORD-0192`). |
| `session_id` | `UUID` | `NULL` | Cash session context during ticket creation. |
| `type` | `OrderType` | `NOT NULL @default(DINE_IN)`| Fulfillment channel. |
| `status` | `OrderStatus` | `NOT NULL @default(DRAFT)`| Workflow progression state. |
| `table_id` | `UUID` | `NULL` | Dining table for dine-in tickets. |
| `customer_id` | `UUID` | `NULL` | Attached customer profile. |
| `assigned_to` | `UUID` | `NULL` | Staff server / delivery driver user ID. |
| `subtotal` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Items gross total before line discounts. |
| `discount_amount`|`NUMERIC(18, 4)`|`NOT NULL @default(0)` | Total discounts deducted. |
| `tax_amount` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Total calculated taxes. |
| `service_charge`|`NUMERIC(18, 4)`|`NOT NULL @default(0)` | Service fee / auto-gratuity. |
| `delivery_fee` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Dispatch logistics charge. |
| `total` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Final net payable (`subtotal - discount + tax + service + delivery`).|
| `notes` | `TEXT` | `NULL` | Special preparation or delivery notes. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Order open timestamp. |
| `served_at` | `TIMESTAMPTZ` | `NULL` | Kitchen completion / food dispatch timestamp. |
| `closed_at` | `TIMESTAMPTZ` | `NULL` | Final payment settlement timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Record last updated. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (session_id) REFERENCES cash_sessions(id) ON DELETE SET NULL`
  - `FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL`
  - `FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL`
  - `FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, branch_id, order_number)`
  - `INDEX idx_orders_branch_status (branch_id, status)`
  - `INDEX idx_orders_created_at (tenant_id, created_at DESC)`
- **Constraints:**
  - `CHECK (total >= 0)`

---

### 10.2 `order_items`
Individual line items purchased within an order.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `order_id` | `UUID` | `NOT NULL` | Parent order reference. |
| `product_id` | `UUID` | `NOT NULL` | Master product item. |
| `variant_id` | `UUID` | `NULL` | Sold variant reference. |
| `quantity` | `NUMERIC(12, 4)`| `NOT NULL` | Units purchased. |
| `unit_price` | `NUMERIC(18, 4)`| `NOT NULL` | Unit retail price at time of sale. |
| `unit_cost` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | COGS unit cost at time of sale. |
| `discount_amount`|`NUMERIC(18, 4)`|`NOT NULL @default(0)` | Promotional line item discount. |
| `tax_amount` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Line item tax amount. |
| `total` | `NUMERIC(18, 4)`| `NOT NULL` | Line total (`(quantity * unit_price) - discount + tax`).|
| `notes` | `TEXT` | `NULL` | Kitchen notes (e.g., "extra spicy, no cilantro"). |
| `status` | `OrderItemStatus`| `NOT NULL @default(PENDING)`| Kitchen prep status. |
| `course_number`| `INT` | `NOT NULL @default(1)` | Meal course sequence (1 = Starter, 2 = Main). |
| `sent_to_kitchen_at`|`TIMESTAMPTZ`|`NULL` | Timestamp order item routed to KDS / printer. |

- **Foreign Keys:**
  - `FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE`
  - `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_order_items_order (order_id)`
  - `INDEX idx_order_items_status (status)`

---

### 10.3 `order_item_modifiers`
Specific modifier options selected on an order line item.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `order_item_id`| `UUID` | `NOT NULL` | Parent line item. |
| `modifier_id` | `UUID` | `NOT NULL` | Modifier group reference. |
| `option_id` | `VARCHAR(100)` | `NOT NULL` | Option identifier within modifier group. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Option label (e.g., "Add Jalapeños"). |
| `price` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Upcharge price for this selection. |

- **Foreign Keys:**
  - `FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE`
  - `FOREIGN KEY (modifier_id) REFERENCES modifiers(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_order_item_modifiers_item (order_item_id)`

---

### 10.4 `cash_sessions`
Cash drawer shift accounting for register opening floats, drops, payouts, and end-of-shift reconciliation.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Branch location. |
| `device_id` | `UUID` | `NOT NULL` | Physical POS terminal running drawer. |
| `user_id` | `UUID` | `NOT NULL` | Cashier responsible for shift. |
| `session_number`|`VARCHAR(50)` | `NOT NULL` | Shift identifier (`SHFT-2026-041`). |
| `opening_balance`|`NUMERIC(18, 4)`|`NOT NULL` | Initial cash float counted at shift start. |
| `closing_balance`|`NUMERIC(18, 4)`|`NULL` | Physical cash counted by cashier at close. |
| `expected_balance`|`NUMERIC(18, 4)`|`NULL` | System calculated cash (`opening + cash sales - drops`).|
| `difference` | `NUMERIC(18, 4)`| `NULL` | Cash variance (`closing_balance - expected_balance`).|
| `status` | `CashSessionStatus`|`NOT NULL @default(OPEN)`| Shift status. |
| `notes` | `TEXT` | `NULL` | Cash variance explanation notes. |
| `opened_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Drawer open timestamp. |
| `closed_at` | `TIMESTAMPTZ` | `NULL` | Shift lock timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, session_number)`
  - `INDEX idx_cash_sessions_open (device_id, status) WHERE status = 'OPEN';`

---

## Entity Group 11: Payments & Financial Settlements

Tender processing, split-tenders, gateway authorization responses, and refund disbursements.

```
       +------------------+ 1:N +------------------+
       |      Orders      |---->|     Payments     |
       +------------------+     +------------------+
                                  |              |
                              1:N |          1:N |
                                  v              v
                        +---------------+  +-----------+
                        | PaymentSplits |  |  Refunds  |
                        +---------------+  +-----------+
```

### 11.1 `payments`
Tender transaction capturing money movements against orders.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `order_id` | `UUID` | `NOT NULL` | Settled ticket. |
| `session_id` | `UUID` | `NULL` | Cash shift capturing payment. |
| `type` | `PaymentType` | `NOT NULL` | Primary tender method. |
| `status` | `PaymentStatus`| `NOT NULL @default(PENDING)`| Transaction lifecycle state. |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Amount applied toward order total balance. |
| `tip` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Voluntary staff gratuity. |
| `change` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Cash change returned to patron. |
| `reference_no` | `VARCHAR(100)` | `NULL` | Card authorization code / check / mobile TxID. |
| `gateway_response`|`JSONB` | `NOT NULL @default("{}")`| Raw processor payload (Stripe, Square, Adyen). |
| `processed_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Financial settlement timestamp. |
| `created_by` | `UUID` | `NOT NULL` | Cashier collecting payment. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (session_id) REFERENCES cash_sessions(id) ON DELETE SET NULL`
  - `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_payments_order (order_id)`
  - `INDEX idx_payments_session (session_id)`
  - `INDEX idx_payments_reference (tenant_id, reference_no)`

---

### 11.2 `payment_splits`
Multi-tender breakdowns for orders paid across multiple methods (e.g., $20 Cash + $35 Card).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `payment_id` | `UUID` | `NOT NULL` | Parent payment transaction. |
| `method` | `PaymentType` | `NOT NULL` | Specific tender instrument for this split. |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Split portion amount. |
| `reference_no` | `VARCHAR(100)` | `NULL` | Reference identifier for this portion. |

- **Foreign Keys:**
  - `FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_payment_splits_payment (payment_id)`

---

### 11.3 `refunds`
Reversals, chargebacks, and cash return transactions against settled orders.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `order_id` | `UUID` | `NOT NULL` | Refunded order. |
| `payment_id` | `UUID` | `NOT NULL` | Specific payment tender refunded. |
| `refund_number`| `VARCHAR(60)` | `NOT NULL` | Credit memo number (`RFD-0038`). |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Refunded sum returned to customer. |
| `reason` | `VARCHAR(200)` | `NOT NULL` | Return reason (e.g., "Customer Dissatisfied"). |
| `status` | `VARCHAR(30)` | `NOT NULL @default("COMPLETED")`| `PENDING`, `COMPLETED`, `REJECTED`. |
| `processed_by` | `UUID` | `NOT NULL` | Authorizing supervisor user ID. |
| `processed_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Refund issuance timestamp. |
| `notes` | `TEXT` | `NULL` | Supplementary notes. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, refund_number)`
  - `INDEX idx_refunds_order (order_id)`

---

## Entity Group 12: Receipts & Fiscal Invoices

Immutable thermal print logs, fiscal authority signatures, and customer e-receipt deliveries.

### 12.1 `receipts`
Printed or electronic proof of purchase vouchers.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `order_id` | `UUID` | `NOT NULL` | Source order. |
| `payment_id` | `UUID` | `NULL` | Source payment. |
| `receipt_number`|`VARCHAR(60)` | `NOT NULL` | Formatted tax receipt code (`RCP-2026-9011`). |
| `type` | `ReceiptType` | `NOT NULL @default(THERMAL_80MM)`| Template format. |
| `content` | `TEXT` | `NOT NULL` | Full raw ESC/POS formatted string or HTML. |
| `fiscal_signature`|`TEXT` | `NULL` | Government digital tax stamp / QR crypto hash. |
| `printed_at` | `TIMESTAMPTZ` | `NULL` | Physical hardware dispatch timestamp. |
| `emailed_at` | `TIMESTAMPTZ` | `NULL` | Digital email transmission timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Generated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, receipt_number)`
  - `INDEX idx_receipts_order (order_id)`

---

## Entity Group 13: Employees & HR Management

Staff rosters, biometric/PIN attendance punches, leave entitlements, and payroll computation.

```
       +------------------+ 1:N +------------------+
       |      Users       |---->|    Employees     |
       +------------------+     +------------------+
                                         |
                       +-----------------+-----------------+
                       | 1:N             | 1:N             | 1:N
                       v                 v                 v
              +----------------+   +------------+   +--------------+
              | AttendanceLogs |   |   Leaves   |   |   Payrolls   |
              +----------------+   +------------+   +--------------+
```

### 13.1 `employees`
HR employment profile extending base user authentication accounts.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Primary home store assignment. |
| `user_id` | `UUID` | `NULL UNIQUE` | Linked login account (if staff has login access). |
| `employee_number`|`VARCHAR(50)`| `NOT NULL` | Badge or employee ID (`EMP-012`). |
| `name` | `VARCHAR(150)` | `NOT NULL` | Legal employee name. |
| `role` | `VARCHAR(100)` | `NOT NULL` | Job title (e.g., "Executive Chef", "Head Barista").|
| `department` | `VARCHAR(100)` | `NOT NULL` | Operations division (`Kitchen`, `Floor`, `Management`).|
| `salary` | `NUMERIC(18, 4)`| `NOT NULL` | Remuneration amount. |
| `salary_type` | `SalaryType` | `NOT NULL @default(HOURLY)`| Compensation calculation model. |
| `join_date` | `DATE` | `NOT NULL` | Employment start date. |
| `status` | `VARCHAR(30)` | `NOT NULL @default("ACTIVE")`| `ACTIVE`, `ON_LEAVE`, `TERMINATED`. |
| `emergency_contact`|`JSONB` | `NOT NULL @default("{}")`| Emergency contact name, relation, and phone. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, employee_number)`
  - `INDEX idx_employees_branch (branch_id, status)`

---

### 13.2 `attendance_logs`
Timeclock punch records tracking work shifts, lunch breaks, and overtime hours.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `employee_id` | `UUID` | `NOT NULL` | Punching employee. |
| `branch_id` | `UUID` | `NOT NULL` | Store where punch occurred. |
| `clock_in` | `TIMESTAMPTZ` | `NOT NULL` | Shift start punch. |
| `clock_out` | `TIMESTAMPTZ` | `NULL` | Shift end punch (`NULL` while shift is active). |
| `break_duration`|`INT` | `NOT NULL @default(0)` | Unpaid break time taken in minutes. |
| `total_hours` | `NUMERIC(6, 2)` | `NULL` | Net productive working hours calculated. |
| `type` | `AttendanceType`| `NOT NULL @default(REGULAR)`| Shift category. |
| `notes` | `TEXT` | `NULL` | Shift anomaly / late arrival notes. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_attendance_employee (employee_id, clock_in DESC)`
  - `INDEX idx_attendance_active_shifts (branch_id, clock_out) WHERE clock_out IS NULL;`

---

### 13.3 `leaves`
Paid time off (PTO), medical leaves, and absence authorization requests.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `employee_id` | `UUID` | `NOT NULL` | Requesting employee. |
| `type` | `VARCHAR(50)` | `NOT NULL` | Category (`ANNUAL`, `SICK`, `UNPAID`, `MATERNITY`). |
| `start_date` | `DATE` | `NOT NULL` | Absence starting date. |
| `end_date` | `DATE` | `NOT NULL` | Absence ending date. |
| `days` | `NUMERIC(4, 1)` | `NOT NULL` | Total working days absent. |
| `status` | `LeaveStatus` | `NOT NULL @default(PENDING)`| Approval workflow state. |
| `approved_by` | `UUID` | `NULL` | Manager who approved/rejected request. |
| `reason` | `TEXT` | `NOT NULL` | Employee's submitted statement. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE`
  - `FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_leaves_employee_status (employee_id, status)`

---

### 13.4 `payrolls`
Wage calculation runs for staff compensation settlements.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `employee_id` | `UUID` | `NOT NULL` | Compensated staff member. |
| `branch_id` | `UUID` | `NOT NULL` | Allocated branch cost center. |
| `period` | `VARCHAR(20)` | `NOT NULL` | Pay cycle tag (e.g., "2026-05-M", "2026-W22"). |
| `base_salary` | `NUMERIC(18, 4)`| `NOT NULL` | Contracted basic wage for period. |
| `overtime_pay` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Overtime compensation. |
| `deductions` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Taxes, advances, and social security deductions. |
| `net_pay` | `NUMERIC(18, 4)`| `NOT NULL` | Net payout (`base_salary + overtime - deductions`).|
| `status` | `VARCHAR(30)` | `NOT NULL @default("DRAFT")`| `DRAFT`, `APPROVED`, `PAID`. |
| `processed_at` | `TIMESTAMPTZ` | `NULL` | Banking disbursement date. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (employee_id, period)`

---

## Entity Group 14: Operating Expenses & Petty Cash

Store outlays, utility bills, daily petty cash receipts, and supplier payouts not covered by purchase orders.

```
       +--------------------+ 1:N +------------------+
       |  ExpenseCategories |---->|     Expenses     |
       +--------------------+     +------------------+
                 |                         |
                 | References              | Links
                 v                         v
       +--------------------+     +------------------+
       |  ChartOfAccounts   |     |  JournalEntries  |
       +--------------------+     +------------------+
```

### 14.1 `expense_categories`
Taxonomic categorization for operational overhead.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `account_id` | `UUID` | `NULL` | Default accounting chart GL reference. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Category name (e.g., "Store Utilities", "Cleaning Supplies").|
| `description` | `TEXT` | `NULL` | Guidelines on eligible expenses. |
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (account_id) REFERENCES chart_of_accounts(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`

---

### 14.2 `expenses`
Voucher records documenting store expense outflows.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NOT NULL` | Store incurring the expense. |
| `category_id`| `UUID` | `NOT NULL` | Expense classification. |
| `expense_no` | `VARCHAR(50)` | `NOT NULL` | Voucher serial code (`EXP-00812`). |
| `amount` | `NUMERIC(18, 4)`| `NOT NULL` | Total cost incurred. |
| `description` | `TEXT` | `NOT NULL` | Purpose and justification. |
| `date` | `DATE` | `NOT NULL` | Incurred transaction date. |
| `payment_method`|`VARCHAR(50)` | `NOT NULL @default("CASH")`| Disbursed via (`PETTY_CASH`, `BANK`, `CARD`). |
| `attachments` | `TEXT[]` | `NOT NULL @default("{}")`| Receipt image upload URLs stored on S3/Cloud Storage.|
| `status` | `VARCHAR(30)` | `NOT NULL @default("PENDING")`| `PENDING`, `APPROVED`, `REJECTED`, `REIMBURSED`.|
| `created_by` | `UUID` | `NOT NULL` | Staff member who paid/entered expense. |
| `approved_by` | `UUID` | `NULL` | Manager who approved voucher. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (category_id) REFERENCES expense_categories(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, expense_no)`
  - `INDEX idx_expenses_branch_date (branch_id, date DESC)`

---

## Entity Group 15: Double-Entry Accounting Engine

GAAP/IFRS compliant General Ledger, Chart of Accounts, accounting fiscal periods, and immutable balanced journal lines.

```
       +-------------------+ 1:N +--------------------+
       |  AccountingPeriods|     |   ChartOfAccounts  |
       +-------------------+     +--------------------+
                 |                         |
                 | 1:N                     | 1:N
                 v                         v
       +-------------------+ 1:N +--------------------+
       |   JournalEntries  |---->|    JournalLines    |
       +-------------------+     +--------------------+
```

### 15.1 `chart_of_accounts`
Hierarchical tree of General Ledger accounts for financial reporting.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `parent_id` | `UUID` | `NULL` | Parent account for hierarchical roll-up. |
| `code` | `VARCHAR(50)` | `NOT NULL` | Account number (e.g., `1010`, `4000`, `5020`). |
| `name` | `VARCHAR(150)` | `NOT NULL` | Account name (e.g., "Cash in Hand", "Sales Revenue").|
| `type` | `AccountClassification`|`NOT NULL`| Standard account group. |
| `normal_balance`|`NormalBalance`|`NOT NULL` | Accounting natural balance side (`DEBIT` or `CREDIT`).|
| `balance` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Current calculated real-time balance. |
| `is_system` | `BOOLEAN` | `NOT NULL @default(false)`| System-required account (cannot be deleted/re-coded).|
| `is_active` | `BOOLEAN` | `NOT NULL @default(true)`| Active status. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (parent_id) REFERENCES chart_of_accounts(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, code)`
  - `INDEX idx_coa_tenant_type (tenant_id, type)`

---

### 15.2 `accounting_periods`
Fiscal calendar months and fiscal years governing journal posting locks.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `name` | `VARCHAR(50)` | `NOT NULL` | Period identifier (e.g., "FY2026-Q1", "2026-04"). |
| `start_date` | `DATE` | `NOT NULL` | First calendar day of fiscal window. |
| `end_date` | `DATE` | `NOT NULL` | Final calendar day of fiscal window. |
| `status` | `AccountingPeriodStatus`|`NOT NULL @default(OPEN)`| Lock state. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, name)`
- **Constraints:**
  - `CHECK (end_date >= start_date)`

---

### 15.3 `journal_entries`
Master transaction record binding multi-line balancing debits and credits.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NULL` | Applicable branch cost center (`NULL` if corporate).|
| `period_id` | `UUID` | `NOT NULL` | Fiscal period covering entry date. |
| `entry_number` | `VARCHAR(60)` | `NOT NULL` | Voucher code (`JRN-2026-00441`). |
| `type` | `VARCHAR(40)` | `NOT NULL` | Origin (`POS_SALES`, `PAYROLL`, `PURCHASE`, `MANUAL`).|
| `reference_type`|`VARCHAR(50)` | `NULL` | Source document entity (`orders`, `purchases`). |
| `reference_id` | `UUID` | `NULL` | Primary key of source transaction. |
| `description` | `TEXT` | `NOT NULL` | Ledger entry explanation. |
| `status` | `JournalEntryStatus`| `NOT NULL @default(DRAFT)`| Immutable once `POSTED`. |
| `posted_at` | `TIMESTAMPTZ` | `NULL` | Official ledger posting timestamp. |
| `posted_by` | `UUID` | `NULL` | Authorizing accountant user. |
| `reversed_by` | `UUID` | `NULL` | Reversal entry reference if counter-balanced. |
| `reversed_at` | `TIMESTAMPTZ` | `NULL` | Reversal execution timestamp. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (period_id) REFERENCES accounting_periods(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (posted_by) REFERENCES users(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (tenant_id, entry_number)`
  - `INDEX idx_journal_entries_period (period_id, status)`
  - `INDEX idx_journal_entries_ref (reference_type, reference_id)`

---

### 15.4 `journal_lines`
Individual balancing debit and credit allocations adhering to the accounting equation: $\sum \text{Debits} = \sum \text{Credits}$.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Tenant isolation key. |
| `journal_entry_id`|`UUID` | `NOT NULL` | Parent journal entry. |
| `account_id` | `UUID` | `NOT NULL` | GL account charged or credited. |
| `description` | `VARCHAR(255)` | `NULL` | Line item description. |
| `debit_amount` | `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Debit value. |
| `credit_amount`| `NUMERIC(18, 4)`| `NOT NULL @default(0)` | Credit value. |

- **Foreign Keys:**
  - `FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE`
  - `FOREIGN KEY (account_id) REFERENCES chart_of_accounts(id) ON DELETE RESTRICT`
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE RESTRICT`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_journal_lines_account (account_id)`
  - `INDEX idx_journal_lines_entry (journal_entry_id)`
- **Constraints:**
  - `CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))`

---

## Entity Group 16: Offline Edge Sync & Conflict Resolution

Local-first POS architecture, hardware sequence vector clocks, sync queues, and conflict handling.

```
       +------------------+ 1:N +----------------------+
       |   SyncDevices    |---->|   OfflineSyncEvents  |
       +------------------+     +----------------------+
                                           | 1:N
                                           v
                                +----------------------+
                                |    SyncConflicts     |
                                +----------------------+
```

### 16.1 `sync_devices`
POS terminal sync state and replication cursor tracking.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `device_id` | `UUID` | `NOT NULL UNIQUE` | Reference to registered `devices(id)`. |
| `last_sync_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Most recent successful bi-directional sync. |
| `sync_version` | `BIGINT` | `NOT NULL @default(0)` | Monotonically increasing sync sequence watermark. |
| `status` | `VARCHAR(30)` | `NOT NULL @default("ONLINE")`| Current sync state (`ONLINE`, `SYNCING`, `LAGGING`).|
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Updated timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_sync_devices_status (tenant_id, status)`

---

### 16.2 `offline_sync_events`
Ordered queue of mutations executed on an offline POS terminal and uploaded upon reconnect.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `device_id` | `UUID` | `NOT NULL` | Origin terminal hardware ID. |
| `event_type` | `VARCHAR(100)` | `NOT NULL` | Mutation event (e.g., `ORDER_CREATED`, `PAYMENT_TAKEN`).|
| `payload` | `JSONB` | `NOT NULL` | Snapshot of mutation submitted from offline SQLite/IndexedDB.|
| `status` | `SyncEventStatus`| `NOT NULL @default(PENDING)`| Ingestion state. |
| `idempotency_key`|`VARCHAR(120)` | `NOT NULL UNIQUE` | Client-generated key preventing duplicate insertion.|
| `attempts` | `INT` | `NOT NULL @default(0)` | Delivery/processing retry counter. |
| `last_attempt_at`|`TIMESTAMPTZ` | `NULL` | Most recent batch processing attempt. |
| `error` | `TEXT` | `NULL` | Exception stack trace if processing failed. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Event creation timestamp on terminal. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `UNIQUE (idempotency_key)`
  - `INDEX idx_offline_events_queue (status, created_at ASC)`

---

### 16.3 `sync_conflicts`
Records concurrent update collisions (e.g., inventory modified on server while sold offline).

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `event_id` | `UUID` | `NOT NULL` | Conflicting sync event. |
| `conflict_type`| `VARCHAR(60)` | `NOT NULL` | `NEGATIVE_STOCK`, `PRICE_MISMATCH`, `CONCURRENT_UPDATE`.|
| `local_value` | `JSONB` | `NOT NULL` | Data submitted by offline terminal. |
| `server_value` | `JSONB` | `NOT NULL` | State residing in PostgreSQL cloud at arrival. |
| `resolution` | `VARCHAR(50)` | `NOT NULL @default("MANUAL_PENDING")`| `SERVER_WINS`, `CLIENT_WINS`, `MANUAL_RESOLVED`. |
| `resolved_by` | `UUID` | `NULL` | Supervisor user who arbitrated dispute. |
| `resolved_at` | `TIMESTAMPTZ` | `NULL` | Arbitration timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (event_id) REFERENCES offline_sync_events(id) ON DELETE CASCADE`
  - `FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_sync_conflicts_pending (tenant_id, resolution)`

---

## Entity Group 17: Notifications & AI Intelligence

In-app event notifications, real-time alerts, and machine-learning operational insights.

### 17.1 `notifications`
In-app and push notification inbox for operational alerts.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `user_id` | `UUID` | `NOT NULL` | Recipient staff user. |
| `type` | `VARCHAR(50)` | `NOT NULL` | Category (`LOW_STOCK`, `VOID_ALERT`, `DISCOUNT_ALERT`).|
| `title` | `VARCHAR(150)` | `NOT NULL` | Notification headline. |
| `body` | `TEXT` | `NOT NULL` | Detailed message content. |
| `data` | `JSONB` | `NOT NULL @default("{}")`| Deep-link payload: `{"order_id": "..."}`. |
| `read_at` | `TIMESTAMPTZ` | `NULL` | Read receipt timestamp (`NULL` if unread). |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Created timestamp. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_notifications_user_unread (user_id, read_at) WHERE read_at IS NULL;`

---

### 17.2 `ai_insights`
Machine learning and LLM generated forecasts, anomaly detections, and demand suggestions.

| Column | Prisma / Postgres Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `@id @default(uuid())` | Primary key identifier. |
| `tenant_id` | `UUID` | `NOT NULL` | Owning tenant identifier. |
| `branch_id` | `UUID` | `NULL` | Applicable branch (`NULL` if tenant-wide). |
| `type` | `VARCHAR(50)` | `NOT NULL` | Category (`SALES_FORECAST`, `PREP_RECOMMENDATION`, `CHURN_RISK`).|
| `title` | `VARCHAR(200)` | `NOT NULL` | Brief actionable insight title. |
| `summary` | `TEXT` | `NOT NULL` | Executive summary for management. |
| `data` | `JSONB` | `NOT NULL` | Detailed data payload, predictions, confidence intervals.|
| `period` | `VARCHAR(30)` | `NOT NULL` | Analysis window (e.g., "NEXT_7_DAYS", "DAILY"). |
| `confidence` | `NUMERIC(5, 4)` | `NOT NULL` | Model confidence score (e.g., 0.9420 = 94.2%). |
| `model` | `VARCHAR(100)` | `NOT NULL` | Generating model identifier (e.g., `nexora-demand-v2`). |
| `generated_at` | `TIMESTAMPTZ` | `NOT NULL @default(now())`| Prediction generation timestamp. |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Expiration timestamp when insight becomes obsolete. |

- **Foreign Keys:**
  - `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE`
  - `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- **Key Indexes:**
  - `PRIMARY KEY (id)`
  - `INDEX idx_ai_insights_active (branch_id, type, expires_at)`

---

## Row-Level Security (RLS) Policy Patterns

NEXORA POS uses PostgreSQL native Row-Level Security (RLS) to enforce tenant isolation at the database layer.

### RLS Setup Script

```sql
-- 1. Enable RLS on all tenant-owned tables
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;

-- 2. Force RLS for table owners to avoid accidental bypass
ALTER TABLE products FORCE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
ALTER TABLE stock_items FORCE ROW LEVEL SECURITY;
ALTER TABLE customers FORCE ROW LEVEL SECURITY;

-- 3. Define Standard Multi-Tenant Policy
-- Session context variable: 'app.current_tenant_id'
CREATE POLICY tenant_isolation_policy ON products
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );

CREATE POLICY tenant_isolation_policy ON orders
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );
```

### Prisma Client Extension for Automatic RLS Context Injection

To ensure every query automatically sets the session tenant variable within interactive transactions:

```typescript
import { PrismaClient } from '@prisma/client';

const basePrisma = new PrismaClient();

export const getTenantPrisma = (tenantId: string) => {
  return basePrisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const [, result] = await basePrisma.$transaction([
            basePrisma.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`,
            query(args)
          ]);
          return result;
        },
      },
    },
  });
};
```

### Platform Superadmin / Background Worker Bypass
For system cron jobs, background aggregation daemons, and platform superadmins, bypass policies can be configured:

```sql
-- Create dedicated bypass role for background workers
CREATE ROLE nexora_worker_daemon WITH LOGIN BYPASSRLS;

-- Alternative: Conditional policy checking a superadmin session flag
CREATE POLICY tenant_admin_bypass_policy ON products
  FOR ALL
  USING (
    current_setting('app.is_super_admin', true) = 'true'
    OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );
```

---

## Zero-Downtime Migration Strategy

Because NEXORA POS processes 24/7 retail and restaurant transactions, database migrations must not lock tables or disrupt service.

### 1. Expand and Contract Pattern
Schema modifications follow three deployment phases:
1. **Expand (Phase 1):** Add new columns as nullable or with defaults. Deploy backend code that writes to both old and new columns, reading from the old.
2. **Backfill (Phase 2):** Run an asynchronous background worker to migrate legacy data in batched chunks (1,000 rows/batch) to avoid table locks.
3. **Contract (Phase 3):** Deploy backend code reading exclusively from the new column. Issue a non-blocking `DROP COLUMN` or deprecate the old column.

### 2. Non-Blocking Index Creation
Never run standard `CREATE INDEX` in production. Always use PostgreSQL concurrent indexing:
```sql
-- Safe concurrent index creation
CREATE INDEX CONCURRENTLY idx_orders_customer_id ON orders(customer_id);
```

### 3. Migration Safety Checklist
- **Add Column with Default:** PostgreSQL 11+ supports adding columns with constant defaults as metadata-only operations without table rewrites (`ALTER TABLE orders ADD COLUMN is_flagged BOOLEAN NOT NULL DEFAULT false;`).
- **Foreign Key Constraints:** Add foreign keys as `NOT VALID` first to prevent table scan locks, then validate in a separate step:
  ```sql
  ALTER TABLE order_items 
    ADD CONSTRAINT fk_order_items_product 
    FOREIGN KEY (product_id) REFERENCES products(id) NOT VALID;
    
  ALTER TABLE order_items VALIDATE CONSTRAINT fk_order_items_product;
  ```
- **Lock Timeouts:** Always configure aggressive lock timeouts in migration scripts to fail fast rather than queueing behind long-running transactions:
  ```sql
  SET lock_timeout = '2s';
  ```

---

## Seed Data Structure & System Bootstrap

When a new environment or new tenant is provisioned, the database is initialized with standard reference data.

### 1. Default SaaS Plans

```sql
INSERT INTO plans (id, name, code, features, monthly_price, annual_price, max_branches, max_users, max_devices)
VALUES
  ('00000000-0000-0000-0001-000000000001', 'Starter', 'PLAN_STARTER', '{"kitchen_display": false, "accounting": false, "ai_insights": false}', 29.0000, 290.0000, 1, 3, 1),
  ('00000000-0000-0000-0001-000000000002', 'Professional', 'PLAN_PRO', '{"kitchen_display": true, "accounting": true, "ai_insights": false}', 79.0000, 790.0000, 3, 15, 5),
  ('00000000-0000-0000-0001-000000000003', 'Enterprise', 'PLAN_ENTERPRISE', '{"kitchen_display": true, "accounting": true, "ai_insights": true, "multi_warehouse": true}', 199.0000, 1990.0000, -1, -1, -1);
```

### 2. Core RBAC Permissions Catalog

```sql
INSERT INTO permissions (id, resource, action, description)
VALUES
  (gen_random_uuid(), 'ORDER', 'CREATE', 'Initiate new orders at POS register'),
  (gen_random_uuid(), 'ORDER', 'VOID', 'Authorize ticket voiding or cancellation'),
  (gen_random_uuid(), 'ORDER', 'DISCOUNT', 'Apply manual price overrides and percentage discounts'),
  (gen_random_uuid(), 'INVENTORY', 'ADJUST', 'Perform stock adjustments and write-offs'),
  (gen_random_uuid(), 'CASH_DRAWER', 'OPEN', 'Trigger no-sale open drawer signal'),
  (gen_random_uuid(), 'REPORT', 'VIEW_FINANCIAL', 'Access end-of-day sales totals and P&L summaries'),
  (gen_random_uuid(), 'ACCOUNTING', 'POST_JOURNAL', 'Approve and post double-entry general ledger journals');
```

### 3. Standard Chart of Accounts (COA) Template

```sql
-- Seeded into chart_of_accounts when a tenant registers
INSERT INTO chart_of_accounts (id, tenant_id, code, name, type, normal_balance, is_system)
VALUES
  (gen_random_uuid(), :tenant_id, '1010', 'Cash on Hand (Drawers)', 'ASSET', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '1020', 'Operating Bank Account', 'ASSET', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '1200', 'Accounts Receivable (Customer Credit)', 'ASSET', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '1300', 'Merchandise Inventory Asset', 'ASSET', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '2010', 'Accounts Payable (Vendors)', 'LIABILITY', 'CREDIT', true),
  (gen_random_uuid(), :tenant_id, '2200', 'Sales Tax Payable (VAT/GST)', 'LIABILITY', 'CREDIT', true),
  (gen_random_uuid(), :tenant_id, '3010', 'Owner Equity / Retained Earnings', 'EQUITY', 'CREDIT', true),
  (gen_random_uuid(), :tenant_id, '4010', 'POS Retail & Dining Sales Revenue', 'REVENUE', 'CREDIT', true),
  (gen_random_uuid(), :tenant_id, '5010', 'Cost of Goods Sold (COGS)', 'COGS', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '6010', 'Store Salaries & Wages Expense', 'EXPENSE', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '6020', 'Store Rent & Lease Expense', 'EXPENSE', 'DEBIT', true),
  (gen_random_uuid(), :tenant_id, '6030', 'Utilities & Internet Expense', 'EXPENSE', 'DEBIT', true);
```

---

## High-Throughput Performance & Partitioning Considerations

### 1. Native Range Partitioning for High-Volume Tables
High-traffic transactional tables (`orders`, `stock_movements`, `audit_logs`, `journal_entries`) should be partitioned by range on `created_at` (monthly or quarterly partitions) to prevent index bloat and support fast partition pruning:

```sql
-- Example: Declarative Monthly Partitioning for Orders
CREATE TABLE orders_partitioned (
  id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  total NUMERIC(18, 4) NOT NULL,
  -- remaining columns...
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Partition Tables for Year 2026
CREATE TABLE orders_2026_01 PARTITION OF orders_partitioned
  FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2026-02-01 00:00:00+00');

CREATE TABLE orders_2026_02 PARTITION OF orders_partitioned
  FOR VALUES FROM ('2026-02-01 00:00:00+00') TO ('2026-03-01 00:00:00+00');
```

### 2. PgBouncer Connection Pooling Configuration
Because thousands of POS devices maintain persistent network connectivity, direct PostgreSQL process connections will exhaust memory. PgBouncer or Supabase Supavisor should be deployed in front of the database:
- **Pool Mode:** `Transaction` (essential for serverless API endpoints and short-lived POS mutations).
- **Session Pooling Exceptions:** Only use session pooling for background migration workers that run non-transactional DDL operations.
- **Prepared Statements:** Enable PgBouncer 1.21+ named prepared statements support or configure Prisma's query engine connection parameters with `pgbouncer=true`.

### 3. Autovacuum Tuning for POS Write Load
High-throughput POS retail stores produce heavy `UPDATE` and `DELETE` churn on tables like `stock_items`, `orders`, and `cash_sessions`. Default autovacuum settings are too conservative. Optimize with table-specific settings:

```sql
ALTER TABLE stock_items SET (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_vacuum_cost_limit = 1000,
  autovacuum_vacuum_cost_delay = 2
);

ALTER TABLE orders SET (
  autovacuum_vacuum_scale_factor = 0.05
);
```

### 4. Fast Text Search & Trigram Indexing
POS cashiers scan barcodes or type partial product and customer names with high keystroke frequency. Traditional `LIKE '%query%'` queries trigger sequential table scans. NEXORA uses PostgreSQL `pg_trgm` GIN indexes for sub-millisecond search latency:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Fast trigram index on products
CREATE INDEX idx_products_name_gin ON products USING gin (name gin_trgm_ops);

-- Fast trigram index on customer names and phone numbers
CREATE INDEX idx_customers_search_gin ON customers USING gin (name gin_trgm_ops, phone gin_trgm_ops);
```

---

*End of NEXORA POS Database Schema Specification — Maintained by Enterprise Architecture & Core Engineering.*
