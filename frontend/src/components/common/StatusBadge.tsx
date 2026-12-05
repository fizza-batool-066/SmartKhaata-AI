import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<string, "success" | "warning" | "danger" | "default" | "neutral"> = {
  New: "default",
  "Needs Clarification": "warning",
  Delivered: "success",
  Confirmed: "default",
  Packed: "default",
  Paid: "success",
  "In Stock": "success",
  Active: "success",
  Approved: "success",
  Success: "success",
  Pending: "warning",
  "Pending Approval": "warning",
  Partial: "warning",
  "Low Stock": "warning",
  "Credit Warning": "warning",
  "Credit (Khaata)": "warning",
  "Changes Requested": "warning",
  Medium: "warning",
  Flagged: "warning",
  Cancelled: "danger",
  Unpaid: "danger",
  "Out of Stock": "danger",
  Suspended: "danger",
  Rejected: "danger",
  Failed: "danger",
  High: "danger",
  Low: "neutral",
};

export function StatusBadge({ value }: { value: string }) {
  return <Badge variant={STATUS_MAP[value] ?? "neutral"}>{value}</Badge>;
}
