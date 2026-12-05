import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  Pencil,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { CustomerVerificationStatus, WhatsAppAIResult } from "@/types/whatsapp";
import { formatCurrency } from "@/utils/formatters";

interface WhatsAppAIOrderCardProps {
  result: WhatsAppAIResult;
  verificationStatus: CustomerVerificationStatus;
  onViewDetails: () => void;
  onEditOrder: () => void;
  onSendToApproval: () => void;
  onConfirmOrder: () => void;
  onRejectOrder: () => void;
  onRegisterCustomer?: () => void;
}

export function WhatsAppAIOrderCard({
  result,
  verificationStatus,
  onViewDetails,
  onEditOrder,
  onSendToApproval,
  onConfirmOrder,
  onRejectOrder,
  onRegisterCustomer,
}: WhatsAppAIOrderCardProps) {
  const isFinalized = result.status !== "draft";
  const canAutoConfirm = verificationStatus === "REGISTERED";

  return (
    <div className="mt-2.5 rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-[#111827] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCF8C6] text-[#15803D]">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#111827]">
              AI Extracted Order • {result.customerName}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Confidence: {Math.round(result.confidenceScore * 100)}%
              {result.linkedOrderId ? ` • Order ${result.linkedOrderId}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {result.status === "draft" && <Badge variant="default">Draft Ready</Badge>}
          {result.status === "confirmed" && <Badge variant="success">Confirmed</Badge>}
          {result.status === "pending_approval" && (
            <Badge variant="warning">Pending Approval</Badge>
          )}
          {result.status === "rejected" && <Badge variant="danger">Rejected</Badge>}
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {result.warnings.map((warn, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span>{warn}</span>
            </div>
          ))}
        </div>
      )}

      {/* Extracted Items Table */}
      <div className="mt-2.5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[#6B7280]">
              <th className="py-1.5 pr-2 font-semibold">Extracted</th>
              <th className="py-1.5 pr-2 font-semibold">Catalog Match</th>
              <th className="py-1.5 pr-2 font-semibold">Qty</th>
              <th className="py-1.5 pr-2 font-semibold">Price</th>
              <th className="py-1.5 pr-2 font-semibold">Stock</th>
              <th className="py-1.5 text-right font-semibold">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.items.map((item) => {
              const outOfStock = item.availableStock <= 0;
              const low = item.availableStock < item.quantity;
              return (
                <tr key={item.id}>
                  <td className="py-2 pr-2 font-medium text-[#111827]">
                    {item.extractedName}
                  </td>
                  <td className="py-2 pr-2 font-medium text-[#15803D]">
                    {item.matchedProductName}
                  </td>
                  <td className="py-2 pr-2">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2 pr-2">{formatCurrency(item.unitPrice)}</td>
                  <td className="py-2 pr-2">
                    <span
                      className={
                        outOfStock
                          ? "font-semibold text-[#DC2626]"
                          : low
                            ? "font-semibold text-[#F59E0B]"
                            : "text-[#16A34A]"
                      }
                    >
                      {outOfStock
                        ? "Out of Stock"
                        : `${item.availableStock} ${item.unit}`}
                    </span>
                  </td>
                  <td className="py-2 text-right font-semibold text-[#111827]">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Subtotal & Total */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs">
        <span className="text-[#6B7280]">
          Subtotal: <strong className="text-[#111827]">{formatCurrency(result.subtotal)}</strong>
        </span>
        <span className="text-sm font-bold text-[#111827]">
          Total: <span className="text-[#15803D]">{formatCurrency(result.total)}</span>
        </span>
      </div>

      {/* 5 Required Order Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
        <Button size="sm" variant="outline" onClick={onViewDetails}>
          <Eye className="h-3.5 w-3.5" />
          View Order Details
        </Button>
        <Button size="sm" variant="outline" disabled={isFinalized} onClick={onEditOrder}>
          <Pencil className="h-3.5 w-3.5" />
          Edit Order
        </Button>
        {verificationStatus === "UNKNOWN" && onRegisterCustomer && !isFinalized && (
          <Button size="sm" variant="default" onClick={onRegisterCustomer}>
            Register Customer
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          disabled={isFinalized || verificationStatus === "INVALID"}
          onClick={onSendToApproval}
        >
          <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
          {verificationStatus === "UNKNOWN" || verificationStatus === "BLOCKED"
            ? "Manual Review"
            : "Send to Approval Center"}
        </Button>
        <Button
          size="sm"
          variant="success"
          disabled={isFinalized || !canAutoConfirm}
          title={
            !canAutoConfirm
              ? "Order cannot be confirmed until the customer phone number is registered."
              : undefined
          }
          onClick={onConfirmOrder}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Confirm Order
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={isFinalized}
          onClick={onRejectOrder}
          className="text-[#DC2626] hover:bg-red-50 hover:text-[#DC2626]"
        >
          <XCircle className="h-3.5 w-3.5" />
          Reject Order
        </Button>
      </div>
    </div>
  );
}
