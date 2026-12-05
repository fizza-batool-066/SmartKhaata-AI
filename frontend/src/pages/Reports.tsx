import * as React from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Boxes, CreditCard, DollarSign, Download, FileText, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/common/StatCard";
import { InvoicePreview } from "@/components/reports/InvoicePreview";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { api } from "@/services/api";
import { formatCurrency } from "@/utils/formatters";

const PIE_COLORS = ["#2563EB", "#16A34A", "#F59E0B", "#6366F1", "#EC4899", "#0EA5E9", "#64748B"];

const MONTHLY_REVENUE = [
  { month: "Jul", revenue: 410000 },
  { month: "Aug", revenue: 458000 },
  { month: "Sep", revenue: 432000 },
  { month: "Oct", revenue: 515000 },
  { month: "Nov", revenue: 548000 },
  { month: "Dec", revenue: 294000 },
];

export function Reports() {
  const [searchParams] = useSearchParams();
  const { orders, products, customers } = useSmartKhataStore();

  const [startDate, setStartDate] = React.useState("2026-11-01");
  const [endDate, setEndDate] = React.useState("2026-12-31");
  const [selectedOrderId, setSelectedOrderId] = React.useState<string>(() => {
    const param = searchParams.get("invoice");
    return param || orders[0]?.id || "";
  });

  React.useEffect(() => {
    const param = searchParams.get("invoice");
    if (param) setSelectedOrderId(param);
  }, [searchParams]);

  const filteredOrders = React.useMemo(() => {
    return orders.filter((o) => {
      if (o.orderStatus === "Cancelled") return false;
      if (startDate && o.orderDate < startDate) return false;
      if (endDate && o.orderDate > endDate) return false;
      return true;
    });
  }, [orders, startDate, endDate]);

  const totalSales = filteredOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const dailySales = orders
    .filter((o) => o.orderDate === "2026-12-05" && o.orderStatus !== "Cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const weeklySales = totalSales;
  const outstandingPayments = customers.reduce((sum, c) => sum + c.outstandingBalance, 0);
  const inventoryValuation = products.reduce(
    (sum, p) => sum + p.availableQuantity * p.purchasePrice,
    0
  );

  // Sales trend grouped by date
  const salesLineData = React.useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((o) => {
      map.set(o.orderDate, (map.get(o.orderDate) || 0) + o.totalAmount);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, sales]) => ({ date: date.slice(5), sales }));
  }, [filteredOrders]);

  // Product category pie chart
  const categoryPieData = React.useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      map.set(p.category, (map.get(p.category) || 0) + p.availableQuantity * p.sellingPrice);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [products]);

  // Best-selling products
  const bestSelling = React.useMemo(() => {
    const map = new Map<string, { name: string; qty: number; unit: string; revenue: number }>();
    filteredOrders.forEach((o) => {
      o.items.forEach((it) => {
        const cur = map.get(it.productId) || {
          name: it.productName,
          qty: 0,
          unit: it.unit,
          revenue: 0,
        };
        cur.qty += it.quantity;
        cur.revenue += it.lineTotal;
        map.set(it.productId, cur);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];
  const activeCustomer = activeOrder
    ? customers.find((c) => c.id === activeOrder.customerId)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Reports & Invoices
          </h1>
          <p className="text-sm text-[#6B7280]">
            Sales analytics, inventory valuation, customer summaries, and print-ready invoices.
          </p>
        </div>

        {/* Date Range Filters + CSV Ledger Exports */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
            <span>From</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-36"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
            <span>To</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-36"
            />
          </div>
          <a href={api.exportReportUrl("sales")} download>
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Sales CSV
            </Button>
          </a>
          <a href={api.exportReportUrl("credit")} download>
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Credit Ledger CSV
            </Button>
          </a>
          <a href={api.exportReportUrl("stock")} download>
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Stock CSV
            </Button>
          </a>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Filtered Sales"
          value={formatCurrency(totalSales)}
          subtitle={`Daily: ${formatCurrency(dailySales)} • Weekly: ${formatCurrency(weeklySales)}`}
          icon={DollarSign}
          tone="blue"
        />
        <StatCard
          title="Total Orders"
          value={filteredOrders.length}
          subtitle="Monthly Est: PKR 294,000"
          icon={ShoppingBag}
          tone="green"
        />
        <StatCard
          title="Outstanding Payments"
          value={formatCurrency(outstandingPayments)}
          subtitle="Total customer Khaata due"
          icon={CreditCard}
          tone="amber"
        />
        <StatCard
          title="Inventory Valuation"
          value={formatCurrency(inventoryValuation)}
          subtitle="Current stock at purchase cost"
          icon={Boxes}
          tone="slate"
        />
      </div>

      {/* Charts */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Sales Line Chart</CardTitle>
            <CardDescription>Daily sales within selected date range</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesLineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: "#6B7280", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(v: number) => [formatCurrency(v), "Sales"]} />
                <Line type="monotone" dataKey="sales" stroke="#2563EB" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Monthly Revenue Bar Chart</CardTitle>
            <CardDescription>6-month Kiryana & wholesale performance</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_REVENUE}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: "#6B7280", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(v: number) => [formatCurrency(v), "Revenue"]} />
                <Bar dataKey="revenue" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Category Pie + Best Selling + Customer Summary */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Product Category Distribution</CardTitle>
            <CardDescription>Stock value share by category</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={82}
                >
                  {categoryPieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Best-Selling Products & Customer Purchase Summary</CardTitle>
            <CardDescription>Top products by revenue in the active period</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bestSelling.slice(0, 5).map((item) => (
                  <TableRow key={item.name}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-[#6B7280]">
                      {item.qty} {item.unit}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(item.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {customers.slice(0, 3).map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                  <p className="text-xs font-semibold text-[#111827]">{c.name}</p>
                  <p className="text-[11px] text-[#6B7280]">{c.totalOrders} orders</p>
                  <p className="mt-1 text-sm font-bold text-[#2563EB]">
                    {formatCurrency(c.totalPurchases)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invoice Selector & Print Preview */}
      <Card className="border-slate-200">
        <CardHeader className="no-print flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#2563EB]" />
            <div>
              <CardTitle>Invoice Management</CardTitle>
              <CardDescription>Select any order to generate and print an invoice</CardDescription>
            </div>
          </div>
          <div className="w-full sm:w-72">
            <Select
              value={activeOrder?.id || ""}
              onChange={(e) => setSelectedOrderId(e.target.value)}
            >
              {orders.map((ord) => (
                <option key={ord.id} value={ord.id}>
                  {ord.id} — {ord.customerName} ({formatCurrency(ord.totalAmount)})
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {activeOrder && <InvoicePreview order={activeOrder} customer={activeCustomer} />}
        </CardContent>
      </Card>
    </div>
  );
}
