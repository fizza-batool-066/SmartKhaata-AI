import * as React from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Eye,
  Gauge,
  Search,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/common/EmptyState";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TraceDetailDrawer } from "@/components/trace-logs/TraceDetailDrawer";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { AITraceLog } from "@/types";
import { formatDateTime } from "@/utils/formatters";

export function AITraceLogs() {
  const { traces, globalSearch, backendConnected } = useSmartKhataStore();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("All");
  const [inputFilter, setInputFilter] = React.useState("All");
  const [selectedTrace, setSelectedTrace] = React.useState<AITraceLog | null>(null);

  const query = (search || globalSearch).trim().toLowerCase();

  const filtered = React.useMemo(() => {
    return traces.filter((t) => {
      const matchesQuery =
        !query ||
        t.id.toLowerCase().includes(query) ||
        t.customerName.toLowerCase().includes(query) ||
        t.customerMessage.toLowerCase().includes(query);
      const matchesStatus = statusFilter === "All" || t.processingStatus === statusFilter;
      const matchesInput = inputFilter === "All" || t.inputType === inputFilter;
      return matchesQuery && matchesStatus && matchesInput;
    });
  }, [traces, query, statusFilter, inputFilter]);

  const successCount = traces.filter((t) => t.processingStatus === "Success").length;
  const failedCount = traces.filter((t) => t.processingStatus === "Failed").length;
  const avgConfidence =
    traces.length > 0
      ? Math.round(
          (traces.reduce((sum, t) => sum + t.confidenceScore, 0) / traces.length) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">AI Trace Logs</h1>
            <Badge variant={backendConnected ? "success" : "neutral"}>
              {backendConnected ? "Live Backend Traces" : "Offline Demo Data"}
            </Badge>
          </div>
          <p className="text-sm text-[#6B7280]">
            Inspect how simulated AI extraction, product matching, and validation rules process customer messages.
          </p>
        </div>
      </div>

      {/* Workflow Banner */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            AI Order Workflow
          </span>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#111827]">
            {[
              "Customer Message",
              "AI Extraction",
              "Product Matching",
              "Validation",
              "Order Result",
            ].map((step, idx, arr) => (
              <div key={step} className="flex items-center gap-2">
                <span className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1">
                  {step}
                </span>
                {idx < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-[#2563EB]" />}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total AI Requests" value={traces.length} icon={Activity} tone="blue" />
        <StatCard
          title="Successful Extractions"
          value={successCount}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard title="Failed Extractions" value={failedCount} icon={XCircle} tone="red" />
        <StatCard
          title="Avg Confidence Score"
          value={`${avgConfidence}%`}
          icon={Gauge}
          tone="amber"
        />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Trace ID, customer, or message..."
              className="pl-9"
            />
          </div>
          <Select value={inputFilter} onChange={(e) => setInputFilter(e.target.value)}>
            <option value="All">Input Type: All</option>
            <option value="Text">Text</option>
            <option value="Voice">Voice</option>
            <option value="Image">Image</option>
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">Status: All</option>
            <option value="Success">Success</option>
            <option value="Flagged">Flagged</option>
            <option value="Failed">Failed</option>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No trace logs found"
          description="Try clearing filters or process a demo order in the AI Order Assistant."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Trace ID</TableHead>
                <TableHead>Customer Message</TableHead>
                <TableHead>Input Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((trace) => (
                <TableRow
                  key={trace.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedTrace(trace)}
                >
                  <TableCell className="font-mono text-xs font-semibold text-[#2563EB]">
                    {trace.id}
                  </TableCell>
                  <TableCell className="max-w-md">
                    <p className="truncate text-sm font-medium text-[#111827]">
                      {trace.customerMessage}
                    </p>
                    <p className="text-xs text-[#6B7280]">{trace.customerName}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral">{trace.inputType}</Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={trace.processingStatus} />
                  </TableCell>
                  <TableCell className="font-semibold">
                    {Math.round(trace.confidenceScore * 100)}%
                  </TableCell>
                  <TableCell className="text-xs text-[#6B7280]">
                    {formatDateTime(trace.timestamp)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTrace(trace);
                      }}
                      aria-label={`Inspect trace ${trace.id}`}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <TraceDetailDrawer trace={selectedTrace} onClose={() => setSelectedTrace(null)} />
    </div>
  );
}
