"""
GET /api/v1/pages/status/{job_id}

Polling endpoint for job progress tracking.
"""

import logging
from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, HTTPException, Depends

from app.auth import verify_api_key
from app.services.job_manager import JobManager

logger = logging.getLogger(__name__)

router = APIRouter()


class JobStatusResponse(BaseModel):
    """Job status response."""

    job_id: str
    external_id: str
    status: str  # queued|running|completed|failed
    stage: Optional[str] = None  # competitor_extraction|industry_analysis|generation|done
    progress_pct: int
    error_message: Optional[str] = None
    slug: Optional[str] = None  # Populated when completed


@router.get(
    "/pages/status/{job_id}",
    response_model=JobStatusResponse,
    summary="Get Job Status",
)
async def get_job_status(
    job_id: str,
    api_key: str = Depends(verify_api_key),
) -> JobStatusResponse:
    """
    Get the status of a landing page generation job.

    Returns current pipeline stage, progress percentage, and any errors.

    Stages:
    - queued: Waiting to start
    - competitor_extraction: Fetching and analyzing competitor websites
    - industry_analysis: Analyzing industry patterns
    - generation: Generating landing page variants
    - done: Complete

    Poll this endpoint every 2-5 seconds until status == "completed" or "failed".
    """
    logger.debug(f"Status check: {job_id}")

    job = JobManager.get_job(job_id)
    if not job:
        logger.warning(f"Job not found: {job_id}")
        raise HTTPException(status_code=404, detail="Job not found")

    # When completed, try to get slug from landing_pages
    slug = None
    if job.status == "completed":
        from app.services.page_manager import PageManager

        page = PageManager.get_page_by_external_id(job.external_id)
        if page:
            slug = page.slug

    return JobStatusResponse(
        job_id=job.job_id,
        external_id=job.external_id,
        status=job.status,
        stage=job.stage,
        progress_pct=job.progress_pct,
        error_message=job.error_message,
        slug=slug,
    )
