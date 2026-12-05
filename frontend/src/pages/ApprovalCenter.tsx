import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  MessageSquareWarning,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ApprovalDetailDrawer } from "@/components/approvals/ApprovalDetailDrawer";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { ApprovalRequest, ApprovalStatus } from "@/types";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function ApprovalCenter() {
  const { approvals, complaints, updateApprovalStatus, globalSearch } = useSmartKhataStore();

  const [statusFilter, setStatusFilter] = React.useState("All");
  const [riskFilter, setRiskFilter] = React.useState("All");
  const [viewing, setViewing] = React.useState<ApprovalRequest | null>(null);
  const [pendingConfirm, setPendingConfirm] = React.useState<{
    approval: ApprovalRequest;
    action: ApprovalStatus;
  } | null>(null);

  const query = globalSearch.trim().toLowerCase();

  const filtered = React.useMemo(() => {
    return approvals.filter((a) => {
      const matchesQuery =
        !query ||
        a.orderId.toLowerCase().includes(query) ||
        a.customerName.toLowerCase().includes(query) ||
        a.issue.toLowerCase().includes(query);
      const matchesStatus = statusFilter === "All" || a.status === statusFilter;
      const matchesRisk = riskFilter === "All" || a.riskLevel === riskFilter;
      return matchesQuery && matchesStatus && matchesRisk;
    });
  }, [approvals, query, statusFilter, riskFilter]);

  const pendingCount = approvals.filter((a) => a.status === "Pending").length;
  const approvedCount = approvals.filter((a) => a.status === "Approved").length;
  const rejectedCount = approvals.filter((a) => a.status === "Rejected").length;

  const triggerAction = (approval: ApprovalRequest, action: ApprovalStatus) => {
    setPendingConfirm({ approval, action });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Approval Center</h1>
        <p className="text-sm text-[#6B7280]">
          Review flagged orders for stock shortages, unusual quantities, duplicates, credit limits, and uncertain AI matches.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Pending Approval" value={pendingCount} icon={Clock} tone="amber" />
        <StatCard title="Approved Orders" value={approvedCount} icon={CheckCircle2} tone="green" />
        <StatCard title="Rejected Orders" value={rejectedCount} icon={XCircle} tone="red" />
        <StatCard title="Total Flagged" value={approvals.length} icon={Flag} tone="blue" />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap gap-3 p-4">
          <div className="w-48">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">Status: All</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Changes Requested">Changes Requested</option>
            </Select>
          </div>
          <div className="w-48">
            <Select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
              <option value="All">Risk Level: All</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No approval requests match your filters"
          description="All matching requests have been cleared or adjusted."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Order Amount</TableHead>
                <TableHead>Issue</TableHead>
                <TableHead>Risk Level</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-semibold text-[#2563EB]">{item.orderId}</TableCell>
                  <TableCell>
                    <div className="font-medium text-[#111827]">{item.customerName}</div>
                    <div className="text-xs text-[#6B7280]">
                      AI Confidence: {Math.round(item.aiConfidenceScore * 100)}%
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold">{formatCurrency(item.orderAmount)}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111827]">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 ${
                          item.riskLevel === "High" ? "text-[#DC2626]" : "text-[#F59E0B]"
                        }`}
                      />
                      {item.issue}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={item.riskLevel} />
                  </TableCell>
                  <TableCell className="text-[#6B7280]">{formatDate(item.date)}</TableCell>
                  <TableCell>
                    <StatusBadge value={item.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewing(item)}
                        aria-label={`View details for ${item.orderId}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {item.status === "Pending" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => triggerAction(item, "Approved")}
                            aria-label={`Approve ${item.orderId}`}
                          >
                            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => triggerAction(item, "Changes Requested")}
                            aria-label={`Request changes for ${item.orderId}`}
                          >
                            <MessageSquareWarning className="h-4 w-4 text-[#F59E0B]" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => triggerAction(item, "Rejected")}
                            aria-label={`Reject ${item.orderId}`}
                          >
                            <XCircle className="h-4 w-4 text-[#DC2626]" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Customer Complaints Routed by AI */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Customer Complaints Queue ({complaints.length})
              </h2>
              <p className="text-xs text-[#6B7280]">
                Complaints detected by AI and routed directly to the shop owner.
              </p>
            </div>
          </div>
          {complaints.length === 0 ? (
            <p className="text-xs text-[#6B7280]">No customer complaints logged.</p>
          ) : (
            <div className="space-y-2">
              {complaints.map((c) => (
                <div
                  key={c.complaint_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50/60 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#111827]">
                      {c.complaint_id} • Customer {c.customer_id}
                    </p>
                    <p className="text-xs text-[#111827]">“{c.message}”</p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">{c.reason}</p>
                  </div>
                  <StatusBadge value="Flagged" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ApprovalDetailDrawer
        approval={viewing}
        onClose={() => setViewing(null)}
        onAction={(approval, action) => {
          setViewing(null);
          triggerAction(approval, action);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (pendingConfirm) {
            updateApprovalStatus(pendingConfirm.approval.id, pendingConfirm.action);
          }
        }}
        title={`${pendingConfirm?.action || "Confirm"} — ${pendingConfirm?.approval.orderId || ""}`}
        description={`Confirm setting ${pendingConfirm?.approval.orderId} (${pendingConfirm?.approval.customerName}) to "${pendingConfirm?.action}"?`}
        confirmLabel={
          pendingConfirm?.action === "Approved"
            ? "Approve Order"
            : pendingConfirm?.action === "Rejected"
              ? "Reject Order"
              : "Request Changes"
        }
        variant={
          pendingConfirm?.action === "Approved"
            ? "success"
            : pendingConfirm?.action === "Rejected"
              ? "danger"
              : "default"
        }
      />
    </div>
  );
}
