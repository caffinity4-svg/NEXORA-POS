# NEXORA POS — REST API Documentation

> **Version:** v1 | **Base URL:** `/api/v1` | **Format:** JSON

---

## Standard Response Envelopes

### Success Response
```json
{
  "success": true,
  "data": { },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "price", "message": "Must be a positive number" }]
  }
}
```

---

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK — request succeeded |
| 201 | Created — resource created |
| 400 | Bad Request — validation error |
| 401 | Unauthorized — missing or invalid token |
| 403 | Forbidden — insufficient permissions |
| 404 | Not Found — resource does not exist |
| 409 | Conflict — duplicate resource or state conflict |
| 422 | Unprocessable Entity — business logic error |
| 429 | Too Many Requests — rate limit exceeded |
| 500 | Internal Server Error |

---

## Standard Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Items per page (default: 20, max: 100) |
| `sortBy` | string | Field to sort by |
| `sortOrder` | `asc`/`desc` | Sort direction (default: desc) |
| `search` | string | Full-text search query |
| `branchId` | uuid | Filter by branch |

---

## Rate Limit Headers

```
X-RateLimit-Limit: 300
X-RateLimit-Remaining: 297
X-RateLimit-Reset: 1700000060
Retry-After: 60   (only on 429 response)
```

---

## Authentication

All endpoints require `Authorization: Bearer <access_token>` header unless noted otherwise.

### POST /auth/register
Register a new tenant (public endpoint).
```json
// Request
{ "businessName": "Coffee Corner", "email": "owner@coffee.com", "password": "Str0ng!Pass", "phone": "+8801700000000" }

// Response 201
{ "success": true, "data": { "tenant": { "id": "...", "slug": "coffee-corner" }, "user": { "id": "...", "email": "..." } } }
```

### POST /auth/login
```json
// Request
{ "email": "owner@coffee.com", "password": "Str0ng!Pass" }

// Response 200
{ "success": true, "data": { "accessToken": "eyJ...", "user": { "id": "...", "name": "...", "roles": ["owner"] } } }
// Refresh token set as HttpOnly cookie
```

### POST /auth/refresh
```json
// No body needed — refresh token read from HttpOnly cookie
// Response 200: new accessToken returned, new refresh token cookie set
```

### POST /auth/logout
Revokes refresh token. Response 200.

### GET /auth/me
```json
// Response 200
{ "success": true, "data": { "id": "...", "name": "...", "email": "...", "roles": [...], "permissions": [...], "tenant": { "id": "...", "name": "..." } } }
```

### PUT /auth/password
```json
// Request
{ "currentPassword": "...", "newPassword": "..." }
```

---

## Tenant Management

**Permission:** `tenants:manage` (Super Admin only for most operations)

### GET /tenants — List all tenants (Super Admin)
### POST /tenants — Create tenant
### GET /tenants/:id — Get tenant details
### PATCH /tenants/:id — Update tenant settings
### DELETE /tenants/:id — Suspend tenant

---

## Branch Management

**Permission:** `branches:read` / `branches:write`

### GET /branches
```json
// Response 200
{ "success": true, "data": [{ "id": "...", "name": "Main Branch", "address": "...", "phone": "...", "status": "ACTIVE" }] }
```

### POST /branches
```json
// Request
{ "name": "Airport Branch", "address": "Terminal 1, DAC Airport", "phone": "+880...", "timezone": "Asia/Dhaka" }
```

### GET /branches/:id
### PATCH /branches/:id
### DELETE /branches/:id — Soft delete

---

## User Management

**Permission:** `users:manage`

### GET /users
### POST /users
```json
{ "name": "John Doe", "email": "john@business.com", "password": "...", "roleIds": ["uuid-cashier-role"], "branchId": "uuid" }
```
### GET /users/:id
### PATCH /users/:id
### DELETE /users/:id — Deactivate user

---

## Role & Permission Management

**Permission:** `roles:manage`

### GET /roles — List tenant roles
### POST /roles
```json
{ "name": "Senior Cashier", "description": "...", "permissions": ["orders:create", "orders:refund", "products:read"] }
```
### PATCH /roles/:id
### DELETE /roles/:id
### GET /permissions — List all available permissions

---

## Product Management

**Permission:** `products:read` / `products:write` / `products:delete`

### GET /products
Query params: `categoryId`, `type`, `search`, `barcode`, `isActive`, `industryMode`
```json
// Response
{ "data": [{ "id": "...", "name": "Cappuccino", "sku": "CAP-001", "price": "250.0000", "category": {...}, "variants": [...] }] }
```

