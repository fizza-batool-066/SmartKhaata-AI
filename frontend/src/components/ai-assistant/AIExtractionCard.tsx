import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { AIExtractedLine, AIExtractionPayload } from "@/types";
import { formatCurrency } from "@/utils/formatters";

interface AIExtractionCardProps {
  extraction: AIExtractionPayload;
  actionState?: "pending" | "confirmed" | "rejected" | "sent_to_approval";
  onConfirm: (items: AIExtractedLine[]) => void;
  onReject: () => void;
  onSendToApproval: (items: AIExtractedLine[]) => void;
}

export function AIExtractionCard({
  extraction,
  actionState = "pending",
  onConfirm,
  onReject,
  onSendToApproval,
}: AIExtractionCardProps) {
  const { products } = useSmartKhataStore();
  const [editing, setEditing] = React.useState(false);
  const [draftItems, setDraftItems] = React.useState<AIExtractedLine[]>(extraction.items);

  React.useEffect(() => {
    setDraftItems(extraction.items);
  }, [extraction.items]);

  const subtotal = draftItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const isFinalized = actionState !== "pending";

  const handleProductSwitch = (lineId: string, nextProductId: string) => {
    const product = products.find((p) => p.id === nextProductId);
    if (!product) return;
    setDraftItems((prev) =>
      prev.map((item) =>
        item.id === lineId
          ? {
              ...item,
              matchedProductId: product.id,
              matchedProductName: product.name,
              unit: product.unit,
              unitPrice: product.sellingPrice,
              availableStock: product.availableQuantity,
              warning:
                product.availableQuantity < item.quantity
                  ? `Only ${product.availableQuantity} ${product.unit} in stock`
                  : undefined,
            }
          : item
      )
    );
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#111827]">
              Extracted Order • {extraction.customerName}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Source: {extraction.inputType} • Confidence:{" "}
              {Math.round(extraction.confidenceScore * 100)}%
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={extraction.confidenceScore >= 0.85 ? "success" : "warning"}>
            {Math.round(extraction.confidenceScore * 100)}% Match
          </Badge>
          {actionState === "confirmed" && <Badge variant="success">Confirmed</Badge>}
          {actionState === "rejected" && <Badge variant="danger">Rejected</Badge>}
          {actionState === "sent_to_approval" && (
            <Badge variant="warning">In Approval Center</Badge>
          )}
        </div>
      </div>

      {extraction.memoryReference && (
        <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-[#2563EB]">
          <strong>Customer Memory Detected:</strong> {extraction.memoryReference}
        </div>
      )}

      {extraction.warnings.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {extraction.warnings.map((warn, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span>{warn}</span>
            </div>
          ))}
        </div>
      )}

      {/* Matched Items */}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-[#6B7280]">
              <th className="py-2 pr-3 font-semibold">Extracted</th>
              <th className="py-2 pr-3 font-semibold">Matched Product</th>
              <th className="py-2 pr-3 font-semibold">Qty</th>
              <th className="py-2 pr-3 font-semibold">Unit Price</th>
              <th className="py-2 pr-3 font-semibold">Stock</th>
              <th className="py-2 text-right font-semibold">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {draftItems.map((item) => {
              const outOfStock = item.availableStock <= 0;
              const insufficient = item.availableStock < item.quantity;
              return (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 font-medium text-[#111827]">{item.extractedName}</td>
                  <td className="py-2.5 pr-3">
                    {editing ? (
                      <Select
                        value={item.matchedProductId}
                        onChange={(e) => handleProductSwitch(item.id, e.target.value)}
                        className="h-7 text-xs"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <span className="font-medium text-[#2563EB]">{item.matchedProductName}</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    {editing ? (
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={item.quantity}
                          onChange={(e) => {
                            const nextQty = Math.max(0.5, Number(e.target.value) || 0.5);
                            setDraftItems((prev) =>
                              prev.map((d) => (d.id === item.id ? { ...d, quantity: nextQty } : d))
                            );
                          }}
                          className="h-7 w-16 text-xs"
                        />
                        <span className="text-[#6B7280]">{item.unit}</span>
                      </div>
                    ) : (
                      <span>
                        {item.quantity} {item.unit}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">{formatCurrency(item.unitPrice)}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={
                        outOfStock
                          ? "font-semibold text-[#DC2626]"
                          : insufficient
                            ? "font-semibold text-[#F59E0B]"
                            : "text-[#16A34A]"
                      }
                    >
                      {outOfStock
                        ? "Out of Stock"
                        : `${item.availableStock} ${item.unit}`}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-semibold text-[#111827]">
                    {formatCurrency(Math.round(item.quantity * item.unitPrice))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3.5 py-2.5 text-sm">
        <span className="text-[#6B7280]">Estimated Order Total</span>
        <span className="text-base font-bold text-[#111827]">{formatCurrency(Math.round(subtotal))}</span>
      </div>

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFinalized}
          onClick={() => setEditing((prev) => !prev)}
        >
          <Pencil className="h-3.5 w-3.5" />
          {editing ? "Done Editing" : "Edit Extracted Order"}
        </Button>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFinalized}
            onClick={onReject}
          >
            <XCircle className="h-3.5 w-3.5 text-[#DC2626]" />
            Reject
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isFinalized}
            onClick={() => onSendToApproval(draftItems)}
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
            Send to Approval Center
          </Button>
          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={isFinalized}
            onClick={() => onConfirm(draftItems)}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirm Order
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AIAssistantQuickTips({
  onSelectPrompt,
}: {
  onSelectPrompt: (text: string) => void;
}) {
  const examples = [
    "Assalamualaikum, 2 kg rice, 5 kg sugar aur 3 litre oil bhej dein.",
    "500 kg sugar aur 10 litre Olpers milk bhej dein.",
    "2 kg chawal, 2 dozen anday aur wohi doodh jo pichli baar liya tha.",
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-[#6B7280]">Quick demos:</span>
      {examples.map((ex, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelectPrompt(ex)}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-[#111827] transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
        >
          <Send className="h-2.5 w-2.5" />
          {ex.slice(0, 38)}...
        </button>
      ))}
    </div>
  );
}
