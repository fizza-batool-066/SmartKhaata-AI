import * as React from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { CustomerCategory } from "@/types";
import { normalizePhoneNumber, validatePhoneFormat } from "@/utils/phoneVerification";

interface RegisterWhatsAppCustomerModalProps {
  open: boolean;
  onClose: () => void;
  initialPhone: string;
  onRegistered: (details: {
    name: string;
    phone: string;
    category: CustomerCategory;
    creditLimit: number;
    address: string;
  }) => void;
}

export function RegisterWhatsAppCustomerModal({
  open,
  onClose,
  initialPhone,
  onRegistered,
}: RegisterWhatsAppCustomerModalProps) {
  const { customers, addCustomer } = useSmartKhataStore();

  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState(initialPhone);
  const [category, setCategory] = React.useState<CustomerCategory>("Regular Khaata");
  const [creditLimit, setCreditLimit] = React.useState<number>(10000);
  const [address, setAddress] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setName("");
      setPhone(initialPhone);
      setCategory("Regular Khaata");
      setCreditLimit(10000);
      setAddress("");
      setError("");
    }
  }, [open, initialPhone]);

  const validation = validatePhoneFormat(phone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Customer name is required.");
      return;
    }
    if (!validation.validFormat) {
      setError(`Cannot register invalid number: ${validation.reason}`);
      return;
    }

    const normalized = normalizePhoneNumber(phone);
    const duplicate = customers.find((c) => normalizePhoneNumber(c.phone) === normalized);
    if (duplicate) {
      setError(`Phone number already registered to ${duplicate.name} (${duplicate.id}).`);
      return;
    }

    await addCustomer({
      name: name.trim(),
      phone: validation.normalized,
      category,
      creditLimit: Math.max(0, creditLimit || 0),
      outstandingBalance: 0,
      address: address.trim() || "Local Market",
      favouriteProducts: [],
    });

    onRegistered({
      name: name.trim(),
      phone: validation.normalized,
      category,
      creditLimit: Math.max(0, creditLimit || 0),
      address: address.trim() || "Local Market",
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Register Unknown Customer"
      description="Add this WhatsApp sender to your SmartKhataAI customer records."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-[#6B7280]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4D7C0F]" />
          <span>{validation.verificationNote}</span>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Customer Name *
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Bilal General Store"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Phone Number *
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 1234567"
            />
            {!validation.validFormat && (
              <p className="mt-1 text-[11px] text-[#DC2626]">{validation.reason}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Customer Category
            </label>
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as CustomerCategory)}
            >
              <option value="Wholesale">Wholesale</option>
              <option value="Regular Khaata">Regular Khaata</option>
              <option value="Retail">Retail</option>
              <option value="Walk-in">Walk-in</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Credit Limit (Optional, PKR)
            </label>
            <Input
              type="number"
              min={0}
              value={creditLimit}
              onChange={(e) => setCreditLimit(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Address (Optional)
            </label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Market, City"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!validation.validFormat}>
            Register Customer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