### POST /products
```json
{
  "name": "Cappuccino",
  "categoryId": "uuid",
  "type": "SIMPLE",
  "sku": "CAP-001",
  "barcode": "1234567890123",
  "price": "250.00",
  "cost": "80.00",
  "industryMode": "CAFE",
  "modifierIds": ["uuid-size-modifier"]
}
```

### GET /products/:id
### PATCH /products/:id
### DELETE /products/:id

### GET /products/:id/variants — List product variants
### POST /products/:id/variants — Add variant
```json
{ "name": "Large", "sku": "CAP-L", "price": "300.00", "costPrice": "95.00" }
```

### GET /products/barcode/:barcode — Lookup by barcode (POS scanner)
### POST /products/:id/barcodes — Add additional barcode
### GET /products/search?q=cap — Full-text search (POS typeahead)

---

## Category Management

**Permission:** `products:read` / `products:write`

### GET /categories — Hierarchical category tree
### POST /categories
```json
{ "name": "Hot Beverages", "parentId": null, "sortOrder": 1 }
```
### PATCH /categories/:id
### DELETE /categories/:id
### PATCH /categories/reorder — Drag-and-drop reorder

---

## Inventory Management

**Permission:** `inventory:read` / `inventory:adjust`

### GET /inventory/stock
Query params: `warehouseId`, `productId`, `lowStock=true`
```json
// Response includes current quantity, reserved, available, batch info, expiry
```

### GET /inventory/movements
Paginated stock movement ledger. Query params: `type`, `productId`, `from`, `to`

### POST /inventory/adjustments — Manual stock adjustment
```json
{
  "warehouseId": "uuid",
  "reason": "CYCLE_COUNT",
  "notes": "Monthly count",
  "items": [{ "productId": "uuid", "variantId": "uuid", "expectedQty": 100, "actualQty": 94 }]
}
```

### GET /inventory/alerts — Low stock alerts
### PATCH /inventory/alerts/:id/acknowledge

---

## Warehouse Management

**Permission:** `inventory:read` / `inventory:write`

### GET /warehouses
### POST /warehouses
```json
{ "name": "Main Store", "branchId": "uuid", "type": "RETAIL", "isDefault": true }
```
### PATCH /warehouses/:id
### POST /inventory/transfers — Transfer stock between warehouses
```json
{ "fromWarehouseId": "uuid", "toWarehouseId": "uuid", "items": [{ "productId": "uuid", "quantity": 50 }], "notes": "Branch replenishment" }
```

---

## Supplier Management

**Permission:** `suppliers:read` / `suppliers:write`

### GET /suppliers
### POST /suppliers
```json
{ "name": "Coffee Bean Co.", "contactPerson": "...", "email": "...", "phone": "...", "paymentTerms": "NET30" }
```
### GET /suppliers/:id
### PATCH /suppliers/:id

---

## Purchase Orders

**Permission:** `purchases:read` / `purchases:write`

### GET /purchase-orders
Query params: `status`, `supplierId`, `from`, `to`

### POST /purchase-orders
```json
{
  "supplierId": "uuid",
  "branchId": "uuid",
  "expectedDate": "2026-12-01",
  "items": [{ "productId": "uuid", "quantity": 100, "unitCost": "45.00" }],
  "notes": "Monthly restock"
}
```

### PATCH /purchase-orders/:id — Update status (DRAFT -> ORDERED -> PARTIAL -> RECEIVED)
### POST /purchase-orders/:id/receive — Receive items (triggers stock movement)
```json
{ "warehouseId": "uuid", "items": [{ "purchaseOrderItemId": "uuid", "receivedQty": 95, "batchNumber": "B001", "expiryDate": "2027-06-01" }] }
```

---

## Recipe Management

**Permission:** `recipes:read` / `recipes:write`

### GET /recipes
### POST /recipes
```json
{
  "productId": "uuid",
  "name": "Cappuccino Recipe",
  "yield": 1,
  "unit": "CUP",
  "ingredients": [
    { "ingredientId": "uuid-espresso", "quantity": "0.018", "unit": "KG", "wastePercent": "2" },
    { "ingredientId": "uuid-milk", "quantity": "0.150", "unit": "LITER", "wastePercent": "5" }
  ]
}
```
### GET /recipes/:id
### PATCH /recipes/:id

---

## Order Management

**Permission:** `orders:create` / `orders:read` / `orders:update`

### GET /orders
Query params: `status`, `type`, `branchId`, `from`, `to`, `cashierId`

