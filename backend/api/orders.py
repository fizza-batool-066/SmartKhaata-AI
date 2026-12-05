"""Order management, editing, approval, and invoice API endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query, status
from fastapi.responses import JSONResponse

from models.order import (
    InvoiceData,
    Order,
    OrderCorrectionRequest,
    OrderCreateRequest,
    OrderCreateResponse,
    OrderStatus,
    OrderStatusUpdateRequest,
    OrderUpdateRequest,
)
from services import credit_service, invoice_service, order_service
from services.order_service import OrderEditBlockedError, OrderUnavailableError

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.get("", response_model=List[Order], summary="List orders")
def list_orders(
    customer_id: Optional[str] = Query(default=None, description="Filter by customer ID"),
    order_status: Optional[OrderStatus] = Query(default=None, alias="status", description="Filter by status"),
) -> List[Order]:
    """Return all orders with optional customer and status filters."""
    return order_service.list_orders(customer_id=customer_id, status=order_status)


@router.post(
    "",
    response_model=OrderCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new order",
)
def create_order(payload: OrderCreateRequest) -> JSONResponse:
    """Create an order with inventory, bulk pricing, credit limit, and risk checks."""
    try:
        order, credit_check = order_service.create_order(payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except OrderUnavailableError as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "status": "unavailable",
                "message": exc.message,
                "unavailable_items": exc.unavailable_items,
            },
        )

    response_model = OrderCreateResponse(
        order_id=order.order_id,
        customer_id=order.customer_id,
        items=order.items,
        subtotal=order.subtotal,
        total_discount=order.total_discount,
        total_price=order.total_price,
        order_status=order.status,
        risk=order.risk,
        message=order.approval_message or "Order confirmed",
        risk_reasons=order.risk_reasons,
        credit_check=credit_check,
    )

    http_status = (
        status.HTTP_202_ACCEPTED
        if order.status == OrderStatus.PENDING_APPROVAL
        else status.HTTP_201_CREATED
    )
    return JSONResponse(status_code=http_status, content=response_model.model_dump(mode="json"))


@router.get("/{order_id}", response_model=Order, summary="Get order by ID")
def get_order(order_id: str) -> Order:
    """Fetch a single order by its ID."""
    order = order_service.get_order(order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Order '{order_id}' not found")
    return order


@router.patch("/{order_id}", response_model=Order, summary="Edit an existing order")
def edit_order(order_id: str, payload: OrderUpdateRequest) -> JSONResponse | Order:
    """Remove items or update quantities on an order unless already packed."""
    try:
        return order_service.edit_order(order_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except OrderUnavailableError as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "updated": False,
                "message": exc.message,
                "unavailable_items": exc.unavailable_items,
            },
        )
    except OrderEditBlockedError as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "updated": False,
                "manual_approval_required": True,
                "order_id": exc.order_id,
                "order_status": exc.status,
                "message": exc.message,
            },
        )


@router.patch("/{order_id}/status", response_model=Order, summary="Update order status")
def update_order_status(order_id: str, payload: OrderStatusUpdateRequest) -> Order:
    """Update order status (e.g., mark confirmed order as packed or delivered)."""
    try:
        return order_service.update_order_status(order_id, payload.status)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{order_id}/approve", response_model=Order, summary="Approve a flagged order")
def approve_order(order_id: str) -> Order | JSONResponse:
    """Owner approval endpoint for orders flagged by credit or risk rules."""
    try:
        return order_service.approve_order(order_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except OrderUnavailableError as exc:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "approved": False,
                "message": exc.message,
                "unavailable_items": exc.unavailable_items,
            },
        )


@router.post("/{order_id}/reject", response_model=Order, summary="Reject a flagged order")
def reject_order(order_id: str) -> Order:
    """Owner rejection endpoint for orders awaiting approval."""
    try:
        return order_service.reject_order(order_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{order_id}/request-changes", response_model=Order, summary="Request changes on flagged order")
def request_changes(order_id: str) -> Order:
    """Flag a pending_approval order as needing customer adjustments."""
    try:
        return order_service.request_order_changes(order_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete an order")
def delete_order(order_id: str) -> None:
    """Delete an order and restore stock/credit if applicable."""
    try:
        order_service.delete_order(order_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{order_id}/correct", response_model=Order, summary="Owner correction of mismatched item")
def correct_order(order_id: str, payload: OrderCorrectionRequest) -> Order:
    """Owner corrects an item match and teaches future semantic matching."""
    try:
        return order_service.correct_order_item(order_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{order_id}/whatsapp", summary="Generate WhatsApp confirmation message")
def get_order_whatsapp(order_id: str) -> dict[str, str]:
    """Return formatted WhatsApp confirmation text for an order."""
    order = order_service.get_order_raw(order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Order '{order_id}' not found")
    customer = credit_service.get_customer_raw(order["customer_id"])
    if customer is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return invoice_service.generate_whatsapp_confirmation(order, customer)


@router.get("/{order_id}/invoice", response_model=InvoiceData, summary="Generate invoice data")
def get_order_invoice(order_id: str) -> InvoiceData:
    """Return structured invoice JSON ready for frontend PDF conversion."""
    order = order_service.get_order_raw(order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Order '{order_id}' not found")
    customer = credit_service.get_customer_raw(order["customer_id"])
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer '{order['customer_id']}' not found",
        )
    return invoice_service.generate_invoice(order, customer)
