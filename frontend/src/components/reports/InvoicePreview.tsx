import * as React from "react";
import { Copy, Languages, MessageSquareText, Printer, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { api } from "@/services/api";
import type { Customer, Order } from "@/types";
import { formatCurrency, formatDate } from "@/utils/formatters";

interface InvoicePreviewProps {
  order: Order;
  customer?: Customer;
}

const LABELS = {
  en: {
    dir: "ltr" as const,
    storeSub: "Kiryana & Wholesale Store Management • Lahore Main Market",
    invoiceTitle: "Store Invoice",
    billedTo: "Billed To",
    paymentStatus: "Payment Status",
    method: "Method",
    product: "Product Name",
    qty: "Qty",
    unitPrice: "Unit Price",
    lineTotal: "Line Total",
    subtotal: "Subtotal",
    discount: "Discount",
    grandTotal: "Grand Total",
    changesTitle: "Invoice Revision Highlights",
    thanks: "Thank you for your business with SmartKhata-AI.",
  },
  ur: {
    dir: "rtl" as const,
    storeSub: "کریانہ اور ہول سیل اسٹور مینجمنٹ • لاہور مین مارکیٹ",
    invoiceTitle: "اسٹور انوائس / بل",
    billedTo: "گاہک کی تفصیلات",
    paymentStatus: "ادائیگی کی صورتحال",
    method: "طریقہ کار",
    product: "اشیاء کا نام",
    qty: "مقدار",
    unitPrice: "قیمت فی یونٹ",
    lineTotal: "کل قیمت",
    subtotal: "ذیلی کل",
    discount: "رعایت",
    grandTotal: "کل قابلِ ادا رقم",
    changesTitle: "انوائس میں کی گئی تبدیلیاں",
    thanks: "سمارٹ کھاتہ اے آئی کے ساتھ کاروبار کا شکریہ۔",
  },
};

export function InvoicePreview({ order, customer }: InvoicePreviewProps) {
  const { addToast } = useSmartKhataStore();
  const [lang, setLang] = React.useState<"en" | "ur">("en");
  const version = order.invoiceVersion || 1;
  const invoiceNumber = `INV-${order.id}-v${version}`;
  const t = LABELS[lang];

  const handleCopyWhatsApp = async () => {
    try {
      const res = await api.getOrderWhatsApp(order.id);
      await navigator.clipboard.writeText(res.whatsapp_message);
      addToast({ title: "WhatsApp message copied", variant: "success" });
    } catch {
      const fallback = `*SmartKhata-AI Order ${order.id} (v${version})*\nCustomer: ${order.customerName}\nTotal: ${formatCurrency(order.totalAmount)}`;
      await navigator.clipboard.writeText(fallback);
      addToast({ title: "WhatsApp summary copied", variant: "info" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-[#111827]">
            Invoice ({invoiceNumber})
          </h3>
          {version > 1 && <Badge variant="warning">Revised v{version}</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLang((prev) => (prev === "en" ? "ur" : "en"))}
          >
            <Languages className="h-4 w-4" />
            {lang === "en" ? "اردو انوائس (Urdu)" : "English Invoice"}
          </Button>
          <Button variant="outline" size="sm" onClick={handleCopyWhatsApp}>
            <MessageSquareText className="h-4 w-4 text-[#16A34A]" />
            <Copy className="h-3.5 w-3.5" />
            WhatsApp Confirm
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      <div
        dir={t.dir}
        className="print-only-area rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        {/* Store Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4D7C0F] text-white">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#111827]">SmartKhata-AI</h2>
              <p className="text-xs text-[#6B7280]">{t.storeSub}</p>
            </div>
          </div>

          <div className="sm:text-end">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t.invoiceTitle}
            </p>
            <p className="mt-0.5 text-lg font-bold text-[#4D7C0F]">{invoiceNumber}</p>
            <p className="text-xs text-[#6B7280]">Order Ref: {order.id}</p>
            <p className="text-xs text-[#6B7280]">Date: {formatDate(order.orderDate)}</p>
          </div>
        </div>

        {/* Highlighted Revision Changes (if v2+) */}
        {order.changeLog && order.changeLog.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <p className="font-semibold">{t.changesTitle} (v{version}):</p>
            <ul className="mt-1 list-disc space-y-0.5 ps-4">
              {order.changeLog.map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Customer Info */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl bg-[#F8FAF7] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t.billedTo}
            </p>
            <p className="mt-1 text-sm font-bold text-[#111827]">{order.customerName}</p>
            {customer?.shopName && (
              <p className="text-xs font-medium text-[#111827]">{customer.shopName}</p>
            )}
            <p className="text-xs text-[#6B7280]">
              {customer ? `${customer.phone} • ${customer.address}` : "Registered Buyer"}
            </p>
          </div>

          <div className="sm:text-end">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t.paymentStatus}
            </p>
            <div className="mt-1">
              <StatusBadge value={order.paymentStatus} />
            </div>
            <p className="mt-1 text-xs text-[#6B7280]">
              {t.method}: {order.paymentMethod}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-[#6B7280]">
                <th className="py-2.5 pe-4 font-semibold">#</th>
                <th className="py-2.5 pe-4 font-semibold">{t.product}</th>
                <th className="py-2.5 pe-4 font-semibold">{t.qty}</th>
                <th className="py-2.5 pe-4 font-semibold">{t.unitPrice}</th>
                <th className="py-2.5 text-end font-semibold">{t.lineTotal}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item, idx) => (
                <tr key={`${item.sku}-${idx}`}>
                  <td className="py-3 pe-4 text-xs text-[#6B7280]">{idx + 1}</td>
                  <td className="py-3 pe-4">
                    <p className="font-medium text-[#111827]">{item.productName}</p>
                    <p className="text-xs text-[#6B7280]">{item.sku}</p>
                  </td>
                  <td className="py-3 pe-4">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3 pe-4">{formatCurrency(item.unitPrice)}</td>
                  <td className="py-3 text-end font-semibold text-[#111827]">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-[#6B7280]">
              <span>{t.subtotal}</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#16A34A]">
              <span>{t.discount}</span>
              <span>- {formatCurrency(order.discount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#111827]">
              <span>{t.grandTotal}</span>
              <span className="text-[#4D7C0F]">{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-slate-100 pt-4 text-center text-xs text-[#6B7280]">
          {t.thanks}
        </p>
      </div>
    </div>
  );
}
