"""Shop owner dashboard, complaints, and CSV ledger export API endpoints."""

from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, Query
from fastapi.responses import Response

from models.order import Order, OrderStatus
from models.product import LowStockProduct
from services import credit_service, inventory_service, invoice_service, order_service
from utils.json_store import read_json

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", summary="Get store overview metrics")
def get_dashboard_summary() -> Dict[str, Any]:
    """Return high-level store metrics for inventory, customers, credit, and orders."""
    products = inventory_service.list_products()
    low_stock = inventory_service.get_low_stock_products()
    customers = credit_service.list_customers()
    orders = order_service.list_orders()

    pending_approvals = [o for o in orders if o.status == OrderStatus.PENDING_APPROVAL]
    active_revenue = round(
        sum(
            o.total_price
            for o in orders
            if o.status in {OrderStatus.CONFIRMED, OrderStatus.PACKED, OrderStatus.DELIVERED}
        ),
        2,
    )
    total_pending_credit = round(sum(c.current_balance for c in customers), 2)

    return {
        "total_products": len(products),
        "out_of_stock_count": sum(1 for p in products if p.available_stock <= 0),
        "low_stock_count": len(low_stock),
        "total_customers": len(customers),
        "total_pending_credit": total_pending_credit,
        "total_orders": len(orders),
        "pending_approval_count": len(pending_approvals),
        "confirmed_revenue": active_revenue,
        "currency": "PKR",
    }


@router.get("/low-stock", response_model=List[LowStockProduct], summary="Get low-stock alerts")
def get_low_stock() -> List[LowStockProduct]:
    """Return products running low or out of stock."""
    return inventory_service.get_low_stock_products()


@router.get("/pending-approvals", response_model=List[Order], summary="Get orders awaiting approval")
def get_pending_approvals() -> List[Order]:
    """Return orders flagged by credit or risk rules requiring owner approval."""
    return order_service.list_orders(status=OrderStatus.PENDING_APPROVAL)


@router.get("/credit-alerts", summary="Get customer credit limit alerts")
def get_credit_alerts() -> List[Dict[str, Any]]:
    """Return customers using >= 80% of their credit limit or exceeding it."""
    return credit_service.get_credit_alerts()


@router.get("/complaints", summary="List customer complaints routed to owner")
def get_complaints() -> List[Dict[str, Any]]:
    """Return customer complaints logged by AI risk detection."""
    return read_json("complaints.json", default=[])


@router.get("/export", summary="Export CSV ledger reports (sales, credit, stock)")
def export_report_csv(
    kind: str = Query(default="sales", description="sales | credit | stock"),
) -> Response:
    """Download daily sales report, customer credit ledger, or stock report as CSV."""
    kind_lower = kind.strip().lower()
    if kind_lower == "credit":
        csv_text = invoice_service.export_credit_ledger_csv(read_json("customers.json", default=[]))
        filename = "smartkhaata_credit_ledger.csv"
    elif kind_lower == "stock":
        csv_text = invoice_service.export_stock_csv(read_json("products.json", default=[]))
        filename = "smartkhaata_stock_report.csv"
    else:
        csv_text = invoice_service.export_sales_csv(read_json("orders.json", default=[]))
        filename = "smartkhaata_sales_report.csv"

    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
