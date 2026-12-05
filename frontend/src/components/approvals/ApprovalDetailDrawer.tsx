import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  MessageSquareWarning,
  Pencil,
  Phone,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { ApprovalRequest, ApprovalStatus } from "@/types";
import { formatCurrency, formatDate } from "@/utils/formatters";

interface ApprovalDetailDrawerProps {
  approval: ApprovalRequest | null;
  onClose: () => void;
  onAction: (approval: ApprovalRequest, action: ApprovalStatus) => void;
}

export function ApprovalDetailDrawer({
  approval,
  onClose,
  onAction,
}: ApprovalDetailDrawerProps) {
  const { products, correctApprovalProduct } = useSmartKhataStore();
  const [correctingItem, setCorrectingItem] = React.useState<string | null>(null);
  const [replacementName, setReplacementName] = React.useState("");

  if (!approval) return null;

  const isPending = approval.status === "Pending";

  return (
    <Drawer
      open={Boolean(approval)}
      onClose={onClose}
      title={`Approval ${approval.orderId}`}
      subtitle={`Request ${approval.id} • ${formatDate(approval.date)}`}
      widthClass="max-w-2xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={approval.status} />
          <StatusBadge value={approval.riskLevel} />
          <Badge variant="default">
            AI Confidence: {Math.round(approval.aiConfidenceScore * 100)}%
          </Badge>
        </div>

        {/* Reason Banner */}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div>
              <p className="text-sm font-semibold text-amber-900">{approval.issue}</p>
              <p className="mt-1 text-sm text-amber-800">{approval.reason}</p>
            </div>
          </div>
        </div>

        {/* Customer & Credit Snapshot */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Customer Details
            </p>
            <p className="mt-1.5 text-sm font-semibold text-[#111827]">{approval.customerName}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6B7280]">
              <Phone className="h-3.5 w-3.5" />
              {approval.customerPhone}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              <CreditCard className="h-3.5 w-3.5" />
              Khaata Balance vs Limit
            </p>
            <p className="mt-1.5 text-sm font-bold text-[#111827]">
              {formatCurrency(approval.customerOutstandingBalance)}{" "}
              <span className="font-normal text-[#6B7280]">
                / {formatCurrency(approval.customerCreditLimit)}
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              New order amount: {formatCurrency(approval.orderAmount)}
            </p>
          </div>
        </div>

        {/* Requested Products */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Requested Products & Stock Comparison
          </h3>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {approval.items.map((item, idx) => {
              const insufficient = item.availableStock < item.requestedQty;
              const isEditingThis = correctingItem === item.productName;
              return (
                <div key={idx} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-[#111827]">{item.productName}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-[#6B7280]">
                        <span>
                          Requested: {item.requestedQty} {item.unit} × {formatCurrency(item.unitPrice)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            insufficient ? "text-[#DC2626]" : "text-[#16A34A]"
                          }`}
                        >
                          {insufficient && <AlertTriangle className="h-3 w-3" />}
                          Available: {item.availableStock} {item.unit}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#111827]">
                        {formatCurrency(item.lineTotal)}
                      </span>
                      {isPending && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setCorrectingItem(isEditingThis ? null : item.productName);
                            setReplacementName(products[0]?.name || "");
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Correct
                        </Button>
                      )}
                    </div>
                  </div>
                  {isEditingThis && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#F8FAF7] p-2">
                      <Select
                        value={replacementName}
                        onChange={(e) => setReplacementName(e.target.value)}
                        className="h-8 flex-1 text-xs"
                      >
                        {products.map((p) => (
                          <option key={p.sku} value={p.name}>
                            {p.name} ({p.availableQuantity} {p.unit})
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (!replacementName) return;
                          await correctApprovalProduct(
                            approval.orderId,
                            item.productName,
                            replacementName
                          );
                          setCorrectingItem(null);
                          onClose();
                        }}
                      >
                        Save & Train Matcher
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        {isPending && (
          <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button
              variant="outline"
              onClick={() => onAction(approval, "Changes Requested")}
            >
              <MessageSquareWarning className="h-4 w-4 text-[#F59E0B]" />
              Request Changes
            </Button>
            <Button variant="danger" onClick={() => onAction(approval, "Rejected")}>
              <XCircle className="h-4 w-4" />
              Reject
            </Button>
            <Button variant="success" onClick={() => onAction(approval, "Approved")}>
              <CheckCircle2 className="h-4 w-4" />
              Approve Order
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  );
}
