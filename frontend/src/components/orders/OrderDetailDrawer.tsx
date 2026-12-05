import { Copy, MessageSquareText, Printer, Phone, MapPin, CreditCard, Calendar } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { api } from "@/services/api";
import type { Order } from "@/types";
import { formatCurrency, formatDate } from "@/utils/formatters";

interface OrderDetailDrawerProps {
  order: Order | null;
  onClose: () => void;
  onEdit: (order: Order) => void;
}

export function OrderDetailDrawer({ order, onClose, onEdit }: OrderDetailDrawerProps) {
  const { customers, addToast } = useSmartKhataStore();
  const navigate = useNavigate();

  if (!order) return null;
  const customer = customers.find((c) => c.id === order.customerId);

  const handleCopyWhatsApp = async () => {
    try {
      const res = await api.getOrderWhatsApp(order.id);
      await navigator.clipboard.writeText(res.whatsapp_message);
      addToast({ title: "WhatsApp message copied", variant: "success" });
    } catch {
      await navigator.clipboard.writeText(
        `Order ${order.id} — ${order.customerName} — ${formatCurrency(order.totalAmount)}`
      );
      addToast({ title: "Order summary copied", variant: "info" });
    }
  };

  return (
    <Drawer
      open={Boolean(order)}
      onClose={onClose}
      title={`Order ${order.id}`}
      subtitle={`Placed on ${formatDate(order.orderDate)} • Source: ${order.source} • Invoice v${order.invoiceVersion || 1}`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={order.orderStatus} />
          <StatusBadge value={order.paymentStatus} />
          {(order.invoiceVersion || 1) > 1 && (
            <Badge variant="warning">Invoice v{order.invoiceVersion}</Badge>
          )}
        </div>

        {order.changeLog && order.changeLog.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Revision History:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {order.changeLog.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Customer Info */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Customer Information
          </h3>
          <p className="mt-1.5 text-sm font-semibold text-[#111827]">{order.customerName}</p>
          {customer && (
            <div className="mt-2 space-y-1 text-xs text-[#6B7280]">
              {customer.shopName && <p className="font-medium text-[#111827]">{customer.shopName}</p>}
              <p className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {customer.phone}
              </p>
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {customer.address}
              </p>
              <p className="flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" />
                Payment: {order.paymentMethod}
              </p>
            </div>
          )}
        </div>

        {/* Items */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Ordered Products ({order.items.length})
          </h3>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {order.items.map((item, idx) => (
              <div key={`${item.sku}-${idx}`} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[#111827]">{item.productName}</p>
                  <p className="text-xs text-[#6B7280]">
                    {item.sku} • {item.quantity} {item.unit} × {formatCurrency(item.unitPrice)}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#111827]">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm">
          <div className="flex justify-between text-[#6B7280]">
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#16A34A]">
            <span>Discount</span>
            <span>- {formatCurrency(order.discount)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#111827]">
            <span>Grand Total</span>
            <span className="text-[#2563EB]">{formatCurrency(order.totalAmount)}</span>
          </div>
        </div>

        {order.notes && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              <Calendar className="h-3.5 w-3.5" />
              Order Notes
            </h4>
            <p className="mt-1 text-sm text-[#111827]">{order.notes}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={() => onEdit(order)}>
            Edit Order
          </Button>
          <Button variant="outline" onClick={handleCopyWhatsApp}>
            <MessageSquareText className="h-4 w-4 text-[#16A34A]" />
            <Copy className="h-3.5 w-3.5" />
            WhatsApp Confirm
          </Button>
          <Button
            onClick={() => {
              onClose();
              navigate(`/reports?invoice=${order.id}`);
            }}
          >
            <Printer className="h-4 w-4" />
            View / Print Invoice
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