### POST /orders — Create new order (from POS)
```json
{
  "type": "DINE_IN",
  "tableId": "uuid",
  "customerId": "uuid",
  "items": [
    {
      "productId": "uuid",
      "variantId": "uuid",
      "quantity": 2,
      "unitPrice": "250.00",
      "modifiers": [{ "modifierId": "uuid", "optionId": "uuid", "name": "Large", "price": "50.00" }]
    }
  ],
  "discountAmount": "0.00",
  "notes": "Extra hot"
}
```

### GET /orders/:id
### PATCH /orders/:id/status — Update order status
```json
{ "status": "PREPARING" }
// Valid transitions: PENDING -> CONFIRMED -> PREPARING -> READY -> SERVED -> CLOSED
```
### PATCH /orders/:id/items/:itemId/status — Update individual item status (KDS)
### POST /orders/:id/void — Void order (requires permission)

---

## POS Terminal

**Permission:** `pos:access` (requires open cash session)

### GET /pos/sessions — Get current open session for device
### POST /pos/sessions — Open cash session
```json
{ "branchId": "uuid", "deviceId": "uuid", "openingBalance": "5000.00" }
```

### PATCH /pos/sessions/:id/close — Close cash session
```json
{ "closingBalance": "12750.00", "notes": "End of day" }
// Response includes: expectedBalance, difference, z-report data
```

### GET /pos/sessions/:id/report — X-report (mid-shift) or Z-report (end of shift)

---

## Payment Processing

**Permission:** `payments:process`

### POST /payments — Process payment for order
```json
{
  "orderId": "uuid",
  "sessionId": "uuid",
  "type": "SPLIT",
  "splits": [
    { "method": "CASH", "amount": "300.00" },
    { "method": "CARD", "amount": "200.00", "referenceNo": "TXN-123" }
  ]
}
```

### GET /payments/:id — Get payment details
### POST /payments/cash — Record simple cash payment
```json
{ "orderId": "uuid", "sessionId": "uuid", "amount": "500.00", "tendered": "1000.00" }
// Response includes change amount
```

---

## Refund Management

**Permission:** `orders:refund`

### GET /refunds
### POST /refunds — Issue refund
```json
{ "orderId": "uuid", "paymentId": "uuid", "amount": "250.00", "reason": "Customer complaint", "restockItems": true }
```
### GET /refunds/:id

---

## Receipt Generation

**Permission:** `orders:read`

### GET /receipts/:orderId — Get receipt for order
### POST /receipts/:orderId/print — Send to thermal printer
```json
{ "printerType": "THERMAL_80", "copies": 1 }
```
### GET /receipts/:orderId/pdf — Download PDF receipt
### GET /receipts/:orderId/invoice — Download A4 invoice PDF
### POST /receipts/:orderId/email — Email receipt to customer

---

## Customer CRM

**Permission:** `customers:read` / `customers:write`

### GET /customers
Query params: `search`, `groupId`, `minSpent`, `createdFrom`

### POST /customers
```json
{ "name": "Ahmed Hossain", "phone": "+8801711111111", "email": "ahmed@email.com", "address": "Dhaka" }
```

### GET /customers/:id — Full profile with order history, loyalty points
### PATCH /customers/:id
### GET /customers/phone/:phone — Quick lookup by phone (POS)

---

## Loyalty Management

**Permission:** `loyalty:manage`

### GET /loyalty/programs — Active loyalty programs
### POST /loyalty/programs — Create program
```json
{ "name": "Coffee Club", "pointsPerAmount": "1", "amountPerPoint": "10.00", "minRedemption": 100 }
```
### GET /customers/:id/loyalty — Customer loyalty balance and history
### POST /loyalty/transactions/earn — Manually award points
### POST /loyalty/transactions/redeem — Redeem points at checkout

---

## Table & Dining Management

**Permission:** `tables:read` / `tables:write`

### GET /dining-areas — List areas with tables
### POST /dining-areas — Create dining area
### GET /tables — All tables with current status
### POST /tables
```json
{ "areaId": "uuid", "number": "A1", "capacity": 4 }
```
### PATCH /tables/:id/status
```json
{ "status": "AVAILABLE" }
// Statuses: AVAILABLE, OCCUPIED, RESERVED, CLEANING
```
### POST /tables/:id/merge — Merge tables (combine orders)
### POST /tables/:id/split — Split bill

---

## Employee Management

**Permission:** `employees:read` / `employees:write`

### GET /employees
### POST /employees
```json
{ "name": "...", "employeeNumber": "EMP-001", "branchId": "uuid", "role": "BARISTA", "salary": "15000.00", "salaryType": "MONTHLY", "joinDate": "2026-01-01" }
```
### GET /employees/:id
### PATCH /employees/:id

