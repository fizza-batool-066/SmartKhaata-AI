import type {
  AIExtractedLine,
  AIExtractionPayload,
  AIInputType,
  AITraceLog,
  ApprovalIssueType,
  ApprovalRequest,
  ApprovalStatus,
  ComplaintRecord,
  Customer,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductCategory,
} from "@/types";
import { computeCustomerStatus } from "@/utils/formatters";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const errObj = parsed as Record<string, unknown> | null;
    const msg =
      (errObj && (String(errObj.message || errObj.detail || ""))) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status, parsed);
  }

  return parsed as T;
}

// ---------- Backend DTOs ----------
export interface BackendProduct {
  sku: string;
  name: string;
  category: string;
  price: number;
  purchase_price?: number | null;
  unit: Product["unit"];
  available_stock: number;
  low_stock_threshold: number;
  supplier?: string | null;
}

export interface BackendCustomer {
  customer_id: string;
  name: string;
  shop_name?: string | null;
  category?: string;
  phone: string;
  address?: string;
  previous_orders: string[];
  favourite_products: string[];
  credit_limit: number;
  current_balance: number;
  payment_history?: Customer["paymentHistory"];
}

export interface BackendOrderItem {
  sku: string;
  name: string;
  quantity: number;
  unit: string;
  regular_unit_price: number;
  applied_unit_price: number;
  bulk_discount_applied: boolean;
  line_discount: number;
  line_total: number;
}

export interface BackendOrder {
  order_id: string;
  customer_id: string;
  customer_name: string;
  items: BackendOrderItem[];
  subtotal: number;
  total_discount: number;
  total_price: number;
  payment_type: "credit" | "cash";
  status:
    | "new"
    | "needs_clarification"
    | "pending_approval"
    | "confirmed"
    | "packed"
    | "delivered"
    | "cancelled";
  risk: boolean;
  risk_reasons: string[];
  credit_approval_required: boolean;
  approval_message?: string | null;
  notes?: string | null;
  delivery_date?: string | null;
  invoice_version?: number;
  change_log?: string[];
  source?: string;
  created_at: string;
  updated_at: string;
}

export interface BackendAITrace {
  trace_id: string;
  timestamp: string;
  stage: string;
  customer_id?: string | null;
  input: Record<string, unknown>;
  extracted_output: Record<string, unknown>;
  confidence_score: number;
  model_name: string;
  model_response?: unknown;
}

