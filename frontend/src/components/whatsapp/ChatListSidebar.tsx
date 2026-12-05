import { Search, Sparkles } from "lucide-react";
import { VerificationBadge } from "@/components/whatsapp/VerificationBadge";
import type { CustomerVerificationStatus, WhatsAppConversation } from "@/types/whatsapp";
import { cn } from "@/lib/utils";

interface ChatListSidebarProps {
  conversations: WhatsAppConversation[];
  verificationByConvId: Record<string, CustomerVerificationStatus>;
  selectedId: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: string) => void;
  onSimulateIncomingOrder: () => void;
}

export function ChatListSidebar({
  conversations,
  verificationByConvId,
  selectedId,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onSimulateIncomingOrder,
}: ChatListSidebarProps) {
  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <div className="flex h-full flex-col border-r border-[#E5E7EB] bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#111827]">Chats</h2>
          {totalUnread > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-bold text-white">
              {totalUnread}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onSimulateIncomingOrder}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1ebe5d]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Simulate Customer Order
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-[#E5E7EB] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search conversations..."
            className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#25D366] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#6B7280]">
            No conversations match “{searchQuery}”.
          </div>
        ) : (
          conversations.map((conv) => {
            const lastMsg = conv.messages[conv.messages.length - 1];
            const isSelected = conv.id === selectedId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC]",
                  isSelected && "bg-[#DCF8C6]/45 hover:bg-[#DCF8C6]/55"
                )}
              >
                <div className="relative shrink-0">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-[#111827] border border-[#E5E7EB]">
                    {conv.avatarInitials}
                  </div>
                  {conv.online && (
                    <span
                      title="Online"
                      className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#25D366]"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-[#111827]">
                      {conv.customerName}
                    </p>
                    <span className="shrink-0 text-[11px] text-[#6B7280]">
                      {lastMsg?.timestamp || ""}
                    </span>
                  </div>

                  <div className="mt-1">
                    <VerificationBadge
                      status={verificationByConvId[conv.id] || "UNKNOWN"}
                      compact
                    />
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-[#6B7280]">
                      {lastMsg ? lastMsg.text : "No messages yet"}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[11px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
