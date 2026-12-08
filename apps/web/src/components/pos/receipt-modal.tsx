"use client";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { formatMoney, cn } from "@/lib/utils";
import { kickCashDrawer } from "@/lib/cash-drawer";
import { STORAGE_KEYS } from "@/lib/local-store";

export interface ReceiptPayload {
  businessName: string;
  branchName: string;
  branchAddress?: string;
  branchPhone?: string;
  orderNumber: string;
  receiptNumber: string;
  orderType: string;
  items: Array<{
    name: string;
    qty: string | number;
    unitPrice: string;
    total: string;
  }>;
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  paid: string;
  change: string;
  method: string;
  issuedAt: string;
}

interface ReceiptModalProps {
  receipt: ReceiptPayload;
  onClose: () => void;
}

type PaperFormat = "58MM" | "80MM" | "A4";

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const [format, setFormat] = useState<PaperFormat>("80MM");
  const [slogan, setSlogan] = useState("");
  const [footerPolicy, setFooterPolicy] = useState("Thank you for your business!");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.THERMAL_CONFIG);
      if (raw) {
        const cfg = JSON.parse(raw);
        if (cfg.paperWidth === "58mm") setFormat("58MM");
        if (cfg.headerSlogan) setSlogan(cfg.headerSlogan);
        if (cfg.footerPolicy) setFooterPolicy(cfg.footerPolicy);
      }
    } catch {}
  }, []);

  const handlePrint = async () => {
    const res = await kickCashDrawer("BILL_PRINT");
    if (res.kicked) {
      toast.success("Bill printed & Cash Drawer Opened!");
    }
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-navy-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-pos">
        {/* Header Controls (hidden during print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-navy-900 dark:text-white">Receipt Preview</h3>
            <div className="flex rounded-lg bg-gray-100 dark:bg-navy-900 p-1 ml-2">
              {(["58MM", "80MM", "A4"] as PaperFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={cn(
                    "px-2.5 py-1 rounded text-xs font-semibold transition-all",
                    format === f
                      ? "bg-gold-500 text-navy-900"
                      : "text-gray-600 dark:text-navy-300"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-lg bg-navy-900 dark:bg-gold-500 text-white dark:text-navy-900 text-xs font-semibold hover:opacity-90"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg border border-gray-200 dark:border-navy-600 text-xs font-semibold text-gray-600 dark:text-navy-200"
            >
              Close
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper */}
        <div className="flex justify-center bg-gray-100 dark:bg-navy-950 p-4 rounded-xl overflow-auto max-h-[70vh] print:bg-white print:p-0 print:max-h-none">
          <div
            className={cn(
              "bg-white text-black shadow-sm border border-gray-200 print:shadow-none print:border-none",
              format === "58MM" && "w-[220px] p-3 font-mono text-[11px] leading-tight",
              format === "80MM" && "w-[300px] p-4 font-mono text-xs leading-snug",
              format === "A4" && "w-full max-w-[680px] p-8 font-sans text-sm"
            )}
          >
            {/* Store Header */}
            <div className={cn("text-center pb-3 border-b border-dashed border-gray-400", format === "A4" && "text-left flex justify-between items-start border-solid")}>
              <div>
                <h4 className={cn("font-bold uppercase tracking-wide", format === "A4" ? "text-xl" : "text-sm")}>
                  {receipt.businessName}
                </h4>
                <p className="text-gray-600">{receipt.branchName}</p>
                {receipt.branchAddress && <p className="text-gray-500 text-[11px]">{receipt.branchAddress}</p>}
                {receipt.branchPhone && <p className="text-gray-500 text-[11px]">Tel: {receipt.branchPhone}</p>}
              </div>
              <div className={cn(format === "A4" ? "text-right" : "mt-2")}>
                <p className="font-semibold">INVOICE / RECEIPT</p>
                <p className="text-[11px] text-gray-600">#{receipt.receiptNumber}</p>
                <p className="text-[11px] text-gray-600">Order: {receipt.orderNumber}</p>
                <p className="text-[11px] text-gray-500">
                  {new Date(receipt.issuedAt).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Line Items */}
            <div className="py-3 border-b border-dashed border-gray-400 space-y-1.5">
              {format === "A4" && (
                <div className="grid grid-cols-12 font-semibold text-xs text-gray-500 uppercase pb-1 border-b border-gray-200">
                  <span className="col-span-6">Item</span>
                  <span className="col-span-2 text-right">Qty</span>
                  <span className="col-span-2 text-right">Price</span>
                  <span className="col-span-2 text-right">Total</span>
                </div>
              )}
              {receipt.items.map((item, idx) =>
                format === "A4" ? (
                  <div key={idx} className="grid grid-cols-12 text-xs py-1">
                    <span className="col-span-6 font-medium">{item.name}</span>
                    <span className="col-span-2 text-right">{item.qty}</span>
                    <span className="col-span-2 text-right">{formatMoney(item.unitPrice)}</span>
                    <span className="col-span-2 text-right font-semibold">{formatMoney(item.total)}</span>
                  </div>
                ) : (
                  <div key={idx} className="flex justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="text-[10px] text-gray-500">
                        {item.qty} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <span className="font-semibold">{formatMoney(item.total)}</span>
                  </div>
                )
              )}
            </div>

            {/* Totals */}
            <div className="py-3 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatMoney(receipt.subtotal)}</span>
              </div>
              {Number(receipt.discount) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatMoney(receipt.discount)}</span>
                </div>
              )}
              {Number(receipt.tax) > 0 && (
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatMoney(receipt.tax)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1 border-t border-gray-300">
                <span>TOTAL</span>
                <span>{formatMoney(receipt.total)}</span>
              </div>
              <div className="flex justify-between text-[11px] pt-1">
                <span>Paid ({receipt.method})</span>
                <span>{formatMoney(receipt.paid)}</span>
              </div>
              {Number(receipt.change) > 0 && (
                <div className="flex justify-between text-[11px] font-semibold">
                  <span>Change</span>
                  <span>{formatMoney(receipt.change)}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-dashed border-gray-400 text-center text-[10px] text-gray-500">
              <p>Thank you for your business!</p>
              <p>Powered by NEXORA POS</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
