"""Pydantic models for customer and khaata (credit) management."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class Customer(BaseModel):
    """Customer profile including credit limit and order history."""

    customer_id: str = Field(..., min_length=1, description="Unique customer ID (e.g., C001)")
    name: str = Field(..., min_length=1, description="Customer full name")
    shop_name: Optional[str] = Field(default=None, description="Optional shop/business name")
    category: str = Field(default="Regular Khaata", description="Wholesale | Regular Khaata | Retail | Walk-in")
    phone: str = Field(..., min_length=5, description="Customer contact phone number")
    address: str = Field(default="Local Market", description="Customer address")
    previous_orders: List[str] = Field(
        default_factory=list,
        description="List of previous order IDs",
    )
    favourite_products: List[str] = Field(
        default_factory=list,
        description="Customer's frequently ordered or favourite products",
    )
    credit_limit: float = Field(..., ge=0, description="Maximum allowed credit balance")
    current_balance: float = Field(default=0.0, ge=0, description="Current pending credit amount")
    payment_history: List[Dict[str, Any]] = Field(default_factory=list, description="Recorded credit payments")


class CustomerCreate(BaseModel):
    """Payload to register a new customer."""

    customer_id: Optional[str] = Field(default=None, description="Optional custom ID; auto-generated if omitted")
    name: str = Field(..., min_length=1)
    shop_name: Optional[str] = None
    category: str = Field(default="Regular Khaata")
    phone: str = Field(..., min_length=5)
    address: str = Field(default="Local Market")
    favourite_products: List[str] = Field(default_factory=list)
    credit_limit: float = Field(default=5000.0, ge=0)
    current_balance: float = Field(default=0.0, ge=0)


class CustomerUpdate(BaseModel):
    """Payload to update a customer profile."""

    name: Optional[str] = Field(default=None, min_length=1)
    shop_name: Optional[str] = None
    category: Optional[str] = None
    phone: Optional[str] = Field(default=None, min_length=5)
    address: Optional[str] = None
    favourite_products: Optional[List[str]] = None
    credit_limit: Optional[float] = Field(default=None, ge=0)
    current_balance: Optional[float] = Field(default=None, ge=0)


class CreditPaymentRequest(BaseModel):
    """Payload to record a payment against a customer's credit balance."""

    amount: float = Field(..., gt=0, description="Amount paid by the customer")
    method: str = Field(default="Cash", description="Payment method")
