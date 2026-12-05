"""Deterministic pricing and bulk discount calculation service."""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from models.order import PricedOrderItem


def calculate_item_price(product: Dict[str, Any], quantity: float) -> PricedOrderItem:
    """Calculate item pricing including bulk discount rules if eligible."""
    regular_price = float(product["price"])
    applied_price = regular_price
    bulk_applied = False

    bulk_rule = product.get("bulk_pricing")
    if bulk_rule and quantity >= float(bulk_rule["min_quantity"]):
        applied_price = float(bulk_rule["bulk_price"])
        bulk_applied = True

    line_total = round(applied_price * quantity, 2)
    regular_total = round(regular_price * quantity, 2)
    line_discount = round(max(0.0, regular_total - line_total), 2)

    return PricedOrderItem(
        sku=product["sku"],
        name=product["name"],
        quantity=quantity,
        unit=product["unit"],
        regular_unit_price=regular_price,
        applied_unit_price=applied_price,
        bulk_discount_applied=bulk_applied,
        line_discount=line_discount,
        line_total=line_total,
    )


def calculate_order_totals(priced_items: List[PricedOrderItem]) -> Tuple[float, float, float]:
    """Return (subtotal, total_discount, total_price) for a list of priced items."""
    subtotal = round(sum(item.regular_unit_price * item.quantity for item in priced_items), 2)
    total_discount = round(sum(item.line_discount for item in priced_items), 2)
    total_price = round(sum(item.line_total for item in priced_items), 2)
    return subtotal, total_discount, total_price