---

## Attendance Management

**Permission:** `attendance:manage`

### GET /attendance — Attendance logs
Query params: `employeeId`, `branchId`, `from`, `to`

### POST /attendance/clock-in
```json
{ "employeeId": "uuid", "branchId": "uuid" }
```
### POST /attendance/clock-out
```json
{ "attendanceId": "uuid" }
```

---

## Payroll Management

**Permission:** `payroll:process`

### GET /payroll — Payroll records
### POST /payroll/generate — Generate payroll for period
```json
{ "branchId": "uuid", "period": "2026-11", "employeeIds": ["uuid1", "uuid2"] }
```
### POST /payroll/:id/approve — Approve payroll
### POST /payroll/:id/process — Mark as paid

---

## Expense Management

**Permission:** `expenses:read` / `expenses:write`

### GET /expenses
### POST /expenses
```json
{ "categoryId": "uuid", "amount": "2500.00", "description": "Utility bill", "date": "2026-11-24", "paymentMethod": "CASH" }
```
### GET /expenses/:id
### PATCH /expenses/:id/approve

---

## Accounting

**Permission:** `accounting:read` / `accounting:post`

### GET /accounts — Chart of accounts
### POST /accounts — Create account
```json
{ "code": "4001", "name": "Sales Revenue", "type": "REVENUE", "normalBalance": "CREDIT" }
```
### GET /journal-entries
Query params: `status`, `type`, `from`, `to`, `accountId`

### POST /journal-entries — Create manual journal entry
```json
{
  "description": "Month-end accrual",
  "lines": [
    { "accountId": "uuid-expense", "debitAmount": "10000.00", "creditAmount": "0.00", "description": "Rent expense" },
    { "accountId": "uuid-payable", "debitAmount": "0.00", "creditAmount": "10000.00", "description": "Rent payable" }
  ]
}
```

### POST /journal-entries/:id/post — Post journal entry (validates debits = credits)
### POST /journal-entries/:id/reverse — Reverse a posted entry

### GET /periods — Accounting periods
### POST /periods — Create new period
### PATCH /periods/:id/close — Lock period (no further entries)

---

## Financial Reports

**Permission:** `reports:financial`

### GET /reports/pl — Profit & Loss Statement
Query params: `from`, `to`, `branchId`, `compareFrom`, `compareTo`
```json
// Response includes: revenue, cogs, grossProfit, operatingExpenses, operatingProfit, otherIncome, netProfit
// All broken down by category with period-over-period comparison
```

### GET /reports/balance-sheet
Query params: `asOf` (date)

### GET /reports/cash-flow
Query params: `from`, `to`

### GET /reports/trial-balance
Query params: `from`, `to`

### GET /reports/tax
Query params: `from`, `to` — VAT/tax report for Mushak-6.3

### GET /reports/sales-summary
Query params: `from`, `to`, `groupBy` (day|week|month)

---

## Business Analytics

**Permission:** `reports:analytics`

### GET /analytics/sales
Query params: `from`, `to`, `branchId`, `groupBy`

### GET /analytics/products
Top/bottom products by revenue, quantity, margin.

### GET /analytics/customers
Customer lifetime value, visit frequency, churn risk.

### GET /analytics/inventory
Inventory turnover, days-on-hand, slow movers.

### GET /analytics/employees
Sales per employee, transaction count, average order value.

---

## AI Business Advisor

**Permission:** `ai:access`

### GET /ai/insights — Latest AI insights for tenant
```json
// Response: [{ "type": "SALES_FORECAST", "title": "Weekend Sales Expected +23%", "summary": "...", "confidence": 0.82, "period": "...", "generatedAt": "..." }]
```

### POST /ai/forecast
```json
{ "type": "SALES", "horizon": 7, "branchId": "uuid" }
// Returns 7-day sales forecast with confidence intervals
```

### POST /ai/recommendations/purchase
Returns AI-generated purchase recommendations based on sales velocity and stock levels.

### POST /ai/query — Natural language query
```json
{ "query": "What were my top 5 products last month in Dhaka branch?" }
// AI queries tenant-scoped data and returns natural language response + data table
```

**AI Safety Rules:**
- AI endpoints are **read-only** — AI cannot modify financial or inventory data
- All AI queries are scoped to the authenticated tenant
- PII is masked before sending to AI provider
- AI insights include data period and confidence level

---

## Notification Management

**Permission:** `notifications:read`

