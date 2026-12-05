import * as React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Product } from "@/types";

interface StockAdjustModalProps {
  product: Product | null;
  onClose: () => void;
}

export function StockAdjustModal({ product, onClose }: StockAdjustModalProps) {
  const { adjustProductStock } = useSmartKhataStore();
  const [mode, setMode] = React.useState<"add" | "remove">("add");
  const [amount, setAmount] = React.useState<number>(10);
  const [reason, setReason] = React.useState("New supplier delivery");

  React.useEffect(() => {
    if (product) {
      setMode("add");
      setAmount(10);
      setReason("New supplier delivery");
    }
  }, [product]);

  if (!product) return null;

  const delta = mode === "add" ? amount : -amount;
  const projected = Math.max(0, product.availableQuantity + delta);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (amount <= 0) return;
    adjustProductStock(product.id, delta);
    onClose();
  };

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={`Adjust Stock — ${product.name}`}
      description={`Current stock: ${product.availableQuantity} ${product.unit}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Action
            </label>
            <Select value={mode} onChange={(e) => setMode(e.target.value as "add" | "remove")}>
              <option value="add">Restock (+)</option>
              <option value="remove">Deduct / Wastage (-)</option>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Quantity ({product.unit})
            </label>
            <Input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Adjustment Note
          </label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[#6B7280]">Projected Stock</span>
            <span className="font-semibold text-[#111827]">
              {projected} {product.unit}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Apply Adjustment</Button>
        </div>
      </form>
    </Modal>
  );
}
