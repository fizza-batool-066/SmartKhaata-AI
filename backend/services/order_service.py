"""Order management, risk detection, editing, and approval service."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from models.order import (
    CreditCheckResult,
    Order,
    OrderCorrectionRequest,
    OrderCreateRequest,
    OrderItemInput,
    OrderStatus,
    OrderUpdateRequest,
    PaymentType,
    PricedOrderItem,
    RiskCheckResult,
)
from ai.product_matcher import record_owner_correction
from services import credit_service, inventory_service, pricing_service
from utils.json_store import read_json, write_json

ORDERS_FILE = "orders.json"

# Deterministic rule-based thresholds (no AI logic)
UNREALISTIC_QUANTITY_THRESHOLD = 100.0
DUPLICATE_ORDER_WINDOW_MINUTES = 2
LARGE_CREDIT_AMOUNT_THRESHOLD = 10000.0
LARGE_CREDIT_LIMIT_RATIO = 0.8


class OrderUnavailableError(Exception):
    """Raised when one or more requested items are unavailable or invalid."""

    def __init__(self, message: str, unavailable_items: List[Dict[str, Any]]) -> None:
        super().__init__(message)
        self.message = message
        self.unavailable_items = unavailable_items


class OrderEditBlockedError(Exception):
    """Raised when an order cannot be auto-edited (e.g., already packed)."""

    def __init__(self, order_id: str, status: str, message: str = "Manual approval required") -> None:
        super().__init__(message)
        self.order_id = order_id
        self.status = status
        self.message = message


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _load_orders() -> List[Dict[str, Any]]:
    return read_json(ORDERS_FILE, default=[])


def _save_orders(orders: List[Dict[str, Any]]) -> None:
    write_json(ORDERS_FILE, orders)


def _next_order_id(orders: List[Dict[str, Any]]) -> str:
    max_num = 0
    for order in orders:
        oid = order.get("order_id", "")
        if oid.startswith("ORD-") and oid[4:].isdigit():
            max_num = max(max_num, int(oid[4:]))
    return f"ORD-{max_num + 1:04d}"


def list_orders(customer_id: Optional[str] = None, status: Optional[OrderStatus] = None) -> List[Order]:
    """List orders with optional customer_id and status filters."""
    orders = _load_orders()
    filtered: List[Order] = []
    for raw in orders:
        if customer_id and raw["customer_id"].lower() != customer_id.strip().lower():
            continue
        if status and raw["status"] != status.value:
            continue
        filtered.append(Order(**raw))
    return filtered


def get_order_raw(order_id: str) -> Optional[Dict[str, Any]]:
    """Find a raw order dict by order_id."""
    target = order_id.strip().lower()
    for order in _load_orders():
        if order["order_id"].strip().lower() == target:
            return order
    return None


def get_order(order_id: str) -> Optional[Order]:
    """Return a validated Order model or None."""
    raw = get_order_raw(order_id)
    return Order(**raw) if raw else None


def _merge_requested_items(items: List[OrderItemInput]) -> List[OrderItemInput]:
    """Combine duplicate product entries in the same order request."""
    merged: Dict[str, OrderItemInput] = {}
    for item in items:
        key = item.name.strip().lower()
        if key in merged:
            merged[key].quantity += item.quantity
        else:
            merged[key] = OrderItemInput(name=item.name, quantity=item.quantity, unit=item.unit)
    return list(merged.values())


def _item_signature(items: List[PricedOrderItem]) -> Tuple[Tuple[str, float], ...]:
    return tuple(sorted((item.sku, round(float(item.quantity), 3)) for item in items))


def evaluate_order_risk(
    customer: Dict[str, Any],
    priced_items: List[PricedOrderItem],
    total_price: float,
    payment_type: PaymentType,
) -> RiskCheckResult:
    """Run deterministic rule-based risk checks on an incoming order."""
    reasons: List[str] = []

    # Rule 1: Unrealistic quantity
    for item in priced_items:
        if item.quantity >= UNREALISTIC_QUANTITY_THRESHOLD:
            reasons.append(
                f"Unrealistic quantity: {item.quantity:g} {item.unit} of {item.name} "
                f"(threshold: {UNREALISTIC_QUANTITY_THRESHOLD:g})"
            )

    # Rule 2: Duplicate order within recent time window
    now = _utc_now()
    window_start = now - timedelta(minutes=DUPLICATE_ORDER_WINDOW_MINUTES)
    incoming_sig = _item_signature(priced_items)

    for existing in _load_orders():
        if existing["customer_id"].lower() != customer["customer_id"].lower():
            continue
        if existing["status"] == OrderStatus.CANCELLED.value:
            continue
        try:
            created_dt = datetime.fromisoformat(existing["created_at"])
        except ValueError:
            continue
        if created_dt >= window_start:
            existing_sig = tuple(
                sorted((it["sku"], round(float(it["quantity"]), 3)) for it in existing["items"])
            )
            if existing_sig == incoming_sig:
                reasons.append(
                    f"Duplicate order detected (matches {existing['order_id']} within "
                    f"{DUPLICATE_ORDER_WINDOW_MINUTES} minutes)"
                )
                break

    # Rule 3: Large credit request / New customer high credit
    if payment_type == PaymentType.CREDIT:
        credit_limit = float(customer["credit_limit"])
        is_new_customer = len(customer.get("previous_orders", [])) == 0
        if is_new_customer and total_price >= LARGE_CREDIT_AMOUNT_THRESHOLD:
            reasons.append(
                f"New customer large credit request: PKR {total_price:.2f} requires owner approval"
            )
        elif total_price >= LARGE_CREDIT_AMOUNT_THRESHOLD:
            reasons.append(
                f"Large credit request: PKR {total_price:.2f} exceeds "
                f"PKR {LARGE_CREDIT_AMOUNT_THRESHOLD:.2f} threshold"
            )
        elif credit_limit > 0 and total_price >= credit_limit * LARGE_CREDIT_LIMIT_RATIO:
            reasons.append(
                f"Large credit request: PKR {total_price:.2f} uses "
                f">= {int(LARGE_CREDIT_LIMIT_RATIO * 100)}% of credit limit"
            )

    if reasons:
        return RiskCheckResult(risk=True, message="Approval required", reasons=reasons)
    return RiskCheckResult(risk=False, message="OK", reasons=[])


def _resolve_and_price_items(
    items: List[OrderItemInput],
) -> Tuple[List[PricedOrderItem], List[Dict[str, Any]]]:
    """Validate catalog presence/units and price items; returns (priced_items, invalid_items)."""
    priced_items: List[PricedOrderItem] = []
    invalid_items: List[Dict[str, Any]] = []

    for item in items:
        product = inventory_service.find_product(item.name)
        if product is None:
            invalid_items.append(
                {
                    "name": item.name,
                    "requested_quantity": item.quantity,
                    "available_stock": 0,
                    "reason": f"Product '{item.name}' not found",
                    "suggested_alternatives": [],
                }
            )
            continue

        norm_qty, unit_ok = inventory_service.normalize_quantity_for_product(
            item.quantity, item.unit, product["unit"]
        )
        if not unit_ok:
            invalid_items.append(
                {
                    "name": product["name"],
                    "sku": product["sku"],
                    "requested_quantity": item.quantity,
                    "requested_unit": item.unit,
                    "expected_unit": product["unit"],
                    "available_stock": product["available_stock"],
                    "reason": f"Unit conflict: '{product['name']}' is sold in '{product['unit']}', not '{item.unit}'",
                    "suggested_alternatives": [],
                }
            )
            continue

        priced_items.append(pricing_service.calculate_item_price(product, norm_qty))

    return priced_items, invalid_items


def create_order(payload: OrderCreateRequest) -> Tuple[Order, CreditCheckResult]:
    """Create a new order after checking inventory, pricing, risk rules, and credit."""
    customer = credit_service.get_customer_raw(payload.customer_id)
    if customer is None:
        raise KeyError(f"Customer '{payload.customer_id}' not found")

    merged_items = _merge_requested_items(payload.items)
    priced_items, invalid_items = _resolve_and_price_items(merged_items)
    if invalid_items:
        raise OrderUnavailableError("One or more items could not be resolved", invalid_items)

    subtotal, bulk_discount, priced_total = pricing_service.calculate_order_totals(priced_items)
    manual_discount = min(round(float(payload.discount or 0.0), 2), priced_total)
    total_discount = round(bulk_discount + manual_discount, 2)
    total_price = round(max(0.0, priced_total - manual_discount), 2)

    # Evaluate rule-based risk first so unrealistic orders (e.g., 500 kg sugar) trigger risk review
    risk_result = evaluate_order_risk(
        customer=customer,
        priced_items=priced_items,
        total_price=total_price,
        payment_type=payload.payment_type,
    )

    if payload.payment_type == PaymentType.CREDIT:
        credit_check = credit_service.check_credit_limit(customer, total_price)
    else:
        credit_check = CreditCheckResult(
            approved=True,
            credit_limit=float(customer["credit_limit"]),
            current_balance=float(customer["current_balance"]),
            new_order_amount=total_price,
            projected_balance=float(customer["current_balance"]),
            exceeded_by=0.0,
            message="Cash order - no credit required",
        )

    # If not blocked by unrealistic quantity risk, verify live inventory availability
    has_unrealistic_qty = any(it.quantity >= UNREALISTIC_QUANTITY_THRESHOLD for it in priced_items)
    if not has_unrealistic_qty:
        availability = inventory_service.check_availability(merged_items)
        if not availability["available"]:
            first_reason = availability["unavailable_items"][0]["reason"]
            raise OrderUnavailableError(first_reason, availability["unavailable_items"])

    now_iso = _utc_now().isoformat()
    orders = _load_orders()
    order_id = _next_order_id(orders)

    needs_approval = risk_result.risk or not credit_check.approved
    if risk_result.risk:
        approval_message = "Approval required"
    elif not credit_check.approved:
        approval_message = "Owner approval required"
    else:
        approval_message = "Order confirmed"

    status = OrderStatus.PENDING_APPROVAL if needs_approval else OrderStatus.CONFIRMED

    order = Order(
        order_id=order_id,
        customer_id=customer["customer_id"],
        customer_name=customer["name"],
        items=priced_items,
        subtotal=subtotal,
        total_discount=total_discount,
        total_price=total_price,
        payment_type=payload.payment_type,
        status=status,
        risk=risk_result.risk,
        risk_reasons=risk_result.reasons,
        credit_approval_required=not credit_check.approved,
        approval_message=approval_message,
        notes=payload.notes,
        delivery_date=payload.delivery_date,
        invoice_version=1,
        change_log=[],
        source=payload.source,
        created_at=now_iso,
        updated_at=now_iso,
    )

    if not needs_approval:
        inventory_service.reduce_stock(priced_items)
        balance_delta = total_price if payload.payment_type == PaymentType.CREDIT else 0.0
        credit_service.apply_order_to_customer(
            customer_id=customer["customer_id"],
            balance_delta=balance_delta,
            order_id=order_id,
        )

    orders.append(order.model_dump(mode="json"))
    _save_orders(orders)
    return order, credit_check


def approve_order(order_id: str) -> Order:
    """Owner approval for a pending_approval order; deducts stock and updates balance."""
    orders = _load_orders()
    target = order_id.strip().lower()
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            if raw["status"] != OrderStatus.PENDING_APPROVAL.value:
                raise ValueError(f"Order '{raw['order_id']}' is '{raw['status']}', not awaiting approval")

            order_items_input = [
                OrderItemInput(name=it["name"], quantity=it["quantity"], unit=it["unit"])
                for it in raw["items"]
            ]
            availability = inventory_service.check_availability(order_items_input)
            if not availability["available"]:
                first_reason = availability["unavailable_items"][0]["reason"]
                raise OrderUnavailableError(first_reason, availability["unavailable_items"])

            priced_items = [PricedOrderItem(**it) for it in raw["items"]]
            inventory_service.reduce_stock(priced_items)

            balance_delta = (
                float(raw["total_price"])
                if raw.get("payment_type", PaymentType.CREDIT.value) == PaymentType.CREDIT.value
                else 0.0
            )
            credit_service.apply_order_to_customer(
                customer_id=raw["customer_id"],
                balance_delta=balance_delta,
                order_id=raw["order_id"],
            )

            raw["status"] = OrderStatus.CONFIRMED.value
            raw["approval_message"] = "Approved by owner"
            raw["updated_at"] = _utc_now().isoformat()
            orders[idx] = raw
            _save_orders(orders)
            return Order(**raw)

    raise KeyError(f"Order '{order_id}' not found")


def reject_order(order_id: str) -> Order:
    """Owner rejection for a pending_approval order."""
    orders = _load_orders()
    target = order_id.strip().lower()
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            if raw["status"] != OrderStatus.PENDING_APPROVAL.value:
                raise ValueError(f"Order '{raw['order_id']}' is '{raw['status']}', not awaiting approval")
            raw["status"] = OrderStatus.CANCELLED.value
            raw["approval_message"] = "Rejected by owner"
            raw["updated_at"] = _utc_now().isoformat()
            orders[idx] = raw
            _save_orders(orders)
            return Order(**raw)
    raise KeyError(f"Order '{order_id}' not found")


def request_order_changes(order_id: str, note: Optional[str] = None) -> Order:
    """Mark a pending_approval order as needing customer changes."""
    orders = _load_orders()
    target = order_id.strip().lower()
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            raw["approval_message"] = note or "Changes requested by owner"
            raw["updated_at"] = _utc_now().isoformat()
            orders[idx] = raw
            _save_orders(orders)
            return Order(**raw)
    raise KeyError(f"Order '{order_id}' not found")


def delete_order(order_id: str) -> None:
    """Delete an order and restore stock/balance if it was confirmed."""
    orders = _load_orders()
    target = order_id.strip().lower()
    found_idx: Optional[int] = None
    found_raw: Optional[Dict[str, Any]] = None
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            found_idx = idx
            found_raw = raw
            break
    if found_idx is None or found_raw is None:
        raise KeyError(f"Order '{order_id}' not found")

    if found_raw["status"] in {OrderStatus.CONFIRMED.value, OrderStatus.PACKED.value}:
        priced_items = [PricedOrderItem(**it) for it in found_raw["items"]]
        inventory_service.restore_stock(priced_items)
        if found_raw.get("payment_type", PaymentType.CREDIT.value) == PaymentType.CREDIT.value:
            credit_service.apply_order_to_customer(
                customer_id=found_raw["customer_id"],
                balance_delta=-float(found_raw["total_price"]),
            )

    orders.pop(found_idx)
    _save_orders(orders)


def update_order_status(order_id: str, new_status: OrderStatus) -> Order:
    """Update lifecycle status of an order (e.g., confirmed -> packed -> delivered)."""
    orders = _load_orders()
    target = order_id.strip().lower()
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            current_status = OrderStatus(raw["status"])
            if current_status == OrderStatus.PENDING_APPROVAL and new_status in {
                OrderStatus.CONFIRMED,
                OrderStatus.PACKED,
                OrderStatus.DELIVERED,
            }:
                raise ValueError("Pending approval orders must be approved via POST /orders/{order_id}/approve")

            if new_status == OrderStatus.CANCELLED and current_status in {
                OrderStatus.CONFIRMED,
                OrderStatus.PACKED,
            }:
                priced_items = [PricedOrderItem(**it) for it in raw["items"]]
                inventory_service.restore_stock(priced_items)
                if raw.get("payment_type", PaymentType.CREDIT.value) == PaymentType.CREDIT.value:
                    credit_service.apply_order_to_customer(
                        customer_id=raw["customer_id"],
                        balance_delta=-float(raw["total_price"]),
                    )

            raw["status"] = new_status.value
            raw["updated_at"] = _utc_now().isoformat()
            orders[idx] = raw
            _save_orders(orders)
            return Order(**raw)

    raise KeyError(f"Order '{order_id}' not found")


def edit_order(order_id: str, payload: OrderUpdateRequest) -> Order:
    """Update item quantities or remove items from an order if not yet packed."""
    orders = _load_orders()
    target = order_id.strip().lower()
    order_idx: Optional[int] = None
    raw: Optional[Dict[str, Any]] = None

    for idx, entry in enumerate(orders):
        if entry["order_id"].strip().lower() == target:
            order_idx = idx
            raw = entry
            break

    if raw is None or order_idx is None:
        raise KeyError(f"Order '{order_id}' not found")

    current_status = OrderStatus(raw["status"])
    if current_status in {OrderStatus.PACKED, OrderStatus.DELIVERED, OrderStatus.CANCELLED}:
        raise OrderEditBlockedError(
            order_id=raw["order_id"],
            status=current_status.value,
            message="Manual approval required",
        )

    existing_by_name: Dict[str, Dict[str, Any]] = {
        it["name"].strip().lower(): dict(it) for it in raw["items"]
    }
    old_qty_by_sku: Dict[str, float] = {
        it["sku"]: float(it["quantity"]) for it in raw["items"]
    }
    changes: List[str] = []

    for edit in payload.items:
        key = edit.name.strip().lower()
        # Allow partial match on item name if unambiguous (e.g. "rice" -> "Super Kernel Rice")
        if key not in existing_by_name:
            partial = [k for k in existing_by_name if key in k]
            if len(partial) == 1:
                key = partial[0]
            else:
                raise ValueError(f"Item '{edit.name}' is not in order '{raw['order_id']}'")

        orig_item = existing_by_name[key]
        if edit.remove or edit.quantity == 0:
            existing_by_name.pop(key)
            changes.append(f"Removed {orig_item['name']} ({orig_item['quantity']:g} {orig_item['unit']})")
        elif edit.quantity is not None and float(edit.quantity) != float(orig_item["quantity"]):
            changes.append(
                f"Updated {orig_item['name']}: {orig_item['quantity']:g} -> {float(edit.quantity):g} {orig_item['unit']}"
            )
            existing_by_name[key]["quantity"] = edit.quantity

    if payload.delivery_date and payload.delivery_date != raw.get("delivery_date"):
        changes.append(f"Delivery date updated to {payload.delivery_date}")
        raw["delivery_date"] = payload.delivery_date

    if payload.notes is not None and payload.notes != raw.get("notes"):
        changes.append("Order notes updated")
        raw["notes"] = payload.notes

    if not existing_by_name:
        raise ValueError("Cannot remove all items from an order; cancel the order instead")

    # Re-price remaining items
    new_priced_items: List[PricedOrderItem] = []
    for item_dict in existing_by_name.values():
        product = inventory_service.find_product(item_dict["sku"])
        if product is None:
            raise KeyError(f"Product '{item_dict['name']}' not found in catalog")
        new_priced_items.append(pricing_service.calculate_item_price(product, float(item_dict["quantity"])))

    new_subtotal, new_discount, new_total = pricing_service.calculate_order_totals(new_priced_items)

    # If the order was already confirmed, validate & apply stock and credit deltas
    if current_status == OrderStatus.CONFIRMED:
        new_qty_by_sku = {it.sku: float(it.quantity) for it in new_priced_items}
        all_skus = set(old_qty_by_sku.keys()) | set(new_qty_by_sku.keys())

        # Check stock availability for any increased quantities before mutating
        unavailable: List[Dict[str, Any]] = []
        for sku in all_skus:
            delta_qty = new_qty_by_sku.get(sku, 0.0) - old_qty_by_sku.get(sku, 0.0)
            if delta_qty > 0:
                product = inventory_service.find_product(sku)
                if product is None or float(product["available_stock"]) < delta_qty:
                    avail = float(product["available_stock"]) if product else 0.0
                    alts = (
                        [a["name"] for a in inventory_service.get_available_alternatives(product, delta_qty)]
                        if product
                        else []
                    )
                    unavailable.append(
                        {
                            "name": product["name"] if product else sku,
                            "sku": sku,
                            "requested_additional_quantity": delta_qty,
                            "available_stock": avail,
                            "reason": "Insufficient stock for increased quantity",
                            "suggested_alternatives": alts,
                        }
                    )
        if unavailable:
            raise OrderUnavailableError("Insufficient stock to increase order quantity", unavailable)

        # Check credit limit if total increased on a credit order
        old_total = float(raw["total_price"])
        delta_amount = round(new_total - old_total, 2)
        payment_type = PaymentType(raw.get("payment_type", PaymentType.CREDIT.value))
        if payment_type == PaymentType.CREDIT and delta_amount > 0:
            customer = credit_service.get_customer_raw(raw["customer_id"])
            if customer is None:
                raise KeyError(f"Customer '{raw['customer_id']}' not found")
            credit_check = credit_service.check_credit_limit(customer, delta_amount)
            if not credit_check.approved:
                raise OrderEditBlockedError(
                    order_id=raw["order_id"],
                    status=current_status.value,
                    message="Owner approval required",
                )

        # Apply stock deltas (negative delta reduces stock, positive restores)
        for sku in all_skus:
            qty_diff = old_qty_by_sku.get(sku, 0.0) - new_qty_by_sku.get(sku, 0.0)
            if qty_diff != 0:
                inventory_service.adjust_stock_delta(sku, qty_diff)

        if payment_type == PaymentType.CREDIT and delta_amount != 0:
            credit_service.apply_order_to_customer(
                customer_id=raw["customer_id"],
                balance_delta=delta_amount,
            )

    raw["items"] = [it.model_dump(mode="json") for it in new_priced_items]
    raw["subtotal"] = new_subtotal
    raw["total_discount"] = new_discount
    raw["total_price"] = new_total
    if changes:
        raw["invoice_version"] = int(raw.get("invoice_version", 1)) + 1
        raw.setdefault("change_log", []).extend(changes)
    raw["updated_at"] = _utc_now().isoformat()

    orders[order_idx] = raw
    _save_orders(orders)
    return Order(**raw)


def correct_order_item(order_id: str, payload: OrderCorrectionRequest) -> Order:
    """Owner correction of a mismatched product in an order; teaches future matching."""
    orders = _load_orders()
    target = order_id.strip().lower()
    for idx, raw in enumerate(orders):
        if raw["order_id"].strip().lower() == target:
            corrected_prod = inventory_service.find_product(payload.corrected_product_name)
            if corrected_prod is None:
                raise KeyError(f"Product '{payload.corrected_product_name}' not found")

            old_lower = payload.old_item_name.strip().lower()
            replaced = False
            new_items: List[PricedOrderItem] = []
            for it in raw["items"]:
                if it["name"].strip().lower() == old_lower:
                    new_items.append(
                        pricing_service.calculate_item_price(corrected_prod, float(it["quantity"]))
                    )
                    replaced = True
                else:
                    new_items.append(PricedOrderItem(**it))

            if not replaced:
                raise ValueError(f"Item '{payload.old_item_name}' not found in order '{raw['order_id']}'")

            subtotal, total_discount, total_price = pricing_service.calculate_order_totals(new_items)
            raw["items"] = [it.model_dump(mode="json") for it in new_items]
            raw["subtotal"] = subtotal
            raw["total_discount"] = total_discount
            raw["total_price"] = total_price
            raw["invoice_version"] = int(raw.get("invoice_version", 1)) + 1
            raw.setdefault("change_log", []).append(
                f"Owner corrected: {payload.old_item_name} -> {corrected_prod['name']}"
            )
            raw["updated_at"] = _utc_now().isoformat()
            orders[idx] = raw
            _save_orders(orders)

            spoken = payload.spoken_term or payload.old_item_name
            record_owner_correction(spoken, corrected_prod["name"])
            return Order(**raw)

    raise KeyError(f"Order '{order_id}' not found")