### GET /notifications — User notifications (paginated)
### PATCH /notifications/:id/read
### PATCH /notifications/read-all
### DELETE /notifications/:id

---

## Offline Sync API

**Permission:** `sync:write` (requires valid device registration)

### POST /sync/events — Submit batch of offline events
```json
{
  "deviceId": "DEV-001",
  "events": [
    {
      "idempotencyKey": "DEV-001-20261124-000001",
      "eventType": "ORDER_CREATED",
      "payload": { "order": { ... } },
      "createdAt": "2026-11-24T10:00:00Z"
    }
  ]
}
```

### GET /sync/status — Get sync status and pending conflicts
### GET /sync/data/products — Full product cache for offline (compressed)
### GET /sync/data/customers — Customer cache for offline
### POST /sync/conflicts/:id/resolve — Resolve a sync conflict
```json
{ "resolution": "SERVER_WINS" | "LOCAL_WINS" | "MANUAL", "mergedData": { ... } }
```

---

## SaaS Subscription Management

**Permission:** `subscriptions:manage` (Tenant Owner) / Super Admin

### GET /subscriptions/current — Current tenant subscription
### GET /plans — Available subscription plans
### POST /subscriptions/upgrade
```json
{ "planId": "uuid-pro-plan", "billingCycle": "ANNUAL" }
```

---

## Super Admin APIs

**Permission:** Super Admin role only (separate auth context)

### GET /admin/tenants — All tenants with usage metrics
### GET /admin/tenants/:id — Detailed tenant info
### PATCH /admin/tenants/:id/suspend
### PATCH /admin/tenants/:id/activate
### GET /admin/metrics — Platform-wide metrics
### POST /admin/tenants/:id/impersonate — Generate impersonation token (audited)

---

## System Settings

**Permission:** `settings:manage`

### GET /settings — All settings for tenant/branch
### PATCH /settings — Bulk update settings
```json
{
  "currency": "BDT",
  "currencySymbol": "?",
  "taxRate": "0.1500",
  "serviceChargeRate": "0.0500",
  "industryMode": "CAFE",
  "receiptFooter": "Thank you for visiting!",
  "language": "bn"
}
```

---

## WebSocket Events

**Namespace:** `/orders`
```
order:created         — New order placed
order:updated         — Order details changed
order:status_changed  — Status transition (PENDING -> PREPARING etc.)
order:item_ready      — Individual item ready
order:closed          — Order completed and paid
```

**Namespace:** `/kitchen`
```
kitchen:new_order     — New order ticket for kitchen
kitchen:item_bumped   — Item marked done from KDS
kitchen:order_recalled — Order recalled to screen
```

**Namespace:** `/barista`
```
barista:new_drink     — New beverage order for barista station
barista:item_bumped   — Item completed
```

**Namespace:** `/notifications`
```
notification:new      — New notification for user
sync:required         — Server requests client to sync
inventory:alert       — Low stock alert triggered
```

All WebSocket connections require valid JWT in handshake auth.

---

## Error Codes

| Code | Meaning |
|------|---------|
| `VALIDATION_ERROR` | Input failed Zod validation |
| `AUTH_FAILED` | Invalid credentials |
| `TOKEN_EXPIRED` | Access token expired |
| `REFRESH_TOKEN_REUSED` | Refresh token reuse detected — all sessions terminated |
| `TENANT_NOT_FOUND` | Tenant does not exist |
| `TENANT_SUSPENDED` | Tenant account is suspended |
| `PERMISSION_DENIED` | Insufficient permissions |
| `RESOURCE_NOT_FOUND` | Requested resource does not exist |
| `RESOURCE_CONFLICT` | Duplicate SKU, barcode, etc. |
| `INSUFFICIENT_STOCK` | Not enough stock for the operation |
| `CASH_SESSION_NOT_OPEN` | POS operation requires open cash session |
| `PAYMENT_FAILED` | Payment gateway rejected the transaction |
| `PAYMENT_UNVERIFIED` | Payment confirmation not received from gateway |
| `DUPLICATE_TRANSACTION` | Idempotency key already processed |
| `JOURNAL_IMBALANCED` | Debits do not equal credits |
| `PERIOD_CLOSED` | Accounting period is locked |
| `POSTED_ENTRY_IMMUTABLE` | Cannot modify a posted journal entry |
| `PLAN_LIMIT_EXCEEDED` | Feature or resource limit for subscription plan |
| `RATE_LIMIT_EXCEEDED` | Too many requests |
| `SYNC_CONFLICT` | Offline sync conflict requiring manual resolution |
