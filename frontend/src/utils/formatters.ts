import type { Customer, CustomerStatus, OrderItem, Product, StockStatus } from "@/types";

export function formatCurrency(amount: number): string {
  return `PKR ${amount.toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatDate(dateString: string): string {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) {
    return dateString;
  }
  return parsed.toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(dateString: string): string {
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) {
    return dateString;
  }
  return parsed.toLocaleString("en-PK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getStockStatus(product: Pick<Product, "availableQuantity" | "lowStockThreshold">): StockStatus {
  if (product.availableQuantity <= 0) {
    return "Out of Stock";
  }
  if (product.availableQuantity <= product.lowStockThreshold) {
    return "Low Stock";
  }
  return "In Stock";
}

export function getCustomerCreditRatio(customer: Pick<Customer, "outstandingBalance" | "creditLimit">): number {
  if (customer.creditLimit <= 0) {
    return customer.outstandingBalance > 0 ? 1 : 0;
  }
  return customer.outstandingBalance / customer.creditLimit;
}

export function computeCustomerStatus(
  customer: Pick<Customer, "outstandingBalance" | "creditLimit" | "status">
): CustomerStatus {
  if (customer.status === "Suspended") {
    return "Suspended";
  }
  return getCustomerCreditRatio(customer) >= 0.8 ? "Credit Warning" : "Active";
}

export function calculateOrderFinancials(
  items: Pick<OrderItem, "quantity" | "unitPrice">[],
  discount: number
): { subtotal: number; grandTotal: number } {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const safeDiscount = Math.max(0, Math.min(discount, subtotal));
  return {
    subtotal: Math.round(subtotal),
    grandTotal: Math.round(subtotal - safeDiscount),
  };
}
