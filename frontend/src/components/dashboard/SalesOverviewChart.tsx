import * as React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/utils/formatters";

const WEEKLY_DATA = [
  { label: "Mon", sales: 24500, orders: 6 },
  { label: "Tue", sales: 31200, orders: 8 },
  { label: "Wed", sales: 28400, orders: 7 },
  { label: "Thu", sales: 41800, orders: 11 },
  { label: "Fri", sales: 36900, orders: 9 },
  { label: "Sat", sales: 52300, orders: 14 },
  { label: "Sun", sales: 38700, orders: 10 },
];

const MONTHLY_DATA = [
  { label: "Jul", sales: 410000, orders: 96 },
  { label: "Aug", sales: 458000, orders: 112 },
  { label: "Sep", sales: 432000, orders: 104 },
  { label: "Oct", sales: 515000, orders: 126 },
  { label: "Nov", sales: 548000, orders: 138 },
  { label: "Dec", sales: 294000, orders: 71 },
];

export function SalesOverviewChart() {
  const [range, setRange] = React.useState<"weekly" | "monthly">("weekly");
  const data = range === "weekly" ? WEEKLY_DATA : MONTHLY_DATA;

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle>Sales Overview</CardTitle>
          <CardDescription>
            {range === "weekly" ? "Last 7 days revenue trend" : "6-month wholesale & Kiryana revenue"}
          </CardDescription>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setRange("weekly")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              range === "weekly" ? "bg-white text-[#2563EB] shadow-sm" : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setRange("monthly")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              range === "monthly" ? "bg-white text-[#2563EB] shadow-sm" : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Monthly
          </button>
        </div>
      </CardHeader>
      <CardContent className="h-[270px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#6B7280", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: "#6B7280", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
            />
            <Tooltip
              formatter={(value: number) => [formatCurrency(value), "Sales"]}
              contentStyle={{
                borderRadius: "8px",
                border: "1px solid #E2E8F0",
                fontSize: "12px",
              }}
            />
            <Line
              type="monotone"
              dataKey="sales"
              stroke="#4D7C0F"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: "#4D7C0F" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
