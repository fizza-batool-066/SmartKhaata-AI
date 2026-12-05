import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Package,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";

const MINI_BARS = [42, 58, 50, 72, 65, 88, 79];

const PREVIEW_ORDERS = [
  { id: "ORD-2048", customer: "Tariq Mahmood", amount: "PKR 13,500", status: "Delivered" },
  { id: "ORD-2049", customer: "Sadia Parveen", amount: "PKR 6,280", status: "Pending Approval" },
  { id: "ORD-2050", customer: "Kamran Siddiqui", amount: "PKR 27,500", status: "Packed" },
];

export function HeroDashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_20px_50px_rgba(15,23,42,0.08)] sm:p-5">
      {/* Window Chrome */}
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
          <span className="ml-2 text-xs font-medium text-[#6B7280]">
            SmartKhataAI • Live Shop Workspace
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-lime-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#3F6212]">
          <Bot className="h-3 w-3" />
          AI Ready
        </span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-100 bg-[#F8FAF7] p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280]">
            <span>Weekly Sales</span>
            <TrendingUp className="h-3.5 w-3.5 text-[#4D7C0F]" />
          </div>
          <p className="mt-1 text-sm font-bold text-[#0F172A] sm:text-base">PKR 253,800</p>
          <p className="mt-0.5 text-[10px] font-medium text-[#16A34A]">+14.2% vs last wk</p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280]">
            <span>Orders</span>
            <ShoppingCart className="h-3.5 w-3.5 text-[#16A34A]" />
          </div>
          <p className="mt-1 text-sm font-bold text-[#0F172A] sm:text-base">65 Active</p>
          <p className="mt-0.5 text-[10px] text-[#6B7280]">Text, Voice & List</p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280]">
            <span>Inventory</span>
            <Package className="h-3.5 w-3.5 text-[#F59E0B]" />
          </div>
          <p className="mt-1 text-sm font-bold text-[#0F172A] sm:text-base">11 SKUs</p>
          <p className="mt-0.5 text-[10px] font-medium text-amber-700">3 Low Stock Alerts</p>
        </div>
      </div>

      {/* Sales Chart + Inventory Health */}
      <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="rounded-xl border border-slate-100 bg-white p-3.5 sm:col-span-7">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0F172A]">Sales Trend</p>
            <span className="text-[11px] text-[#6B7280]">Last 7 Days</span>
          </div>
          <div className="mt-3 flex h-24 items-end gap-2">
            {MINI_BARS.map((height, idx) => (
              <div key={idx} className="flex h-full flex-1 flex-col justify-end">
                <div
                  className="w-full rounded-t-md bg-[#4D7C0F]/85 transition-all"
                  style={{ height: `${height}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-[#6B7280]">
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
            <span>Sun</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 sm:col-span-5">
          <p className="text-xs font-semibold text-[#0F172A]">Smart Alerts</p>
          <div className="my-2 space-y-2">
            <div className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] shadow-xs">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              <span className="truncate text-[#111827]">Basmati Rice in stock</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] shadow-xs">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span className="truncate text-[#111827]">Wheat Flour low (8 kg)</span>
            </div>
          </div>
          <p className="text-[10px] text-[#6B7280]">Auto-verified before dispatch</p>
        </div>
      </div>

      {/* Recent Orders Preview */}
      <div className="mt-3.5 rounded-xl border border-slate-100 bg-white p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold text-[#0F172A]">Recent Order Activity</p>
          <span className="text-[11px] font-medium text-[#2563EB]">Live Sync</span>
        </div>
        <div className="divide-y divide-slate-100">
          {PREVIEW_ORDERS.map((order) => (
            <div key={order.id} className="flex items-center justify-between py-2 text-xs">
              <div>
                <span className="font-semibold text-[#2563EB]">{order.id}</span>
                <span className="ml-2 text-[#111827]">{order.customer}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#111827]">{order.amount}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    order.status === "Delivered"
                      ? "bg-green-50 text-[#16A34A]"
                      : order.status === "Pending Approval"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-blue-50 text-[#2563EB]"
                  }`}
                >
                  {order.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
