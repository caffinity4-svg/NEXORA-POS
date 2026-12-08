"use client";
import { create } from "zustand";
import Decimal from "decimal.js";
import { OrderType, type CartItem, type SelectedModifier } from "@nexora/shared";

interface PosTotals {
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  serviceCharge: string;
  total: string;
}

interface PosState {
  items: CartItem[];
  orderType: OrderType;
  tableId?: string;
  customerId?: string;
  customerName?: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: string;
  serviceChargeRate: string;
  notes: string;
  totals: PosTotals;

  addItem: (item: {
    productId: string;
    variantId?: string;
    name: string;
    sku?: string;
    unitPrice: string;
    taxRate?: string;
    imageUrl?: string;
    selectedModifiers?: SelectedModifier[];
  }) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  removeItem: (cartItemId: string) => void;
  setOrderType: (type: OrderType) => void;
  setTableId: (tableId?: string) => void;
  setCustomer: (customerName?: string, customerId?: string) => void;
  setDiscount: (type: "PERCENT" | "FIXED", value: string) => void;
  setServiceChargeRate: (rate: string) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;
}

function generateSafeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {}
  }
  return "cart-" + Math.random().toString(36).substring(2, 9) + "-" + Date.now();
}

function recalculate(
  items: CartItem[],
  discountType: "PERCENT" | "FIXED",
  discountValue: string,
  serviceChargeRate: string
): PosTotals {
  try {
    let subtotal = new Decimal(0);
    let taxAmount = new Decimal(0);

    for (const item of items) {
      const itemTot = new Decimal(item.total || "0");
      const itemTax = new Decimal(item.taxAmount || "0");
      subtotal = subtotal.plus(itemTot);
      taxAmount = taxAmount.plus(itemTax);
    }

    let discountAmount = new Decimal(0);
    const discVal = new Decimal(discountValue || "0");
    if (discVal.gt(0) && subtotal.gt(0)) {
      if (discountType === "PERCENT") {
        const clamped = Decimal.min(discVal, new Decimal(100));
        discountAmount = subtotal.times(clamped).div(100);
      } else {
        discountAmount = Decimal.min(discVal, subtotal);
      }
    }

    const afterDiscount = Decimal.max(new Decimal(0), subtotal.minus(discountAmount));
    const svcRate = new Decimal(serviceChargeRate || "0");
    const serviceCharge = afterDiscount.times(svcRate).div(100);
    const total = afterDiscount.plus(taxAmount).plus(serviceCharge);

    return {
      subtotal: subtotal.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      serviceCharge: serviceCharge.toFixed(2),
      total: total.toFixed(2),
    };
  } catch (err) {
    console.error("Recalculate error:", err);
    return {
      subtotal: "0.00",
      discountAmount: "0.00",
      taxAmount: "0.00",
      serviceCharge: "0.00",
      total: "0.00",
    };
  }
}

const EMPTY_TOTALS: PosTotals = {
  subtotal: "0.00",
  discountAmount: "0.00",
  taxAmount: "0.00",
  serviceCharge: "0.00",
  total: "0.00",
};

