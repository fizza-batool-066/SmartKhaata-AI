"""Invoice, WhatsApp confirmation, and CSV ledger export service."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List

from models.order import InvoiceData, InvoiceItem, OrderStatus, PaymentType


def generate_invoice(order: Dict[str, Any], customer: Dict[str, Any]) -> InvoiceData:
    """Build structured invoice payload for frontend PDF/print conversion (English & Urdu)."""
    created_raw = order.get("created_at") or datetime.now(timezone.utc).isoformat()
    try:
        parsed_dt = datetime.fromisoformat(created_raw)
    except ValueError:
        parsed_dt = datetime.now(timezone.utc)

    formatted_date = parsed_dt.strftime("%Y-%m-%d %H:%M")

    invoice_items = [
        InvoiceItem(
            name=item["name"],
            sku=item["sku"],
            quantity=item["quantity"],
            unit=item["unit"],
            unit_price=item["applied_unit_price"],
            regular_unit_price=item["regular_unit_price"],
            discount_saved=item.get("line_discount", 0.0),
            line_total=item["line_total"],
        )
        for item in order["items"]
    ]

    current_balance = float(customer["current_balance"])
    total_amount = float(order["total_price"])
    status = OrderStatus(order["status"])
    payment_type = PaymentType(order.get("payment_type", PaymentType.CREDIT.value))

    if (
        payment_type == PaymentType.CREDIT
        and status in {OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.DELIVERED}
    ):
        previous_balance = round(max(0.0, current_balance - total_amount), 2)
    else:
        previous_balance = current_balance

    version = int(order.get("invoice_version", 1))
    return InvoiceData(
        invoice_number=f"INV-{order['order_id']}-v{version}",
        order_id=order["order_id"],
        customer_id=customer["customer_id"],
        customer_name=customer["name"],
        customer_phone=customer["phone"],
        date=formatted_date,
        iso_timestamp=created_raw,
        order_status=status,
        payment_type=payment_type,
        items=invoice_items,
        subtotal=float(order["subtotal"]),
        total_discount=float(order["total_discount"]),
        total_amount=total_amount,
        previous_balance=previous_balance,
        current_balance=current_balance,
        invoice_version=version,
        change_log=list(order.get("change_log", [])),
        delivery_date=order.get("delivery_date"),
    )


def generate_whatsapp_confirmation(order: Dict[str, Any], customer: Dict[str, Any]) -> Dict[str, str]:
    """Build a ready-to-send WhatsApp order confirmation text."""
    version = int(order.get("invoice_version", 1))
    delivery = order.get("delivery_date") or "Same Day Dispatch"
    lines = [
        f"*SmartKhata-AI — Order Confirmation*",
        f"Assalamualaikum {customer['name']},",
        f"Order ID: *{order['order_id']}* (Invoice v{version})",
        f"Status: *{order['status'].replace('_', ' ').title()}*",
        "",
        "*Items:*",
    ]
    for idx, it in enumerate(order["items"], start=1):
        lines.append(
            f"{idx}. {it['name']} — {it['quantity']:g} {it['unit']} × Rs {it['applied_unit_price']:g} = Rs {it['line_total']:g}"
        )

    lines.extend(
        [
            "",
            f"Subtotal: Rs {float(order['subtotal']):g}",
            f"Discount: Rs {float(order['total_discount']):g}",
            f"*Total Payable: Rs {float(order['total_price']):g}*",
            f"Payment: {order.get('payment_type', 'credit').upper()}",
            f"Delivery: {delivery}",
            f"Address: {customer.get('address', 'Registered Address')}",
            "",
            "Shukriya! — SmartKhata Kiryana Store",
        ]
    )
    return {
        "order_id": order["order_id"],
        "customer_phone": customer["phone"],
        "whatsapp_message": "\n".join(lines),
    }


def export_sales_csv(orders: List[Dict[str, Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["Order ID", "Date", "Customer ID", "Customer Name", "Items Count", "Subtotal", "Discount", "Total", "Payment", "Status", "Invoice Version"]
    )
    for o in orders:
        writer.writerow(
            [
                o["order_id"],
                o.get("created_at", "")[:10],
                o["customer_id"],
                o["customer_name"],
                len(o.get("items", [])),
                o["subtotal"],
                o["total_discount"],
                o["total_price"],
                o.get("payment_type", "credit"),
                o["status"],
                o.get("invoice_version", 1),
            ]
        )
    return buf.getvalue()


def export_credit_ledger_csv(customers: List[Dict[str, Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Customer ID", "Name", "Shop Name", "Phone", "Category", "Credit Limit", "Current Balance", "Utilization %"])
    for c in customers:
        limit = float(c.get("credit_limit", 0))
        bal = float(c.get("current_balance", 0))
        util = round((bal / limit) * 100, 1) if limit > 0 else 0.0
        writer.writerow(
            [
                c["customer_id"],
                c["name"],
                c.get("shop_name") or "",
                c["phone"],
                c.get("category", "Regular Khaata"),
                limit,
                bal,
                util,
            ]
        )
    return buf.getvalue()


def export_stock_csv(products: List[Dict[str, Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["SKU", "Product Name", "Category", "Unit", "Purchase Price", "Selling Price", "Available Stock", "Low Stock Threshold", "Status"])
    for p in products:
        stock = float(p.get("available_stock", 0))
        thresh = float(p.get("low_stock_threshold", 10))
        status = "Out of Stock" if stock <= 0 else ("Low Stock" if stock <= thresh else "In Stock")
        writer.writerow(
            [
                p["sku"],
                p["name"],
                p["category"],
                p["unit"],
                p.get("purchase_price") or round(float(p["price"]) * 0.85, 2),
                p["price"],
                stock,
                thresh,
                status,
            ]
        )
    return buf.getvalue()
