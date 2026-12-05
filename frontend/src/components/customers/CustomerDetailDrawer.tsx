import * as React from "react";
import { AlertTriangle, CreditCard, MapPin, Phone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Customer } from "@/types";
import { formatCurrency, formatDate, getCustomerCreditRatio } from "@/utils/formatters";

interface CustomerDetailDrawerProps {
  customer: Customer | null;
  onClose: () => void;
  onEdit: (customer: Customer) => void;
}

export function CustomerDetailDrawer({ customer, onClose, onEdit }: CustomerDetailDrawerProps) {
  const { orders, recordCustomerPayment, customers } = useSmartKhataStore();
  const [payAmount, setPayAmount] = React.useState<number>(1000);
  const [payMethod, setPayMethod] = React.useState<"Cash" | "Bank Transfer" | "JazzCash" | "EasyPaisa">("Cash");

  const liveCustomer = customer
    ? customers.find((c) => c.id === customer.id) || customer
    : null;

  React.useEffect(() => {
    if (liveCustomer) {
      setPayAmount(Math.min(5000, liveCustomer.outstandingBalance || 1000));
    }
  }, [liveCustomer?.id]);

  if (!liveCustomer) return null;

  const customerOrders = orders.filter((o) => o.customerId === liveCustomer.id);
  const ratio = getCustomerCreditRatio(liveCustomer);
  const pct = Math.min(100, Math.round(ratio * 100));
  const isNearOrOver = ratio >= 0.8;

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) return;
    recordCustomerPayment(liveCustomer.id, payAmount, payMethod);
  };

  return (
    <Drawer
      open={Boolean(liveCustomer)}
      onClose={onClose}
      title={liveCustomer.name}
      subtitle={`${liveCustomer.id} • ${liveCustomer.category}`}
      widthClass="max-w-2xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge value={liveCustomer.status} />
          <Button variant="outline" size="sm" onClick={() => onEdit(liveCustomer)}>
            Edit Profile
          </Button>
        </div>

        {/* Contact & Shop */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm">
          {liveCustomer.shopName && (
            <p className="font-semibold text-[#111827]">{liveCustomer.shopName}</p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-[#6B7280]">
            <span className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              {liveCustomer.phone}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {liveCustomer.address}
            </span>
          </div>
        </div>

        {/* Credit Limit & Outstanding Balance */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              <CreditCard className="h-3.5 w-3.5" />
              Credit & Khaata Indicator
            </h3>
            <span className="text-xs font-semibold text-[#111827]">{pct}% Used</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-[#6B7280]">Outstanding Balance</p>
              <p
                className={`text-xl font-bold ${
                  ratio >= 1 ? "text-[#DC2626]" : isNearOrOver ? "text-[#F59E0B]" : "text-[#111827]"
                }`}
              >
                {formatCurrency(liveCustomer.outstandingBalance)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7280]">Credit Limit</p>
              <p className="text-xl font-bold text-[#111827]">
                {formatCurrency(liveCustomer.creditLimit)}
              </p>
            </div>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                ratio >= 1 ? "bg-[#DC2626]" : isNearOrOver ? "bg-[#F59E0B]" : "bg-[#2563EB]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {isNearOrOver && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span>
                {ratio >= 1
                  ? "Credit limit exceeded. New credit orders require owner approval."
                  : "Balance is above 80% of credit limit. Collect payment soon."}
              </span>
            </div>
          )}

          {liveCustomer.outstandingBalance > 0 && (
            <form
              onSubmit={handleRecordPayment}
              className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3"
            >
              <div className="flex-1 min-w-[120px]">
                <label className="mb-1 block text-[11px] font-medium text-[#6B7280]">
                  Receive Payment (PKR)
                </label>
                <Input
                  type="number"
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
                />
              </div>
              <div className="w-36">
                <label className="mb-1 block text-[11px] font-medium text-[#6B7280]">Method</label>
                <Select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(e.target.value as "Cash" | "Bank Transfer" | "JazzCash" | "EasyPaisa")
                  }
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                </Select>
              </div>
              <Button type="submit" size="default" variant="success">
                <Wallet className="h-4 w-4" />
                Record Payment
              </Button>
            </form>
          )}
        </div>

        {/* Order History */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Order History ({customerOrders.length})
          </h3>
          {customerOrders.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-[#6B7280]">
              No orders recorded yet for this customer.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {customerOrders.map((ord) => (
                <div key={ord.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#111827]">{ord.id}</p>
                    <p className="text-xs text-[#6B7280]">
                      {formatDate(ord.orderDate)} • {ord.items.length} items
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#111827]">
                      {formatCurrency(ord.totalAmount)}
                    </p>
                    <StatusBadge value={ord.orderStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment History */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Payment History ({liveCustomer.paymentHistory.length})
          </h3>
          {liveCustomer.paymentHistory.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-[#6B7280]">
              No payments logged yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {liveCustomer.paymentHistory.map((pay) => (
                <div key={pay.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#111827]">{pay.method}</p>
                    <p className="text-xs text-[#6B7280]">
                      {formatDate(pay.date)} • Ref: {pay.reference}
                    </p>
                  </div>
                  <span className="font-semibold text-[#16A34A]">
                    +{formatCurrency(pay.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
