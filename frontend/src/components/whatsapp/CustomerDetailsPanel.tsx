import {
  CreditCard,
  ExternalLink,
  History,
  Phone,
  Plus,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VerificationBadge } from "@/components/whatsapp/VerificationBadge";
import type { Order } from "@/types";
import type { SenderVerificationResult } from "@/utils/phoneVerification";
import type { WhatsAppConversation } from "@/types/whatsapp";
import { formatCurrency, formatDate } from "@/utils/formatters";

interface CustomerDetailsPanelProps {
  conversation: WhatsAppConversation;
  verification: SenderVerificationResult;
  recentOrders: Order[];
  onClose: () => void;
  onViewCustomerProfile: () => void;
  onViewOrderHistory: () => void;
  onCreateOrder: () => void;
  onOpenRegisterCustomer: () => void;
}

export function CustomerDetailsPanel({
  conversation,
  verification,
  recentOrders,
  onClose,
  onViewCustomerProfile,
  onViewOrderHistory,
  onCreateOrder,
  onOpenRegisterCustomer,
}: CustomerDetailsPanelProps) {
  const creditRatio =
    conversation.creditLimit > 0
      ? Math.min(100, Math.round((conversation.outstandingBalance / conversation.creditLimit) * 100))
      : 0;

  return (
    <aside className="flex h-full flex-col border-l border-[#E5E7EB] bg-white">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
        <span className="text-sm font-bold text-[#111827]">Customer Details</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close customer details"
          className="rounded-md p-1 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Profile Header */}
        <div className="flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCF8C6] text-base font-bold text-[#15803D]">
            {conversation.avatarInitials}
          </div>
          <h3 className="mt-2.5 text-sm font-bold text-[#111827]">
            {conversation.customerName}
          </h3>
          <p className="text-xs text-[#6B7280]">{conversation.customerSubtitle}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5">
            <VerificationBadge status={verification.status} />
            {conversation.customerId && (
              <Badge variant="neutral">{conversation.customerId}</Badge>
            )}
            <Badge variant="default">{conversation.category}</Badge>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6B7280]">
            <Phone className="h-3.5 w-3.5" />
            {conversation.phone}
          </p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-[#6B7280]">
            {verification.validation.verificationNote}
          </p>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E5E7EB] p-3">
            <p className="flex items-center gap-1 text-[11px] text-[#6B7280]">
              <ShoppingBag className="h-3 w-3" />
              Total Orders
            </p>
            <p className="mt-1 text-base font-bold text-[#111827]">
              {conversation.totalOrders}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E7EB] p-3">
            <p className="text-[11px] text-[#6B7280]">Total Purchases</p>
            <p className="mt-1 text-base font-bold text-[#111827]">
              {formatCurrency(conversation.totalPurchases)}
            </p>
          </div>
        </div>

        {/* Credit Summary */}
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-[#111827]">
              <CreditCard className="h-3.5 w-3.5 text-[#6B7280]" />
              Credit Overview
            </span>
            <span className="font-semibold text-[#6B7280]">{creditRatio}%</span>
          </div>
          <div className="mt-2.5 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#6B7280]">Outstanding</span>
              <span
                className={`font-semibold ${
                  creditRatio >= 85 ? "text-[#DC2626]" : "text-[#111827]"
                }`}
              >
                {formatCurrency(conversation.outstandingBalance)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B7280]">Credit Limit</span>
              <span className="font-medium text-[#111827]">
                {formatCurrency(conversation.creditLimit)}
              </span>
            </div>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${
                creditRatio >= 95
                  ? "bg-[#DC2626]"
                  : creditRatio >= 80
                    ? "bg-[#F59E0B]"
                    : "bg-[#25D366]"
              }`}
              style={{ width: `${creditRatio}%` }}
            />
          </div>
        </div>

        {/* Recent Order History */}
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <History className="h-3.5 w-3.5" />
            Recent Orders ({recentOrders.length})
          </h4>
          {recentOrders.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#E5E7EB] p-3 text-center text-xs text-[#6B7280]">
              No recent orders linked yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-[#E5E7EB]">
              {recentOrders.slice(0, 4).map((ord) => (
                <div key={ord.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#111827]">{ord.id}</p>
                    <p className="text-[11px] text-[#6B7280]">{formatDate(ord.orderDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#111827]">
                      {formatCurrency(ord.totalAmount)}
                    </p>
                    <span className="text-[10px] text-[#6B7280]">{ord.orderStatus}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="space-y-2 border-t border-[#E5E7EB] pt-3">
          {verification.status === "UNKNOWN" && (
            <Button className="w-full" size="sm" onClick={onOpenRegisterCustomer}>
              Register Customer
            </Button>
          )}
          <Button
            className="w-full"
            size="sm"
            disabled={verification.status !== "REGISTERED"}
            onClick={onCreateOrder}
          >
            <Plus className="h-3.5 w-3.5" />
            Create Order
          </Button>
          <Button
            className="w-full"
            size="sm"
            variant="outline"
            disabled={!conversation.customerId}
            onClick={onViewCustomerProfile}
          >
            <User className="h-3.5 w-3.5" />
            View Customer Profile
          </Button>
          <Button
            className="w-full"
            size="sm"
            variant="outline"
            onClick={onViewOrderHistory}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Order History
          </Button>
        </div>
      </div>
    </aside>
  );
}
