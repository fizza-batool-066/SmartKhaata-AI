import * as React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Boxes,
  Eye,
  Package,
  PackagePlus,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ProductDetailDrawer } from "@/components/inventory/ProductDetailDrawer";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { StockAdjustModal } from "@/components/inventory/StockAdjustModal";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Product } from "@/types";
import { formatCurrency, getStockStatus } from "@/utils/formatters";

export function Inventory() {
  const { products, deleteProduct, globalSearch } = useSmartKhataStore();

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("All");
  const [stockFilter, setStockFilter] = React.useState("All");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = React.useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = React.useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = React.useState<Product | null>(null);

  const categories = React.useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const filteredProducts = React.useMemo(() => {
    return products.filter((p) => {
      const status = getStockStatus(p);
      const matchesQuery =
        !effectiveQuery ||
        p.name.toLowerCase().includes(effectiveQuery) ||
        p.sku.toLowerCase().includes(effectiveQuery) ||
        p.category.toLowerCase().includes(effectiveQuery);
      const matchesCategory = categoryFilter === "All" || p.category === categoryFilter;
      const matchesStock = stockFilter === "All" || status === stockFilter;
      return matchesQuery && matchesCategory && matchesStock;
    });
  }, [products, effectiveQuery, categoryFilter, stockFilter]);

  const inStockCount = products.filter((p) => getStockStatus(p) === "In Stock").length;
  const lowStockCount = products.filter((p) => getStockStatus(p) === "Low Stock").length;
  const outOfStockCount = products.filter((p) => getStockStatus(p) === "Out of Stock").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Inventory Management
          </h1>
          <p className="text-sm text-[#6B7280]">
            Monitor stock levels, wholesale purchase/selling prices, and restock alerts.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingProduct(null);
            setFormOpen(true);
          }}
        >
          <PackagePlus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Products" value={products.length} icon={Package} tone="blue" />
        <StatCard title="Available Stock" value={inStockCount} subtitle="Healthy SKUs" icon={Boxes} tone="green" />
        <StatCard title="Low Stock" value={lowStockCount} subtitle="Needs restock" icon={AlertTriangle} tone="amber" />
        <StatCard title="Out of Stock" value={outOfStockCount} subtitle="0 units left" icon={AlertOctagon} tone="red" />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name or SKU..."
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                Category: {cat}
              </option>
            ))}
          </Select>
          <Select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
            <option value="All">Stock Status: All</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </Select>
        </CardContent>
      </Card>

      {/* Inventory Table */}
      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products found"
          description="Adjust your search or category filter, or add a new Kiryana product."
          actionLabel="Add Product"
          onAction={() => {
            setEditingProduct(null);
            setFormOpen(true);
          }}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Name</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Purchase Price</TableHead>
                <TableHead>Selling Price</TableHead>
                <TableHead>Available Qty</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Stock Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => {
                const status = getStockStatus(product);
                return (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium text-[#111827]">{product.name}</TableCell>
                    <TableCell className="font-mono text-xs text-[#6B7280]">{product.sku}</TableCell>
                    <TableCell className="text-[#6B7280]">{product.category}</TableCell>
                    <TableCell>{formatCurrency(product.purchasePrice)}</TableCell>
                    <TableCell className="font-semibold">
                      {formatCurrency(product.sellingPrice)}
                    </TableCell>
                    <TableCell className="font-semibold">{product.availableQuantity}</TableCell>
                    <TableCell className="text-[#6B7280]">{product.unit}</TableCell>
                    <TableCell>
                      <StatusBadge value={status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewingProduct(product)}
                          aria-label={`Inspect ${product.name}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setAdjustingProduct(product)}
                          aria-label={`Adjust stock for ${product.name}`}
                        >
                          <RefreshCw className="h-4 w-4 text-[#2563EB]" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingProduct(product);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${product.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingProduct(product)}
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 className="h-4 w-4 text-[#DC2626]" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <ProductFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingProduct(null);
        }}
        editingProduct={editingProduct}
      />

      <StockAdjustModal
        product={adjustingProduct}
        onClose={() => setAdjustingProduct(null)}
      />

      <ProductDetailDrawer
        product={viewingProduct}
        onClose={() => setViewingProduct(null)}
        onEdit={(prod) => {
          setViewingProduct(null);
          setEditingProduct(prod);
          setFormOpen(true);
        }}
        onAdjustStock={(prod) => {
          setViewingProduct(null);
          setAdjustingProduct(prod);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={() => deletingProduct && deleteProduct(deletingProduct.id)}
        title={`Delete ${deletingProduct?.name || "product"}?`}
        description="This removes the product from the local inventory catalog."
        confirmLabel="Delete Product"
      />
    </div>
  );
}
