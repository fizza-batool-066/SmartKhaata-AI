import * as React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bot,
  Check,
  CheckCheck,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  MoreVertical,
  PanelRight,
  Paperclip,
  Pause,
  Play,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { VerificationBadge } from "@/components/whatsapp/VerificationBadge";
import { WhatsAppAIOrderCard } from "@/components/whatsapp/WhatsAppAIOrderCard";
import type { SenderVerificationResult } from "@/utils/phoneVerification";
import type { WhatsAppConversation, WhatsAppMessage } from "@/types/whatsapp";
import { cn } from "@/lib/utils";

interface ChatWindowProps {
  conversation: WhatsAppConversation;
  verification: SenderVerificationResult;
  aiLoadingMsgId: string | null;
  detailsOpen: boolean;
  onBackMobile: () => void;
  onToggleDetails: () => void;
  onSendMessage: (text: string) => void;
  onSendImage: (file: File) => void;
  onSendSimulatedVoice: () => void;
  onSimulateIncomingMessage: () => void;
  onProcessWithAI: (messageId: string) => void;
  onViewOrderDetails: (message: WhatsAppMessage) => void;
  onEditOrder: (message: WhatsAppMessage) => void;
  onSendToApproval: (messageId: string) => void;
  onConfirmOrder: (messageId: string) => void;
  onRejectOrder: (messageId: string) => void;
  onOpenRegisterCustomer: () => void;
  onManualReviewSender: () => void;
  onRejectSender: () => void;
}

const QUICK_REPLIES = [
  "Your order is being processed.",
  "Please confirm your order.",
  "Your order has been approved.",
  "Your order is ready.",
];

const EMOJIS = ["👍", "🙏", "✅", "📦", "🛒", "😊", "🍚", "🥛"];

