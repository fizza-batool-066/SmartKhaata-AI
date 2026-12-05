import * as React from "react";
import {
  Bot,
  FileAudio,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { AIExtractionCard, AIAssistantQuickTips } from "@/components/ai-assistant/AIExtractionCard";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import { api, mapAIExtractionToPayload } from "@/services/api";
import type { AIChatMessage, AIExtractedLine, AIExtractionPayload } from "@/types";
import { formatTimeLabel } from "@/utils/time";

export function AIAssistant() {
  const {
    customers,
    products,
    backendConnected,
    addOrder,
    refreshAll,
    addToast,
  } = useSmartKhataStore();

  const [selectedCustomerId, setSelectedCustomerId] = React.useState(customers[0]?.id || "");
  const [inputText, setInputText] = React.useState("");
  const [processing, setProcessing] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const [messages, setMessages] = React.useState<AIChatMessage[]>([
    {
      id: "msg-intro",
      sender: "assistant",
      inputType: "Text",
      text: "Send a customer message in English, Urdu, or Roman Urdu, upload a handwritten list image, or record/upload a voice note to extract structured Kiryana orders via live Gemini AI.",
      timestamp: formatTimeLabel(),
    },
  ]);

  const imageInputRef = React.useRef<HTMLInputElement>(null);
  const audioInputRef = React.useRef<HTMLInputElement>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const audioChunksRef = React.useRef<BlobPart[]>([]);
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!selectedCustomerId && customers[0]?.id) {
      setSelectedCustomerId(customers[0].id);
    }
  }, [customers, selectedCustomerId]);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, processing]);

  const activeCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0];

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || processing || !activeCustomer) return;
    const text = inputText.trim();
    setInputText("");

    setMessages((prev) => [
      ...prev,
      {
        id: `msg-c-${Date.now()}`,
        sender: "customer",
        inputType: "Text",
        text,
        timestamp: formatTimeLabel(),
      },
    ]);

    setProcessing(true);
    try {
      const resp = await api.extractText(text, activeCustomer.id);
      const extraction = mapAIExtractionToPayload(
        resp.extraction,
        resp.risk_assessment,
        "Text",
        text,
        activeCustomer,
        products
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          sender: "assistant",
          inputType: "Text",
          text: `Extracted ${extraction.items.length} item(s) for ${activeCustomer.name}.`,
          timestamp: formatTimeLabel(),
          extraction,
          actionState: "pending",
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "AI Extraction Failed",
        description: err instanceof Error ? err.message : "Could not reach backend AI engine",
        variant: "error",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeCustomer) return;

    const previewUrl = URL.createObjectURL(file);
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-img-c-${Date.now()}`,
        sender: "customer",
        inputType: "Image",
        text: `Uploaded handwritten list: ${file.name}`,
        timestamp: formatTimeLabel(),
        imagePreviewUrl: previewUrl,
      },
    ]);

    setProcessing(true);
    try {
      const resp = await api.extractImage(file, activeCustomer.id);
      const ocrText = String(resp.ocr?.raw_text || "");
      const extraction = mapAIExtractionToPayload(
        resp.extraction,
        null,
        "Image",
        ocrText,
        activeCustomer,
        products
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-img-a-${Date.now()}`,
          sender: "assistant",
          inputType: "Image",
          text: `OCR Text Detected: "${ocrText}"`,
          timestamp: formatTimeLabel(),
          extraction,
          actionState: "pending",
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "Image OCR Failed",
        description: err instanceof Error ? err.message : "Could not process image",
        variant: "error",
      });
    } finally {
      setProcessing(false);
    }
  };

  const processVoiceBlob = async (blob: Blob, filename: string) => {
    if (!activeCustomer) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-vc-c-${Date.now()}`,
        sender: "customer",
        inputType: "Voice",
        text: `Sent voice note (${filename})`,
        timestamp: formatTimeLabel(),
      },
    ]);

    setProcessing(true);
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

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-vc-a-${Date.now()}`,
          sender: "assistant",
          inputType: "Voice",
          text: `Transcript: "${transcript}"`,
          timestamp: formatTimeLabel(),
          extraction,
          actionState: "pending",
        },
      ]);
      await refreshAll();
    } catch (err) {
      addToast({
        title: "Voice Processing Failed",
        description: err instanceof Error ? err.message : "Could not transcribe voice note",
        variant: "error",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processVoiceBlob(file, file.name);
  };

  const handleToggleRecording = async () => {
    if (processing) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      addToast({
        title: "Microphone Unavailable",
        description: "Browser microphone is unavailable. Use Upload Audio or text input.",
        variant: "warning",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        await processVoiceBlob(blob, "voice-note.webm");
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      addToast({
        title: "Microphone Permission Denied",
        description: "Allow mic access or use Upload Audio to test voice extraction.",
        variant: "warning",
      });
    }
  };

  const handleConfirmOrder = async (
    msgId: string,
    extraction: AIExtractionPayload,
    items: AIExtractedLine[],
    forceCreditForApproval = false
  ) => {
    const orderItems = items.map((it) => {
      const prod = products.find((p) => p.id === it.matchedProductId);
      return {
        productId: it.matchedProductId,
        productName: it.matchedProductName,
        sku: prod?.sku || it.matchedProductId,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        lineTotal: Math.round(it.quantity * it.unitPrice),
      };
    });
    const subtotal = orderItems.reduce((s, i) => s + i.lineTotal, 0);
    const created = await addOrder({
      customerId: extraction.customerId,
      customerName: extraction.customerName,
      orderDate: new Date().toISOString().slice(0, 10),
      items: orderItems,
      subtotal,
      discount: 0,
      totalAmount: subtotal,
      paymentMethod: forceCreditForApproval ? "Credit (Khaata)" : "Cash",
      paymentStatus: forceCreditForApproval ? "Credit (Khaata)" : "Paid",
      orderStatus: "Confirmed",
      notes: extraction.warnings.join(" ") || undefined,
      source:
        extraction.inputType === "Image"
          ? "AI Image"
          : extraction.inputType === "Voice"
            ? "AI Voice"
            : "AI Text",
    });
    if (created) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actionState:
                  created.orderStatus === "Pending Approval" ? "sent_to_approval" : "confirmed",
              }
            : m
        )
      );
    }
  };

  const handleReject = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionState: "rejected" } : m))
    );
    addToast({ title: "AI Draft Rejected", description: "Order draft discarded.", variant: "info" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
              AI Order Assistant
            </h1>
            <Badge variant={backendConnected ? "success" : "warning"}>
              {backendConnected ? "Live Gemini + Whisper Pipeline" : "Backend Offline"}
            </Badge>
          </div>
          <p className="text-sm text-[#6B7280]">
            Extract orders from English, Urdu, Roman Urdu, handwritten list images, and voice notes.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <Select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            aria-label="Select customer for AI conversation"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                Customer: {c.name} ({c.id})
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="flex h-[calc(100vh-225px)] min-h-[540px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
          {messages.map((msg) => {
            const isCustomer = msg.sender === "customer";
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isCustomer ? "justify-end" : "justify-start"}`}
              >
                {!isCustomer && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3 ${
                    isCustomer
                      ? "bg-[#2563EB] text-white"
                      : "w-full border border-slate-200 bg-white text-[#111827]"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4 text-[11px] opacity-80">
                    <span className="font-semibold">
                      {isCustomer ? activeCustomer?.name || "Customer" : "SmartKhataAI Assistant"}
                    </span>
                    <span>
                      {msg.inputType} • {msg.timestamp}
                    </span>
                  </div>

                  {msg.imagePreviewUrl && (
                    <img
                      src={msg.imagePreviewUrl}
                      alt="Uploaded handwritten order preview"
                      className="mb-2 max-h-48 rounded-lg border border-white/20 object-cover"
                    />
                  )}

                  <p className="text-sm leading-relaxed">{msg.text}</p>

                  {msg.extraction && (
                    <AIExtractionCard
                      extraction={msg.extraction}
                      actionState={msg.actionState}
                      onConfirm={(items) => handleConfirmOrder(msg.id, msg.extraction!, items, false)}
                      onReject={() => handleReject(msg.id)}
                      onSendToApproval={(items) =>
                        handleConfirmOrder(msg.id, msg.extraction!, items, true)
                      }
                    />
                  )}
                </div>

                {isCustomer && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[#111827]">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {processing && (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563EB] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#6B7280]">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                Running live Gemini AI extraction & semantic product matching...
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        <div className="space-y-2.5 border-t border-slate-200 bg-white p-4">
          <AIAssistantQuickTips onSelectPrompt={(txt) => setInputText(txt)} />

          {recording && (
            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
              <span className="flex items-center gap-2 font-medium">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#DC2626]" />
                Recording live audio... Click the microphone button again to transcribe & extract.
              </span>
            </div>
          )}

          <form onSubmit={handleSendText} className="flex items-center gap-2">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioUpload}
              className="hidden"
            />

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => imageInputRef.current?.click()}
              title="Upload handwritten list image (Gemini Vision OCR)"
              aria-label="Upload image"
            >
              <ImagePlus className="h-4 w-4 text-[#6B7280]" />
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => audioInputRef.current?.click()}
              title="Upload voice note audio file"
              aria-label="Upload audio"
            >
              <FileAudio className="h-4 w-4 text-[#6B7280]" />
            </Button>

            <Button
              type="button"
              variant={recording ? "danger" : "outline"}
              size="icon"
              onClick={handleToggleRecording}
              title={recording ? "Stop recording" : "Record voice note"}
              aria-label="Record voice"
            >
              {recording ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4 text-[#6B7280]" />
              )}
            </Button>

            <Input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type customer message in English, Urdu, or Roman Urdu..."
              className="flex-1"
            />

            <Button type="submit" disabled={!inputText.trim() || processing}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
