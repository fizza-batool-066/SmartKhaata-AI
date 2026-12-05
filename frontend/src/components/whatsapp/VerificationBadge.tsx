import { Ban, CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import type { CustomerVerificationStatus } from "@/types/whatsapp";
import { cn } from "@/lib/utils";

const BADGE_CONFIG: Record<
  CustomerVerificationStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  REGISTERED: {
    label: "Registered Customer",
    className: "bg-green-50 text-[#16A34A] border-green-200",
    icon: CheckCircle2,
  },
  UNKNOWN: {
    label: "Unknown Customer",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    icon: HelpCircle,
  },
  INVALID: {
    label: "Invalid Number",
    className: "bg-red-50 text-[#DC2626] border-red-200",
    icon: ShieldAlert,
  },
  BLOCKED: {
    label: "Blocked Customer",
    className: "bg-red-50 text-[#DC2626] border-red-200",
    icon: Ban,
  },
};

export function VerificationBadge({
  status,
  compact = false,
}: {
  status: CustomerVerificationStatus;
  compact?: boolean;
}) {
  const cfg = BADGE_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs",
        cfg.className
      )}
    >
      <Icon className={compact ? "h-2.5 w-2.5" : "h-3 w-3"} />
      {cfg.label}
    </span>
  );
}
