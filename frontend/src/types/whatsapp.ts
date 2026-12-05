export type WhatsAppDeliveryStatus = "sent" | "delivered" | "read";
export type WhatsAppMessageType = "text" | "image" | "voice";
export type CustomerVerificationStatus = "REGISTERED" | "UNKNOWN" | "INVALID" | "BLOCKED";

export interface WhatsAppExtractedProduct {
  id: string;
  extractedName: string;
  quantity: number;
  unit: string;
  matchedProductId: string;
  matchedProductName: string;
  sku: string;
  unitPrice: number;
  availableStock: number;
  lineTotal: number;
  confidence: number;
}

export interface WhatsAppAIResult {
  customerName: string;
  items: WhatsAppExtractedProduct[];
  subtotal: number;
  discount: number;
  total: number;
  confidenceScore: number;
  warnings: string[];
  status: "draft" | "confirmed" | "pending_approval" | "rejected";
  linkedOrderId?: string;
}

export interface WhatsAppMessage {
  id: string;
  sender: "customer" | "shopkeeper";
  type: WhatsAppMessageType;
  text: string;
  timestamp: string;
  dateLabel: string;
  deliveryStatus?: WhatsAppDeliveryStatus;
  imagePreviewUrl?: string;
  voiceDuration?: string;
  isOrderMessage?: boolean;
  aiResult?: WhatsAppAIResult;
}

export interface WhatsAppConversation {
  id: string;
  customerId: string;
  customerName: string;
  customerSubtitle: string;
  phone: string;
  senderPhone?: string;
  blocked?: boolean;
  category: "Wholesale" | "Regular Khaata" | "Retail";
  online: boolean;
  unreadCount: number;
  totalOrders: number;
  totalPurchases: number;
  outstandingBalance: number;
  creditLimit: number;
  avatarInitials: string;
  messages: WhatsAppMessage[];
}
