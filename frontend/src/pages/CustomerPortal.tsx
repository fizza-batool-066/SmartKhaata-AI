import * as React from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Copy,
  FileAudio,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Store,
  User,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { api, mapAIExtractionToPayload } from "@/services/api";
import type { AIExtractionPayload } from "@/types";
import { formatCurrency } from "@/utils/formatters";
import { formatTimeLabel } from "@/utils/time";

interface CustomerChatTurn {
  id: string;
  role: "customer" | "assistant";
  text: string;
  timestamp: string;
  imagePreviewUrl?: string;
  action?: string;
  extraction?: AIExtractionPayload;
  unavailableItems?: Array<{
    name: string;
    reason: string;
    alternative_details?: Array<{ name: string; price_comparison?: string; in_stock?: boolean }>;
  }>;
  whatsappText?: string;
  confirmedOrderId?: string;
}

const DEMO_PROMPTS = [
  "2 kg chawal, dedh dozen anday, aur wohi doodh jo pichli baar liya tha",
  "Same as last time",
  "500 kg sugar bhej dein",
  "Kal wale anday kharab niklay thay",
];

export function CustomerPortal() {
  const { customers, products, addOrder, addCustomer, refreshAll, addToast } = useSmartKhataStore();

  const [customerId, setCustomerId] = React.useState(customers[0]?.id || "C001");
  const [showNewCust, setShowNewCust] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newPhone, setNewPhone] = React.useState("");
  const [paymentType, setPaymentType] = React.useState<"cash" | "credit">("credit");
  const [activeOrderId, setActiveOrderId] = React.useState<string | undefined>(undefined);
  const [inputText, setInputText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const [turns, setTurns] = React.useState<CustomerChatTurn[]>([
    {
      id: "cust-welcome",
      role: "assistant",
      text: "Assalamualaikum! SmartKhata-AI mein khush amdeed. Apna order text, voice note, ya parchi ki tasveer bhej kar likhwayein.",
      timestamp: formatTimeLabel(),
    },
  ]);

  const imageRef = React.useRef<HTMLInputElement>(null);
  const audioRef = React.useRef<HTMLInputElement>(null);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!customerId && customers[0]?.id) setCustomerId(customers[0].id);
  }, [customers, customerId]);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, busy]);

  const activeCustomer = customers.find((c) => c.id === customerId) || customers[0];

  const handleCreateNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    await addCustomer({
      name: newName.trim(),
      phone: newPhone.trim(),
      category: "Retail",
      address: "Local Market",
      creditLimit: 5000,
      outstandingBalance: 0,
      favouriteProducts: [],
    });
    setNewName("");
    setNewPhone("");
    setShowNewCust(false);
  };

  const sendMessageToAI = async (text: string) => {
    if (!text.trim() || busy || !activeCustomer) return;
    const clean = text.trim();
    setTurns((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, role: "customer", text: clean, timestamp: formatTimeLabel() },
    ]);
    setBusy(true);
    try {
      const resp = await api.aiChat(clean, activeCustomer.id, activeOrderId);
      const rawExt = resp.extraction as Record<string, unknown> | undefined;
      const rawRisk = resp.risk_assessment as Record<string, unknown> | undefined;
      const extraction = rawExt
        ? mapAIExtractionToPayload(
            rawExt,
            rawRisk || null,
            "Text",
            clean,
            activeCustomer,
            products
          )
        : undefined;
      const avail = resp.availability as { unavailable_items?: CustomerChatTurn["unavailableItems"] } | undefined;

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: String(resp.reply || "Processed your message."),
          timestamp: formatTimeLabel(),
          action: String(resp.action || ""),
          extraction,
          unavailableItems: avail?.unavailable_items,
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "AI Chat Error",
        description: err instanceof Error ? err.message : "Could not reach backend",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeCustomer) return;
    const previewUrl = URL.createObjectURL(file);
    setTurns((prev) => [
      ...prev,
      {
        id: `ci-${Date.now()}`,
        role: "customer",
        text: `Uploaded shopping list: ${file.name}`,
        timestamp: formatTimeLabel(),
        imagePreviewUrl: previewUrl,
      },
    ]);
    setBusy(true);
    try {
      const resp = await api.extractImage(file, activeCustomer.id);
      const rawText = String(resp.ocr?.raw_text || "");
      const extraction = mapAIExtractionToPayload(
        resp.extraction,
        null,
        "Image",
        rawText,
        activeCustomer,
        products
      );
      setTurns((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "assistant",
          text: `Parchi OCR: "${rawText}". Review extracted items below and confirm.`,
          timestamp: formatTimeLabel(),
          action: "ready_to_confirm",
          extraction,
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "OCR Failed",
        description: err instanceof Error ? err.message : "Could not read image",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const processAudio = async (blob: Blob, filename: string) => {
    if (!activeCustomer) return;
    setTurns((prev) => [
      ...prev,
      {
        id: `cv-${Date.now()}`,
        role: "customer",
        text: `Sent voice note (${filename})`,
        timestamp: formatTimeLabel(),
      },
    ]);
    setBusy(true);
    try {
      const resp = await api.extractVoice(blob, filename, activeCustomer.id);
      const transcript = String(resp.transcription?.transcript || "");
      const extraction = mapAIExtractionToPayload(
        resp.extraction,
        null,
        "Voice",
        transcript,
        activeCustomer,
        products
      );
      setTurns((prev) => [
        ...prev,
        {
          id: `av-${Date.now()}`,
          role: "assistant",
          text: `Heard: "${transcript}". Review your order items below.`,
          timestamp: formatTimeLabel(),
          action: "ready_to_confirm",
          extraction,
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "Voice Failed",
        description: err instanceof Error ? err.message : "Could not transcribe voice note",
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMic = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      addToast({ title: "Microphone unavailable", description: "Use audio upload or text.", variant: "warning" });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        await processAudio(blob, "customer-voice.webm");
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      addToast({ title: "Mic denied", description: "Use audio upload instead.", variant: "warning" });
    }
  };

  const confirmExtractionOrder = async (
    extraction: AIExtractionPayload,
    replaceUnavailableWith?: { oldName: string; newName: string }
  ) => {
    if (!activeCustomer) return;
    const orderItems = extraction.items.map((it) => {
      let chosenName = it.matchedProductName;
      let chosenProd = products.find((p) => p.name.toLowerCase() === chosenName.toLowerCase());
      if (replaceUnavailableWith && chosenName.toLowerCase() === replaceUnavailableWith.oldName.toLowerCase()) {
        chosenName = replaceUnavailableWith.newName;
        chosenProd = products.find((p) => p.name.toLowerCase() === chosenName.toLowerCase());
      }
      return {
        productId: chosenProd?.sku || it.matchedProductId,
        productName: chosenProd?.name || chosenName,
        sku: chosenProd?.sku || it.matchedProductId,
        quantity: it.quantity,
        unit: chosenProd?.unit || it.unit,
        unitPrice: chosenProd?.sellingPrice || it.unitPrice,
        lineTotal: Math.round(it.quantity * (chosenProd?.sellingPrice || it.unitPrice)),
      };
    });

    const subtotal = orderItems.reduce((s, i) => s + i.lineTotal, 0);
    const created = await addOrder({
      customerId: activeCustomer.id,
      customerName: activeCustomer.name,
      orderDate: new Date().toISOString().slice(0, 10),
      items: orderItems,
      subtotal,
      discount: 0,
      totalAmount: subtotal,
      paymentMethod: paymentType === "credit" ? "Credit (Khaata)" : "Cash",
      paymentStatus: paymentType === "credit" ? "Credit (Khaata)" : "Paid",
      orderStatus: "Confirmed",
      source: "AI Text",
    });

    if (created) {
      setActiveOrderId(created.id);
      let waText = "";
      try {
        const wa = await api.getOrderWhatsApp(created.id);
        waText = wa.whatsapp_message;
      } catch {
        waText = `Order ${created.id} created for ${activeCustomer.name}. Total: ${formatCurrency(created.totalAmount)}`;
      }
      setTurns((prev) => [
        ...prev,
        {
          id: `conf-${Date.now()}`,
          role: "assistant",
          text:
            created.orderStatus === "Pending Approval"
              ? `Order ${created.id} submitted and sent for Shop Owner Approval. You can also send edit messages like "Make rice 5 kg and remove eggs".`
              : `Order ${created.id} confirmed! You can type edits like "Make rice 5 kg and remove eggs" before packing.`,
          timestamp: formatTimeLabel(),
          confirmedOrderId: created.id,
          whatsappText: waText,
        },
      ]);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF7] text-[#111827]">
      {/* Top Customer Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4D7C0F] text-white">
                <Store className="h-4 w-4" />
              </div>
              <span>SmartKhata-AI</span>
            </Link>
            <Badge variant="success">Customer Ordering Assistant</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setActiveOrderId(undefined);
              }}
              className="h-8 w-44 text-xs"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </Select>

            <Select
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value as "cash" | "credit")}
              className="h-8 w-32 text-xs"
            >
              <option value="credit">Khaata (Credit)</option>
              <option value="cash">Cash</option>
            </Select>

            <Button size="sm" variant="outline" onClick={() => setShowNewCust((v) => !v)}>
              <UserPlus className="h-3.5 w-3.5" />
              New Customer
            </Button>

            <Link to="/dashboard">
              <Button size="sm" variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Owner Panel
              </Button>
            </Link>
          </div>
        </div>

        {showNewCust && (
          <form
            onSubmit={handleCreateNewCustomer}
            className="mx-auto mt-3 flex max-w-5xl flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAF7] p-3"
          >
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full Name"
              className="h-8 w-44"
            />
            <Input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="0300-1234567"
              className="h-8 w-40"
            />
            <Button type="submit" size="sm">
              Register Customer
            </Button>
          </form>
        )}
      </header>

      {/* ChatGPT-style Conversation Body */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 sm:p-6">
        <div className="flex-1 space-y-4 overflow-y-auto pb-6">
          {turns.map((turn) => {
            const isCust = turn.role === "customer";
            return (
              <div key={turn.id} className={`flex gap-3 ${isCust ? "justify-end" : "justify-start"}`}>
                {!isCust && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4D7C0F] text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 ${
                    isCust
                      ? "bg-[#4D7C0F] text-white"
                      : "w-full border border-slate-200 bg-white text-[#111827] shadow-xs"
                  }`}
                >
                  {turn.imagePreviewUrl && (
                    <img
                      src={turn.imagePreviewUrl}
                      alt="Uploaded list"
                      className="mb-2 max-h-44 rounded-lg object-cover"
                    />
                  )}
                  <p className="text-sm leading-relaxed">{turn.text}</p>

                  {turn.extraction && turn.extraction.items.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-[#F8FAF7] p-3 text-xs">
                      {turn.extraction.items.map((it) => (
                        <div key={it.id} className="flex items-center justify-between">
                          <span className="font-medium text-[#111827]">
                            {it.matchedProductName}{" "}
                            <span className="text-[#6B7280]">
                              ({it.quantity} {it.unit})
                            </span>
                          </span>
                          <span className="font-semibold text-[#111827]">
                            {formatCurrency(Math.round(it.quantity * it.unitPrice))}
                          </span>
                        </div>
                      ))}

                      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-2">
                        {turn.unavailableItems?.map((u) =>
                          u.alternative_details
                            ?.filter((a) => a.in_stock)
                            .map((alt) => (
                              <Button
                                key={alt.name}
                                size="sm"
                                onClick={() =>
                                  confirmExtractionOrder(turn.extraction!, {
                                    oldName: u.name,
                                    newName: alt.name,
                                  })
                                }
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Replace with {alt.name} ({alt.price_comparison})
                              </Button>
                            ))
                        )}
                        {turn.action !== "needs_replacement" && turn.action !== "complaint_routed" && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => confirmExtractionOrder(turn.extraction!)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm Order
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {turn.whatsappText && (
                    <div className="mt-3 rounded-xl border border-green-200 bg-green-50/70 p-3">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                          <MessageSquareText className="h-3.5 w-3.5" />
                          WhatsApp Confirmation Format
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void navigator.clipboard.writeText(turn.whatsappText || "");
                            addToast({ title: "Copied WhatsApp confirmation", variant: "success" });
                          }}
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </Button>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs text-[#111827]">
                        {turn.whatsappText}
                      </pre>
                    </div>
                  )}
                </div>

                {isCust && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[#111827]">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {busy && (
            <div className="flex items-center gap-2 text-sm text-[#6B7280]">
              <Loader2 className="h-4 w-4 animate-spin text-[#4D7C0F]" />
              SmartKhata-AI is thinking...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Bottom Composer */}
        <div className="sticky bottom-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-md">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {DEMO_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setInputText(p)}
                className="rounded-full border border-slate-200 bg-[#F8FAF7] px-2.5 py-1 text-[11px] text-[#6B7280] hover:border-[#4D7C0F] hover:text-[#4D7C0F]"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = inputText;
              setInputText("");
              void sendMessageToAI(val);
            }}
            className="flex items-center gap-2"
          >
            <input ref={imageRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            <input
              ref={audioRef}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void processAudio(f, f.name);
              }}
              className="hidden"
            />
            <Button type="button" variant="outline" size="icon" onClick={() => imageRef.current?.click()} title="Upload shopping list">
              <ImagePlus className="h-4 w-4 text-[#6B7280]" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => audioRef.current?.click()} title="Upload voice note">
              <FileAudio className="h-4 w-4 text-[#6B7280]" />
            </Button>
            <Button type="button" variant={recording ? "danger" : "outline"} size="icon" onClick={handleToggleMic} title="Record voice">
              {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#6B7280]" />}
            </Button>
            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                activeOrderId
                  ? `Order ${activeOrderId} active — type order or edit (e.g. "Make rice 5 kg and remove eggs")`
                  : "Order in English, Urdu, or Roman Urdu..."
              }
              className="flex-1"
            />
            <Button type="submit" disabled={!inputText.trim() || busy}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
