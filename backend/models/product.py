"""Pydantic models for product management and inventory."""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class BulkPricingRule(BaseModel):
    """Discounted unit price when ordering at or above min_quantity."""

    min_quantity: float = Field(..., gt=0, description="Minimum quantity to qualify for bulk price")
    bulk_price: float = Field(..., gt=0, description="Discounted price per unit")


class Product(BaseModel):
    """Product catalog item with stock and alternative suggestions."""

    sku: str = Field(..., min_length=1, description="Unique product SKU")
    name: str = Field(..., min_length=1, description="Product display name")
    category: str = Field(..., min_length=1, description="Product category")
    price: float = Field(..., gt=0, description="Standard selling price per unit")
    purchase_price: Optional[float] = Field(default=None, ge=0, description="Optional wholesale purchase cost")
    unit: str = Field(..., min_length=1, description="Unit of measurement (e.g., kg, liter, pack)")
    available_stock: float = Field(..., ge=0, description="Available stock in units")
    low_stock_threshold: float = Field(default=10.0, ge=0, description="Threshold for low-stock alerts")
    supplier: Optional[str] = Field(default=None, description="Optional supplier name")
    bulk_pricing: Optional[BulkPricingRule] = Field(
        default=None,
        description="Optional bulk discount rule",
    )
    alternative_products: List[str] = Field(
        default_factory=list,
        description="Suggested alternative product names if unavailable",
    )


class ProductCreate(BaseModel):
    """Payload to create a new product."""

    sku: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    category: str = Field(..., min_length=1)
    price: float = Field(..., gt=0)
    purchase_price: Optional[float] = Field(default=None, ge=0)
    unit: str = Field(..., min_length=1)
    available_stock: float = Field(..., ge=0)
    low_stock_threshold: float = Field(default=10.0, ge=0)
    supplier: Optional[str] = None
    bulk_pricing: Optional[BulkPricingRule] = None
    alternative_products: List[str] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    """Payload to update an existing product."""

    name: Optional[str] = Field(default=None, min_length=1)
    category: Optional[str] = Field(default=None, min_length=1)
    price: Optional[float] = Field(default=None, gt=0)
    purchase_price: Optional[float] = Field(default=None, ge=0)
    unit: Optional[str] = Field(default=None, min_length=1)
    available_stock: Optional[float] = Field(default=None, ge=0)
    low_stock_threshold: Optional[float] = Field(default=None, ge=0)
    supplier: Optional[str] = None
    bulk_pricing: Optional[BulkPricingRule] = None
    alternative_products: Optional[List[str]] = None


class StockUpdate(BaseModel):
    """Payload to restock or adjust inventory."""

    available_stock: float = Field(..., ge=0, description="New absolute stock quantity")


class LowStockProduct(BaseModel):
    """Low-stock alert entry."""

    sku: str
    name: str
    category: str
    unit: str
    available_stock: float
    low_stock_threshold: float
    alternative_products: List[str] = Field(default_factory=list)
