// NEXORA POS â€” Shared TypeScript Types
// All financial values are strings to prevent float precision issues
// Use Decimal.js on the client side for arithmetic

export type UUID = string;
export type ISODate = string; // ISO 8601 datetime string
export type DecimalString = string; // e.g. "1250.5000"

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ValidationDetail[];
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

export interface ValidationDetail {
  field: string;
  message: string;
}

// ============================================================
// Auth Types
// ============================================================

export interface JwtPayload {
  sub: UUID;         // userId
  tid: UUID;         // tenantId
  roles: string[];
  permissions: string[];
  bid?: UUID;        // branchId (if branch-scoped session)
  sid: UUID;         // sessionId
  iat: number;
  exp: number;
}

export interface LoginResponse {
  accessToken: string;
  user: UserProfile;
}

export interface UserProfile {
  id: UUID;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  roles: string[];
  permissions: string[];
  tenant?: TenantInfo;
  isSuperAdmin: boolean;
}

export interface TenantInfo {
  id: UUID;
  name: string;
  slug: string;
  logoUrl?: string;
  industryMode: IndustryMode;
  currency: string;
  currencySymbol: string;
  language: string;
  timezone: string;
}

// ============================================================
// Enums (mirror Prisma enums for frontend use)
// ============================================================

export enum IndustryMode {
  CAFE = 'CAFE',
  RESTAURANT = 'RESTAURANT',
  SUPERMARKET = 'SUPERMARKET',
  RETAIL = 'RETAIL',
  HOTEL = 'HOTEL',
  BAKERY = 'BAKERY',
  GENERAL = 'GENERAL',
}

export enum OrderType {
  DINE_IN = 'DINE_IN',
  TAKEAWAY = 'TAKEAWAY',
  DELIVERY = 'DELIVERY',
  ONLINE = 'ONLINE',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  SERVED = 'SERVED',
  CLOSED = 'CLOSED',
  VOIDED = 'VOIDED',
  REFUNDED = 'REFUNDED',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  BKASH = 'BKASH',
  NAGAD = 'NAGAD',
  ROCKET = 'ROCKET',
  SSLCOMMERZ = 'SSLCOMMERZ',
  COMPLIMENTARY = 'COMPLIMENTARY',
  CREDIT = 'CREDIT',
  MIXED = 'MIXED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum ProductType {
  SIMPLE = 'SIMPLE',
  VARIANT = 'VARIANT',
  COMPOSITE = 'COMPOSITE',
  SERVICE = 'SERVICE',
}

export enum StockMovementType {
  PURCHASE_IN = 'PURCHASE_IN',
  SALE_OUT = 'SALE_OUT',
  ADJUSTMENT_IN = 'ADJUSTMENT_IN',
  ADJUSTMENT_OUT = 'ADJUSTMENT_OUT',
  TRANSFER_IN = 'TRANSFER_IN',
  TRANSFER_OUT = 'TRANSFER_OUT',
  RETURN_IN = 'RETURN_IN',
  WASTE = 'WASTE',
  PRODUCTION_IN = 'PRODUCTION_IN',
  PRODUCTION_OUT = 'PRODUCTION_OUT',
}

export enum SyncStatus {
  ONLINE = 'ONLINE',
  OFFLINE = 'OFFLINE',
  SYNCING = 'SYNCING',
  SYNC_FAILED = 'SYNC_FAILED',
  SYNC_COMPLETE = 'SYNC_COMPLETE',
  CONFLICT = 'CONFLICT',
}

// ============================================================
// Product Types
// ============================================================

export interface Category {
  id: UUID;
  tenantId: UUID;
  name: string;
  namebn?: string;
  parentId?: UUID;
  sortOrder: number;
  imageUrl?: string;
  color?: string;
  isActive: boolean;
  children?: Category[];
}

export interface Product {
  id: UUID;
  tenantId: UUID;
  categoryId?: UUID;
  category?: Pick<Category, 'id' | 'name'>;
  name: string;
  namebn?: string;
  description?: string;
  type: ProductType;
  sku?: string;
  barcode?: string;
  basePrice: DecimalString;
  costPrice: DecimalString;
  taxRate: DecimalString;
  imageUrl?: string;
  unit: string;
  isActive: boolean;
  isFavorite: boolean;
  trackInventory: boolean;
  variants?: ProductVariant[];
}

export interface ProductVariant {
  id: UUID;
  productId: UUID;
  name: string;
  sku?: string;
  barcode?: string;
  price: DecimalString;
  costPrice: DecimalString;
  attributes: Record<string, string>;
  isActive: boolean;
}

export interface ModifierGroup {
  id: UUID;
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: ModifierOption[];
}

export interface ModifierOption {
  id: UUID;
  name: string;
  price: DecimalString;
  isDefault: boolean;
}

// ============================================================
// POS / Cart Types
// ============================================================

