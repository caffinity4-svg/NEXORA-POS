# NEXORA POS — Security Policy & Implementation Guide

> **Version:** 1.0.0 | **Last Updated:** 2026-11-24

---

## 1. Security Philosophy

| Principle | Description |
|-----------|-------------|
| Defense in Depth | Multiple independent layers; one breach does not compromise the system |
| Zero Trust | Always verify identity, tenant, permissions, and input |
| Least Privilege | Minimum permissions for every user, service, and process |
| Secure by Default | Restrictive defaults; features must be explicitly unlocked |
| Fail Secure | On error, deny access rather than allow |
| Immutable Audit Trail | Every security event logged and cannot be modified |

---

## 2. Authentication Security

### 2.1 JWT Token Strategy

```
Access Token:  RS256, 15-minute expiry, memory-only storage
               Payload: userId, tenantId, roles[], permissions[], branchId

Refresh Token: Opaque 256-bit random, 7-day expiry
               Storage: HttpOnly Secure SameSite=Strict cookie
               DB: Stored as SHA-256 hash (never plaintext)
               Rotation: New pair issued on every use
               Family: Entire family invalidated on reuse detection
```

### 2.2 Password Security

- bcrypt hashing, cost factor 12
- Min 8 chars, max 128 chars (bcrypt DoS prevention)
- At least 1 uppercase, 1 lowercase, 1 digit, 1 special char
- Last 5 passwords cannot be reused (hashed history)
- Top 10,000 weak passwords blocklist
- Account lockout after 5 failed attempts (exponential: 15m -> 30m -> 1h -> 24h)
- Secure password reset: 32-byte random token, 1-hour TTL, single-use, stored as SHA-256 hash

### 2.3 Session Management

- Max 5 concurrent sessions per user
- Force-logout from any session
- Idle timeout: 30 minutes (sliding window)
- Redis session store: session:{sessionId} -> TTL 7 days

---

## 3. Authorization & Access Control

### 3.1 Tenant Isolation — CRITICAL

> **NEVER trust tenant_id from browser/request. ALWAYS derive from verified JWT claims.**

```typescript
// NestJS Interceptor — runs on EVERY request
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    // tenantId ALWAYS comes from verified JWT — never from request body/query/headers
    request.tenantId = request.user.tenantId;
    PrismaService.setTenantContext(request.user.tenantId);
    return next.handle();
  }
}
```

### 3.2 PostgreSQL Row Level Security (RLS)

```sql
-- Enable RLS on every tenant-owned table
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
-- (all 50+ tenant-owned tables follow the same pattern)

CREATE POLICY tenant_isolation ON products
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);

-- App role cannot bypass RLS
CREATE ROLE nexora_app NOINHERIT;
-- Admin role (migrations only) bypasses RLS
CREATE ROLE nexora_migrate BYPASSRLS;
```

### 3.3 Role Hierarchy

```
Super Admin (platform-wide)
  +-- Tenant Owner (all branches)
        +-- Manager (assigned branches)
              +-- Cashier (POS terminal)
              +-- Kitchen Staff (KDS only)
              +-- Inventory Staff (inventory module)
```

### 3.4 Permission Format: resource:action

```
products:read    products:write    products:delete
orders:create    orders:refund     orders:void
inventory:adjust inventory:transfer
reports:financial accounting:post
payroll:process  users:manage      settings:manage
```

### 3.5 NestJS Guards (applied in order)

```typescript
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard, PermissionsGuard)
@Roles('manager', 'owner')
@RequirePermissions('products:write')
async createProduct() { ... }
```

---

## 4. Input Validation

- Zod validation on ALL API inputs via global ZodValidationPipe
- Unknown fields stripped (never passed through)
- Strings trimmed to prevent whitespace exploits
- Numbers bounded with explicit min/max/precision
- UUIDs validated before DB lookup
- Enums use allowlist validation
- Request body limit: 1MB
- File uploads: max 5MB per file, type/MIME validation

```typescript
const CreateProductSchema = z.object({
  name: z.string().min(1).max(255).trim(),
  price: z.string().regex(/^\d+\.\d{1,4}$/), // Decimal string
  categoryId: z.string().uuid(),
  barcode: z.string().max(50).optional(),
  // tenantId NEVER accepted from client — always from JWT
});
```

---

## 5. API Security

### 5.1 Rate Limiting

```
Global:          300 req/min per IP
Auth endpoints:   10 req/min per IP (strict)
POS terminal:   1000 req/min per IP (high volume)
Free tenants:    100 API calls/min
Pro tenants:    2000 API calls/min
```

### 5.2 Security Headers (Helmet.js)

```
Content-Security-Policy: default-src 'self'; script-src 'self'
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
```

### 5.3 CSRF Protection

- SameSite=Strict cookies prevent CSRF
- Origin header validation on all state-changing requests
- Double-submit cookie pattern for public endpoints

---

## 6. Financial Data Security

### 6.1 Immutability Rules

```typescript
// ILLEGAL — never edit/delete posted journals
await prisma.journalEntry.update({ where: { id }, data: { amount } }); // FORBIDDEN

// CORRECT — reversal-only correction pattern
async function correctJournalEntry(originalId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    const original = await tx.journalEntry.findUniqueOrThrow({ where: { id: originalId } });
    // 1. Create reversal entry (swap debits/credits)
    const reversal = await tx.journalEntry.create({ data: buildReversalOf(original, reason) });
    // 2. Create corrected entry
    const correction = await tx.journalEntry.create({ data: buildCorrection(...) });
    // 3. Mark original as reversed
    await tx.journalEntry.update({ where: { id: originalId }, data: { status: 'REVERSED', reversedBy: reversal.id } });
    return { reversal, correction };
  });
}
```

