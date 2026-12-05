import * as React from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  PackagePlus,
  Plus,
  ShieldAlert,
  ShoppingCart,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SalesOverviewChart } from "@/components/dashboard/SalesOverviewChart";
import { OrderStatusChart } from "@/components/dashboard/OrderStatusChart";
import { OrderFormModal } from "@/components/orders/OrderFormModal";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { formatCurrency, formatDate, getStockStatus } from "@/utils/formatters";

export function Dashboard() {
  const navigate = useNavigate();
  const { orders, products, customers, approvals } = useSmartKhataStore();

  const [orderModalOpen, setOrderModalOpen] = React.useState(false);
  const [productModalOpen, setProductModalOpen] = React.useState(false);

  const totalSales = orders
    .filter((o) => o.orderStatus !== "Cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrders = orders.filter(
    (o) => o.orderStatus === "Pending" || o.orderStatus === "Pending Approval"
  ).length;
  const lowStockProducts = products.filter((p) => getStockStatus(p) !== "In Stock");
  const pendingApprovalsCount = approvals.filter((a) => a.status === "Pending").length;

  // Top-selling products aggregated from orders
  const topProducts = React.useMemo(() => {
    const map = new Map<string, { name: string; qty: number; unit: string; revenue: number }>();
    orders.forEach((ord) => {
      if (ord.orderStatus === "Cancelled") return;
      ord.items.forEach((it) => {
        const existing = map.get(it.productId) || {
          name: it.productName,
          qty: 0,
          unit: it.unit,
          revenue: 0,
        };
        existing.qty += it.quantity;
        existing.revenue += it.lineTotal;
        map.set(it.productId, existing);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders]);

  const recentOrders = orders.slice(0, 5);
  const recentCustomerActivity = [...customers]
    .sort((a, b) => b.lastOrderDate.localeCompare(a.lastOrderDate))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Business Overview</h1>
          <p className="text-sm text-[#6B7280]">
            Real-time snapshot of SmartKhataAI orders, stock health, and credit activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button onClick={() => setOrderModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Order
          </Button>
          <Button variant="outline" onClick={() => setProductModalOpen(true)}>
            <PackagePlus className="h-4 w-4" />
            Add Product
          </Button>
          <Button variant="secondary" onClick={() => navigate("/approvals")}>
            <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
            View Approvals ({pendingApprovalsCount})
          </Button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          title="Total Sales"
          value={formatCurrency(totalSales)}
          subtitle="Active & delivered orders"
          icon={DollarSign}
          tone="blue"
          onClick={() => navigate("/reports")}
        />
        <StatCard
          title="Total Orders"
          value={orders.length}
          subtitle="Manual + AI assisted"
          icon={ShoppingCart}
          tone="green"
          onClick={() => navigate("/orders")}
        />
        <StatCard
          title="Pending Orders"
          value={pendingOrders}
          subtitle="Awaiting dispatch or review"
          icon={Clock}
          tone="amber"
          onClick={() => navigate("/orders")}
        />
        <StatCard
          title="Total Customers"
          value={customers.length}
          subtitle="Wholesale, retail & khaata"
          icon={Users}
          tone="slate"
          onClick={() => navigate("/customers")}
        />
        <StatCard
          title="Low Stock Products"
          value={lowStockProducts.length}
          subtitle="Low or out of stock"
          icon={AlertTriangle}
          tone="red"
          onClick={() => navigate("/inventory")}
        />
        <StatCard
          title="Pending Approvals"
          value={pendingApprovalsCount}
          subtitle="Owner confirmation needed"
          icon={ShieldAlert}
          tone="amber"
          onClick={() => navigate("/approvals")}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SalesOverviewChart />
        </div>
        <div className="lg:col-span-5">
          <OrderStatusChart orders={orders} />
        </div>
      </div>

      {/* Recent Orders + Top Selling Products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Orders</CardTitle>
              <CardDescription>Latest orders placed across manual and AI channels</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/orders")}>
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.map((order) => (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer"
                    onClick={() => navigate("/orders")}
                  >
                    <TableCell className="font-semibold text-[#2563EB]">{order.id}</TableCell>
                    <TableCell>{order.customerName}</TableCell>
                    <TableCell className="text-[#6B7280]">{formatDate(order.orderDate)}</TableCell>
                    <TableCell className="font-medium">{formatCurrency(order.totalAmount)}</TableCell>
                    <TableCell>
                      <StatusBadge value={order.orderStatus} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Top-Selling Products</CardTitle>
            <CardDescription>Highest revenue Kiryana items</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topProducts.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#2563EB]">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#111827]">{item.name}</p>
                    <p className="text-xs text-[#6B7280]">
                      {item.qty} {item.unit} sold
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#111827]">
                  {formatCurrency(item.revenue)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Alerts + Recent Customer Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Low-Stock Alerts</CardTitle>
              <CardDescription>Items requiring immediate restock</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/inventory")}>
              Manage stock <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {lowStockProducts.length === 0 ? (
              <p className="text-sm text-[#6B7280]">All inventory items are well stocked.</p>
            ) : (
              lowStockProducts.map((product) => {
                const status = getStockStatus(product);
                return (
                  <div
                    key={product.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#111827]">{product.name}</p>
                      <p className="text-xs text-[#6B7280]">
                        Available: {product.availableQuantity} {product.unit} (Threshold:{" "}
                        {product.lowStockThreshold})
                      </p>
                    </div>
                    <StatusBadge value={status} />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Customer Activity</CardTitle>
              <CardDescription>Latest Khaata balances & purchases</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/customers")}>
              All customers <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentCustomerActivity.map((customer) => (
              <div
                key={customer.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-[#111827]">
                    {customer.name}{" "}
                    <span className="text-xs font-normal text-[#6B7280]">
                      ({customer.category})
                    </span>
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Last order: {formatDate(customer.lastOrderDate)} • Balance:{" "}
                    {formatCurrency(customer.outstandingBalance)}
                  </p>
                </div>
                <StatusBadge value={customer.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <OrderFormModal open={orderModalOpen} onClose={() => setOrderModalOpen(false)} />
      <ProductFormModal open={productModalOpen} onClose={() => setProductModalOpen(false)} />
    </div>
  );
}