export interface CartItem {
  id: string;             // Local cart item ID (UUID)
  productId: UUID;
  variantId?: UUID;
  name: string;
  sku?: string;
  quantity: number;
  unitPrice: DecimalString;
  discountAmount: DecimalString;
  taxAmount: DecimalString;
  total: DecimalString;
  notes?: string;
  selectedModifiers: SelectedModifier[];
  imageUrl?: string;
}

export interface SelectedModifier {
  groupId: UUID;
  groupName: string;
  optionId: UUID;
  optionName: string;
  price: DecimalString;
}

export interface Cart {
  items: CartItem[];
  customerId?: UUID;
  customerName?: string;
  tableId?: UUID;
  orderType: OrderType;
  discountType?: 'PERCENT' | 'FIXED';
  discountValue: DecimalString;
  notes?: string;
  // Computed
  subtotal: DecimalString;
  discountAmount: DecimalString;
  taxAmount: DecimalString;
  serviceCharge: DecimalString;
  total: DecimalString;
}

// ============================================================
// Order Types
// ============================================================

export interface Order {
  id: UUID;
  tenantId: UUID;
  branchId: UUID;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  tableId?: UUID;
  customerId?: UUID;
  customer?: Pick<Customer, 'id' | 'name' | 'phone'>;
  items: OrderItem[];
  subtotal: DecimalString;
  discountAmount: DecimalString;
  taxAmount: DecimalString;
  serviceChargeAmount: DecimalString;
  total: DecimalString;
  paidAmount: DecimalString;
  notes?: string;
  createdAt: ISODate;
  closedAt?: ISODate;
}

export interface OrderItem {
  id: UUID;
  productId: UUID;
  variantId?: UUID;
  name: string;
  quantity: number;
  unitPrice: DecimalString;
  discountAmount: DecimalString;
  taxAmount: DecimalString;
  total: DecimalString;
  notes?: string;
  status: string;
  modifiers: OrderItemModifier[];
}

export interface OrderItemModifier {
  groupId: UUID;
  optionId: UUID;
  name: string;
  price: DecimalString;
}

// ============================================================
// Payment Types
// ============================================================

export interface PaymentSplit {
  method: PaymentMethod;
  amount: DecimalString;
  referenceNo?: string;
}

export interface CreatePaymentDto {
  orderId: UUID;
  sessionId: UUID;
  method: PaymentMethod;
  amount: DecimalString;
  tendered?: DecimalString;
  splits?: PaymentSplit[];
  idempotencyKey: string;
}

// ============================================================
// Customer Types
// ============================================================

export interface Customer {
  id: UUID;
  tenantId: UUID;
  name: string;
  phone?: string;
  email?: string;
  loyaltyPoints: number;
  totalSpent: DecimalString;
  visitCount: number;
  isActive: boolean;
}

// ============================================================
// Inventory Types
// ============================================================

export interface StockItem {
  id: UUID;
  tenantId: UUID;
  warehouseId: UUID;
  productId: UUID;
  variantId?: UUID;
  quantity: DecimalString;
  reservedQty: DecimalString;
  availableQty: DecimalString;  // quantity - reservedQty
  batchNumber?: string;
  expiryDate?: ISODate;
  costPrice: DecimalString;
}

export interface StockMovement {
  id: UUID;
  tenantId: UUID;
  warehouseId: UUID;
  productId: UUID;
  type: StockMovementType;
  quantity: DecimalString;
  referenceType?: string;
  referenceId?: UUID;
  notes?: string;
  createdAt: ISODate;
}

// ============================================================
// Accounting Types
// ============================================================

export interface Account {
  id: UUID;
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE' | 'COGS';
  normalBalance: 'DEBIT' | 'CREDIT';
  isSystem: boolean;
  isActive: boolean;
  parentId?: UUID;
  children?: Account[];
}

export interface JournalLine {
  accountId: UUID;
  description?: string;
  debitAmount: DecimalString;
  creditAmount: DecimalString;
}

// ============================================================
// Offline / Sync Types
// ============================================================

export interface SyncEvent {
  id: string;
  eventType: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  status: 'PENDING' | 'PROCESSING' | 'SYNCED' | 'FAILED' | 'CONFLICT';
  attempts: number;
  createdAt: ISODate;
  lastAttemptAt?: ISODate;
  error?: string;
}

export interface SyncStatusInfo {
  status: SyncStatus;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncAt?: ISODate;
}

// ============================================================
// WebSocket Event Types
// ============================================================

export interface WsOrderEvent {
  event: 'order:created' | 'order:updated' | 'order:status_changed' | 'order:closed';
  data: {
    orderId: UUID;
    orderNumber: string;
    status: OrderStatus;
    branchId: UUID;
  };
}

export interface WsKitchenEvent {
  event: 'kitchen:new_order' | 'kitchen:item_bumped' | 'kitchen:order_recalled';
  data: {
    orderId: UUID;
    orderNumber: string;
    items: Array<{ id: UUID; name: string; quantity: number; notes?: string }>;
  };
}

export interface WsNotificationEvent {
  event: 'notification:new';
  data: {
    id: UUID;
    type: string;
    title: string;
    body: string;
  };
}
