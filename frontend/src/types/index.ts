export type StockStatus = "In Stock" | "Low Stock" | "Out of Stock";

export type ProductCategory =
  | "Grains & Rice"
  | "Sugar & Sweeteners"
  | "Flour & Atta"
  | "Oils & Ghee"
  | "Tea & Beverages"
  | "Pulses & Lentils"
  | "Dairy & Essentials"
  | "Spices & Salt";

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  purchasePrice: number;
  sellingPrice: number;
  availableQuantity: number;
  lowStockThreshold: number;
  unit: "kg" | "litre" | "pack" | "dozen" | "bag";
  supplier?: string;
  lastUpdated: string;
}

export type CustomerCategory = "Wholesale" | "Retail" | "Regular Khaata" | "Walk-in";
export type CustomerStatus = "Active" | "Credit Warning" | "Suspended";

export interface PaymentRecord {
  id: string;
  date: string;
  amount: number;
  method: "Cash" | "Bank Transfer" | "JazzCash" | "EasyPaisa";
  reference: string;
}

export interface Customer {
  id: string;
  name: string;
  shopName?: string;
  category: CustomerCategory;
  phone: string;
  address: string;
  totalOrders: number;
  totalPurchases: number;
  outstandingBalance: number;
  creditLimit: number;
  status: CustomerStatus;
  favouriteProducts: string[];
  paymentHistory: PaymentRecord[];
  lastOrderDate: string;
}

export type OrderStatus =
  | "New"
  | "Needs Clarification"
  | "Pending"
  | "Pending Approval"
  | "Confirmed"
  | "Packed"
  | "Delivered"
  | "Cancelled";

export type PaymentStatus = "Paid" | "Credit (Khaata)" | "Partial" | "Unpaid";
export type PaymentMethod = "Cash" | "Credit (Khaata)" | "Bank Transfer" | "Mobile Wallet";

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  orderDate: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  orderStatus: OrderStatus;
  notes?: string;
  deliveryDate?: string;
  invoiceVersion?: number;
  changeLog?: string[];
  source: "Manual" | "AI Text" | "AI Voice" | "AI Image";
}

export interface ComplaintRecord {
  complaint_id: string;
  customer_id: string;
  message: string;
  reason: string;
  status: string;
  created_at: string;
}

export type ApprovalIssueType =
  | "Insufficient Stock"
  | "Unusual Order Quantity"
  | "Duplicate Order"
  | "Credit Limit Exceeded"
  | "Uncertain Product Match";

export type RiskLevel = "High" | "Medium" | "Low";
export type ApprovalStatus = "Pending" | "Approved" | "Rejected" | "Changes Requested";

export interface ApprovalItem {
  productName: string;
  requestedQty: number;
  unit: string;
  availableStock: number;
  unitPrice: number;
  lineTotal: number;
}

export interface ApprovalRequest {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerOutstandingBalance: number;
  customerCreditLimit: number;
  orderAmount: number;
  issue: ApprovalIssueType;
  reason: string;
  riskLevel: RiskLevel;
  date: string;
  status: ApprovalStatus;
  aiConfidenceScore: number;
  items: ApprovalItem[];
}

export type AIInputType = "Text" | "Image" | "Voice";

export interface AIExtractedLine {
  id: string;
  extractedName: string;
  matchedProductId: string;
  matchedProductName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  availableStock: number;
  confidence: number;
  warning?: string;
}

export interface AIExtractionPayload {
  customerId: string;
  customerName: string;
  inputType: AIInputType;
  rawMessage: string;
  confidenceScore: number;
  warnings: string[];
  memoryReference?: string;
  items: AIExtractedLine[];
}

export interface AIChatMessage {
  id: string;
  sender: "customer" | "assistant";
  inputType: AIInputType;
  text: string;
  timestamp: string;
  imagePreviewUrl?: string;
  extraction?: AIExtractionPayload;
  actionState?: "pending" | "confirmed" | "rejected" | "sent_to_approval";
}

export type TraceStatus = "Success" | "Flagged" | "Failed";

export interface AITraceLog {
  id: string;
  customerName: string;
  customerMessage: string;
  inputType: AIInputType;
  processingStatus: TraceStatus;
  confidenceScore: number;
  timestamp: string;
  extractedInfo: {
    language: string;
    intent: string;
    items: Array<{ name: string; quantity: string; unit: string; reference?: string }>;
  };
  productMatching: Array<{
    spokenTerm: string;
    matchedProduct: string;
    sku: string;
    similarity: number;
  }>;
  validationResults: {
    stockCheck: string;
    creditCheck: string;
    riskCheck: string;
  };
  warnings: string[];
  finalOrderInfo: {
    orderId?: string;
    outcome: string;
    estimatedTotal: number;
  };
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  type: "warning" | "info" | "danger" | "success";
  read: boolean;
  link: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "error" | "warning" | "info";
}