// ---------- Mappers ----------
const STATUS_TO_FRONTEND: Record<BackendOrder["status"], OrderStatus> = {
  new: "New",
  needs_clarification: "Needs Clarification",
  pending_approval: "Pending Approval",
  confirmed: "Confirmed",
  packed: "Packed",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_TO_BACKEND: Record<OrderStatus, BackendOrder["status"]> = {
  New: "new",
  "Needs Clarification": "needs_clarification",
  Pending: "new",
  "Pending Approval": "pending_approval",
  Confirmed: "confirmed",
  Packed: "packed",
  Delivered: "delivered",
  Cancelled: "cancelled",
};

export function mapProduct(bp: BackendProduct): Product {
  return {
    id: bp.sku,
    name: bp.name,
    sku: bp.sku,
    category: (bp.category || "Grains & Rice") as ProductCategory,
    purchasePrice: bp.purchase_price ?? Math.round(bp.price * 0.85),
    sellingPrice: bp.price,
    availableQuantity: bp.available_stock,
    lowStockThreshold: bp.low_stock_threshold,
    unit: bp.unit || "kg",
    supplier: bp.supplier || undefined,
    lastUpdated: new Date().toISOString(),
  };
}

export function mapOrder(bo: BackendOrder): Order {
  const paymentMethod: PaymentMethod =
    bo.payment_type === "credit" ? "Credit (Khaata)" : "Cash";
  const paymentStatus: PaymentStatus =
    bo.payment_type === "credit" ? "Credit (Khaata)" : "Paid";

  return {
    id: bo.order_id,
    customerId: bo.customer_id,
    customerName: bo.customer_name,
    orderDate: (bo.created_at || new Date().toISOString()).slice(0, 10),
    items: bo.items.map((it) => ({
      productId: it.sku,
      productName: it.name,
      sku: it.sku,
      quantity: it.quantity,
      unit: it.unit,
      unitPrice: it.applied_unit_price,
      lineTotal: it.line_total,
    })),
    subtotal: bo.subtotal,
    discount: bo.total_discount,
    totalAmount: bo.total_price,
    paymentStatus,
    paymentMethod,
    orderStatus: STATUS_TO_FRONTEND[bo.status] || "Confirmed",
    notes: bo.notes || undefined,
    deliveryDate: bo.delivery_date || undefined,
    invoiceVersion: bo.invoice_version || 1,
    changeLog: bo.change_log || [],
    source: (bo.source as Order["source"]) || "Manual",
  };
}

export function mapCustomer(bc: BackendCustomer, orders: Order[]): Customer {
  const custOrders = orders.filter((o) => o.customerId === bc.customer_id);
  const totalPurchases = custOrders
    .filter((o) => o.orderStatus !== "Cancelled")
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const lastOrderDate =
    custOrders[0]?.orderDate || new Date().toISOString().slice(0, 10);

  return {
    id: bc.customer_id,
    name: bc.name,
    shopName: bc.shop_name || undefined,
    category: (bc.category as Customer["category"]) || "Regular Khaata",
    phone: bc.phone,
    address: bc.address || "Local Market",
    totalOrders: Math.max(bc.previous_orders.length, custOrders.length),
    totalPurchases,
    outstandingBalance: bc.current_balance,
    creditLimit: bc.credit_limit,
    status: computeCustomerStatus({
      outstandingBalance: bc.current_balance,
      creditLimit: bc.credit_limit,
      status: "Active",
    }),
    favouriteProducts: bc.favourite_products || [],
    paymentHistory: bc.payment_history || [],
    lastOrderDate,
  };
}

export function deriveApprovals(
  backendOrders: BackendOrder[],
  customers: Customer[],
  products: Product[]
): ApprovalRequest[] {
  return backendOrders
    .filter(
      (o) =>
        o.status === "pending_approval" ||
        o.risk ||
        o.credit_approval_required ||
        o.approval_message === "Rejected by owner" ||
        o.approval_message === "Approved by owner"
    )
    .map((o) => {
      const cust = customers.find((c) => c.id === o.customer_id);
      let issue: ApprovalIssueType = "Credit Limit Exceeded";
      if (o.risk_reasons.some((r) => r.toLowerCase().includes("unrealistic"))) {
        issue = "Unusual Order Quantity";
      } else if (o.risk_reasons.some((r) => r.toLowerCase().includes("duplicate"))) {
        issue = "Duplicate Order";
      } else if (o.credit_approval_required) {
        issue = "Credit Limit Exceeded";
      }

      let status: ApprovalStatus = "Pending";
      if (o.status === "cancelled" || o.approval_message === "Rejected by owner") {
        status = "Rejected";
      } else if (o.status !== "pending_approval") {
        status = "Approved";
      } else if (o.approval_message?.includes("Changes requested")) {
        status = "Changes Requested";
      }

      return {
        id: `APR-${o.order_id}`,
        orderId: o.order_id,
        customerId: o.customer_id,
        customerName: o.customer_name,
        customerPhone: cust?.phone || "N/A",
        customerOutstandingBalance: cust?.outstandingBalance || 0,
        customerCreditLimit: cust?.creditLimit || 0,
        orderAmount: o.total_price,
        issue,
        reason:
          o.risk_reasons.join(" | ") ||
          o.approval_message ||
          "Requires shop owner confirmation",
        riskLevel: o.risk ? "High" : "Medium",
        date: (o.created_at || new Date().toISOString()).slice(0, 10),
        status,
        aiConfidenceScore: o.risk ? 0.92 : 0.96,
        items: o.items.map((it) => {
          const prod = products.find((p) => p.sku === it.sku);
          return {
            productName: it.name,
            requestedQty: it.quantity,
            unit: it.unit,
            availableStock: prod?.availableQuantity ?? 0,
            unitPrice: it.applied_unit_price,
            lineTotal: it.line_total,
          };
        }),
      };
    });
}

export function mapTrace(
  bt: BackendAITrace,
  customers: Customer[]
): AITraceLog {
  const cust = customers.find((c) => c.id === bt.customer_id);
  const inputType: AIInputType =
    bt.stage === "voice_transcription"
      ? "Voice"
      : bt.stage === "image_ocr"
        ? "Image"
        : "Text";

  const out = bt.extracted_output || {};
  const rawMsg =
    (bt.input?.text as string) ||
    (out.transcript as string) ||
    (out.raw_text as string) ||
    (bt.input?.filename as string) ||
    JSON.stringify(bt.input);

  const itemsArr = Array.isArray(out.items)
    ? (out.items as Array<Record<string, unknown>>).map((it) => ({
        name: String(it.name || ""),
        quantity: String(it.quantity ?? ""),
        unit: String(it.unit || ""),
        reference: it.reference ? String(it.reference) : undefined,
      }))
    : [];

  const flagsArr = Array.isArray(out.flags)
    ? (out.flags as Array<Record<string, unknown>>)
    : [];
  const warnings = flagsArr.map((f) => String(f.message || ""));

  const isFlagged = Boolean(out.risk) || warnings.length > 0;
  const processingStatus =
    bt.confidence_score <= 0.1 && itemsArr.length === 0 && !out.transcript && !out.raw_text
      ? "Failed"
      : isFlagged
        ? "Flagged"
        : "Success";

  const matchedMap = (out.matched_products as Record<string, Array<Record<string, unknown>>>) || {};
  const productMatching = Object.entries(matchedMap).flatMap(([spoken, list]) =>
    list.slice(0, 1).map((m) => ({
      spokenTerm: spoken,
      matchedProduct: String(m.name || spoken),
      sku: String(m.sku || "N/A"),
      similarity: Number(m.similarity_score || 0),
    }))
  );

  return {
    id: bt.trace_id,
    customerName: cust?.name || bt.customer_id || "Walk-in / Guest",
    customerMessage: rawMsg,
    inputType,
    processingStatus,
    confidenceScore: bt.confidence_score,
    timestamp: bt.timestamp,
    extractedInfo: {
      language: String(out.language_detected || out.language || "Mixed"),
      intent: String(out.intent || bt.stage),
      items: itemsArr,
    },
    productMatching,
    validationResults: {
      stockCheck: "Evaluated by backend inventory service on order creation",
      creditCheck: "Evaluated by backend credit service on order creation",
      riskCheck: isFlagged ? "Flagged for owner review" : "Clean",
    },
    warnings,
    finalOrderInfo: {
      outcome: `${bt.model_name} (${bt.stage})`,
      estimatedTotal: 0,
    },
  };
}

export function mapAIExtractionToPayload(
  rawExtraction: Record<string, unknown>,
  riskAssessment: Record<string, unknown> | null,
  inputType: AIInputType,
  rawMessage: string,
  customer: Customer,
  products: Product[]
): AIExtractionPayload {
  const rawItems = (rawExtraction.items as Array<Record<string, unknown>>) || [];
  const matchedMap =
    (rawExtraction.matched_products as Record<string, Array<Record<string, unknown>>>) || {};
  const memRefs = (rawExtraction.memory_references as Array<Record<string, unknown>>) || [];

  const warnings: string[] = [];
  if (riskAssessment && Array.isArray(riskAssessment.flags)) {
    (riskAssessment.flags as Array<Record<string, unknown>>).forEach((f) => {
      if (f.message) warnings.push(String(f.message));
    });
  }

  const lines: AIExtractedLine[] = rawItems.map((it, idx) => {
    const extractedName = String(it.name || "");
    const candidates = matchedMap[extractedName] || [];
    const best = candidates[0];

    let matchedProd = best
      ? products.find((p) => p.sku === best.sku || p.name.toLowerCase() === String(best.name).toLowerCase())
      : undefined;
    if (!matchedProd) {
      matchedProd = products.find((p) =>
        p.name.toLowerCase().includes(extractedName.toLowerCase())
      );
    }
    if (!matchedProd && memRefs.length > 0 && Array.isArray(memRefs[0].candidate_products)) {
      const memName = String(memRefs[0].candidate_products[0] || "");
      matchedProd = products.find((p) => p.name.toLowerCase() === memName.toLowerCase());
    }
    if (!matchedProd) {
      matchedProd = products[0];
    }

    const parsedQty = Number(it.quantity);
    const qty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;

    if (matchedProd && matchedProd.availableQuantity <= 0) {
      warnings.push(
        `${matchedProd.name} is out of stock (0 ${matchedProd.unit}). Check alternatives in Inventory.`
      );
    } else if (matchedProd && matchedProd.availableQuantity < qty) {
      warnings.push(
        `Insufficient stock for ${matchedProd.name}: requested ${qty} ${matchedProd.unit}, available ${matchedProd.availableQuantity}.`
      );
    }

    return {
      id: `ai-line-${Date.now()}-${idx}`,
      extractedName,
      matchedProductId: matchedProd?.id || extractedName,
      matchedProductName: matchedProd?.name || extractedName,
      quantity: qty,
      unit: String(it.unit || matchedProd?.unit || "kg"),
      unitPrice: matchedProd?.sellingPrice || 0,
      availableStock: matchedProd?.availableQuantity ?? 0,
      confidence: Number(it.confidence || 0.9),
    };
  });

  const memText = memRefs
    .map((m) => {
      const cands = (m.candidate_products as string[]) || [];
      return cands.length > 0 ? `"${m.phrase}" -> ${cands.join(", ")}` : String(m.phrase || "");
    })
    .filter(Boolean)
    .join("; ");

  return {
    customerId: customer.id,
    customerName: customer.name,
    inputType,
    rawMessage,
    confidenceScore: Number(rawExtraction.confidence_score || 0.9),
    warnings: Array.from(new Set(warnings)),
    memoryReference: memText || undefined,
    items: lines,
  };
}

// ---------- API Client Functions ----------
export const api = {
  health: () => request<{ status: string }>("/"),

  // Products
  getProducts: () => request<BackendProduct[]>("/products"),
  createProduct: (payload: Record<string, unknown>) =>
    request<BackendProduct>("/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (sku: string, payload: Record<string, unknown>) =>
    request<BackendProduct>(`/products/${encodeURIComponent(sku)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  updateStock: (sku: string, available_stock: number) =>
    request<BackendProduct>(`/products/${encodeURIComponent(sku)}/stock`, {
      method: "PATCH",
      body: JSON.stringify({ available_stock }),
    }),
  deleteProduct: (sku: string) =>
    request<void>(`/products/${encodeURIComponent(sku)}`, { method: "DELETE" }),

  // Customers
  getCustomers: () => request<BackendCustomer[]>("/customers"),
  createCustomer: (payload: Record<string, unknown>) =>
    request<BackendCustomer>("/customers", { method: "POST", body: JSON.stringify(payload) }),
  updateCustomer: (customerId: string, payload: Record<string, unknown>) =>
    request<BackendCustomer>(`/customers/${encodeURIComponent(customerId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteCustomer: (customerId: string) =>
    request<void>(`/customers/${encodeURIComponent(customerId)}`, { method: "DELETE" }),
  recordPayment: (customerId: string, amount: number, method: string) =>
    request<Record<string, unknown>>(
      `/customers/${encodeURIComponent(customerId)}/payments`,
      { method: "POST", body: JSON.stringify({ amount, method }) }
    ),

  // Orders
  getOrders: () => request<BackendOrder[]>("/orders"),
  createOrder: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>("/orders", { method: "POST", body: JSON.stringify(payload) }),
  editOrder: (orderId: string, items: Array<{ name: string; quantity?: number; remove?: boolean }>) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      body: JSON.stringify({ items }),
    }),
  updateOrderStatus: (orderId: string, status: BackendOrder["status"]) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  approveOrder: (orderId: string) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}/approve`, { method: "POST" }),
  rejectOrder: (orderId: string) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}/reject`, { method: "POST" }),
  requestOrderChanges: (orderId: string) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}/request-changes`, {
      method: "POST",
    }),
  deleteOrder: (orderId: string) =>
    request<void>(`/orders/${encodeURIComponent(orderId)}`, { method: "DELETE" }),
  correctOrder: (
    orderId: string,
    payload: { old_item_name: string; corrected_product_name: string; spoken_term?: string }
  ) =>
    request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}/correct`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getOrderWhatsApp: (orderId: string) =>
    request<{ order_id: string; customer_phone: string; whatsapp_message: string }>(
      `/orders/${encodeURIComponent(orderId)}/whatsapp`
    ),
  getComplaints: () => request<ComplaintRecord[]>("/dashboard/complaints"),
  exportReportUrl: (kind: "sales" | "credit" | "stock") =>
    `${API_BASE_URL}/dashboard/export?kind=${kind}`,

  // AI Engine
  aiChat: (text: string, customer_id?: string, order_id?: string) =>
    request<Record<string, unknown>>("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ text, customer_id, order_id }),
    }),
  nlEdit: (order_id: string, text: string) =>
    request<Record<string, unknown>>("/ai/nl-edit", {
      method: "POST",
      body: JSON.stringify({ order_id, text }),
    }),
  extractText: (text: string, customer_id?: string) =>
    request<{ extraction: Record<string, unknown>; risk_assessment: Record<string, unknown> }>(
      "/ai/extract-text",
      { method: "POST", body: JSON.stringify({ text, customer_id }) }
    ),
  extractImage: (file: File, customer_id?: string) => {
    const form = new FormData();
    form.append("image", file);
    if (customer_id) form.append("customer_id", customer_id);
    return request<{ ocr: Record<string, unknown>; extraction: Record<string, unknown> }>(
      "/ai/extract-image",
      { method: "POST", body: form }
    );
  },
  extractVoice: (audioBlob: Blob, filename: string, customer_id?: string) => {
    const form = new FormData();
    form.append("audio", audioBlob, filename);
    if (customer_id) form.append("customer_id", customer_id);
    return request<{ transcription: Record<string, unknown>; extraction: Record<string, unknown> }>(
      "/ai/extract-voice",
      { method: "POST", body: form }
    );
  },
  getTraces: (limit = 50) => request<BackendAITrace[]>(`/ai/traces?limit=${limit}`),
};
