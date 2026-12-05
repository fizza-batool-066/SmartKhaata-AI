import { PackageCheck, Boxes, Tag, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { Product } from "@/types";
import { formatCurrency, formatDateTime, getStockStatus } from "@/utils/formatters";

interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
}

export function ProductDetailDrawer({
  product,
  onClose,
  onEdit,
  onAdjustStock,
}: ProductDetailDrawerProps) {
  if (!product) return null;
  const status = getStockStatus(product);
  const margin = product.sellingPrice - product.purchasePrice;
  const marginPct = Math.round((margin / product.purchasePrice) * 100);

  return (
    <Drawer
      open={Boolean(product)}
      onClose={onClose}
      title={product.name}
      subtitle={`SKU: ${product.sku} • ${product.category}`}
    >
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <StatusBadge value={status} />
          <span className="text-xs text-[#6B7280]">
            Updated {formatDateTime(product.lastUpdated)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
              <Boxes className="h-3.5 w-3.5" />
              Available Stock
            </p>
            <p className="mt-1 text-xl font-bold text-[#111827]">
              {product.availableQuantity} {product.unit}
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Alert below {product.lowStockThreshold} {product.unit}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
              <Tag className="h-3.5 w-3.5" />
              Inventory Value
            </p>
            <p className="mt-1 text-xl font-bold text-[#2563EB]">
              {formatCurrency(product.availableQuantity * product.purchasePrice)}
            </p>
            <p className="mt-0.5 text-xs text-[#6B7280]">At purchase cost</p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-[#6B7280]">Purchase Price</span>
            <span className="font-medium text-[#111827]">
              {formatCurrency(product.purchasePrice)} / {product.unit}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6B7280]">Selling Price</span>
            <span className="font-semibold text-[#111827]">
              {formatCurrency(product.sellingPrice)} / {product.unit}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2">
            <span className="text-[#6B7280]">Unit Margin</span>
            <span className="font-semibold text-[#16A34A]">
              +{formatCurrency(margin)} ({marginPct}%)
            </span>
          </div>
        </div>

        {product.supplier && (
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              <Building2 className="h-3.5 w-3.5" />
              Supplier
            </p>
            <p className="mt-1 text-sm font-medium text-[#111827]">{product.supplier}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={() => onEdit(product)}>
            Edit Product
          </Button>
          <Button onClick={() => onAdjustStock(product)}>
            <PackageCheck className="h-4 w-4" />
            Update Stock
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
