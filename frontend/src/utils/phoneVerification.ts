import type { Customer } from "@/types";
import type { CustomerVerificationStatus } from "@/types/whatsapp";

export interface PhoneFormatValidation {
  validFormat: boolean;
  normalized: string;
  reason: string;
  ownershipVerified: false;
  verificationNote: string;
}

export interface SenderVerificationResult {
  status: CustomerVerificationStatus;
  matchedCustomer?: Customer;
  validation: PhoneFormatValidation;
}

export const INITIAL_BLOCKED_PHONES: string[] = ["+923095550999"];

const FORMAT_NOTE =
  "Format check only — phone ownership is not OTP-verified in this frontend simulation.";

/**
 * Normalize phone numbers so 0300-1234567 and +92 300 1234567 compare identically.
 */
export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const stripped = trimmed.replace(/[\s\-().]/g, "");

  // Reject early if letters or unexpected punctuation exist
  if (/[^0-9+]/.test(stripped) || (stripped.match(/\+/g)?.length || 0) > 1) {
    return stripped;
  }

  if (/^03\d{9}$/.test(stripped)) {
    return `+92${stripped.slice(1)}`;
  }
  if (/^923\d{9}$/.test(stripped)) {
    return `+${stripped}`;
  }
  if (hasPlus) {
    return stripped;
  }
  return stripped;
}

/**
 * Validate phone format using Pakistan (+92 3XX XXXXXXX / 03XX-XXXXXXX) and E.164 rules.
 * Explicitly distinguishes format validation from real phone ownership verification.
 */
export function validatePhoneFormat(raw: string): PhoneFormatValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      validFormat: false,
      normalized: "",
      reason: "Phone number is empty.",
      ownershipVerified: false,
      verificationNote: FORMAT_NOTE,
    };
  }

  // Disallow alphabetic characters or invalid symbols
  if (/[a-zA-Z]/.test(trimmed) || /[^0-9+\s\-().]/.test(trimmed)) {
    return {
      validFormat: false,
      normalized: trimmed,
      reason: "Contains invalid characters. Use digits with country code (e.g., +92 300 1234567).",
      ownershipVerified: false,
      verificationNote: FORMAT_NOTE,
    };
  }

  const normalized = normalizePhoneNumber(trimmed);

  // Pakistan mobile number rule: +923XXXXXXXXX (12 digits total after +)
  if (normalized.startsWith("+92")) {
    if (!/^\+923\d{9}$/.test(normalized)) {
      return {
        validFormat: false,
        normalized,
        reason: "Invalid +92 number. Expected format: +92 3XX XXXXXXX (10 digits after +92).",
        ownershipVerified: false,
        verificationNote: FORMAT_NOTE,
      };
    }
    return {
      validFormat: true,
      normalized,
      reason: "Valid +92 mobile format.",
      ownershipVerified: false,
      verificationNote: FORMAT_NOTE,
    };
  }

  // General international E.164 rule: +[1-9] followed by 8 to 14 digits
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    return {
      validFormat: false,
      normalized,
      reason: "Missing valid country code or insufficient digits (e.g., +92 300 1234567).",
      ownershipVerified: false,
      verificationNote: FORMAT_NOTE,
    };
  }

  return {
    validFormat: true,
    normalized,
    reason: "Valid international E.164 format.",
    ownershipVerified: false,
    verificationNote: FORMAT_NOTE,
  };
}

/**
 * Verify a sender's phone number against format rules, blocked list, and customer records.
 */
export function verifyConversationSender(
  phone: string,
  customers: Customer[],
  blockedPhones: string[],
  conversationBlockedFlag?: boolean
): SenderVerificationResult {
  const validation = validatePhoneFormat(phone);
  if (!validation.validFormat) {
    return { status: "INVALID", validation };
  }

  const normalizedBlocked = new Set(blockedPhones.map(normalizePhoneNumber));
  if (conversationBlockedFlag || normalizedBlocked.has(validation.normalized)) {
    return { status: "BLOCKED", validation };
  }

  const matchedCustomer = customers.find(
    (c) => normalizePhoneNumber(c.phone) === validation.normalized
  );
  if (matchedCustomer) {
    return {
      status: matchedCustomer.status === "Suspended" ? "BLOCKED" : "REGISTERED",
      matchedCustomer,
      validation,
    };
  }

  return { status: "UNKNOWN", validation };
}
