import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Order, OrderItem, OrderStatus, PaymentMethod, PaymentStatus } from "@/types";
import { calculateOrderFinancials, formatCurrency } from "@/utils/formatters";

interface OrderFormModalProps {
  open: boolean;
  onClose: () => void;
  editingOrder?: Order | null;
}

interface DraftLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export function OrderFormModal({ open, onClose, editingOrder }: OrderFormModalProps) {
  const { customers, products, addOrder, updateOrder } = useSmartKhataStore();

  const [customerId, setCustomerId] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>("Cash");
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>("Paid");
  const [orderStatus, setOrderStatus] = React.useState<OrderStatus>("Confirmed");
  const [discount, setDiscount] = React.useState<number>(0);
  const [notes, setNotes] = React.useState("");
  const [lines, setLines] = React.useState<DraftLine[]>([]);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setError("");
    if (editingOrder) {
      setCustomerId(editingOrder.customerId);
      setPaymentMethod(editingOrder.paymentMethod);
      setPaymentStatus(editingOrder.paymentStatus);
      setOrderStatus(editingOrder.orderStatus);
      setDiscount(editingOrder.discount);
      setNotes(editingOrder.notes || "");
      setLines(
        editingOrder.items.map((it) => ({
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        }))
      );
    } else {
      const firstProd = products.find((p) => p.availableQuantity > 0) || products[0];
      setCustomerId(customers[0]?.id || "");
      setPaymentMethod("Cash");
      setPaymentStatus("Paid");
      setOrderStatus("Confirmed");
      setDiscount(0);
      setNotes("");
      setLines(
        firstProd
          ? [{ productId: firstProd.id, quantity: 1, unitPrice: firstProd.sellingPrice }]
          : []
      );
    }
  }, [open, editingOrder, customers, products]);

  const { subtotal, grandTotal } = React.useMemo(
    () => calculateOrderFinancials(lines, discount),
    [lines, discount]
  );

  const handleAddLine = () => {
    const unused = products.find((p) => !lines.some((l) => l.productId === p.id)) || products[0];
    if (!unused) return;
    setLines((prev) => [
      ...prev,
      { productId: unused.id, quantity: 1, unitPrice: unused.sellingPrice },
    ]);
  };

  const handleLineProductChange = (idx: number, nextProductId: string) => {
    const product = products.find((p) => p.id === nextProductId);
    setLines((prev) =>
      prev.map((line, i) =>
        i === idx
          ? {
              ...line,
              productId: nextProductId,
              unitPrice: product ? product.sellingPrice : line.unitPrice,
            }
          : line
      )
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!customerId) {
      setError("Please select a customer.");
      return;
    }
    if (lines.length === 0) {
      setError("Please add at least one product.");
      return;
    }
    if (lines.some((l) => !l.productId || l.quantity <= 0 || l.unitPrice < 0)) {
      setError("Every item must have a valid product and quantity greater than 0.");
      return;
    }
    if (discount < 0 || discount > subtotal) {
      setError("Discount must be between 0 and the subtotal.");
      return;
    }

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      setError("Selected customer was not found.");
      return;
    }

    const resolvedItems: OrderItem[] = lines.map((line) => {
      const prod = products.find((p) => p.id === line.productId)!;
      return {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        quantity: line.quantity,
        unit: prod.unit,
        unitPrice: line.unitPrice,
        lineTotal: Math.round(line.quantity * line.unitPrice),
      };
    });

    if (editingOrder) {
      await updateOrder({
        ...editingOrder,
        customerId: customer.id,
        customerName: customer.name,
        items: resolvedItems,
        subtotal,
        discount,
        totalAmount: grandTotal,
        paymentMethod,
        paymentStatus,
        orderStatus,
        notes: notes.trim() || undefined,
      });
      onClose();
    } else {
      const created = await addOrder({
        customerId: customer.id,
        customerName: customer.name,
        orderDate: new Date().toISOString().slice(0, 10),
        items: resolvedItems,
        subtotal,
        discount,
        totalAmount: grandTotal,
        paymentMethod,
        paymentStatus: paymentMethod === "Credit (Khaata)" ? "Credit (Khaata)" : paymentStatus,
        orderStatus,
        notes: notes.trim() || undefined,
        source: "Manual",
      });
      if (created) {
        onClose();
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingOrder ? `Edit Order ${editingOrder.id}` : "Create New Order"}
      description="Select a customer, add products, and review automatic subtotal & grand total calculations."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Customer
            </label>
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.shopName ? `(${c.shopName})` : ""}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Payment Method
            </label>
            <Select
              value={paymentMethod}
              onChange={(e) => {
                const next = e.target.value as PaymentMethod;
                setPaymentMethod(next);
                if (next === "Credit (Khaata)") setPaymentStatus("Credit (Khaata)");
                else if (paymentStatus === "Credit (Khaata)") setPaymentStatus("Paid");
              }}
            >
              <option value="Cash">Cash</option>
              <option value="Credit (Khaata)">Credit (Khaata)</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Mobile Wallet">Mobile Wallet</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Payment Status
            </label>
            <Select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
            >
              <option value="Paid">Paid</option>
              <option value="Credit (Khaata)">Credit (Khaata)</option>
              <option value="Partial">Partial</option>
              <option value="Unpaid">Unpaid</option>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Order Status
            </label>
            <Select
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
            >
              <option value="New">New</option>
              <option value="Needs Clarification">Needs Clarification</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Packed">Packed</option>
              <option value="Delivered">Delivered</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </div>
        </div>

        {/* Product Line Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Order Products
            </label>
            <Button type="button" variant="outline" size="sm" onClick={handleAddLine}>
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </Button>
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
            {lines.map((line, index) => {
              const prod = products.find((p) => p.id === line.productId);
              const lineTotal = Math.round(line.quantity * line.unitPrice);
              return (
                <div
                  key={`${line.productId}-${index}`}
                  className="grid grid-cols-1 items-end gap-2.5 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <span className="mb-1 block text-[11px] font-medium text-[#6B7280]">Product</span>
                    <Select
                      value={line.productId}
                      onChange={(e) => handleLineProductChange(index, e.target.value)}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.availableQuantity} {p.unit})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="mb-1 block text-[11px] font-medium text-[#6B7280]">
                      Qty ({prod?.unit || "unit"})
                    </span>
                    <Input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === index ? { ...l, quantity: Number(e.target.value) || 0 } : l
                          )
                        )
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <span className="mb-1 block text-[11px] font-medium text-[#6B7280]">
                      Price (PKR)
                    </span>
                    <Input
                      type="number"
                      min={0}
                      value={line.unitPrice}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === index ? { ...l, unitPrice: Number(e.target.value) || 0 } : l
                          )
                        )
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:col-span-3">
                    <div>
                      <span className="block text-[11px] text-[#6B7280]">Line Total</span>
                      <span className="text-sm font-semibold text-[#111827]">
                        {formatCurrency(lineTotal)}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={lines.length === 1}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                      aria-label="Remove line item"
                    >
                      <Trash2 className="h-4 w-4 text-slate-400 hover:text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Discount & Notes + Totals */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Order Notes
            </label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions, sack packaging, or customer notes..."
            />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6B7280]">Subtotal</span>
              <span className="font-medium text-[#111827]">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-[#6B7280]">Discount (PKR)</span>
              <Input
                type="number"
                min={0}
                max={subtotal}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-28 text-right"
              />
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base font-bold">
              <span className="text-[#111827]">Grand Total</span>
              <span className="text-[#2563EB]">{formatCurrency(grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editingOrder ? "Save Changes" : "Create Order"}</Button>
        </div>
      </form>
    </Modal>
  );
}
