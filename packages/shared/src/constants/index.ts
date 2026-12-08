// NEXORA POS — Shared Constants

export const APP_NAME = 'NEXORA POS';
export const APP_VERSION = '0.1.0';
export const API_VERSION = 'v1';

// Financial precision
export const MONEY_PRECISION = 4;      // Decimal places for storage
export const DISPLAY_PRECISION = 2;   // Decimal places for display

// Pagination
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Auth
export const ACCESS_TOKEN_EXPIRY = '15m';
export const REFRESH_TOKEN_EXPIRY = '7d';
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// POS
export const MAX_CART_ITEMS = 100;
export const MAX_DISCOUNT_PERCENT = 100;

// Offline sync
export const MAX_SYNC_ATTEMPTS = 5;
export const SYNC_RETRY_BASE_MS = 1000;  // 1 second base for exponential backoff
export const IDEMPOTENCY_KEY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Pagination limits by plan
export const PLAN_LIMITS = {
  FREE:       { maxBranches: 1, maxUsers: 3,  maxProducts: 100 },
  STARTER:    { maxBranches: 1, maxUsers: 10, maxProducts: 500 },
  PRO:        { maxBranches: 5, maxUsers: 50, maxProducts: 5000 },
  ENTERPRISE: { maxBranches: 999, maxUsers: 999, maxProducts: 999999 },
} as const;

// System permission codes
export const PERMISSIONS = {
  // Products
  PRODUCTS_READ:   'products:read',
  PRODUCTS_WRITE:  'products:write',
  PRODUCTS_DELETE: 'products:delete',
  // Orders
  ORDERS_CREATE:   'orders:create',
  ORDERS_READ:     'orders:read',
  ORDERS_VOID:     'orders:void',
  ORDERS_REFUND:   'orders:refund',
  // Inventory
  INVENTORY_READ:   'inventory:read',
  INVENTORY_ADJUST: 'inventory:adjust',
  // Reports
  REPORTS_SALES:     'reports:sales',
  REPORTS_FINANCIAL: 'reports:financial',
  REPORTS_ANALYTICS: 'reports:analytics',
  // Accounting
  ACCOUNTING_READ: 'accounting:read',
  ACCOUNTING_POST: 'accounting:post',
  // Admin
  USERS_MANAGE:    'users:manage',
  ROLES_MANAGE:    'roles:manage',
  SETTINGS_MANAGE: 'settings:manage',
  BRANCHES_MANAGE: 'branches:manage',
  // HR
  EMPLOYEES_READ:   'employees:read',
  EMPLOYEES_WRITE:  'employees:write',
  PAYROLL_PROCESS:  'payroll:process',
  // AI
  AI_ACCESS: 'ai:access',
} as const;

// System role names
export const SYSTEM_ROLES = {
  OWNER:           'Owner',
  MANAGER:         'Manager',
  CASHIER:         'Cashier',
  KITCHEN_STAFF:   'Kitchen Staff',
  INVENTORY_STAFF: 'Inventory Staff',
} as const;

// Error codes
export const ERROR_CODES = {
  VALIDATION_ERROR:         'VALIDATION_ERROR',
  AUTH_FAILED:              'AUTH_FAILED',
  TOKEN_EXPIRED:            'TOKEN_EXPIRED',
  REFRESH_TOKEN_REUSED:     'REFRESH_TOKEN_REUSED',
  TENANT_NOT_FOUND:         'TENANT_NOT_FOUND',
  TENANT_SUSPENDED:         'TENANT_SUSPENDED',
  PERMISSION_DENIED:        'PERMISSION_DENIED',
  RESOURCE_NOT_FOUND:       'RESOURCE_NOT_FOUND',
  RESOURCE_CONFLICT:        'RESOURCE_CONFLICT',
  INSUFFICIENT_STOCK:       'INSUFFICIENT_STOCK',
  CASH_SESSION_NOT_OPEN:    'CASH_SESSION_NOT_OPEN',
  PAYMENT_FAILED:           'PAYMENT_FAILED',
  PAYMENT_UNVERIFIED:       'PAYMENT_UNVERIFIED',
  DUPLICATE_TRANSACTION:    'DUPLICATE_TRANSACTION',
  JOURNAL_IMBALANCED:       'JOURNAL_IMBALANCED',
  PERIOD_CLOSED:            'PERIOD_CLOSED',
  POSTED_ENTRY_IMMUTABLE:   'POSTED_ENTRY_IMMUTABLE',
  PLAN_LIMIT_EXCEEDED:      'PLAN_LIMIT_EXCEEDED',
  RATE_LIMIT_EXCEEDED:      'RATE_LIMIT_EXCEEDED',
  SYNC_CONFLICT:            'SYNC_CONFLICT',
} as const;

// Default Chart of Accounts codes
export const COA_CODES = {
  // Assets
  CASH:              '1001',
  BANK:              '1002',
  ACCOUNTS_RECEIVABLE: '1100',
  INVENTORY:         '1200',
  // Liabilities
  ACCOUNTS_PAYABLE:  '2001',
  SALES_TAX_PAYABLE: '2100',
  // Revenue
  SALES_REVENUE:     '4001',
  SERVICE_REVENUE:   '4002',
  // COGS
  COST_OF_GOODS_SOLD: '5001',
  // Expenses
  OPERATING_EXPENSES: '6001',
  PAYROLL_EXPENSE:   '6100',
  RENT_EXPENSE:      '6200',
  UTILITY_EXPENSE:   '6300',
} as const;
