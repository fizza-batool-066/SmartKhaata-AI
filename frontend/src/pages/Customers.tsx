import * as React from "react";
import { AlertTriangle, Eye, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { CustomerDetailDrawer } from "@/components/customers/CustomerDetailDrawer";
import { CustomerFormModal } from "@/components/customers/CustomerFormModal";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Customer } from "@/types";
import { formatCurrency, getCustomerCreditRatio } from "@/utils/formatters";

export function Customers() {
  const { customers, deleteCustomer, globalSearch } = useSmartKhataStore();

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("All");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = React.useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = React.useState<Customer | null>(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const filteredCustomers = React.useMemo(() => {
    return customers.filter((c) => {
      const matchesQuery =
        !effectiveQuery ||
        c.name.toLowerCase().includes(effectiveQuery) ||
        (c.shopName || "").toLowerCase().includes(effectiveQuery) ||
        c.phone.toLowerCase().includes(effectiveQuery);
      const matchesCategory = categoryFilter === "All" || c.category === categoryFilter;
      return matchesQuery && matchesCategory;
    });
  }, [customers, effectiveQuery, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Customer Management
          </h1>
          <p className="text-sm text-[#6B7280]">
            Manage retail and wholesale buyers, Khaata balances, and credit limits.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, shop, or phone..."
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="All">Category: All</option>
            <option value="Wholesale">Wholesale</option>
            <option value="Regular Khaata">Regular Khaata</option>
            <option value="Retail">Retail</option>
            <option value="Walk-in">Walk-in</option>
          </Select>
        </CardContent>
      </Card>

      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Try another search query or add a new customer."
          actionLabel="Add Customer"
          onAction={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Total Orders</TableHead>
                <TableHead>Total Purchases</TableHead>
                <TableHead>Outstanding Balance</TableHead>
                <TableHead>Credit Limit</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.map((customer) => {
                const ratio = getCustomerCreditRatio(customer);
                const nearOrOver = ratio >= 0.8;
                return (
                  <TableRow key={customer.id}>
                    <TableCell>
                      <div className="font-medium text-[#111827]">{customer.name}</div>
                      {customer.shopName && (
                        <div className="text-xs text-[#6B7280]">{customer.shopName}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-[#6B7280]">{customer.category}</TableCell>
                    <TableCell className="text-[#6B7280]">{customer.phone}</TableCell>
                    <TableCell>{customer.totalOrders}</TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(customer.totalPurchases)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span
                          className={
                            ratio >= 1
                              ? "text-[#DC2626]"
                              : nearOrOver
                                ? "text-[#F59E0B]"
                                : "text-[#111827]"
                          }
                        >
                          {formatCurrency(customer.outstandingBalance)}
                        </span>
                        {nearOrOver && (
                          <AlertTriangle
                            className={`h-3.5 w-3.5 ${
                              ratio >= 1 ? "text-[#DC2626]" : "text-[#F59E0B]"
                            }`}
                          />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{formatCurrency(customer.creditLimit)}</TableCell>
                    <TableCell>
                      <StatusBadge value={customer.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewingCustomer(customer)}
                          aria-label={`View ${customer.name}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingCustomer(customer);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${customer.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingCustomer(customer)}
                          aria-label={`Delete ${customer.name}`}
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

      <CustomerFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingCustomer(null);
        }}
        editingCustomer={editingCustomer}
      />

      <CustomerDetailDrawer
        customer={viewingCustomer}
        onClose={() => setViewingCustomer(null)}
        onEdit={(cust) => {
          setViewingCustomer(null);
          setEditingCustomer(cust);
          setFormOpen(true);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={() => deletingCustomer && deleteCustomer(deletingCustomer.id)}
        title={`Delete ${deletingCustomer?.name || "customer"}?`}
        description="This removes the customer record from local state."
        confirmLabel="Delete Customer"
      />
    </div>
  );
}
