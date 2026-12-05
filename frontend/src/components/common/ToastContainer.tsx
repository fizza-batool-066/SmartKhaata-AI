import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import type { ToastMessage } from "@/types";
import { cn } from "@/lib/utils";

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const styleMap = {
  success: "border-green-200 bg-white text-[#111827]",
  error: "border-red-200 bg-white text-[#111827]",
  warning: "border-amber-200 bg-white text-[#111827]",
  info: "border-blue-200 bg-white text-[#111827]",
};

const iconColorMap = {
  success: "text-[#16A34A]",
  error: "text-[#DC2626]",
  warning: "text-[#F59E0B]",
  info: "text-[#2563EB]",
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 no-print">
      {toasts.map((toast) => {
        const Icon = iconMap[toast.variant];
        return (
          <div
            key={toast.id}
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all",
              styleMap[toast.variant]
            )}
          >
            <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", iconColorMap[toast.variant])} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#111827]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#6B7280]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
