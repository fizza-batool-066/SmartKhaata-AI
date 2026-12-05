import * as React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Product, ProductCategory } from "@/types";

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct?: Product | null;
}

const CATEGORIES: ProductCategory[] = [
  "Grains & Rice",
  "Sugar & Sweeteners",
  "Flour & Atta",
  "Oils & Ghee",
  "Tea & Beverages",
  "Pulses & Lentils",
  "Dairy & Essentials",
  "Spices & Salt",
];

const UNITS: Product["unit"][] = ["kg", "litre", "pack", "dozen", "bag"];

export function ProductFormModal({ open, onClose, editingProduct }: ProductFormModalProps) {
  const { addProduct, updateProduct } = useSmartKhataStore();

  const [name, setName] = React.useState("");
  const [sku, setSku] = React.useState("");
  const [category, setCategory] = React.useState<ProductCategory>("Grains & Rice");
  const [purchasePrice, setPurchasePrice] = React.useState<number>(0);
  const [sellingPrice, setSellingPrice] = React.useState<number>(0);
  const [availableQuantity, setAvailableQuantity] = React.useState<number>(0);
  const [lowStockThreshold, setLowStockThreshold] = React.useState<number>(15);
  const [unit, setUnit] = React.useState<Product["unit"]>("kg");
  const [supplier, setSupplier] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setError("");
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setPurchasePrice(editingProduct.purchasePrice);
      setSellingPrice(editingProduct.sellingPrice);
      setAvailableQuantity(editingProduct.availableQuantity);
      setLowStockThreshold(editingProduct.lowStockThreshold);
      setUnit(editingProduct.unit);
      setSupplier(editingProduct.supplier || "");
    } else {
      setName("");
      setSku(`KIR-${Math.floor(1000 + Math.random() * 9000)}`);
      setCategory("Grains & Rice");
      setPurchasePrice(100);
      setSellingPrice(125);
      setAvailableQuantity(50);
      setLowStockThreshold(15);
      setUnit("kg");
      setSupplier("");
    }
  }, [open, editingProduct]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !sku.trim()) {
      setError("Product name and SKU are required.");
      return;
    }
    if (purchasePrice <= 0 || sellingPrice <= 0) {
      setError("Purchase price and selling price must be greater than 0.");
      return;
    }
    if (availableQuantity < 0 || lowStockThreshold < 0) {
      setError("Quantities cannot be negative.");
      return;
    }

    if (editingProduct) {
      updateProduct({
        ...editingProduct,
        name: name.trim(),
        sku: sku.trim(),
        category,
        purchasePrice,
        sellingPrice,
        availableQuantity,
        lowStockThreshold,
        unit,
        supplier: supplier.trim() || undefined,
      });
    } else {
      addProduct({
        name: name.trim(),
        sku: sku.trim(),
        category,
        purchasePrice,
        sellingPrice,
        availableQuantity,
        lowStockThreshold,
        unit,
        supplier: supplier.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProduct ? `Edit ${editingProduct.name}` : "Add New Product"}
      description="Manage Kiryana SKU details, pricing, stock quantities, and low-stock thresholds."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Product Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Super Kernel Basmati Rice"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              SKU
            </label>
            <Input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="KIR-RICE-001" />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Category
            </label>
            <Select value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Unit
            </label>
            <Select value={unit} onChange={(e) => setUnit(e.target.value as Product["unit"])}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Purchase Price (PKR)
            </label>
            <Input
              type="number"
              min={1}
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(Number(e.target.value) || 0)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Selling Price (PKR)
            </label>
            <Input
              type="number"
              min={1}
              value={sellingPrice}
              onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Available Quantity
            </label>
            <Input
              type="number"
              min={0}
              value={availableQuantity}
              onChange={(e) => setAvailableQuantity(Number(e.target.value) || 0)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Low-Stock Threshold
            </label>
            <Input
              type="number"
              min={0}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(Number(e.target.value) || 0)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Supplier (Optional)
          </label>
          <Input
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="e.g., Punjab Grain Mills"
          />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editingProduct ? "Save Product" : "Add Product"}</Button>
        </div>
      </form>
    </Modal>
  );
}