### 6.2 Decimal Arithmetic — Non-Negotiable

```typescript
// NEVER: const total = 1.1 + 2.2;  // = 3.3000000000000003
// ALWAYS:
import Decimal from 'decimal.js';
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });
const total = new Decimal('1.10').plus('2.20'); // = 3.30

// PostgreSQL: DECIMAL(18, 4) — never FLOAT or REAL
// Prisma schema: Decimal type — never Float
```

### 6.3 Payment Webhook Verification

```typescript
// NEVER mark payment successful without verified signature
async handleWebhook(payload: Buffer, signature: string) {
  const expected = crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new UnauthorizedException('Invalid webhook signature');
  }
  // Only now process the payment event
}
```

---

## 7. Secret Management

**Non-Negotiable Rules:**
- NEVER commit secrets to git (.env is gitignored)
- NEVER expose secrets in frontend code or Next.js public env vars
- NEVER log tokens, passwords, or API keys
- NEVER hardcode credentials in Dockerfiles or source code
- Rotate secrets on any suspected compromise immediately

| Secret Type | Rotation Frequency |
|-------------|-------------------|
| JWT RS256 key pair | Every 90 days |
| Database passwords | Every 90 days |
| Redis password | Every 180 days |
| Payment webhook secrets | On compromise |
| AI API keys | Every 180 days |

---

## 8. Audit Logging

Every state-changing operation is logged with:

```typescript
{
  id: uuid,
  tenantId: string,     // Always scoped
  userId: string,       // Who performed it
  action: AuditAction,  // e.g. JOURNAL_POSTED, REFUND_ISSUED
  resource: string,     // e.g. 'JournalEntry', 'Order'
  resourceId: string,
  oldValue: Json,       // Before-state snapshot
  newValue: Json,       // After-state snapshot
  ipAddress: string,
  userAgent: string,
  createdAt: DateTime,  // Write-once — no updatedAt
}
```

Audit logs are **append-only**. The DB application role has no UPDATE or DELETE privilege on the audit_logs table.

---

## 9. Infrastructure Security

```dockerfile
# Non-root containers
RUN addgroup -S nexora && adduser -S nexora -G nexora
USER nexora
```

```sql
-- Minimal DB privileges for app role
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO nexora_app;
-- NO DROP, TRUNCATE, or ALTER privileges
```

- DB and Redis never exposed to public internet
- Internal services communicate via private VPC
- Only ports 80/443 exposed externally
- All traffic through HTTPS (TLS 1.3 minimum)

---

## 10. Payment Security

- Never store raw card numbers, CVV, or expiry dates
- Use gateway tokenization (store token reference only)
- Idempotent payment processing via idempotency keys
- PCI DSS SAQ-A compliance (card data never touches our servers)
- Offline: cash-only — card/mobile payments require network connectivity

---

## 11. Offline Security

- IndexedDB sensitive data (customer PII, pricing) encrypted with AES-256-GCM using device-derived key
- Short-lived offline token (4 hours max), stored in memory only
- Sync endpoint validates: JWT valid, tenantId matches, idempotency key not reused
- Sync events include HMAC signature for tamper detection

---

## 12. Incident Response

| Level | Description | Response SLA |
|-------|-------------|--------------|
| P0 Critical | Active breach, data exfiltration, financial fraud | 15 minutes |
| P1 High | Auth bypass, tenant isolation failure | 1 hour |
| P2 Medium | Privilege escalation, XSS, CSRF | 4 hours |
| P3 Low | Information disclosure, minor vulnerability | 24 hours |

**Response Steps:** Detect ? Contain ? Investigate ? Remediate ? Notify ? Post-Mortem

Affected tenants notified within 72 hours (regulatory requirement).

---

## 13. Security Testing Checklist

- [ ] JWT RS256 implementation verified
- [ ] Refresh token rotation and family invalidation tested
- [ ] bcrypt cost factor 12 confirmed
- [ ] Account lockout tested (5 failed attempts)
- [ ] RLS policies verified (tenant A cannot read tenant B data)
- [ ] Rate limiting active on auth endpoints
- [ ] All inputs validated with Zod
- [ ] Security headers present in all responses
- [ ] CORS configured correctly
- [ ] Audit logging active for all state changes
- [ ] Payment webhook signature verification tested
- [ ] Decimal arithmetic used throughout financial calculations
- [ ] No secrets in environment-committed files
- [ ] dangerouslySetInnerHTML banned in frontend
- [ ] Idempotent payment processing verified
- [ ] Offline sync tamper detection working
- [ ] npm audit: no high/critical vulnerabilities

---

## 14. Compliance

**Bangladesh Financial Regulations:**
- NBR Mushak-6.3 VAT invoice format compliance
- 7-year mandatory retention for financial records
- Cannot delete posted journals or issued receipts

**GDPR-Aligned Data Rights:**
- Customer data export on request
- Customer data deletion on request (except legally-required financial records)
- Data minimization in collection
- Sub-processor data processing agreements (payment gateways, AI providers)

---

*This document must be reviewed before each production release. Last audit: Pending (Pre-Phase 1)*
