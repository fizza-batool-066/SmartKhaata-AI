import * as React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { useSmartKhataStore } from "@/hooks/useSmartKhataStore";
import type { Customer, CustomerCategory } from "@/types";

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  editingCustomer?: Customer | null;
}

export function CustomerFormModal({ open, onClose, editingCustomer }: CustomerFormModalProps) {
  const { addCustomer, updateCustomer } = useSmartKhataStore();

  const [name, setName] = React.useState("");
  const [shopName, setShopName] = React.useState("");
  const [category, setCategory] = React.useState<CustomerCategory>("Regular Khaata");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [creditLimit, setCreditLimit] = React.useState<number>(20000);
  const [outstandingBalance, setOutstandingBalance] = React.useState<number>(0);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setError("");
    if (editingCustomer) {
      setName(editingCustomer.name);
      setShopName(editingCustomer.shopName || "");
      setCategory(editingCustomer.category);
      setPhone(editingCustomer.phone);
      setAddress(editingCustomer.address);
      setCreditLimit(editingCustomer.creditLimit);
      setOutstandingBalance(editingCustomer.outstandingBalance);
    } else {
      setName("");
      setShopName("");
      setCategory("Regular Khaata");
      setPhone("");
      setAddress("");
      setCreditLimit(20000);
      setOutstandingBalance(0);
    }
  }, [open, editingCustomer]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError("Customer name and phone number are required.");
      return;
    }
    if (creditLimit < 0 || outstandingBalance < 0) {
      setError("Credit limit and balance cannot be negative.");
      return;
    }

    if (editingCustomer) {
      updateCustomer({
        ...editingCustomer,
        name: name.trim(),
        shopName: shopName.trim() || undefined,
        category,
        phone: phone.trim(),
        address: address.trim() || "Local Market",
        creditLimit,
        outstandingBalance,
      });
    } else {
      addCustomer({
        name: name.trim(),
        shopName: shopName.trim() || undefined,
        category,
        phone: phone.trim(),
        address: address.trim() || "Local Market",
        creditLimit,
        outstandingBalance,
        favouriteProducts: [],
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingCustomer ? `Edit ${editingCustomer.name}` : "Add New Customer"}
      description="Configure customer profile, category, and Khaata credit limit."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Customer Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Bilal Ahmed"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Shop / Business Name
            </label>
            <Input
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Phone Number
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300-5550100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Category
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

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Credit Limit (PKR)
            </label>
            <Input
              type="number"
              min={0}
              value={creditLimit}
              onChange={(e) => setCreditLimit(Number(e.target.value) || 0)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Outstanding Balance (PKR)
            </label>
            <Input
              type="number"
              min={0}
              value={outstandingBalance}
              onChange={(e) => setOutstandingBalance(Number(e.target.value) || 0)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
            Address
          </label>
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Market, City"
          />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editingCustomer ? "Save Customer" : "Add Customer"}</Button>
        </div>
      </form>
    </Modal>
  );
}
