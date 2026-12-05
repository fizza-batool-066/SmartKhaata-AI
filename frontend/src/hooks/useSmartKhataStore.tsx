import * as React from "react";
import { mockApprovals } from "@/data/mockApprovals";
import { mockCustomers } from "@/data/mockCustomers";
import { mockOrders } from "@/data/mockOrders";
import { mockProducts } from "@/data/mockProducts";
import { mockTraces } from "@/data/mockTraces";
import {
  ApiError,
  STATUS_TO_BACKEND,
  api,
  deriveApprovals,
  mapCustomer,
  mapOrder,
  mapProduct,
  mapTrace,
} from "@/services/api";
import type {
  AITraceLog,
  AppNotification,
  ApprovalRequest,
  ApprovalStatus,
  ComplaintRecord,
  Customer,
  Order,
  Product,
  ToastMessage,
} from "@/types";
import { ToastContainer } from "@/components/common/ToastContainer";

interface SmartKhataContextValue {
  products: Product[];
  customers: Customer[];
  orders: Order[];
  approvals: ApprovalRequest[];
  traces: AITraceLog[];
  complaints: ComplaintRecord[];
  notifications: AppNotification[];
  backendConnected: boolean;
  loading: boolean;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  refreshAll: () => Promise<void>;
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addProduct: (product: Omit<Product, "id" | "lastUpdated">) => Promise<void>;
  updateProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustProductStock: (id: string, delta: number) => Promise<void>;
  addCustomer: (
    customer: Omit<
      Customer,
      "id" | "totalOrders" | "totalPurchases" | "paymentHistory" | "lastOrderDate" | "status"
    >
  ) => Promise<void>;
  updateCustomer: (customer: Customer) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  recordCustomerPayment: (
    customerId: string,
    amount: number,
    method: "Cash" | "Bank Transfer" | "JazzCash" | "EasyPaisa"
  ) => Promise<void>;
  addOrder: (order: Omit<Order, "id">) => Promise<Order | null>;
  updateOrder: (order: Order) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  updateApprovalStatus: (id: string, status: ApprovalStatus) => Promise<void>;
  correctApprovalProduct: (
    orderId: string,
    oldItemName: string,
    correctedProductName: string
  ) => Promise<void>;
  addApprovalRequest: (approval: Omit<ApprovalRequest, "id">) => ApprovalRequest;
  addTraceLog: (trace: Omit<AITraceLog, "id">) => AITraceLog;
}

const SmartKhataContext = React.createContext<SmartKhataContextValue | null>(null);

