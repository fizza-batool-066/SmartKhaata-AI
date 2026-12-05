import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  MessageSquare,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { Drawer } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { AITraceLog } from "@/types";
import { formatCurrency, formatDateTime } from "@/utils/formatters";

interface TraceDetailDrawerProps {
  trace: AITraceLog | null;
  onClose: () => void;
}

const WORKFLOW_STEPS = [
  "Customer Message",
  "AI Extraction",
  "Product Matching",
  "Validation",
  "Order Result",
];

export function TraceDetailDrawer({ trace, onClose }: TraceDetailDrawerProps) {
  if (!trace) return null;

  return (
    <Drawer
      open={Boolean(trace)}
      onClose={onClose}
      title={`Trace ${trace.id}`}
      subtitle={`Simulated AI trace • ${trace.customerName} • ${formatDateTime(trace.timestamp)}`}
      widthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={trace.processingStatus} />
          <Badge variant="default">Input: {trace.inputType}</Badge>
          <Badge variant={trace.confidenceScore >= 0.85 ? "success" : "warning"}>
            Confidence: {Math.round(trace.confidenceScore * 100)}%
          </Badge>
        </div>

        {/* Visual Pipeline */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Simulated Processing Pipeline
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step} className="flex items-center gap-1.5">
                <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-[#111827]">
                  {step}
                </span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-[#2563EB]" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 1. Original Customer Message */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <MessageSquare className="h-3.5 w-3.5" />
            1. Original Customer Message
          </h3>
          <p className="mt-2 rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#111827]">
            “{trace.customerMessage}”
          </p>
        </div>

        {/* 2. Extracted Information */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <Cpu className="h-3.5 w-3.5" />
            2. Extracted Information
          </h3>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#6B7280]">
            <span>
              Language: <strong className="text-[#111827]">{trace.extractedInfo.language}</strong>
            </span>
            <span>
              Intent: <strong className="text-[#111827]">{trace.extractedInfo.intent}</strong>
            </span>
          </div>
          {trace.extractedInfo.items.length === 0 ? (
            <p className="mt-2 text-xs text-[#6B7280]">No structured items could be extracted.</p>
          ) : (
            <div className="mt-2.5 space-y-1.5">
              {trace.extractedInfo.items.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <span className="font-medium text-[#111827]">{item.name}</span>
                  <span className="text-[#6B7280]">
                    {item.quantity} {item.unit}
                    {item.reference ? ` • Ref: "${item.reference}"` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Product Matching Results */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <PackageCheck className="h-3.5 w-3.5" />
            3. Product Matching Results
          </h3>
          {trace.productMatching.length === 0 ? (
            <p className="mt-2 text-xs text-[#6B7280]">No catalog matches generated.</p>
          ) : (
            <div className="mt-2.5 divide-y divide-slate-100 text-xs">
              {trace.productMatching.map((match, i) => (
                <div key={i} className="flex items-center justify-between py-2">
                  <div>
                    <span className="text-[#6B7280]">“{match.spokenTerm}” → </span>
                    <span className="font-semibold text-[#111827]">{match.matchedProduct}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#6B7280]">
                      ({match.sku})
                    </span>
                  </div>
                  <Badge variant="default">{Math.round(match.similarity * 100)}% sim</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Validation Results */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <ShieldCheck className="h-3.5 w-3.5" />
            4. Validation Results
          </h3>
          <div className="mt-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Stock Check</span>
              <span className="text-right font-medium text-[#111827]">
                {trace.validationResults.stockCheck}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Credit Check</span>
              <span className="text-right font-medium text-[#111827]">
                {trace.validationResults.creditCheck}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#6B7280]">Risk Check</span>
              <span className="text-right font-medium text-[#111827]">
                {trace.validationResults.riskCheck}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Warnings */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            <AlertTriangle className="h-3.5 w-3.5" />
            5. Warnings
          </h3>
          {trace.warnings.length === 0 ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4" />
              No warnings triggered during validation.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {trace.warnings.map((w, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 6 & 7. Final Order Info & Processing Status */}
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <p className="text-[#6B7280]">6. Final Order Outcome</p>
              <p className="mt-1 font-semibold text-[#111827]">
                {trace.finalOrderInfo.outcome}
                {trace.finalOrderInfo.orderId ? ` (${trace.finalOrderInfo.orderId})` : ""}
              </p>
            </div>
            <div>
              <p className="text-[#6B7280]">Estimated Total</p>
              <p className="mt-1 font-semibold text-[#2563EB]">
                {formatCurrency(trace.finalOrderInfo.estimatedTotal)}
              </p>
            </div>
            <div>
              <p className="text-[#6B7280]">7. Processing Status</p>
              <div className="mt-1">
                <StatusBadge value={trace.processingStatus} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
