import type { Product } from "@/types";
import type {
  WhatsAppAIResult,
  WhatsAppConversation,
  WhatsAppExtractedProduct,
  WhatsAppMessage,
} from "@/types/whatsapp";

/**
 * Modular mock AI extractor for the WhatsApp Simulator.
 * Keeps extraction isolated so the live backend AI endpoint can be plugged in cleanly later.
 */
export function simulateWhatsAppAIExtraction(
  message: WhatsAppMessage,
  conversation: WhatsAppConversation,
  catalog: Product[]
): WhatsAppAIResult {
  const lower = message.text.toLowerCase();
  const items: WhatsAppExtractedProduct[] = [];
  const warnings: string[] = [];

  const findProduct = (keywords: string[]): Product | undefined => {
    for (const kw of keywords) {
      const hit = catalog.find((p) => p.name.toLowerCase().includes(kw));
      if (hit) return hit;
    }
    return undefined;
  };

  const parseQty = (regex: RegExp, fallback: number): number => {
    const match = lower.match(regex);
    return match ? Number.parseFloat(match[1]) : fallback;
  };

  if (lower.includes("chawal") || lower.includes("rice") || lower.includes("sella")) {
    const prod = lower.includes("sella")
      ? findProduct(["sella rice"])
      : findProduct(["rice", "super kernel"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:kg|kilo)?\s*(?:of\s*)?(?:chawal|rice|sella)/i, 2);
    if (prod) {
      items.push({
        id: `wa-it-rice-${Date.now()}`,
        extractedName: lower.includes("sella") ? "Sella Rice" : "Rice",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.97,
      });
    }
  }

  if (lower.includes("cheeni") || lower.includes("sugar")) {
    const prod = findProduct(["sugar"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:kg|kilo)?\s*(?:of\s*)?(?:cheeni|sugar)/i, 5);
    if (prod) {
      if (qty >= 100) {
        warnings.push(`Unusual quantity detected: ${qty} kg ${prod.name}. Please verify with customer.`);
      }
      if (qty > prod.availableQuantity) {
        warnings.push(
          `Insufficient stock for ${prod.name}: requested ${qty} ${prod.unit}, available ${prod.availableQuantity} ${prod.unit}.`
        );
      }
      items.push({
        id: `wa-it-sugar-${Date.now()}`,
        extractedName: "Sugar",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.96,
      });
    }
  }

  if (lower.includes("oil") || lower.includes("tel")) {
    const prod = findProduct(["cooking oil"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:litre|liter|l)?\s*(?:of\s*)?(?:cooking\s*)?(?:oil|tel)/i, 3);
    if (prod) {
      items.push({
        id: `wa-it-oil-${Date.now()}`,
        extractedName: "Cooking Oil",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.95,
      });
    }
  }

  if (lower.includes("milk") || lower.includes("doodh") || lower.includes("olpers") || lower.includes("tarang")) {
    const prod = lower.includes("olpers")
      ? findProduct(["olpers"])
      : findProduct(["tarang", "olpers"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:litre|liter|l)?\s*(?:olpers|tarang|milk|doodh)/i, 4);
    if (prod) {
      if (prod.availableQuantity <= 0) {
        const tarang = findProduct(["tarang"]);
        const diff = tarang ? Math.max(0, prod.sellingPrice - tarang.sellingPrice) : 20;
        warnings.push(
          `${prod.name} is out of stock. ${tarang?.name || "Tarang Milk"} is available (PKR ${diff} cheaper).`
        );
      }
      items.push({
        id: `wa-it-milk-${Date.now()}`,
        extractedName: prod.name,
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.93,
      });
    }
  }

  if (lower.includes("tea") || lower.includes("chai") || lower.includes("tapal")) {
    const prod = findProduct(["tapal", "tea"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:pack|packs)?\s*(?:tapal|tea|chai)/i, 2);
    if (prod) {
      if (prod.availableQuantity <= prod.lowStockThreshold) {
        warnings.push(`${prod.name} is low in stock (${prod.availableQuantity} ${prod.unit} left).`);
      }
      items.push({
        id: `wa-it-tea-${Date.now()}`,
        extractedName: "Tapal Tea",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.94,
      });
    }
  }

  if (lower.includes("anday") || lower.includes("egg")) {
    const prod = findProduct(["eggs"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:dozen|darjan)?\s*(?:anday|eggs)/i, 2);
    if (prod) {
      items.push({
        id: `wa-it-eggs-${Date.now()}`,
        extractedName: "Eggs",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.94,
      });
    }
  }

  if (lower.includes("atta") || lower.includes("flour")) {
    const prod = findProduct(["wheat flour", "flour"]);
    const qty = parseQty(/(\d+(?:\.\d+)?)\s*(?:kg)?\s*(?:atta|flour)/i, 5);
    if (prod) {
      if (prod.availableQuantity < qty) {
        warnings.push(
          `Low stock on ${prod.name}: ${prod.availableQuantity} ${prod.unit} available.`
        );
      }
      items.push({
        id: `wa-it-flour-${Date.now()}`,
        extractedName: "Wheat Flour",
        quantity: qty,
        unit: prod.unit,
        matchedProductId: prod.id,
        matchedProductName: prod.name,
        sku: prod.sku,
        unitPrice: prod.sellingPrice,
        availableStock: prod.availableQuantity,
        lineTotal: Math.round(qty * prod.sellingPrice),
        confidence: 0.91,
      });
    }
  }

  // Fallback extraction for image/voice demo messages without explicit item keywords
  if (items.length === 0) {
    const rice = findProduct(["rice"]) || catalog[0];
    const sugar = findProduct(["sugar"]) || catalog[1];
    const oil = findProduct(["cooking oil"]) || catalog[2];
    [
      { prod: rice, name: "Rice", qty: 2 },
      { prod: sugar, name: "Sugar", qty: 5 },
      { prod: oil, name: "Cooking Oil", qty: 3 },
    ].forEach((entry, idx) => {
      if (!entry.prod) return;
      items.push({
        id: `wa-it-fb-${idx}-${Date.now()}`,
        extractedName: entry.name,
        quantity: entry.qty,
        unit: entry.prod.unit,
        matchedProductId: entry.prod.id,
        matchedProductName: entry.prod.name,
        sku: entry.prod.sku,
        unitPrice: entry.prod.sellingPrice,
        availableStock: entry.prod.availableQuantity,
        lineTotal: Math.round(entry.qty * entry.prod.sellingPrice),
        confidence: 0.91,
      });
    });
  }

  const subtotal = items.reduce((sum, it) => sum + it.lineTotal, 0);
  const total = subtotal;

  if (conversation.outstandingBalance + total > conversation.creditLimit) {
    warnings.push(
      `Credit warning: Adding PKR ${total.toLocaleString()} would exceed ${conversation.customerName}'s credit limit of PKR ${conversation.creditLimit.toLocaleString()}.`
    );
  }

  const avgConfidence =
    items.reduce((sum, it) => sum + it.confidence, 0) / Math.max(1, items.length);

  return {
    customerName: conversation.customerName,
    items,
    subtotal,
    discount: 0,
    total,
    confidenceScore: Number(avgConfidence.toFixed(2)),
    warnings,
    status: "draft",
  };
}
