import * as React from "react";
import { ArrowUpDown, Eye, Pencil, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { OrderDetailDrawer } from "@/components/orders/OrderDetailDrawer";
import { OrderFormModal } from "@/components/orders/OrderFormModal";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Order, OrderStatus } from "@/types";
import { formatCurrency, formatDate } from "@/utils/formatters";

type SortKey = "id" | "customerName" | "orderDate" | "totalAmount";

export function Orders() {
  const { orders, deleteOrder, globalSearch } = useSmartKhataStore();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("All");
  const [dateFilter, setDateFilter] = React.useState<string>("");
  const [sortKey, setSortKey] = React.useState<SortKey>("orderDate");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<Order | null>(null);
  const [viewingOrder, setViewingOrder] = React.useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = React.useState<Order | null>(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const filteredOrders = React.useMemo(() => {
    const list = orders.filter((order) => {
      const matchesQuery =
        !effectiveQuery ||
        order.id.toLowerCase().includes(effectiveQuery) ||
        order.customerName.toLowerCase().includes(effectiveQuery) ||
        order.items.some((i) => i.productName.toLowerCase().includes(effectiveQuery));
      const matchesStatus = statusFilter === "All" || order.orderStatus === statusFilter;
      const matchesDate = !dateFilter || order.orderDate === dateFilter;
      return matchesQuery && matchesStatus && matchesDate;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "totalAmount") {
        cmp = a.totalAmount - b.totalAmount;
      } else {
        cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [orders, effectiveQuery, statusFilter, dateFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const statuses: Array<"All" | OrderStatus> = [
    "All",
    "New",
    "Needs Clarification",
    "Pending",
    "Pending Approval",
    "Confirmed",
    "Packed",
    "Delivered",
    "Cancelled",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Orders Management</h1>
          <p className="text-sm text-[#6B7280]">
            Track, filter, create, edit, and inspect customer wholesale & Kiryana orders.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingOrder(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Order
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order ID, customer, or product..."
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {statuses.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </Select>
          <div className="flex gap-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by order date"
            />
            {dateFilter && (
              <Button variant="outline" size="sm" onClick={() => setDateFilter("")}>
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No orders match your filters"
          description="Try clearing your search or status filter, or create a new order."
          actionLabel="Create Order"
          onAction={() => {
            setEditingOrder(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("id")}
                    className="inline-flex items-center gap-1 hover:text-[#111827]"
                  >
                    Order ID <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("customerName")}
                    className="inline-flex items-center gap-1 hover:text-[#111827]"
                  >
                    Customer <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("orderDate")}
                    className="inline-flex items-center gap-1 hover:text-[#111827]"
                  >
                    Order Date <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead>Products</TableHead>
                <TableHead>
                  <button
                    type="button"
                    onClick={() => toggleSort("totalAmount")}
                    className="inline-flex items-center gap-1 hover:text-[#111827]"
                  >
                    Total Amount <ArrowUpDown className="h-3 w-3" />
                  </button>
                </TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Order Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-semibold text-[#2563EB]">{order.id}</TableCell>
                  <TableCell>
                    <div className="font-medium text-[#111827]">{order.customerName}</div>
                    <div className="text-xs text-[#6B7280]">{order.source}</div>
                  </TableCell>
                  <TableCell className="text-[#6B7280]">{formatDate(order.orderDate)}</TableCell>
                  <TableCell className="max-w-[230px]">
                    <p className="truncate text-sm text-[#111827]">
                      {order.items.map((i) => `${i.productName} (${i.quantity} ${i.unit})`).join(", ")}
                    </p>
                    <span className="text-xs text-[#6B7280]">{order.items.length} item(s)</span>
                  </TableCell>
                  <TableCell className="font-semibold">{formatCurrency(order.totalAmount)}</TableCell>
                  <TableCell>
                    <StatusBadge value={order.paymentStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={order.orderStatus} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewingOrder(order)}
                        aria-label={`View ${order.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingOrder(order);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${order.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingOrder(order)}
                        aria-label={`Delete ${order.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <OrderFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingOrder(null);
        }}
        editingOrder={editingOrder}
      />

      <OrderDetailDrawer
        order={viewingOrder}
        onClose={() => setViewingOrder(null)}
        onEdit={(order) => {
          setViewingOrder(null);
          setEditingOrder(order);
          setModalOpen(true);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingOrder)}
        onClose={() => setDeletingOrder(null)}
        onConfirm={() => deletingOrder && deleteOrder(deletingOrder.id)}
        title={`Delete Order ${deletingOrder?.id || ""}?`}
        description="This action permanently removes the order from the current session."
        confirmLabel="Delete Order"
      />
    </div>
  );
}
