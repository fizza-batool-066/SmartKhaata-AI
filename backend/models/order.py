"""Pydantic models for orders, order editing, risk checks, and invoices."""

from __future__ import annotations

from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class OrderStatus(str, Enum):
    """Lifecycle states for a Kiryana store order."""

    NEW = "new"
    NEEDS_CLARIFICATION = "needs_clarification"
    PENDING_APPROVAL = "pending_approval"
    CONFIRMED = "confirmed"
    PACKED = "packed"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class PaymentType(str, Enum):
    """Payment method for an order."""

    CREDIT = "credit"
    CASH = "cash"


class OrderItemInput(BaseModel):
    """Single item requested in an order (as extracted by AI or submitted by client)."""

    name: str = Field(..., min_length=1, description="Product name (e.g., Rice)")
    quantity: float = Field(..., gt=0, description="Requested quantity")
    unit: Optional[str] = Field(default=None, description="Unit (e.g., kg, liter, pack)")


class OrderCreateRequest(BaseModel):
    """Request body for POST /orders."""

    customer_id: str = Field(..., min_length=1, description="Customer ID (e.g., C001)")
    items: List[OrderItemInput] = Field(..., min_length=1, description="List of requested items")
    payment_type: PaymentType = Field(
        default=PaymentType.CREDIT,
        description="Whether order goes on customer's credit (khaata) or cash",
    )
    discount: float = Field(default=0.0, ge=0, description="Optional manual order discount")
    notes: Optional[str] = Field(default=None, description="Optional delivery or shop notes")
    delivery_date: Optional[str] = Field(default=None, description="Requested delivery date (YYYY-MM-DD)")
    source: str = Field(default="Manual", description="Order origin: Manual, AI Text, AI Voice, AI Image")


class PricedOrderItem(BaseModel):
    """Resolved and priced item inside an order."""

    sku: str
    name: str
    quantity: float
    unit: str
    regular_unit_price: float
    applied_unit_price: float
    bulk_discount_applied: bool = False
    line_discount: float = 0.0
    line_total: float


class RiskCheckResult(BaseModel):
    """Result of rule-based risk checks."""

    risk: bool = False
    message: str = "OK"
    reasons: List[str] = Field(default_factory=list)


class CreditCheckResult(BaseModel):
    """Result of customer credit limit verification."""

    approved: bool = True
    credit_limit: float
    current_balance: float
    new_order_amount: float
    projected_balance: float
    exceeded_by: float = 0.0
    message: str = "Credit within limit"


class Order(BaseModel):
    """Stored order record."""

    order_id: str
    customer_id: str
    customer_name: str
    items: List[PricedOrderItem]
    subtotal: float
    total_discount: float
    total_price: float
    payment_type: PaymentType = PaymentType.CREDIT
    status: OrderStatus = OrderStatus.CONFIRMED
    risk: bool = False
    risk_reasons: List[str] = Field(default_factory=list)
    credit_approval_required: bool = False
    approval_message: Optional[str] = None
    notes: Optional[str] = None
    delivery_date: Optional[str] = None
    invoice_version: int = 1
    change_log: List[str] = Field(default_factory=list)
    source: str = "Manual"
    created_at: str
    updated_at: str


class OrderCreateResponse(BaseModel):
    """Response returned from POST /orders."""

    order_id: str
    customer_id: str
    items: List[PricedOrderItem]
    subtotal: float
    total_discount: float
    total_price: float
    order_status: OrderStatus
    risk: bool = False
    message: str
    risk_reasons: List[str] = Field(default_factory=list)
    credit_check: Optional[CreditCheckResult] = None


class OrderItemEdit(BaseModel):
    """Single item modification in PATCH /orders/{order_id}."""

    name: str = Field(..., min_length=1, description="Product name in the order")
    quantity: Optional[float] = Field(
        default=None,
        ge=0,
        description="New quantity; set to 0 or remove=True to remove item",
    )
    remove: bool = Field(default=False, description="Set true to remove this item from the order")


class OrderUpdateRequest(BaseModel):
    """Request body for editing an existing order."""

    items: List[OrderItemEdit] = Field(default_factory=list)
    delivery_date: Optional[str] = None
    notes: Optional[str] = None


class OrderCorrectionRequest(BaseModel):
    """Owner correction of a mismatched product in an order (teaches matcher)."""

    old_item_name: str = Field(..., min_length=1)
    corrected_product_name: str = Field(..., min_length=1)
    spoken_term: Optional[str] = None


class OrderStatusUpdateRequest(BaseModel):
    """Request body for changing order status (e.g., marking packed/delivered)."""

    status: OrderStatus


class InvoiceItem(BaseModel):
    """Line item in a generated invoice."""

    name: str
    sku: str
    quantity: float
    unit: str
    unit_price: float
    regular_unit_price: float
    discount_saved: float
    line_total: float


class InvoiceData(BaseModel):
    """Structured invoice payload ready for frontend PDF conversion."""

    invoice_number: str
    order_id: str
    customer_id: str
    customer_name: str
    customer_phone: str
    store_name: str = "SmartKhaata Kiryana Store"
    date: str
    iso_timestamp: str
    order_status: OrderStatus
    payment_type: PaymentType
    items: List[InvoiceItem]
    subtotal: float
    total_discount: float
    total_amount: float
    previous_balance: float
    current_balance: float
    invoice_version: int = 1
    change_log: List[str] = Field(default_factory=list)
    delivery_date: Optional[str] = None
    currency: str = "PKR"