export function ChatWindow({
  conversation,
  verification,
  aiLoadingMsgId,
  detailsOpen,
  onBackMobile,
  onToggleDetails,
  onSendMessage,
  onSendImage,
  onSendSimulatedVoice,
  onSimulateIncomingMessage,
  onProcessWithAI,
  onViewOrderDetails,
  onEditOrder,
  onSendToApproval,
  onConfirmOrder,
  onRejectOrder,
  onOpenRegisterCustomer,
  onManualReviewSender,
  onRejectSender,
}: ChatWindowProps) {
  const [draft, setDraft] = React.useState("");
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [attachOpen, setAttachOpen] = React.useState(false);
  const [recording, setRecording] = React.useState(false);
  const [playingVoiceId, setPlayingVoiceId] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.id, conversation.messages.length, aiLoadingMsgId]);

  React.useEffect(() => {
    const closeMenus = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, []);

  const visibleMessages = React.useMemo(() => {
    if (!searchQuery.trim()) return conversation.messages;
    const q = searchQuery.trim().toLowerCase();
    return conversation.messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [conversation.messages, searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim());
    setDraft("");
    setEmojiOpen(false);
  };

  const handleSimulatedMic = () => {
    if (recording) {
      setRecording(false);
      return;
    }
    setRecording(true);
    window.setTimeout(() => {
      setRecording(false);
      onSendSimulatedVoice();
    }, 1500);
  };

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC]">
      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to chat list"
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-slate-100 md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="relative">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DCF8C6] text-xs font-bold text-[#15803D]">
              {conversation.avatarInitials}
            </div>
            {conversation.online && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#25D366]" />
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#111827]">{conversation.customerName}</h3>
              <VerificationBadge status={verification.status} compact />
            </div>
            <p className="text-xs text-[#6B7280]">
              {conversation.online ? "Online" : "Offline"} • {conversation.phone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSimulateIncomingMessage}
            className="hidden items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-slate-50 sm:inline-flex"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#25D366]" />
            Simulate Reply
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search conversation"
            className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleDetails}
            aria-label="Toggle customer details"
            className={cn(
              "rounded-lg p-2 transition-colors",
              detailsOpen
                ? "bg-[#DCF8C6] text-[#15803D]"
                : "text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
            )}
          >
            <PanelRight className="h-4 w-4" />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More options"
              className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSimulateIncomingMessage();
                  }}
                  className="block w-full px-3.5 py-2 text-left text-xs text-[#111827] hover:bg-slate-50"
                >
                  Simulate Incoming Message
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleDetails();
                  }}
                  className="block w-full px-3.5 py-2 text-left text-xs text-[#111827] hover:bg-slate-50"
                >
                  {detailsOpen ? "Hide Customer Info" : "Show Customer Info"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Verification Status Warning Banner */}
      {verification.status === "UNKNOWN" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <div>
              <p className="font-semibold">
                Unknown Customer ({conversation.phone}) — Not in customer records.
              </p>
              <p className="text-[11px] text-amber-800">
                Order cannot be auto-confirmed or linked to existing customers.{" "}
                {verification.validation.verificationNote}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenRegisterCustomer}
              className="rounded-lg bg-[#4D7C0F] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#3F6212]"
            >
              Register Customer
            </button>
            <button
              type="button"
              onClick={onManualReviewSender}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Manual Review
            </button>
            <button
              type="button"
              onClick={onRejectSender}
              className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {verification.status === "INVALID" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <div>
              <p className="font-semibold">
                Invalid Number ({conversation.phone}) — {verification.validation.reason}
              </p>
              <p className="text-[11px] text-red-800">
                Registration and order creation are disabled until a valid country-code number is provided.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenRegisterCustomer}
            className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
          >
            Fix Number & Register
          </button>
        </div>
      )}

      {verification.status === "BLOCKED" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900">
          <div className="flex items-start gap-2">
            <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <div>
              <p className="font-semibold">
                Blocked Customer ({conversation.phone}) — Automatic order processing disabled.
              </p>
              <p className="text-[11px] text-red-800">
                Shopkeeper may manually review or reject this conversation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onManualReviewSender}
              className="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              Manual Review
            </button>
            <button
              type="button"
              onClick={onRejectSender}
              className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
            >
              Reject
            </button>
          </div>
        </div>
      )}

      {/* In-Chat Search Bar */}
      {searchOpen && (
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] bg-white px-4 py-2">
          <Search className="h-4 w-4 text-[#6B7280]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages in this chat..."
            className="flex-1 text-sm text-[#111827] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSearchOpen(false);
            }}
            aria-label="Close search"
            className="rounded p-1 text-[#6B7280] hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Scrollable Messages Area */}
      <div
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        {visibleMessages.map((msg, idx) => {
          const prevDate = idx > 0 ? visibleMessages[idx - 1].dateLabel : null;
          const showDate = msg.dateLabel !== prevDate;
          const isOutgoing = msg.sender === "shopkeeper";
          const isAnalyzing = aiLoadingMsgId === msg.id;

          return (
            <React.Fragment key={msg.id}>
              {showDate && (
                <div className="flex justify-center py-1">
                  <span className="rounded-full border border-[#E5E7EB] bg-white px-3 py-0.5 text-[11px] font-medium text-[#6B7280] shadow-xs">
                    {msg.dateLabel}
                  </span>
                </div>
              )}

              <div className={`flex ${isOutgoing ? "justify-end" : "justify-start"}`}>
                <div
                  className={cn(
                    "max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs transition-all sm:max-w-[76%]",
                    isOutgoing
                      ? "rounded-tr-sm bg-[#DCF8C6] text-[#111827]"
                      : "rounded-tl-sm border border-[#E5E7EB] bg-white text-[#111827]"
                  )}
                >
                  {/* Image Attachment */}
                  {msg.imagePreviewUrl && (
                    <img
                      src={msg.imagePreviewUrl}
                      alt="Customer attachment"
                      className="mb-2 max-h-56 w-full rounded-lg border border-[#E5E7EB] object-cover"
                    />
                  )}

                  {/* Voice Bubble */}
                  {msg.type === "voice" && (
                    <div className="mb-1.5 flex items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPlayingVoiceId((cur) => (cur === msg.id ? null : msg.id))
                        }
                        aria-label="Play simulated voice note"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white"
                      >
                        {playingVoiceId === msg.id ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5 ml-0.5" />
                        )}
                      </button>
                      <div className="flex flex-1 items-center gap-1">
                        {[35, 65, 90, 50, 80, 45, 70, 55, 85, 40, 60].map((h, i) => (
                          <span
                            key={i}
                            className={`w-1 rounded-full ${
                              playingVoiceId === msg.id ? "bg-[#25D366]" : "bg-slate-300"
                            }`}
                            style={{ height: `${Math.max(6, Math.round(h / 4))}px` }}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-[#6B7280]">
                        {msg.voiceDuration || "0:08"}
                      </span>
                    </div>
                  )}

                  {/* Message Text */}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</p>

                  {/* Timestamp + Delivery Ticks */}
                  <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#6B7280]">
                    <span>{msg.timestamp}</span>
                    {isOutgoing &&
                      (msg.deliveryStatus === "read" ? (
                        <CheckCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                      ) : msg.deliveryStatus === "delivered" ? (
                        <CheckCheck className="h-3.5 w-3.5 text-[#6B7280]" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-[#6B7280]" />
                      ))}
                  </div>

                  {/* Process with AI Action */}
                  {!isOutgoing && msg.isOrderMessage && !msg.aiResult && !isAnalyzing && (
                    <div className="mt-2 border-t border-slate-100 pt-2">
                      {verification.status === "INVALID" || verification.status === "BLOCKED" ? (
                        <p className="text-[11px] font-medium text-[#DC2626]">
                          Automatic AI order processing blocked ({verification.status.toLowerCase()} sender).
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onProcessWithAI(msg.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1ebe5d]"
                        >
                          <Bot className="h-3.5 w-3.5" />
                          Process with AI
                        </button>
                      )}
                    </div>
                  )}

                  {/* AI Analyzing State */}
                  {isAnalyzing && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#6B7280]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#25D366]" />
                      <span>AI is analyzing the customer order...</span>
                    </div>
                  )}

                  {/* Extracted Order Card */}
                  {msg.aiResult && (
                    <WhatsAppAIOrderCard
                      result={msg.aiResult}
                      verificationStatus={verification.status}
                      onViewDetails={() => onViewOrderDetails(msg)}
                      onEditOrder={() => onEditOrder(msg)}
                      onSendToApproval={() => onSendToApproval(msg.id)}
                      onConfirmOrder={() => onConfirmOrder(msg.id)}
                      onRejectOrder={() => onRejectOrder(msg.id)}
                      onRegisterCustomer={onOpenRegisterCustomer}
                    />
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Input Area */}
      <div className="border-t border-[#E5E7EB] bg-white px-4 py-3">
        {/* Quick Replies */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-[#6B7280]">
            <Sparkles className="h-3 w-3 text-[#25D366]" />
            Quick replies:
          </span>
          {QUICK_REPLIES.map((qr) => (
            <button
              key={qr}
              type="button"
              onClick={() => onSendMessage(qr)}
              className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-[11px] text-[#111827] transition-colors hover:border-[#25D366] hover:bg-[#DCF8C6]/40"
            >
              {qr}
            </button>
          ))}
        </div>

        {recording && (
          <div className="mb-2 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
            <span className="flex items-center gap-2 font-medium">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#DC2626]" />
              Simulated voice recording... (sample customer voice order will appear)
            </span>
            <button
              type="button"
              onClick={() => setRecording(false)}
              className="font-semibold underline"
            >
              Stop
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onSendImage(file);
              setAttachOpen(false);
            }}
            className="hidden"
          />

          {/* Emoji Picker */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setEmojiOpen((v) => !v);
                setAttachOpen(false);
              }}
              aria-label="Emoji picker"
              className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
            >
              <Smile className="h-5 w-5" />
            </button>
            {emojiOpen && (
              <div className="absolute bottom-11 left-0 z-20 flex gap-1.5 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-lg">
                {EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setDraft((prev) => `${prev}${em}`)}
                    className="rounded p-1 text-base hover:bg-slate-100"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Attachment / Image Upload */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAttachOpen((v) => !v);
                setEmojiOpen(false);
              }}
              aria-label="Attachments"
              className="rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            {attachOpen && (
              <div className="absolute bottom-11 left-0 z-20 w-44 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50"
                >
                  <ImagePlus className="h-4 w-4 text-[#25D366]" />
                  Upload Order Image
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload image"
            title="Upload image attachment"
            className="hidden rounded-lg p-2 text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] sm:inline-flex"
          >
            <ImagePlus className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message..."
            className="h-10 flex-1 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-4 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#25D366] focus:bg-white focus:outline-none"
          />

          <button
            type="button"
            onClick={handleSimulatedMic}
            aria-label="Simulate voice message"
            title="Simulated voice recording (demo)"
            className={cn(
              "rounded-full p-2.5 transition-colors",
              recording
                ? "bg-[#DC2626] text-white"
                : "text-[#6B7280] hover:bg-slate-100 hover:text-[#111827]"
            )}
          >
            {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition-colors hover:bg-[#1ebe5d] disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
