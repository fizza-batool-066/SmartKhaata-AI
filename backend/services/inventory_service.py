"""Inventory management service backed by JSON storage."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from models.order import OrderItemInput, PricedOrderItem
from models.product import LowStockProduct, Product, ProductCreate, ProductUpdate
from utils.json_store import read_json, write_json

PRODUCTS_FILE = "products.json"
INVENTORY_FILE = "inventory.json"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_products() -> List[Dict[str, Any]]:
    return read_json(PRODUCTS_FILE, default=[])


def _load_inventory() -> List[Dict[str, Any]]:
    return read_json(INVENTORY_FILE, default=[])


def _inventory_map() -> Dict[str, Dict[str, Any]]:
    return {entry["sku"]: entry for entry in _load_inventory()}


def _sync_stock_to_files(sku: str, new_stock: float) -> None:
    """Persist stock changes consistently in both inventory.json and products.json."""
    now = _utc_now_iso()
    products = _load_products()
    product_ref: Optional[Dict[str, Any]] = None
    for product in products:
        if product["sku"].lower() == sku.lower():
            product["available_stock"] = round(new_stock, 3)
            product_ref = product
            break
    write_json(PRODUCTS_FILE, products)

    inventory = _load_inventory()
    found_inv = False
    for entry in inventory:
        if entry["sku"].lower() == sku.lower():
            entry["available_stock"] = round(new_stock, 3)
            entry["updated_at"] = now
            found_inv = True
            break

    if not found_inv and product_ref is not None:
        inventory.append(
            {
                "sku": product_ref["sku"],
                "product_name": product_ref["name"],
                "unit": product_ref["unit"],
                "available_stock": round(new_stock, 3),
                "low_stock_threshold": product_ref.get("low_stock_threshold", 10.0),
                "updated_at": now,
            }
        )
    write_json(INVENTORY_FILE, inventory)


def list_products(
    only_available: bool = False,
    category: Optional[str] = None,
    search: Optional[str] = None,
) -> List[Product]:
    """Return products enriched with live stock from inventory.json."""
    products = _load_products()
    inv_by_sku = _inventory_map()

    results: List[Product] = []
    for raw in products:
        inv_entry = inv_by_sku.get(raw["sku"])
        merged = dict(raw)
        if inv_entry is not None:
            merged["available_stock"] = inv_entry["available_stock"]
            merged["low_stock_threshold"] = inv_entry.get(
                "low_stock_threshold", raw.get("low_stock_threshold", 10.0)
            )

        if only_available and merged["available_stock"] <= 0:
            continue
        if category and merged["category"].lower() != category.strip().lower():
            continue
        if search and search.strip().lower() not in merged["name"].lower():
            continue

        results.append(Product(**merged))

    return results


def find_product(identifier: str) -> Optional[Dict[str, Any]]:
    """Find a product by exact case-insensitive name or SKU, with live stock."""
    target = identifier.strip().lower()
    products = _load_products()
    inv_by_sku = _inventory_map()

    for raw in products:
        if raw["name"].strip().lower() == target or raw["sku"].strip().lower() == target:
            merged = dict(raw)
            inv_entry = inv_by_sku.get(raw["sku"])
            if inv_entry is not None:
                merged["available_stock"] = inv_entry["available_stock"]
                merged["low_stock_threshold"] = inv_entry.get(
                    "low_stock_threshold", raw.get("low_stock_threshold", 10.0)
                )
            return merged
    return None


def create_product(payload: ProductCreate) -> Product:
    """Add a new product to products.json and inventory.json."""
    products = _load_products()
    for existing in products:
        if existing["sku"].lower() == payload.sku.lower():
            raise ValueError(f"Product with SKU '{payload.sku}' already exists")
        if existing["name"].lower() == payload.name.lower():
            raise ValueError(f"Product with name '{payload.name}' already exists")

    product_dict = payload.model_dump()
    products.append(product_dict)
    write_json(PRODUCTS_FILE, products)

    inventory = _load_inventory()
    inventory.append(
        {
            "sku": payload.sku,
            "product_name": payload.name,
            "unit": payload.unit,
            "available_stock": round(payload.available_stock, 3),
            "low_stock_threshold": payload.low_stock_threshold,
            "updated_at": _utc_now_iso(),
        }
    )
    write_json(INVENTORY_FILE, inventory)
    return Product(**product_dict)


def set_stock(sku: str, new_stock: float) -> Product:
    """Update absolute available stock for a product SKU."""
    product = find_product(sku)
    if product is None:
        raise KeyError(f"Product '{sku}' not found")
    _sync_stock_to_files(product["sku"], new_stock)
    updated = find_product(product["sku"])
    assert updated is not None
    return Product(**updated)


def update_product(sku: str, payload: ProductUpdate) -> Product:
    """Update product metadata and optionally sync stock changes."""
    products = _load_products()
    target = sku.strip().lower()
    updates = payload.model_dump(exclude_unset=True)
    for idx, prod in enumerate(products):
        if prod["sku"].strip().lower() == target:
            for k, v in updates.items():
                prod[k] = v
            products[idx] = prod
            write_json(PRODUCTS_FILE, products)
            if "available_stock" in updates and updates["available_stock"] is not None:
                _sync_stock_to_files(prod["sku"], float(updates["available_stock"]))
            updated = find_product(prod["sku"])
            assert updated is not None
            return Product(**updated)
    raise KeyError(f"Product '{sku}' not found")


def delete_product(sku: str) -> None:
    """Remove a product from products.json and inventory.json."""
    products = _load_products()
    target = sku.strip().lower()
    remaining = [p for p in products if p["sku"].strip().lower() != target]
    if len(remaining) == len(products):
        raise KeyError(f"Product '{sku}' not found")
    write_json(PRODUCTS_FILE, remaining)

    inventory = _load_inventory()
    write_json(INVENTORY_FILE, [i for i in inventory if i["sku"].strip().lower() != target])


def normalize_quantity_for_product(
    quantity: float,
    requested_unit: Optional[str],
    product_unit: str,
) -> tuple[float, bool]:
    """Convert compatible local units (e.g. grams -> kg for paao = 250g). Returns (qty, unit_ok)."""
    if not requested_unit or not requested_unit.strip():
        return quantity, True
    req = requested_unit.strip().lower()
    prod = product_unit.strip().lower()
    if req == prod:
        return quantity, True
    if prod == "kg" and req in {"g", "gram", "grams"}:
        return round(quantity / 1000.0, 4), True
    if prod == "liter" and req in {"litre", "liters", "litres", "l"}:
        return quantity, True
    if prod == "liter" and req == "ml":
        return round(quantity / 1000.0, 4), True
    if prod == "dozen" and req in {"darjan", "darzan"}:
        return quantity, True
    return quantity, False


def get_available_alternatives(product: Dict[str, Any], required_qty: float = 1.0) -> List[Dict[str, Any]]:
    """Return suggested alternatives along with live availability and exact price difference."""
    orig_price = float(product["price"])
    suggestions: List[Dict[str, Any]] = []
    for alt_name in product.get("alternative_products", []):
        alt_product = find_product(alt_name)
        if alt_product is not None:
            alt_price = float(alt_product["price"])
            diff = round(orig_price - alt_price, 2)
            if diff > 0:
                price_note = f"Rs{int(diff) if diff.is_integer() else diff} cheaper"
            elif diff < 0:
                abs_diff = abs(diff)
                price_note = f"Rs{int(abs_diff) if abs_diff.is_integer() else abs_diff} more expensive"
            else:
                price_note = "Same price"
            suggestions.append(
                {
                    "name": alt_product["name"],
                    "sku": alt_product["sku"],
                    "price": alt_price,
                    "unit": alt_product["unit"],
                    "available_stock": alt_product["available_stock"],
                    "in_stock": alt_product["available_stock"] >= required_qty,
                    "price_difference": diff,
                    "price_comparison": price_note,
                }
            )
        else:
            suggestions.append(
                {
                    "name": alt_name,
                    "sku": None,
                    "price": None,
                    "unit": None,
                    "available_stock": 0,
                    "in_stock": False,
                    "price_difference": None,
                    "price_comparison": None,
                }
            )
    return suggestions


def check_availability(items: List[OrderItemInput]) -> Dict[str, Any]:
    """Verify stock for all requested items and suggest alternatives when unavailable."""
    resolved_products: List[Dict[str, Any]] = []
    unavailable_items: List[Dict[str, Any]] = []

    requested_by_sku: Dict[str, float] = {}
    for item in items:
        product = find_product(item.name)
        if product is None:
            unavailable_items.append(
                {
                    "name": item.name,
                    "requested_quantity": item.quantity,
                    "available_stock": 0,
                    "reason": f"Product '{item.name}' not found",
                    "suggested_alternatives": [],
                    "alternative_details": [],
                }
            )
            continue

        norm_qty, unit_ok = normalize_quantity_for_product(
            item.quantity, item.unit, product["unit"]
        )
        if not unit_ok:
            unavailable_items.append(
                {
                    "name": product["name"],
                    "sku": product["sku"],
                    "requested_quantity": item.quantity,
                    "requested_unit": item.unit,
                    "expected_unit": product["unit"],
                    "available_stock": product["available_stock"],
                    "reason": f"Unit conflict: '{product['name']}' is sold in '{product['unit']}', not '{item.unit}'",
                    "suggested_alternatives": [],
                    "alternative_details": [],
                }
            )
            continue

        sku = product["sku"]
        requested_by_sku[sku] = requested_by_sku.get(sku, 0.0) + norm_qty
        resolved_products.append({"item": item, "product": product, "normalized_quantity": norm_qty})

    reported_insufficient: set[str] = set()
    for entry in resolved_products:
        product = entry["product"]
        sku = product["sku"]
        total_req = requested_by_sku[sku]
        available = float(product["available_stock"])

        if (available <= 0 or available < total_req) and sku not in reported_insufficient:
            reported_insufficient.add(sku)
            alt_details = get_available_alternatives(product, required_qty=total_req)
            alt_names = [a["name"] for a in alt_details]
            in_stock_alt = next((a for a in alt_details if a.get("in_stock")), None)

            if available <= 0:
                if in_stock_alt and in_stock_alt.get("price_comparison"):
                    reason = (
                        f"{product['name']} unavailable. "
                        f"{in_stock_alt['name']} available. "
                        f"{in_stock_alt['price_comparison']}. Replace?"
                    )
                else:
                    reason = f"{product['name']} is out of stock"
            else:
                reason = (
                    f"Insufficient stock for {product['name']}: "
                    f"requested {total_req} {product['unit']}, available {available} {product['unit']}"
                )
            unavailable_items.append(
                {
                    "name": product["name"],
                    "sku": sku,
                    "requested_quantity": total_req,
                    "available_stock": available,
                    "reason": reason,
                    "suggested_alternatives": alt_names,
                    "alternative_details": alt_details,
                }
            )

    return {
        "available": len(unavailable_items) == 0,
        "resolved": resolved_products,
        "unavailable_items": unavailable_items,
    }


def reduce_stock(items: List[PricedOrderItem]) -> None:
    """Deduct ordered quantities from inventory."""
    for item in items:
        product = find_product(item.sku)
        if product is None:
            raise KeyError(f"Product '{item.sku}' not found during stock deduction")
        current = float(product["available_stock"])
        new_stock = current - float(item.quantity)
        if new_stock < 0:
            raise ValueError(f"Insufficient stock for '{item.name}'")
        _sync_stock_to_files(item.sku, new_stock)


def restore_stock(items: List[PricedOrderItem]) -> None:
    """Return quantities back to inventory (e.g., on order edit or cancellation)."""
    for item in items:
        product = find_product(item.sku)
        if product is None:
            continue
        current = float(product["available_stock"])
        _sync_stock_to_files(item.sku, current + float(item.quantity))


def adjust_stock_delta(sku: str, delta: float) -> None:
    """Adjust stock by a signed delta (negative reduces stock, positive restores)."""
    product = find_product(sku)
    if product is None:
        raise KeyError(f"Product '{sku}' not found")
    new_stock = float(product["available_stock"]) + delta
    if new_stock < 0:
        raise ValueError(f"Insufficient stock for '{product['name']}'")
    _sync_stock_to_files(sku, new_stock)


def get_low_stock_products() -> List[LowStockProduct]:
    """Return all products whose stock is at or below their low-stock threshold."""
    low_stock: List[LowStockProduct] = []
    for product in list_products():
        if product.available_stock <= product.low_stock_threshold:
            low_stock.append(
                LowStockProduct(
                    sku=product.sku,
                    name=product.name,
                    category=product.category,
                    unit=product.unit,
                    available_stock=product.available_stock,
                    low_stock_threshold=product.low_stock_threshold,
                    alternative_products=product.alternative_products,
                )
            )
    return low_stock
