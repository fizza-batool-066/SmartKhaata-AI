"""Customer and credit (khaata) management service."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from models.customer import Customer, CustomerCreate, CustomerUpdate
from models.order import CreditCheckResult
from utils.json_store import read_json, write_json

CUSTOMERS_FILE = "customers.json"


def _load_customers() -> List[Dict[str, Any]]:
    return read_json(CUSTOMERS_FILE, default=[])


def _save_customers(customers: List[Dict[str, Any]]) -> None:
    write_json(CUSTOMERS_FILE, customers)


def list_customers() -> List[Customer]:
    """Return all customers."""
    return [Customer(**c) for c in _load_customers()]


def get_customer_raw(customer_id: str) -> Optional[Dict[str, Any]]:
    """Find a raw customer dict by customer_id (case-insensitive)."""
    target = customer_id.strip().lower()
    for customer in _load_customers():
        if customer["customer_id"].strip().lower() == target:
            return customer
    return None


def get_customer(customer_id: str) -> Optional[Customer]:
    """Return a validated Customer model or None."""
    raw = get_customer_raw(customer_id)
    return Customer(**raw) if raw else None


def create_customer(payload: CustomerCreate) -> Customer:
    """Create and persist a new customer."""
    customers = _load_customers()
    if payload.customer_id:
        new_id = payload.customer_id.strip()
        if any(c["customer_id"].lower() == new_id.lower() for c in customers):
            raise ValueError(f"Customer '{new_id}' already exists")
    else:
        max_num = 0
        for c in customers:
            cid = c["customer_id"]
            if cid.startswith("C") and cid[1:].isdigit():
                max_num = max(max_num, int(cid[1:]))
        new_id = f"C{max_num + 1:03d}"

    record = {
        "customer_id": new_id,
        "name": payload.name,
        "shop_name": payload.shop_name,
        "category": payload.category,
        "phone": payload.phone,
        "address": payload.address,
        "previous_orders": [],
        "favourite_products": payload.favourite_products,
        "credit_limit": round(payload.credit_limit, 2),
        "current_balance": round(payload.current_balance, 2),
        "payment_history": [],
    }
    customers.append(record)
    _save_customers(customers)
    return Customer(**record)


def update_customer(customer_id: str, payload: CustomerUpdate) -> Customer:
    """Update customer details and credit limit."""
    customers = _load_customers()
    target = customer_id.strip().lower()
    updates = payload.model_dump(exclude_unset=True)
    for idx, customer in enumerate(customers):
        if customer["customer_id"].strip().lower() == target:
            for k, v in updates.items():
                customer[k] = v
            customers[idx] = customer
            _save_customers(customers)
            return Customer(**customer)
    raise KeyError(f"Customer '{customer_id}' not found")


def delete_customer(customer_id: str) -> None:
    """Remove a customer from customers.json."""
    customers = _load_customers()
    target = customer_id.strip().lower()
    remaining = [c for c in customers if c["customer_id"].strip().lower() != target]
    if len(remaining) == len(customers):
        raise KeyError(f"Customer '{customer_id}' not found")
    _save_customers(remaining)


def check_credit_limit(customer: Dict[str, Any], new_order_amount: float) -> CreditCheckResult:
    """Check whether adding new_order_amount exceeds the customer's credit limit."""
    credit_limit = float(customer["credit_limit"])
    current_balance = float(customer["current_balance"])
    projected = round(current_balance + new_order_amount, 2)

    if projected > credit_limit:
        exceeded_by = round(projected - credit_limit, 2)
        return CreditCheckResult(
            approved=False,
            credit_limit=credit_limit,
            current_balance=current_balance,
            new_order_amount=round(new_order_amount, 2),
            projected_balance=projected,
            exceeded_by=exceeded_by,
            message="Owner approval required",
        )

    return CreditCheckResult(
        approved=True,
        credit_limit=credit_limit,
        current_balance=current_balance,
        new_order_amount=round(new_order_amount, 2),
        projected_balance=projected,
        exceeded_by=0.0,
        message="Credit within limit",
    )


def apply_order_to_customer(
    customer_id: str,
    balance_delta: float,
    order_id: Optional[str] = None,
) -> Customer:
    """Update a customer's current_balance and optionally append an order ID."""
    customers = _load_customers()
    target = customer_id.strip().lower()
    for customer in customers:
        if customer["customer_id"].strip().lower() == target:
            updated_balance = max(0.0, round(float(customer["current_balance"]) + balance_delta, 2))
            customer["current_balance"] = updated_balance
            if order_id and order_id not in customer.get("previous_orders", []):
                customer.setdefault("previous_orders", []).append(order_id)
            _save_customers(customers)
            return Customer(**customer)
    raise KeyError(f"Customer '{customer_id}' not found")


def record_payment(customer_id: str, amount: float, method: str = "Cash") -> Dict[str, Any]:
    """Record a payment to reduce a customer's pending credit balance."""
    customers = _load_customers()
    target = customer_id.strip().lower()
    for customer in customers:
        if customer["customer_id"].strip().lower() == target:
            prev_balance = float(customer["current_balance"])
            applied = min(prev_balance, round(amount, 2))
            new_balance = round(prev_balance - applied, 2)
            customer["current_balance"] = new_balance
            history = customer.setdefault("payment_history", [])
            payment_entry = {
                "id": f"PAY-{len(history) + 901}",
                "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "amount": round(amount, 2),
                "method": method,
                "reference": f"RCPT-{len(history) + 4501}",
            }
            history.insert(0, payment_entry)
            _save_customers(customers)
            return {
                "customer_id": customer["customer_id"],
                "previous_balance": prev_balance,
                "amount_paid": round(amount, 2),
                "amount_applied": applied,
                "current_balance": new_balance,
                "payment": payment_entry,
            }
    raise KeyError(f"Customer '{customer_id}' not found")


def get_credit_alerts(utilization_threshold: float = 0.8) -> List[Dict[str, Any]]:
    """Return customers near or above their credit limit."""
    alerts: List[Dict[str, Any]] = []
    for customer in _load_customers():
        limit = float(customer["credit_limit"])
        balance = float(customer["current_balance"])
        if limit <= 0 and balance > 0:
            utilization = 1.0
        elif limit > 0:
            utilization = balance / limit
        else:
            utilization = 0.0

        if utilization >= utilization_threshold:
            alerts.append(
                {
                    "customer_id": customer["customer_id"],
                    "name": customer["name"],
                    "phone": customer["phone"],
                    "credit_limit": limit,
                    "current_balance": balance,
                    "utilization_percent": round(utilization * 100, 1),
                    "over_limit": balance > limit,
                }
            )
    return alerts
