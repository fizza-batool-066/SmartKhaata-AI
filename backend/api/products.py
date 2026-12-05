"""Product and inventory API endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, HTTPException, Query, status

from models.product import LowStockProduct, Product, ProductCreate, ProductUpdate, StockUpdate
from services import inventory_service

router = APIRouter(prefix="/products", tags=["Products"])


@router.get("", response_model=List[Product], summary="List all products")
def get_products(
    only_available: bool = Query(
        default=False,
        description="If true, return only products with available_stock > 0",
    ),
    category: Optional[str] = Query(default=None, description="Filter by category"),
    search: Optional[str] = Query(default=None, description="Search by product name"),
) -> List[Product]:
    """Return products from the catalog with live inventory stock."""
    return inventory_service.list_products(
        only_available=only_available,
        category=category,
        search=search,
    )


@router.get("/low-stock", response_model=List[LowStockProduct], summary="List low-stock products")
def get_low_stock_products() -> List[LowStockProduct]:
    """Return products whose stock is at or below their low-stock threshold."""
    return inventory_service.get_low_stock_products()


@router.get("/{identifier}", response_model=Product, summary="Get product by SKU or name")
def get_product(identifier: str) -> Product:
    """Return a single product by SKU or exact name."""
    product = inventory_service.find_product(identifier)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Product '{identifier}' not found")
    return Product(**product)


@router.post("", response_model=Product, status_code=status.HTTP_201_CREATED, summary="Create a product")
def create_product(payload: ProductCreate) -> Product:
    """Add a new product to the catalog and inventory."""
    try:
        return inventory_service.create_product(payload)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.patch("/{sku}/stock", response_model=Product, summary="Update product stock")
def update_product_stock(sku: str, payload: StockUpdate) -> Product:
    """Set the absolute available stock for a product SKU."""
    try:
        return inventory_service.set_stock(sku, payload.available_stock)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put("/{sku}", response_model=Product, summary="Edit product details")
def update_product(sku: str, payload: ProductUpdate) -> Product:
    """Update product fields for an existing SKU."""
    try:
        return inventory_service.update_product(sku, payload)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/{sku}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a product")
def delete_product(sku: str) -> None:
    """Delete a product from catalog and inventory."""
    try:
        inventory_service.delete_product(sku)
    except KeyError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
