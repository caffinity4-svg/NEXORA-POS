// Recipe (BOM) Auto-Deduction & CSV Export Engine for NEXORA POS
import { STORAGE_KEYS, isAppFactoryReset, loadCollection, saveCollection } from "./local-store";

export interface ProductRecipeIngredient {
  stockItemId?: string;
  ingredientName: string;
  qty: number;
  unit: "g" | "kg" | "ml" | "L" | "pcs";
}

/** Convert recipe quantity into the target inventory stock unit. */
export function convertRecipeUnit(qty: number, fromUnit: string, toUnit: string): number {
  const f = fromUnit.toLowerCase().trim();
  const t = toUnit.toLowerCase().trim();
  if (f === t) return qty;
  if (f === "g" && t === "kg") return qty / 1000;
  if (f === "kg" && t === "g") return qty * 1000;
  if (f === "ml" && t === "l") return qty / 1000;
  if (f === "l" && t === "ml") return qty * 1000;
  return qty;
}

/**
 * Deducts ingredient quantities from Inventory when a POS order completes,
 * calculates exact usage cost from each ingredient's Stock-In unit price,
 * and posts ADJUSTMENT_OUT audit movements.
 */
export function deductRecipeInventoryOnSale(
  orderNumber: string,
  soldItems: Array<{ productId: string; name: string; quantity: number }>
): { totalUsageCost: number; deductedCount: number } {
  if (typeof window === "undefined") return { totalUsageCost: 0, deductedCount: 0 };

  try {
    const products = loadCollection<any>(STORAGE_KEYS.PRODUCTS, []);
    const stock = loadCollection<any>(STORAGE_KEYS.INVENTORY, []);
    const movements = loadCollection<any>(STORAGE_KEYS.INVENTORY_MOVEMENTS, []);

    if (products.length === 0 || stock.length === 0) {
      return { totalUsageCost: 0, deductedCount: 0 };
    }

    let totalUsageCost = 0;
    let deductedCount = 0;
    const newMovements: any[] = [];
    const updatedStock = stock.map((s: any) => ({ ...s }));

    for (const sold of soldItems) {
      const prod = products.find(
        (p: any) => p.id === sold.productId || p.name?.toLowerCase() === sold.name?.toLowerCase()
      );
      const recipe: ProductRecipeIngredient[] = Array.isArray(prod?.recipe) ? prod.recipe : [];
      if (recipe.length === 0) continue;

      for (const ing of recipe) {
        const stockIdx = updatedStock.findIndex(
          (s: any) =>
            (ing.stockItemId && s.id === ing.stockItemId) ||
            s.product?.name?.toLowerCase() === ing.ingredientName.toLowerCase()
        );
        if (stockIdx === -1) continue;

        const targetStock = updatedStock[stockIdx];
        const stockUnit = targetStock.product?.unit || ing.unit;
        const perUnitInStock = convertRecipeUnit(Number(ing.qty) || 0, ing.unit, stockUnit);
        const totalDeduct = perUnitInStock * (Number(sold.quantity) || 1);
        if (totalDeduct <= 0) continue;

        const currentQty = parseFloat(targetStock.quantity) || 0;
        const unitCost = parseFloat(targetStock.costPrice) || 0;
        const usageCost = totalDeduct * unitCost;

        targetStock.quantity = Math.max(0, currentQty - totalDeduct).toFixed(3).replace(/\.?0+$/, "");
        totalUsageCost += usageCost;
        deductedCount += 1;

        newMovements.push({
          id: `mov-sale-${Date.now()}-${deductedCount}`,
          type: "ADJUSTMENT_OUT",
          quantity: `-${Number(totalDeduct.toFixed(3))} ${stockUnit}`,
          notes: `Auto-used for ${sold.quantity}x ${sold.name} (Order ${orderNumber})`,
          purchaseCost: usageCost.toFixed(2),
          createdAt: new Date().toLocaleString([], {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          createdAtIso: new Date().toISOString(),
          warehouse: targetStock.warehouse || { name: "Main Store" },
          product: { name: targetStock.product?.name || ing.ingredientName },
        });
      }
    }

    if (deductedCount > 0) {
      saveCollection(STORAGE_KEYS.INVENTORY, updatedStock);
      saveCollection(STORAGE_KEYS.INVENTORY_MOVEMENTS, [...newMovements, ...movements]);
      window.dispatchEvent(new Event("nexora-inventory-updated"));
    } else if (!isAppFactoryReset()) {
      // No recipe matched
    }

    return { totalUsageCost, deductedCount };
  } catch {
    return { totalUsageCost: 0, deductedCount: 0 };
  }
}

/** Downloads a 2D array of rows as a UTF-8 BOM CSV file (Excel-compatible). */
export function downloadCsvFile(filename: string, rows: Array<Array<string | number>>): void {
  if (typeof window === "undefined") return;
  const escapeCell = (v: string | number) => {
    const s = String(v ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvBody = rows.map((r) => r.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csvBody], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
