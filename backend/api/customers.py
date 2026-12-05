"""Customer and credit (khaata) API endpoints."""

from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException, status

from models.customer import CreditPaymentRequest, Customer, CustomerCreate, CustomerUpdate
from services import credit_service

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.get("", response_model=List[Customer], summary="List all customers")
def get_customers() -> List[Customer]:
    """Return all registered customers and their khaata balances."""
    return credit_service.list_customers()


@router.get("/{customer_id}", response_model=Customer, summary="Get customer details")
def get_customer(customer_id: str) -> Customer:
    """Return customer profile, order history, favourites, credit limit, and balance."""
    customer = credit_service.get_customer(customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer '{customer_id}' not found",
        )
    return customer


@router.post("", response_model=Customer, status_code=status.HTTP_201_CREATED, summary="Create a customer")
def create_customer(payload: CustomerCreate) -> Customer:
    """Register a new customer."""
    try:
        return credit_service.create_customer(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.post("/{customer_id}/payments", summary="Record customer credit payment")
def record_customer_payment(customer_id: str, payload: CreditPaymentRequest) -> Dict[str, Any]:
    """Reduce a customer's pending credit balance after receiving a payment."""
    try:
        return credit_service.record_payment(customer_id, payload.amount, method=payload.method)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put("/{customer_id}", response_model=Customer, summary="Edit customer details")
def update_customer(customer_id: str, payload: CustomerUpdate) -> Customer:
    """Update customer contact, category, or credit limit."""
    try:
        return credit_service.update_customer(customer_id, payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a customer")
def delete_customer(customer_id: str) -> None:
    """Delete a customer record."""
    try:
        credit_service.delete_customer(customer_id)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