export const usePosStore = create<PosState>((set, get) => ({
  items: [],
  orderType: OrderType.DINE_IN,
  tableId: "T-01",
  customerName: "Walk-in Guest",
  customerId: undefined,
  discountType: "FIXED",
  discountValue: "0",
  serviceChargeRate: "0",
  notes: "",
  totals: EMPTY_TOTALS,

  addItem: (input) => {
    try {
      const state = get();
      const modifiers = Array.isArray(input.selectedModifiers) ? input.selectedModifiers : [];
      const modKey = modifiers.map((m) => m.optionId).sort().join(",");

      const existingIdx = state.items.findIndex(
        (i) =>
          i.productId === input.productId &&
          i.variantId === input.variantId &&
          (i.selectedModifiers || []).map((m) => m.optionId).sort().join(",") === modKey
      );

      const modifierExtra = modifiers.reduce(
        (sum, m) => sum.plus(new Decimal(m.price || 0)),
        new Decimal(0)
      );
      const effectiveUnitPrice = new Decimal(input.unitPrice || 0).plus(modifierExtra);
      const taxRate = new Decimal(input.taxRate || 0);

      let nextItems: CartItem[];
      if (existingIdx >= 0) {
        nextItems = state.items.map((item, idx) => {
          if (idx !== existingIdx) return item;
          const newQty = (item.quantity || 1) + 1;
          const lineTotal = effectiveUnitPrice.times(newQty);
          const lineTax = lineTotal.times(taxRate).div(100);
          return {
            ...item,
            quantity: newQty,
            total: lineTotal.toFixed(4),
            taxAmount: lineTax.toFixed(4),
          };
        });
      } else {
        const lineTotal = effectiveUnitPrice;
        const lineTax = lineTotal.times(taxRate).div(100);
        const newItem: CartItem = {
          id: generateSafeId(),
          productId: input.productId,
          variantId: input.variantId,
          name: input.name,
          sku: input.sku,
          quantity: 1,
          unitPrice: effectiveUnitPrice.toFixed(4),
          discountAmount: "0.0000",
          taxAmount: lineTax.toFixed(4),
          total: lineTotal.toFixed(4),
          selectedModifiers: modifiers,
          imageUrl: input.imageUrl,
        };
        nextItems = [...state.items, newItem];
      }

      set({
        items: nextItems,
        totals: recalculate(nextItems, state.discountType, state.discountValue, state.serviceChargeRate),
      });
    } catch (err) {
      console.error("Failed to add item to POS store:", err);
    }
  },

  updateQuantity: (cartItemId, quantity) => {
    try {
      const state = get();
      let nextItems: CartItem[];
      if (quantity <= 0) {
        nextItems = state.items.filter((i) => i.id !== cartItemId);
      } else {
        nextItems = state.items.map((item) => {
          if (item.id !== cartItemId) return item;
          const unit = new Decimal(item.unitPrice || 0);
          const oldTotal = new Decimal(item.total || 0);
          const oldTax = new Decimal(item.taxAmount || 0);
          const impliedTaxRate = oldTotal.gt(0) ? oldTax.div(oldTotal) : new Decimal(0);
          const lineTotal = unit.times(quantity);
          const lineTax = lineTotal.times(impliedTaxRate);
          return {
            ...item,
            quantity,
            total: lineTotal.toFixed(4),
            taxAmount: lineTax.toFixed(4),
          };
        });
      }

      set({
        items: nextItems,
        totals: recalculate(nextItems, state.discountType, state.discountValue, state.serviceChargeRate),
      });
    } catch (err) {
      console.error("Failed to update quantity:", err);
    }
  },

  removeItem: (cartItemId) => {
    try {
      const state = get();
      const nextItems = state.items.filter((i) => i.id !== cartItemId);
      set({
        items: nextItems,
        totals: recalculate(nextItems, state.discountType, state.discountValue, state.serviceChargeRate),
      });
    } catch (err) {
      console.error("Failed to remove item:", err);
    }
  },

  setOrderType: (orderType) => set({ orderType }),
  setTableId: (tableId) => set({ tableId }),
  setCustomer: (customerName, customerId) => set({ customerName, customerId }),

  setDiscount: (discountType, discountValue) => {
    const state = get();
    set({
      discountType,
      discountValue,
      totals: recalculate(state.items, discountType, discountValue, state.serviceChargeRate),
    });
  },

  setServiceChargeRate: (rate) => {
    const state = get();
    set({
      serviceChargeRate: rate,
      totals: recalculate(state.items, state.discountType, state.discountValue, rate),
    });
  },

  setNotes: (notes) => set({ notes }),

  clearCart: () =>
    set({
      items: [],
      discountType: "FIXED",
      discountValue: "0",
      notes: "",
      totals: EMPTY_TOTALS,
    }),
}));
