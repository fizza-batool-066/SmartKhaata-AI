import type { AITraceLog } from "@/types";

export const mockTraces: AITraceLog[] = [
  {
    id: "TRC-9012",
    customerName: "Tariq Mahmood",
    customerMessage: "Assalamualaikum, 2 kg rice, 5 kg sugar aur 3 litre oil bhej dein.",
    inputType: "Text",
    processingStatus: "Success",
    confidenceScore: 0.97,
    timestamp: "2026-12-05T11:42:00",
    extractedInfo: {
      language: "Roman Urdu + English",
      intent: "New Order",
      items: [
        { name: "Rice", quantity: "2", unit: "kg" },
        { name: "Sugar", quantity: "5", unit: "kg" },
        { name: "Cooking Oil", quantity: "3", unit: "litre" },
      ],
    },
    productMatching: [
      { spokenTerm: "rice", matchedProduct: "Super Kernel Basmati Rice", sku: "KIR-RICE-001", similarity: 0.96 },
      { spokenTerm: "sugar", matchedProduct: "Refined White Sugar", sku: "KIR-SUG-001", similarity: 0.98 },
      { spokenTerm: "oil", matchedProduct: "Dalda Cooking Oil", sku: "KIR-OIL-001", similarity: 0.94 },
    ],
    validationResults: {
      stockCheck: "All 3 items available in sufficient quantity",
      creditCheck: "Within PKR 50,000 credit limit",
      riskCheck: "No anomalies detected",
    },
    warnings: [],
    finalOrderInfo: {
      orderId: "ORD-2059",
      outcome: "Ready for Confirmation",
      estimatedTotal: 3140,
    },
  },
  {
    id: "TRC-9011",
    customerName: "Sadia Parveen",
    customerMessage: "12 litre Tarang doodh aur 2 pack Tapal Danedar bhej dein khaata pe.",
    inputType: "Voice",
    processingStatus: "Flagged",
    confidenceScore: 0.93,
    timestamp: "2026-12-05T11:15:00",
    extractedInfo: {
      language: "Roman Urdu (Whisper Transcript)",
      intent: "Credit Order",
      items: [
        { name: "Tarang Milk", quantity: "12", unit: "litre" },
        { name: "Tapal Danedar", quantity: "2", unit: "pack" },
      ],
    },
    productMatching: [
      { spokenTerm: "Tarang doodh", matchedProduct: "Tarang Tea Whitener (1L)", sku: "KIR-MLK-002", similarity: 0.95 },
      { spokenTerm: "Tapal Danedar", matchedProduct: "Tapal Danedar Tea (900g)", sku: "KIR-TEA-001", similarity: 0.97 },
    ],
    validationResults: {
      stockCheck: "Stock available (Tarang: 48L, Tapal: 9 packs)",
      creditCheck: "Exceeds PKR 20,000 credit limit",
      riskCheck: "Routed to Approval Center",
    },
    warnings: ["Customer outstanding balance (PKR 18,400) + order (PKR 6,280) exceeds credit limit."],
    finalOrderInfo: {
      orderId: "ORD-2049",
      outcome: "Pending Owner Approval",
      estimatedTotal: 6280,
    },
  },
  {
    id: "TRC-9010",
    customerName: "Kamran Siddiqui",
    customerMessage: "[Handwritten List Image: parchi_dec04.jpg] — 40kg Sella, 15kg Ghee, 20kg Daal Chana",
    inputType: "Image",
    processingStatus: "Success",
    confidenceScore: 0.91,
    timestamp: "2026-12-04T17:20:00",
    extractedInfo: {
      language: "Mixed English / Roman Urdu OCR",
      intent: "New Order",
      items: [
        { name: "Sella", quantity: "40", unit: "kg" },
        { name: "Ghee", quantity: "15", unit: "kg" },
        { name: "Daal Chana", quantity: "20", unit: "kg" },
      ],
    },
    productMatching: [
      { spokenTerm: "Sella", matchedProduct: "Sella Rice Premium", sku: "KIR-RICE-002", similarity: 0.95 },
      { spokenTerm: "Ghee", matchedProduct: "Habib Banaspati Ghee", sku: "KIR-GHE-001", similarity: 0.89 },
      { spokenTerm: "Daal Chana", matchedProduct: "Daal Chana Grade-A", sku: "KIR-PLS-001", similarity: 0.97 },
    ],
    validationResults: {
      stockCheck: "Available (Habib Ghee left with 14 kg after order)",
      creditCheck: "Paid via Bank Transfer",
      riskCheck: "Normal wholesale quantity",
    },
    warnings: ["Habib Banaspati Ghee fell below low-stock threshold after dispatch."],
    finalOrderInfo: {
      orderId: "ORD-2050",
      outcome: "Confirmed & Packed",
      estimatedTotal: 27500,
    },
  },
  {
    id: "TRC-9009",
    customerName: "Nadeem Akram",
    customerMessage: "500 kg cheeni bhej dein ghar ke liye",
    inputType: "Text",
    processingStatus: "Flagged",
    confidenceScore: 0.95,
    timestamp: "2026-12-05T10:38:00",
    extractedInfo: {
      language: "Roman Urdu",
      intent: "New Order",
      items: [{ name: "Sugar", quantity: "500", unit: "kg" }],
    },
    productMatching: [
      { spokenTerm: "cheeni", matchedProduct: "Refined White Sugar", sku: "KIR-SUG-001", similarity: 0.99 },
    ],
    validationResults: {
      stockCheck: "Insufficient stock (240 kg available vs 500 kg requested)",
      creditCheck: "Order value exceeds credit limit",
      riskCheck: "Flagged: Unrealistic household quantity",
    },
    warnings: [
      "Quantity 500 kg is abnormal for retail household profile.",
      "Requested quantity exceeds available warehouse stock (240 kg).",
    ],
    finalOrderInfo: {
      orderId: "ORD-2056",
      outcome: "Blocked — Owner Approval Required",
      estimatedTotal: 82500,
    },
  },
  {
    id: "TRC-9008",
    customerName: "Hina Javed",
    customerMessage: "10 litre Olpers doodh aur wohi anday jo pichli baar liye the",
    inputType: "Text",
    processingStatus: "Flagged",
    confidenceScore: 0.89,
    timestamp: "2026-12-05T09:50:00",
    extractedInfo: {
      language: "Roman Urdu",
      intent: "Repeat + New Order",
      items: [
        { name: "Olpers Milk", quantity: "10", unit: "litre" },
        { name: "Eggs", quantity: "Unspecified", unit: "dozen", reference: "wohi anday jo pichli baar liye the" },
      ],
    },
    productMatching: [
      { spokenTerm: "Olpers doodh", matchedProduct: "Olpers Full Cream Milk (1L)", sku: "KIR-MLK-001", similarity: 0.98 },
      { spokenTerm: "wohi anday", matchedProduct: "Farm Fresh Eggs", sku: "KIR-EGG-001", similarity: 0.92 },
    ],
    validationResults: {
      stockCheck: "Olpers Milk out of stock (0L). Alternative: Tarang Tea Whitener (1L)",
      creditCheck: "Customer already over credit limit (PKR 26,500 / 25,000)",
      riskCheck: "Memory reference detected; quantity clarification needed for Eggs",
    },
    warnings: [
      "Olpers Full Cream Milk (1L) is out of stock.",
      "Customer memory reference resolved to Farm Fresh Eggs (last ordered: 8 dozen).",
    ],
    finalOrderInfo: {
      orderId: "ORD-2057",
      outcome: "Sent to Approval Center",
      estimatedTotal: 3100,
    },
  },
  {
    id: "TRC-9007",
    customerName: "Faisal Qureshi",
    customerMessage: "[Blurry Voice Note — 0:03s background noise]",
    inputType: "Voice",
    processingStatus: "Failed",
    confidenceScore: 0.34,
    timestamp: "2026-12-04T13:10:00",
    extractedInfo: {
      language: "Unintelligible",
      intent: "Unknown",
      items: [],
    },
    productMatching: [],
    validationResults: {
      stockCheck: "Skipped — no items extracted",
      creditCheck: "Skipped",
      riskCheck: "Low audio clarity",
    },
    warnings: ["Audio confidence below 0.50 threshold. Ask customer to resend text or clearer voice note."],
    finalOrderInfo: {
      outcome: "Extraction Failed — Manual Follow-up",
      estimatedTotal: 0,
    },
  },
];