export function SmartKhataProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = React.useState<Product[]>(mockProducts);
  const [customers, setCustomers] = React.useState<Customer[]>(mockCustomers);
  const [orders, setOrders] = React.useState<Order[]>(mockOrders);
  const [approvals, setApprovals] = React.useState<ApprovalRequest[]>(mockApprovals);
  const [traces, setTraces] = React.useState<AITraceLog[]>(mockTraces);
  const [complaints, setComplaints] = React.useState<ComplaintRecord[]>([]);
  const [notifications, setNotifications] = React.useState<AppNotification[]>([]);
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);
  const [globalSearch, setGlobalSearch] = React.useState("");
  const [backendConnected, setBackendConnected] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = React.useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `TST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const buildLiveNotifications = React.useCallback(
    (
      liveProducts: Product[],
      liveCustomers: Customer[],
      liveApprovals: ApprovalRequest[]
    ): AppNotification[] => {
      const list: AppNotification[] = [];
      const pendingApprovals = liveApprovals.filter((a) => a.status === "Pending");
      if (pendingApprovals.length > 0) {
        list.push({
          id: "NTF-APP",
          title: `${pendingApprovals.length} Order(s) Awaiting Owner Approval`,
          description: "Flagged by credit limit or risk rules.",
          time: "Live",
          type: "warning",
          read: false,
          link: "/approvals",
        });
      }
      liveProducts
        .filter((p) => p.availableQuantity <= p.lowStockThreshold)
        .slice(0, 3)
        .forEach((p) => {
          list.push({
            id: `NTF-STK-${p.sku}`,
            title:
              p.availableQuantity <= 0
                ? `${p.name} Out of Stock`
                : `Low Stock: ${p.name}`,
            description: `${p.availableQuantity} ${p.unit} remaining (threshold ${p.lowStockThreshold}).`,
            time: "Live",
            type: p.availableQuantity <= 0 ? "danger" : "warning",
            read: false,
            link: "/inventory",
          });
        });
      liveCustomers
        .filter((c) => c.outstandingBalance >= c.creditLimit * 0.8)
        .slice(0, 2)
        .forEach((c) => {
          list.push({
            id: `NTF-CRD-${c.id}`,
            title: `Credit Alert — ${c.name}`,
            description: `Balance PKR ${c.outstandingBalance.toLocaleString()} / ${c.creditLimit.toLocaleString()}`,
            time: "Live",
            type: "warning",
            read: false,
            link: "/customers",
          });
        });
      return list;
    },
    []
  );

  const refreshAll = React.useCallback(async () => {
    try {
      const [rawProducts, rawCustomers, rawOrders, rawTraces, rawComplaints] = await Promise.all([
        api.getProducts(),
        api.getCustomers(),
        api.getOrders(),
        api.getTraces(60),
        api.getComplaints(),
      ]);

      const mappedProducts = rawProducts.map(mapProduct);
      const mappedOrders = [...rawOrders].reverse().map(mapOrder);
      const mappedCustomers = rawCustomers.map((c) => mapCustomer(c, mappedOrders));
      const mappedApprovals = deriveApprovals(
        [...rawOrders].reverse(),
        mappedCustomers,
        mappedProducts
      );
      const mappedTraces = rawTraces.map((t) => mapTrace(t, mappedCustomers));

      setProducts(mappedProducts);
      setOrders(mappedOrders);
      setCustomers(mappedCustomers);
      setApprovals(mappedApprovals);
      setTraces(mappedTraces);
      setComplaints(rawComplaints);
      setNotifications(buildLiveNotifications(mappedProducts, mappedCustomers, mappedApprovals));
      setBackendConnected(true);
    } catch {
      setBackendConnected(false);
    } finally {
      setLoading(false);
    }
  }, [buildLiveNotifications]);

  React.useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const markNotificationRead = React.useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = React.useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const addProduct = React.useCallback(
    async (payload: Omit<Product, "id" | "lastUpdated">) => {
      try {
        await api.createProduct({
          sku: payload.sku,
          name: payload.name,
          category: payload.category,
          price: payload.sellingPrice,
          purchase_price: payload.purchasePrice,
          unit: payload.unit,
          available_stock: payload.availableQuantity,
          low_stock_threshold: payload.lowStockThreshold,
          supplier: payload.supplier || null,
          alternative_products: [],
        });
        await refreshAll();
        addToast({
          title: "Product added",
          description: `${payload.name} saved to backend inventory.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Failed to add product",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const updateProduct = React.useCallback(
    async (updated: Product) => {
      try {
        await api.updateProduct(updated.sku, {
          name: updated.name,
          category: updated.category,
          price: updated.sellingPrice,
          purchase_price: updated.purchasePrice,
          unit: updated.unit,
          available_stock: updated.availableQuantity,
          low_stock_threshold: updated.lowStockThreshold,
          supplier: updated.supplier || null,
        });
        await refreshAll();
        addToast({
          title: "Product updated",
          description: `${updated.name} updated.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Failed to update product",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const deleteProduct = React.useCallback(
    async (id: string) => {
      try {
        await api.deleteProduct(id);
        await refreshAll();
        addToast({ title: "Product deleted", variant: "info" });
      } catch (err) {
        addToast({
          title: "Failed to delete product",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const adjustProductStock = React.useCallback(
    async (id: string, delta: number) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextStock = Math.max(0, target.availableQuantity + delta);
      try {
        await api.updateStock(target.sku, nextStock);
        await refreshAll();
        addToast({
          title: "Stock updated",
          description: `${target.name} stock is now ${nextStock} ${target.unit}.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Failed to update stock",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [products, refreshAll, addToast]
  );

  const addCustomer = React.useCallback(
    async (
      payload: Omit<
        Customer,
        "id" | "totalOrders" | "totalPurchases" | "paymentHistory" | "lastOrderDate" | "status"
      >
    ) => {
      try {
        await api.createCustomer({
          name: payload.name,
          shop_name: payload.shopName || null,
          category: payload.category,
          phone: payload.phone,
          address: payload.address,
          favourite_products: payload.favouriteProducts,
          credit_limit: payload.creditLimit,
          current_balance: payload.outstandingBalance,
        });
        await refreshAll();
        addToast({
          title: "Customer added",
          description: `${payload.name} registered.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Failed to add customer",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const updateCustomer = React.useCallback(
    async (updated: Customer) => {
      try {
        await api.updateCustomer(updated.id, {
          name: updated.name,
          shop_name: updated.shopName || null,
          category: updated.category,
          phone: updated.phone,
          address: updated.address,
          credit_limit: updated.creditLimit,
          current_balance: updated.outstandingBalance,
        });
        await refreshAll();
        addToast({
          title: "Customer updated",
          description: `${updated.name} saved.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Failed to update customer",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const deleteCustomer = React.useCallback(
    async (id: string) => {
      try {
        await api.deleteCustomer(id);
        await refreshAll();
        addToast({ title: "Customer deleted", variant: "info" });
      } catch (err) {
        addToast({
          title: "Failed to delete customer",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const recordCustomerPayment = React.useCallback(
    async (
      customerId: string,
      amount: number,
      method: "Cash" | "Bank Transfer" | "JazzCash" | "EasyPaisa"
    ) => {
      try {
        await api.recordPayment(customerId, amount, method);
        await refreshAll();
        addToast({
          title: "Payment recorded",
          description: `PKR ${amount.toLocaleString()} applied to customer balance.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Payment failed",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const addOrder = React.useCallback(
    async (payload: Omit<Order, "id">): Promise<Order | null> => {
      try {
        const payment_type = payload.paymentMethod === "Credit (Khaata)" ? "credit" : "cash";
        const resp = await api.createOrder({
          customer_id: payload.customerId,
          items: payload.items.map((it) => ({
            name: it.productName,
            quantity: it.quantity,
            unit: it.unit,
          })),
          payment_type,
          discount: payload.discount,
          notes: payload.notes || null,
          source: payload.source,
        });
        await refreshAll();
        const orderStatus = String(resp.order_status || "confirmed");
        const message = String(resp.message || "Order created");
        const orderId = String(resp.order_id || "");

        addToast({
          title:
            orderStatus === "pending_approval"
              ? `Order ${orderId} Flagged`
              : `Order ${orderId} Created`,
          description: `${message} — PKR ${Number(resp.total_price || payload.totalAmount).toLocaleString()}`,
          variant: orderStatus === "pending_approval" ? "warning" : "success",
        });

        return {
          ...payload,
          id: orderId,
          totalAmount: Number(resp.total_price ?? payload.totalAmount),
          subtotal: Number(resp.subtotal ?? payload.subtotal),
          discount: Number(resp.total_discount ?? payload.discount),
          orderStatus: orderStatus === "pending_approval" ? "Pending Approval" : "Confirmed",
        };
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && err.data && typeof err.data === "object") {
          const body = err.data as {
            message?: string;
            unavailable_items?: Array<{
              name: string;
              suggested_alternatives?: string[];
            }>;
          };
          const first = body.unavailable_items?.[0];
          const alts = first?.suggested_alternatives?.length
            ? ` Suggested: ${first.suggested_alternatives.join(", ")}`
            : "";
          addToast({
            title: "Stock Unavailable",
            description: `${body.message || err.message}.${alts}`,
            variant: "warning",
          });
          return null;
        }
        addToast({
          title: "Order creation failed",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
        return null;
      }
    },
    [refreshAll, addToast]
  );

  const updateOrder = React.useCallback(
    async (updated: Order) => {
      try {
        const existing = orders.find((o) => o.id === updated.id);
        if (existing) {
          const editItems: Array<{ name: string; quantity?: number; remove?: boolean }> = [];
          existing.items.forEach((oldIt) => {
            const nextIt = updated.items.find((ni) => ni.productName === oldIt.productName);
            if (!nextIt) {
              editItems.push({ name: oldIt.productName, remove: true });
            } else if (nextIt.quantity !== oldIt.quantity) {
              editItems.push({ name: oldIt.productName, quantity: nextIt.quantity });
            }
          });
          if (editItems.length > 0) {
            await api.editOrder(updated.id, editItems);
          }
          if (existing.orderStatus !== updated.orderStatus) {
            await api.updateOrderStatus(updated.id, STATUS_TO_BACKEND[updated.orderStatus]);
          }
        }
        await refreshAll();
        addToast({ title: `Order ${updated.id} updated`, variant: "success" });
      } catch (err) {
        addToast({
          title: "Order update blocked",
          description: err instanceof Error ? err.message : "Manual approval required",
          variant: "warning",
        });
      }
    },
    [orders, refreshAll, addToast]
  );

  const deleteOrder = React.useCallback(
    async (id: string) => {
      try {
        await api.deleteOrder(id);
        await refreshAll();
        addToast({ title: `Order ${id} deleted`, variant: "info" });
      } catch (err) {
        addToast({
          title: "Failed to delete order",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const updateApprovalStatus = React.useCallback(
    async (id: string, status: ApprovalStatus) => {
      const target = approvals.find((a) => a.id === id);
      if (!target) return;
      try {
        if (status === "Approved") {
          await api.approveOrder(target.orderId);
        } else if (status === "Rejected") {
          await api.rejectOrder(target.orderId);
        } else {
          await api.requestOrderChanges(target.orderId);
        }
        await refreshAll();
        addToast({
          title: `Order ${target.orderId} ${status}`,
          variant: status === "Approved" ? "success" : "warning",
        });
      } catch (err) {
        addToast({
          title: "Approval action failed",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [approvals, refreshAll, addToast]
  );

  const correctApprovalProduct = React.useCallback(
    async (orderId: string, oldItemName: string, correctedProductName: string) => {
      try {
        await api.correctOrder(orderId, {
          old_item_name: oldItemName,
          corrected_product_name: correctedProductName,
          spoken_term: oldItemName,
        });
        await refreshAll();
        addToast({
          title: "Product Match Corrected",
          description: `Updated ${oldItemName} -> ${correctedProductName}. Future matching learned.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Correction failed",
          description: err instanceof Error ? err.message : "Backend error",
          variant: "error",
        });
      }
    },
    [refreshAll, addToast]
  );

  const addApprovalRequest = React.useCallback(
    (payload: Omit<ApprovalRequest, "id">) => {
      const req: ApprovalRequest = { ...payload, id: `APR-${payload.orderId}` };
      setApprovals((prev) => [req, ...prev]);
      return req;
    },
    []
  );

  const addTraceLog = React.useCallback((payload: Omit<AITraceLog, "id">) => {
    const entry: AITraceLog = { ...payload, id: `TRC-${Date.now()}` };
    setTraces((prev) => [entry, ...prev]);
    return entry;
  }, []);

  const value = React.useMemo<SmartKhataContextValue>(
    () => ({
      products,
      customers,
      orders,
      approvals,
      traces,
      complaints,
      notifications,
      backendConnected,
      loading,
      globalSearch,
      setGlobalSearch,
      refreshAll,
      addToast,
      markNotificationRead,
      markAllNotificationsRead,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustProductStock,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      recordCustomerPayment,
      addOrder,
      updateOrder,
      deleteOrder,
      updateApprovalStatus,
      correctApprovalProduct,
      addApprovalRequest,
      addTraceLog,
    }),
    [
      products,
      customers,
      orders,
      approvals,
      traces,
      complaints,
      notifications,
      backendConnected,
      loading,
      globalSearch,
      refreshAll,
      addToast,
      markNotificationRead,
      markAllNotificationsRead,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustProductStock,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      recordCustomerPayment,
      addOrder,
      updateOrder,
      deleteOrder,
      updateApprovalStatus,
      correctApprovalProduct,
      addApprovalRequest,
      addTraceLog,
    ]
  );

  return (
    <SmartKhataContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </SmartKhataContext.Provider>
  );
}

export function useSmartKhataStore(): SmartKhataContextValue {
  const ctx = React.useContext(SmartKhataContext);
  if (!ctx) {
    throw new Error("useSmartKhataStore must be used inside SmartKhataProvider");
  }
  return ctx;
}
