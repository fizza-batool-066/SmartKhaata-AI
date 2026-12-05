import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ChatListSidebar } from "@/components/whatsapp/ChatListSidebar";
import { ChatWindow } from "@/components/whatsapp/ChatWindow";
import { CustomerDetailsPanel } from "@/components/whatsapp/CustomerDetailsPanel";
import { RegisterWhatsAppCustomerModal } from "@/components/whatsapp/RegisterWhatsAppCustomerModal";
import { OrderDetailDrawer } from "@/components/orders/OrderDetailDrawer";
import { OrderFormModal } from "@/components/orders/OrderFormModal";
import {
  UNKNOWN_AUTO_REPLY_TEXT,
  mockWhatsAppConversations,
} from "@/data/mockWhatsAppConversations";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Order } from "@/types";
import type {
  CustomerVerificationStatus,
  WhatsAppConversation,
  WhatsAppMessage,
} from "@/types/whatsapp";
import { formatCurrency } from "@/utils/formatters";
import {
  INITIAL_BLOCKED_PHONES,
  normalizePhoneNumber,
  verifyConversationSender,
} from "@/utils/phoneVerification";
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
    customers,
    products,
    orders,
    addOrder,
    addApprovalRequest,
    addToast,
  } = useSmartKhataStore();

  const [conversations, setConversations] = React.useState<WhatsAppConversation[]>(
    mockWhatsAppConversations
  );
  const [blockedPhones] = React.useState<string[]>(INITIAL_BLOCKED_PHONES);
  const [selectedId, setSelectedId] = React.useState<string>(mockWhatsAppConversations[0].id);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [detailsOpen, setDetailsOpen] = React.useState(true);
  const [mobileShowChat, setMobileShowChat] = React.useState(false);
  const [aiLoadingMsgId, setAiLoadingMsgId] = React.useState<string | null>(null);

  const [registerModalOpen, setRegisterModalOpen] = React.useState(false);
  const [orderModalOpen, setOrderModalOpen] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<Order | null>(null);
  const [viewingOrder, setViewingOrder] = React.useState<Order | null>(null);
  const [editingDraftMsg, setEditingDraftMsg] = React.useState<WhatsAppMessage | null>(null);
  const [draftQuantities, setDraftQuantities] = React.useState<Record<string, number>>({});

  const verificationByConvId = React.useMemo(() => {
    const map: Record<string, CustomerVerificationStatus> = {};
    conversations.forEach((conv) => {
      map[conv.id] = verifyConversationSender(
        conv.phone,
        customers,
        blockedPhones,
        conv.blocked
      ).status;
    });
    return map;
  }, [conversations, customers, blockedPhones]);

  const activeConv =
    conversations.find((c) => c.id === selectedId) || conversations[0];

  const activeVerification = React.useMemo(
    () =>
      verifyConversationSender(
        activeConv.phone,
        customers,
        blockedPhones,
        activeConv.blocked
      ),
    [activeConv.phone, activeConv.blocked, customers, blockedPhones]
  );

  const filteredConversations = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) ||
        c.customerSubtitle.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const recentCustomerOrders = React.useMemo(() => {
    const custId = activeVerification.matchedCustomer?.id || activeConv.customerId;
    if (!custId) return [];
    return orders.filter((o) => o.customerId === custId);
  }, [orders, activeVerification.matchedCustomer, activeConv.customerId]);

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
    const imgMsg: WhatsAppMessage = {
      id: `m-img-${Date.now()}`,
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
    const verification = verifyConversationSender(
      targetConv.phone,
      customers,
      blockedPhones,
      targetConv.blocked
    );
    if (verification.status === "INVALID" || verification.status === "BLOCKED") {
      addToast({
        title: `Blocked (${verification.status})`,
        description: "Automatic AI order processing is disabled for invalid or blocked numbers.",
        variant: "warning",
      });
      return;
    }

    setAiLoadingMsgId(msg.id);
    window.setTimeout(() => {
      const result = simulateWhatsAppAIExtraction(msg, targetConv, products);
      if (verification.status === "UNKNOWN") {
        result.warnings = [
          "Unknown Customer: Register this phone number or route for Manual Review before confirming.",
          ...result.warnings,
        ];
      }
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

  const triggerVerificationDemo = (scenario: CustomerVerificationStatus) => {
    if (scenario === "REGISTERED") {
      setSelectedId("WA-001");
      setMobileShowChat(true);
      addToast({ title: "Demo: Registered Customer", description: "Selected Ahmed (+92 300 1234567).", variant: "success" });
      return;
    }
    if (scenario === "INVALID") {
      setSelectedId("WA-005");
      setMobileShowChat(true);
      addToast({ title: "Demo: Invalid Number", description: "Malformed number +92 123-BAD blocks orders & registration.", variant: "error" });
      return;
    }
    if (scenario === "BLOCKED") {
      setSelectedId("WA-006");
      setMobileShowChat(true);
      addToast({ title: "Demo: Blocked Customer", description: "Blocked sender +92 309 5550999 prevents auto-processing.", variant: "warning" });
      return;
    }

    // UNKNOWN demo: simulate new incoming unknown number + auto-reply
    const demoPhone = "+92 316 5550888";
    const existingUnknown = conversations.find(
      (c) => normalizePhoneNumber(c.phone) === normalizePhoneNumber(demoPhone)
    );
    if (existingUnknown) {
      setSelectedId(existingUnknown.id);
      setMobileShowChat(true);
      return;
    }

    const newConvId = `WA-UNK-${Date.now()}`;
    const newConv: WhatsAppConversation = {
      id: newConvId,
      customerId: "",
      customerName: `Unknown Sender (${demoPhone})`,
      customerSubtitle: "Unregistered Number",
      phone: demoPhone,
      category: "Retail",
      online: true,
      unreadCount: 0,
      totalOrders: 0,
      totalPurchases: 0,
      outstandingBalance: 0,
      creditLimit: 0,
      avatarInitials: "UN",
      messages: [
        {
          id: `m-unk-1-${Date.now()}`,
          sender: "customer",
          type: "text",
          text: "Assalamualaikum, 2 kg rice aur 2 kg sugar bhej dein.",
          timestamp: formatTimeLabel(),
          dateLabel: "Today",
          isOrderMessage: true,
        },
        {
          id: `m-unk-2-${Date.now()}`,
          sender: "shopkeeper",
          type: "text",
          text: UNKNOWN_AUTO_REPLY_TEXT,
          timestamp: formatTimeLabel(),
          dateLabel: "Today",
          deliveryStatus: "delivered",
        },
      ],
    };
    setConversations((prev) => [newConv, ...prev]);
    setSelectedId(newConvId);
    setMobileShowChat(true);
    addToast({
      title: "Demo: Unknown Customer",
      description: `Incoming order from ${demoPhone} triggered simulated auto-reply.`,
      variant: "warning",
    });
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

    if (activeVerification.status === "UNKNOWN") {
      appendMessage(activeConv.id, {
        id: `m-auto-${Date.now()}`,
        sender: "shopkeeper",
        type: "text",
        text: UNKNOWN_AUTO_REPLY_TEXT,
        timestamp: formatTimeLabel(),
        dateLabel: "Today",
        deliveryStatus: "delivered",
      });
    }

    addToast({
      title: "New WhatsApp Customer Order",
      description: `${activeConv.customerName}: "${sampleText.slice(0, 48)}..."`,
      variant: "info",
    });

    if (activeVerification.status === "REGISTERED" || activeVerification.status === "UNKNOWN") {
      runAIExtraction(activeConv.id, msg);
    }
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
    const matchedCustId = activeVerification.matchedCustomer?.id || activeConv.customerId;
    return {
      customerId: matchedCustId,
      customerName: activeVerification.matchedCustomer?.name || activeConv.customerName,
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
    if (activeVerification.status !== "REGISTERED") {
      addToast({
        title: "Customer Verification Required",
        description: "Unknown, invalid, or blocked numbers cannot be auto-confirmed.",
        variant: "warning",
      });
      return;
    }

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
    if (activeVerification.status === "INVALID") {
      addToast({
        title: "Invalid Phone Number",
        description: "Do not create orders or approval entries for invalid phone numbers.",
        variant: "error",
      });
      return;
    }

    const msg = activeConv.messages.find((m) => m.id === messageId);
    if (!msg?.aiResult) return;

    let orderId = `REVIEW-${Date.now().toString().slice(-4)}`;
    if (activeVerification.status === "REGISTERED") {
      const draftOrder = buildOrderFromAI(msg);
      if (draftOrder) {
        const created = await addOrder({
          ...draftOrder,
          paymentMethod: "Credit (Khaata)",
          paymentStatus: "Credit (Khaata)",
          orderStatus: "Pending Approval",
          notes: msg.aiResult.warnings.join(" ") || "Flagged from WhatsApp Simulator",
        });
        if (created?.id) orderId = created.id;
      }
    }

    addApprovalRequest({
      orderId,
      customerId: activeVerification.matchedCustomer?.id || "UNREGISTERED",
      customerName: activeConv.customerName,
      customerPhone: activeConv.phone,
      customerOutstandingBalance: activeConv.outstandingBalance,
      customerCreditLimit: activeConv.creditLimit,
      orderAmount: msg.aiResult.total,
      issue:
        activeVerification.status === "UNKNOWN"
          ? "Uncertain Product Match"
          : msg.aiResult.warnings.some((w) => w.toLowerCase().includes("stock"))
            ? "Insufficient Stock"
            : "Credit Limit Exceeded",
      reason:
        activeVerification.status === "UNKNOWN"
          ? `Manual review requested for unregistered WhatsApp number (${activeConv.phone}).`
          : msg.aiResult.warnings[0] || "Sent from WhatsApp Simulator for owner approval.",
      riskLevel: activeVerification.status === "UNKNOWN" ? "High" : "Medium",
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
              text: `⏳ ${orderId} sent to Approval Center for manual shopkeeper review.`,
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
      description: `${orderId} queued for owner review.`,
      variant: "warning",
    });
  };

  const handleManualReviewSender = () => {
    const orderId = `REVIEW-${Date.now().toString().slice(-4)}`;
    addApprovalRequest({
      orderId,
      customerId: activeVerification.matchedCustomer?.id || "UNREGISTERED",
      customerName: activeConv.customerName,
      customerPhone: activeConv.phone,
      customerOutstandingBalance: activeConv.outstandingBalance,
      customerCreditLimit: activeConv.creditLimit,
      orderAmount: 0,
      issue: "Credit Limit Exceeded",
      reason: `Manual sender review requested (${activeVerification.status}: ${activeConv.phone}).`,
      riskLevel: "High",
      date: new Date().toISOString().slice(0, 10),
      status: "Pending",
      aiConfidenceScore: 0.8,
      items: [],
    });
    addToast({
      title: "Queued for Manual Review",
      description: `${activeConv.phone} added to Approval Center.`,
      variant: "warning",
    });
  };

  const handleRejectSender = () => {
    appendMessage(activeConv.id, {
      id: `m-rej-s-${Date.now()}`,
      sender: "shopkeeper",
      type: "text",
      text: "Maazrat, aapka number verify nahi ho saka ya blocked hai. Order process nahi ho sakta.",
      timestamp: formatTimeLabel(),
      dateLabel: "Today",
      deliveryStatus: "read",
    });
    addToast({ title: "Sender order rejected", variant: "info" });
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
      customerId: activeConv.customerId || "UNREGISTERED",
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
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            WhatsApp Customer Simulator
          </h1>
          <p className="text-sm text-[#6B7280]">
            Simulated WhatsApp Web messaging, sender phone verification, and AI order processing.
          </p>
        </div>

        {/* 4 Phone Verification Demo Scenarios */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-[#6B7280]">Verification Demos:</span>
          <Button size="sm" variant="outline" onClick={() => triggerVerificationDemo("REGISTERED")}>
            Registered Number
          </Button>
          <Button size="sm" variant="outline" onClick={() => triggerVerificationDemo("UNKNOWN")}>
            Unknown Number
          </Button>
          <Button size="sm" variant="outline" onClick={() => triggerVerificationDemo("INVALID")}>
            Invalid Number
          </Button>
          <Button size="sm" variant="outline" onClick={() => triggerVerificationDemo("BLOCKED")}>
            Blocked Number
          </Button>
        </div>
      </div>

      {/* 3-Pane WhatsApp Web Shell */}
      <div className="grid h-[calc(100vh-210px)] min-h-[580px] grid-cols-1 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm md:grid-cols-12">
        <div
          className={`h-full overflow-hidden md:col-span-4 lg:col-span-3 ${
            mobileShowChat ? "hidden md:block" : "block"
          }`}
        >
          <ChatListSidebar
            conversations={filteredConversations}
            verificationByConvId={verificationByConvId}
            selectedId={activeConv.id}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectConversation={handleSelectConversation}
            onSimulateIncomingOrder={handleSimulateIncomingOrder}
          />
        </div>

        <div
          className={`h-full overflow-hidden ${
            detailsOpen ? "md:col-span-8 lg:col-span-6" : "md:col-span-8 lg:col-span-9"
          } ${mobileShowChat ? "block" : "hidden md:block"}`}
        >
          <ChatWindow
            conversation={activeConv}
            verification={activeVerification}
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
            onOpenRegisterCustomer={() => setRegisterModalOpen(true)}
            onManualReviewSender={handleManualReviewSender}
            onRejectSender={handleRejectSender}
          />
        </div>

        {detailsOpen && (
          <div className="hidden h-full overflow-hidden lg:col-span-3 lg:block">
            <CustomerDetailsPanel
              conversation={activeConv}
              verification={activeVerification}
              recentOrders={recentCustomerOrders}
              onClose={() => setDetailsOpen(false)}
              onViewCustomerProfile={() => navigate("/customers")}
              onViewOrderHistory={() => navigate("/orders")}
              onCreateOrder={() => {
                setEditingOrder(null);
                setOrderModalOpen(true);
              }}
              onOpenRegisterCustomer={() => setRegisterModalOpen(true)}
            />
          </div>
        )}
      </div>

      {/* Register Unknown Customer Modal */}
      <RegisterWhatsAppCustomerModal
        open={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        initialPhone={activeConv.phone}
        onRegistered={(details) => {
          const initials = details.name
            .split(" ")
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== activeConv.id) return c;
              return {
                ...c,
                customerName: details.name,
                customerSubtitle: details.address,
                phone: details.phone,
                category: details.category === "Walk-in" ? "Retail" : details.category,
                creditLimit: details.creditLimit,
                avatarInitials: initials || "RC",
                messages: [
                  ...c.messages,
                  {
                    id: `m-reg-${Date.now()}`,
                    sender: "shopkeeper",
                    type: "text",
                    text: `✅ Customer "${details.name}" (${details.phone}) has been registered locally. You can now confirm orders.`,
                    timestamp: formatTimeLabel(),
                    dateLabel: "Today",
                    deliveryStatus: "read",
                  },
                ],
              };
            })
          );
        }}
      />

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
                  <p className="text-sm font-medium text-[#111827]">{item.matchedProductName}</p>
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
