import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ChatListSidebar } from "@/components/whatsapp/ChatListSidebar";
import { ChatWindow } from "@/components/whatsapp/ChatWindow";
import { CustomerDetailsPanel } from "@/components/whatsapp/CustomerDetailsPanel";
import { OrderDetailDrawer } from "@/components/orders/OrderDetailDrawer";
import { OrderFormModal } from "@/components/orders/OrderFormModal";
import { mockWhatsAppConversations } from "@/data/mockWhatsAppConversations";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Order } from "@/types";
import type { WhatsAppConversation, WhatsAppMessage } from "@/types/whatsapp";
import { formatCurrency } from "@/utils/formatters";
import { formatTimeLabel } from "@/utils/time";
import { simulateWhatsAppAIExtraction } from "@/utils/whatsappSimulatorAI";

const SIMULATED_INCOMING_ORDERS = [
  "Assalamualaikum, 2 kg rice, 5 kg sugar aur 3 litre cooking oil bhej dein.",
  "Salam, 4 litre Olpers Milk aur 2 dozen anday urgent chahiye.",
  "Bhai 10 kg Sella Rice aur 2 pack Tapal Danedar Tea bhej dein.",
];

export function WhatsAppSimulator() {
  const navigate = useNavigate();
  const {
    products,
    orders,
    addOrder,
    addApprovalRequest,
    addToast,
  } = useSmartKhataStore();

  const [conversations, setConversations] = React.useState<WhatsAppConversation[]>(
    mockWhatsAppConversations
  );
  const [selectedId, setSelectedId] = React.useState<string>(mockWhatsAppConversations[0].id);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [detailsOpen, setDetailsOpen] = React.useState(true);
  const [mobileShowChat, setMobileShowChat] = React.useState(false);
  const [aiLoadingMsgId, setAiLoadingMsgId] = React.useState<string | null>(null);

  const [orderModalOpen, setOrderModalOpen] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<Order | null>(null);
  const [viewingOrder, setViewingOrder] = React.useState<Order | null>(null);
  const [editingDraftMsg, setEditingDraftMsg] = React.useState<WhatsAppMessage | null>(null);
  const [draftQuantities, setDraftQuantities] = React.useState<Record<string, number>>({});

  const activeConv =
    conversations.find((c) => c.id === selectedId) || conversations[0];

  const filteredConversations = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) ||
        c.customerSubtitle.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const recentCustomerOrders = React.useMemo(
    () => orders.filter((o) => o.customerId === activeConv.customerId),
    [orders, activeConv.customerId]
  );

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setMobileShowChat(true);
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
    );
  };

  const appendMessage = (convId: string, message: WhatsAppMessage, incrementUnread = false) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c;
        return {
          ...c,
          unreadCount: incrementUnread ? c.unreadCount + 1 : c.unreadCount,
          messages: [...c.messages, message],
        };
      })
    );
  };

  const handleSendMessage = (text: string) => {
    const newMsg: WhatsAppMessage = {
      id: `m-${Date.now()}`,
      sender: "shopkeeper",
      type: "text",
      text,
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
      deliveryStatus: "read",
    };
    appendMessage(activeConv.id, newMsg);
  };

  const handleSendImage = (file: File) => {
    const previewUrl = URL.createObjectURL(file);
    const msgId = `m-img-${Date.now()}`;
    const imgMsg: WhatsAppMessage = {
      id: msgId,
      sender: "customer",
      type: "image",
      text: `Handwritten list image (${file.name}): 2 kg chawal, 5 kg cheeni, 3 litre oil`,
      imagePreviewUrl: previewUrl,
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
      isOrderMessage: true,
    };
    appendMessage(activeConv.id, imgMsg);
    addToast({
      title: "Image added to chat",
      description: `Click "Process with AI" on ${file.name} to extract order items.`,
      variant: "info",
    });
  };

  const handleSendSimulatedVoice = () => {
    const voiceMsg: WhatsAppMessage = {
      id: `m-vc-${Date.now()}`,
      sender: "customer",
      type: "voice",
      text: "Simulated voice transcript: 2 kg chawal, 5 kg cheeni aur 3 litre cooking oil bhej dein.",
      voiceDuration: "0:07",
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
      isOrderMessage: true,
    };
    appendMessage(activeConv.id, voiceMsg);
    addToast({
      title: "Simulated voice message added",
      description: "Click \"Process with AI\" to extract the transcribed order.",
      variant: "info",
    });
  };

  const runAIExtraction = (convId: string, msg: WhatsAppMessage) => {
    const targetConv = conversations.find((c) => c.id === convId) || activeConv;
    setAiLoadingMsgId(msg.id);
    window.setTimeout(() => {
      const result = simulateWhatsAppAIExtraction(msg, targetConv, products);
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === msg.id ? { ...m, aiResult: result } : m
            ),
          };
        })
      );
      setAiLoadingMsgId(null);
    }, 750);
  };

  const handleSimulateIncomingOrder = () => {
    const sampleText =
      SIMULATED_INCOMING_ORDERS[Math.floor(Math.random() * SIMULATED_INCOMING_ORDERS.length)];
    const msg: WhatsAppMessage = {
      id: `m-sim-${Date.now()}`,
      sender: "customer",
      type: "text",
      text: sampleText,
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
      isOrderMessage: true,
    };
    appendMessage(activeConv.id, msg);
    addToast({
      title: "New WhatsApp Customer Order",
      description: `${activeConv.customerName}: "${sampleText.slice(0, 48)}..."`,
      variant: "info",
    });
    runAIExtraction(activeConv.id, msg);
  };

  const handleSimulateIncomingReply = () => {
    const msg: WhatsAppMessage = {
      id: `m-rep-${Date.now()}`,
      sender: "customer",
      type: "text",
      text: "Ji bhai, please confirm kar dein aur total bill bata dein.",
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
    };
    appendMessage(activeConv.id, msg);
    addToast({
      title: "Incoming Customer Reply",
      description: `${activeConv.customerName} replied in WhatsApp Simulator.`,
      variant: "info",
    });
  };

  const handleProcessWithAI = (messageId: string) => {
    const msg = activeConv.messages.find((m) => m.id === messageId);
    if (!msg) return;
    runAIExtraction(activeConv.id, msg);
  };

  const buildOrderFromAI = (msg: WhatsAppMessage): Omit<Order, "id"> | null => {
    if (!msg.aiResult) return null;
    return {
      customerId: activeConv.customerId,
      customerName: activeConv.customerName,
      orderDate: new Date().toISOString().slice(0, 10),
      items: msg.aiResult.items.map((it) => ({
        productId: it.matchedProductId,
        productName: it.matchedProductName,
        sku: it.sku,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
      })),
      subtotal: msg.aiResult.subtotal,
      discount: msg.aiResult.discount,
      totalAmount: msg.aiResult.total,
      paymentMethod: "Cash",
      paymentStatus: "Paid",
      orderStatus: "Confirmed",
      source: msg.type === "image" ? "AI Image" : msg.type === "voice" ? "AI Voice" : "AI Text",
    };
  };

  const handleConfirmOrder = async (messageId: string) => {
    const msg = activeConv.messages.find((m) => m.id === messageId);
    if (!msg?.aiResult) return;

    const draftOrder = buildOrderFromAI(msg);
    if (!draftOrder) return;

    const created = await addOrder(draftOrder);
    const createdId = created?.id || `ORD-${Date.now().toString().slice(-4)}`;

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConv.id) return c;
        return {
          ...c,
          totalOrders: c.totalOrders + 1,
          totalPurchases: c.totalPurchases + msg.aiResult!.total,
          messages: [
            ...c.messages.map((m) =>
              m.id === messageId && m.aiResult
                ? {
                    ...m,
                    aiResult: { ...m.aiResult, status: "confirmed" as const, linkedOrderId: createdId },
                  }
                : m
            ),
            {
              id: `m-conf-${Date.now()}`,
              sender: "shopkeeper" as const,
              type: "text" as const,
              text: `✅ Order ${createdId} confirmed! Total: ${formatCurrency(
                msg.aiResult!.total
              )}. Aapka saman jald dispatch kar diya jaye ga.`,
              timestamp: formatTimeLabel(),
              dateLabel: "Today",
              deliveryStatus: "read" as const,
            },
          ],
        };
      })
    );
  };

  const handleSendToApproval = async (messageId: string) => {
    const msg = activeConv.messages.find((m) => m.id === messageId);
    if (!msg?.aiResult) return;

    const draftOrder = buildOrderFromAI(msg);
    if (!draftOrder) return;

    const created = await addOrder({
      ...draftOrder,
      paymentMethod: "Credit (Khaata)",
      paymentStatus: "Credit (Khaata)",
      orderStatus: "Pending Approval",
      notes: msg.aiResult.warnings.join(" ") || "Flagged from WhatsApp Simulator",
    });

    const orderId = created?.id || `ORD-${Date.now().toString().slice(-4)}`;
    addApprovalRequest({
      orderId,
      customerId: activeConv.customerId,
      customerName: activeConv.customerName,
      customerPhone: activeConv.phone,
      customerOutstandingBalance: activeConv.outstandingBalance,
      customerCreditLimit: activeConv.creditLimit,
      orderAmount: msg.aiResult.total,
      issue: msg.aiResult.warnings.some((w) => w.toLowerCase().includes("stock"))
        ? "Insufficient Stock"
        : "Credit Limit Exceeded",
      reason:
        msg.aiResult.warnings[0] || "Sent from WhatsApp Simulator for owner approval.",
      riskLevel: "Medium",
      date: new Date().toISOString().slice(0, 10),
      status: "Pending",
      aiConfidenceScore: msg.aiResult.confidenceScore,
      items: msg.aiResult.items.map((it) => ({
        productName: it.matchedProductName,
        requestedQty: it.quantity,
        unit: it.unit,
        availableStock: it.availableStock,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
      })),
    });

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConv.id) return c;
        return {
          ...c,
          messages: [
            ...c.messages.map((m) =>
              m.id === messageId && m.aiResult
                ? {
                    ...m,
                    aiResult: {
                      ...m.aiResult,
                      status: "pending_approval" as const,
                      linkedOrderId: orderId,
                    },
                  }
                : m
            ),
            {
              id: `m-apr-${Date.now()}`,
              sender: "shopkeeper" as const,
              type: "text" as const,
              text: `⏳ Order ${orderId} has been sent to the Approval Center for owner confirmation.`,
              timestamp: formatTimeLabel(),
              dateLabel: "Today",
              deliveryStatus: "delivered" as const,
            },
          ],
        };
      })
    );

    addToast({
      title: "Sent to Approval Center",
      description: `${orderId} is now pending owner review.`,
      variant: "warning",
    });
  };

  const handleRejectOrder = (messageId: string) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConv.id) return c;
        return {
          ...c,
          messages: [
            ...c.messages.map((m) =>
              m.id === messageId && m.aiResult
                ? { ...m, aiResult: { ...m.aiResult, status: "rejected" as const } }
                : m
            ),
            {
              id: `m-rej-${Date.now()}`,
              sender: "shopkeeper" as const,
              type: "text" as const,
              text: "Maazrat, yeh order filhal reject kar diya gaya hai. Baraye meharbani dobara check karein.",
              timestamp: formatTimeLabel(),
              dateLabel: "Today",
              deliveryStatus: "read" as const,
            },
          ],
        };
      })
    );
    addToast({ title: "Order draft rejected", variant: "info" });
  };

  const handleViewOrderDetails = (msg: WhatsAppMessage) => {
    if (!msg.aiResult) return;
    if (msg.aiResult.linkedOrderId) {
      const realOrder = orders.find((o) => o.id === msg.aiResult!.linkedOrderId);
      if (realOrder) {
        setViewingOrder(realOrder);
        return;
      }
    }
    setViewingOrder({
      id: msg.aiResult.linkedOrderId || "DRAFT-PREVIEW",
      customerId: activeConv.customerId,
      customerName: activeConv.customerName,
      orderDate: new Date().toISOString().slice(0, 10),
      items: msg.aiResult.items.map((it) => ({
        productId: it.matchedProductId,
        productName: it.matchedProductName,
        sku: it.sku,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        lineTotal: it.lineTotal,
      })),
      subtotal: msg.aiResult.subtotal,
      discount: msg.aiResult.discount,
      totalAmount: msg.aiResult.total,
      paymentMethod: "Cash",
      paymentStatus: "Paid",
      orderStatus: "New",
      source: "AI Text",
    });
  };

  const handleOpenEditDraft = (msg: WhatsAppMessage) => {
    if (!msg.aiResult) return;
    const init: Record<string, number> = {};
    msg.aiResult.items.forEach((it) => {
      init[it.id] = it.quantity;
    });
    setDraftQuantities(init);
    setEditingDraftMsg(msg);
  };

  const handleSaveDraftEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDraftMsg?.aiResult) return;
    const updatedItems = editingDraftMsg.aiResult.items.map((it) => {
      const qty = Math.max(0.5, draftQuantities[it.id] || it.quantity);
      return {
        ...it,
        quantity: qty,
        lineTotal: Math.round(qty * it.unitPrice),
      };
    });
    const subtotal = updatedItems.reduce((s, i) => s + i.lineTotal, 0);

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConv.id) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === editingDraftMsg.id && m.aiResult
              ? {
                  ...m,
                  aiResult: {
                    ...m.aiResult,
                    items: updatedItems,
                    subtotal,
                    total: subtotal - m.aiResult.discount,
                  },
                }
              : m
          ),
        };
      })
    );
    setEditingDraftMsg(null);
    addToast({ title: "Extracted order quantities updated", variant: "success" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            WhatsApp Customer Simulator
          </h1>
          <p className="text-sm text-[#6B7280]">
            Frontend-only WhatsApp Web simulation demonstrating customer ordering into SmartKhataAI.
          </p>
        </div>
      </div>

      {/* 3-Pane WhatsApp Web Shell */}
      <div className="grid h-[calc(100vh-190px)] min-h-[580px] grid-cols-1 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm md:grid-cols-12">
        {/* Left: Chat List */}
        <div
          className={`h-full overflow-hidden md:col-span-4 lg:col-span-3 ${
            mobileShowChat ? "hidden md:block" : "block"
          }`}
        >
          <ChatListSidebar
            conversations={filteredConversations}
            selectedId={activeConv.id}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectConversation={handleSelectConversation}
            onSimulateIncomingOrder={handleSimulateIncomingOrder}
          />
        </div>

        {/* Middle: Active Chat Window */}
        <div
          className={`h-full overflow-hidden ${
            detailsOpen
              ? "md:col-span-8 lg:col-span-6"
              : "md:col-span-8 lg:col-span-9"
          } ${mobileShowChat ? "block" : "hidden md:block"}`}
        >
          <ChatWindow
            conversation={activeConv}
            aiLoadingMsgId={aiLoadingMsgId}
            detailsOpen={detailsOpen}
            onBackMobile={() => setMobileShowChat(false)}
            onToggleDetails={() => setDetailsOpen((v) => !v)}
            onSendMessage={handleSendMessage}
            onSendImage={handleSendImage}
            onSendSimulatedVoice={handleSendSimulatedVoice}
            onSimulateIncomingMessage={handleSimulateIncomingReply}
            onProcessWithAI={handleProcessWithAI}
            onViewOrderDetails={handleViewOrderDetails}
            onEditOrder={handleOpenEditDraft}
            onSendToApproval={handleSendToApproval}
            onConfirmOrder={handleConfirmOrder}
            onRejectOrder={handleRejectOrder}
          />
        </div>

        {/* Right: Customer Details Panel */}
        {detailsOpen && (
          <div className="hidden h-full overflow-hidden lg:col-span-3 lg:block">
            <CustomerDetailsPanel
              conversation={activeConv}
              recentOrders={recentCustomerOrders}
              onClose={() => setDetailsOpen(false)}
              onViewCustomerProfile={() => navigate("/customers")}
              onViewOrderHistory={() => navigate("/orders")}
              onCreateOrder={() => {
                setEditingOrder(null);
                setOrderModalOpen(true);
              }}
            />
          </div>
        )}
      </div>

      {/* Inline Draft Quantity Editor Modal */}
      <Modal
        open={Boolean(editingDraftMsg)}
        onClose={() => setEditingDraftMsg(null)}
        title="Edit Extracted Order"
        description="Adjust extracted quantities before confirming or sending for approval."
        maxWidth="max-w-md"
      >
        {editingDraftMsg?.aiResult && (
          <form onSubmit={handleSaveDraftEdit} className="space-y-4">
            {editingDraftMsg.aiResult.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] p-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#111827]">
                    {item.matchedProductName}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    {formatCurrency(item.unitPrice)} / {item.unit}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={draftQuantities[item.id] ?? item.quantity}
                    onChange={(e) =>
                      setDraftQuantities((prev) => ({
                        ...prev,
                        [item.id]: Number(e.target.value) || 0.5,
                      }))
                    }
                    className="h-8 w-20 text-right"
                  />
                  <span className="text-xs text-[#6B7280]">{item.unit}</span>
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingDraftMsg(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Draft Changes</Button>
            </div>
          </form>
        )}
      </Modal>

      <OrderDetailDrawer
        order={viewingOrder}
        onClose={() => setViewingOrder(null)}
        onEdit={(order) => {
          setViewingOrder(null);
          setEditingOrder(order);
          setOrderModalOpen(true);
        }}
      />

      <OrderFormModal
        open={orderModalOpen}
        onClose={() => {
          setOrderModalOpen(false);
          setEditingOrder(null);
        }}
        editingOrder={editingOrder}
      />
    </div>
  );
}
