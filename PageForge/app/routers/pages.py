"""
GET/PATCH/DELETE /api/v1/pages/{external_id}

Landing page retrieval and management endpoints.
"""

import logging
from typing import Dict, Any, Optional
from pydantic import BaseModel
from fastapi import APIRouter, HTTPException, Depends

from app.auth import verify_api_key
from app.services.page_manager import PageManager

logger = logging.getLogger(__name__)

router = APIRouter()


class PageDataResponse(BaseModel):
    """Full landing page data response."""

    id: int
    external_id: str
    business_name: str
    slug: str
    variant_id: Optional[str]
    hero: Optional[Dict[str, Any]]
    trust_strip: Optional[Dict[str, Any]]
    services: Optional[list]
    why_choose_us: Optional[Dict[str, Any]]
    social_proof: Optional[Dict[str, Any]]
    final_cta: Optional[Dict[str, Any]]
    design: Optional[Dict[str, Any]]
    image_guidance: Optional[Dict[str, Any]]
    seo: Optional[Dict[str, Any]]
    photo_urls: Optional[Dict[str, Any]]
    status: str
    competitors_analyzed: Optional[int]
    generation_cost: Optional[float]
    generated_at: Optional[str]
    created_at: str


class UpdatePageRequest(BaseModel):
    """Request to update page status."""

    status: Optional[str] = None  # draft|ready|sent
    admin_notes: Optional[str] = None


class PagesSummaryResponse(BaseModel):
    """Summary statistics."""

    total_pages: int
    draft_count: int
    ready_count: int
    sent_count: int




@router.patch(
    "/pages/{external_id}",
    response_model=PageDataResponse,
    summary="Update Landing Page",
)
async def update_landing_page(
    external_id: str,
    request: UpdatePageRequest,
    api_key: str = Depends(verify_api_key),
) -> PageDataResponse:
    """
    Update a landing page status (draft → ready → sent) and admin notes.

    Typical workflow:
    1. Page generated as 'draft'
    2. Admin reviews and updates to 'ready'
    3. System sends to customer, updates to 'sent'
    """
    logger.info(f"Updating page: {external_id}, status={request.status}")

    page = PageManager.get_page_by_external_id(external_id)
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")

    # Update status
    if request.status:
        PageManager.update_page_status(
            external_id,
            request.status,
            admin_notes=request.admin_notes,
        )

    # Re-fetch updated page
    page = PageManager.get_page_by_external_id(external_id)
    page_dict = PageManager.to_dict(page)
    return PageDataResponse(**page_dict)


@router.delete(
    "/pages/{external_id}",
    status_code=204,
    summary="Delete Landing Page",
)
async def delete_landing_page(
    external_id: str,
    api_key: str = Depends(verify_api_key),
) -> None:
    """Delete a landing page and all associated data."""
    logger.info(f"Deleting page: {external_id}")

    page = PageManager.get_page_by_external_id(external_id)
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")

    if not PageManager.delete_page(external_id):
        raise HTTPException(status_code=500, detail="Failed to delete page")


@router.get(
    "/pages/summary",
    response_model=PagesSummaryResponse,
    summary="Get Pages Summary",
)
async def get_pages_summary(
    api_key: str = Depends(verify_api_key),
) -> PagesSummaryResponse:
    """Get overall statistics about generated landing pages."""
    logger.debug("Fetching pages summary")

    total = PageManager.count_pages()
    draft = PageManager.count_pages_by_status("draft")
    ready = PageManager.count_pages_by_status("ready")
    sent = PageManager.count_pages_by_status("sent")

    return PagesSummaryResponse(
        total_pages=total,
        draft_count=draft,
        ready_count=ready,
        sent_count=sent,
    )


@router.get(
    "/pages",
    response_model=list[PageDataResponse],
    summary="List Landing Pages",
)
async def list_landing_pages(
    status: Optional[str] = None,
    limit: int = 20,
    api_key: str = Depends(verify_api_key),
) -> list[PageDataResponse]:
    """
    List landing pages, optionally filtered by status.

    status: draft|ready|sent (or None for all)
    """
    logger.info(f"Listing pages: status={status}, limit={limit}")

    if status:
        pages_dicts = PageManager.get_pages_by_status(status, limit=limit)
    else:
        pages_dicts = PageManager.get_recent_pages(limit=limit)

    return [PageDataResponse(**p) for p in pages_dicts]


@router.get(
    "/pages/{external_id}",
    response_model=PageDataResponse,
    summary="Get Landing Page",
)
async def get_landing_page(
    external_id: str,
    api_key: str = Depends(verify_api_key),
) -> PageDataResponse:
    """
    Fetch a landing page by external_id (SBSS record_number).

    Returns full content structure with all sections, design colors, and photo URLs.
    """
    logger.info(f"Fetching page: {external_id}")

    page = PageManager.get_page_by_external_id(external_id)
    if not page:
        logger.warning(f"Page not found: {external_id}")
        raise HTTPException(status_code=404, detail="Page not found")

    page_dict = PageManager.to_dict(page)
    return PageDataResponse(**page_dict)
