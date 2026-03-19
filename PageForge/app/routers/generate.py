"""
POST /api/v1/pages/generate

Accepts a business brief and queues the landing page generation pipeline.
Returns immediately with a job_id for polling progress.
"""

import logging
from typing import Optional
from pydantic import BaseModel, Field
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from app.auth import verify_api_key
from app.services.job_manager import JobManager

logger = logging.getLogger(__name__)

router = APIRouter()


class CompetitorInput(BaseModel):
    """Single competitor in brief."""

    name: str = Field(..., description="Competitor business name")
    website: str = Field(..., description="Competitor website URL")


class BusinessBrief(BaseModel):
    """Input for landing page generation."""

    external_id: str = Field(
        ..., description="SBSS record_number (opaque to PageForge)"
    )
    business_name: str = Field(..., description="Business name")
    trade: str = Field(..., description="Trade/profession (e.g. HVAC, Plumbing)")
    business_address: str = Field(..., description="Business address")
    gmb_rating: Optional[float] = Field(None, description="Google My Business rating")
    gmb_review_count: Optional[int] = Field(None, description="GMB review count")
    competitors: list[CompetitorInput] = Field(
        default_factory=list, description="List of competitors to analyze"
    )
    callback_url: Optional[str] = Field(
        None, description="Webhook URL for completion notification"
    )


class GenerateResponse(BaseModel):
    """Response from generate endpoint."""

    job_id: str
    status: str
    external_id: str
    estimated_seconds: int


async def run_pipeline(
    job_id: str,
    external_id: str,
    brief: dict,
) -> None:
    """
    Background task: run the 3-stage landing page pipeline.

    Updates generation_jobs table with progress.
    Persists result to landing_pages table.
    Fires webhook if configured.
    """
    from app.config import settings
    from app.services.job_manager import JobManager
    from pipeline.competitor_profile_collector_crew import CompetitorProfileCollectorCrew
    from pipeline.industry_analysis_crew_module import IndustryAnalysisCrew
    from pipeline.landing_page_crew import LandingPageCrewMember

    logger.info(f"Pipeline started: job_id={job_id}, external_id={external_id}")

    try:
        # Stage 1: Competitor Website Extraction (parallel)
        JobManager.update_job_status(job_id, "running", "competitor_extraction", 10)
        logger.info(f"[{job_id}] Stage 1: Extracting competitor websites")

        competitors = brief.get("competitors", [])
        if not competitors:
            logger.warning(f"[{job_id}] No competitors provided, skipping extraction")
            industry_insights = {"competitors_analyzed": 0}
        else:
            collector = CompetitorProfileCollectorCrew(dry_run=settings.DRY_RUN)
            competitors_data = [{"domain": c["website"]} for c in competitors]
            extraction_result = collector.collect(competitors_data)

            profiles = extraction_result.get("competitor_profiles", [])
            if not profiles and extraction_result.get("failed", 0) > 0:
                logger.warning(f"[{job_id}] Competitor extraction had failures")

            logger.info(f"[{job_id}] Extracted {len(profiles)} competitors")

            # Stage 2: Industry Pattern Analysis
            JobManager.update_job_status(job_id, "running", "industry_analysis", 40)
            logger.info(f"[{job_id}] Stage 2: Analyzing industry patterns")

            analyzer = IndustryAnalysisCrew()
            analysis_result = analyzer.analyze_industry(
                profiles=profiles,
                trade=brief.get("trade"),
                business_name=brief.get("business_name"),
            )

            if not analysis_result.get("success"):
                raise Exception("Industry analysis failed")

            industry_insights = analysis_result.get("insights", {})
            logger.info(f"[{job_id}] Industry analysis complete")

        # Stage 3: Landing Page Generation
        JobManager.update_job_status(job_id, "running", "generation", 50)
        logger.info(f"[{job_id}] Stage 3: Generating landing page")

        crew = LandingPageCrewMember()
        generation_result = crew.generate_landing_page(
            job_id=job_id,
            external_id=external_id,
            brief=brief,
            industry_insights=industry_insights,
        )

        if not generation_result.get("success"):
            error = generation_result.get("error", "Unknown error")
            logger.error(f"[{job_id}] Generation failed: {error}")
            JobManager.mark_failed(job_id, error)
            return

        # Mark job complete
        JobManager.mark_completed(job_id)
        logger.info(f"[{job_id}] Pipeline complete")

        # Fire webhook if configured
        callback_url = brief.get("callback_url")
        if callback_url:
            fire_webhook(callback_url, job_id, external_id, generation_result)

    except Exception as e:
        logger.error(f"[{job_id}] Pipeline error: {e}", exc_info=True)
        JobManager.mark_failed(job_id, str(e))


def fire_webhook(callback_url: str, job_id: str, external_id: str, result: dict) -> None:
    """Fire webhook notification when job completes."""
    import httpx

    try:
        logger.info(f"Firing webhook: {callback_url}")
        with httpx.Client(timeout=30) as client:
            client.post(
                callback_url,
                json={
                    "job_id": job_id,
                    "external_id": external_id,
                    "status": result.get("status", "completed"),
                    "slug": result.get("slug"),
                    "success": result.get("success", False),
                },
            )
    except Exception as e:
        logger.error(f"Webhook fire failed: {e}")


@router.post(
    "/pages/generate",
    response_model=GenerateResponse,
    status_code=202,
    summary="Generate Landing Page",
)
async def generate_landing_page(
    brief: BusinessBrief,
    background_tasks: BackgroundTasks,
    api_key: str = Depends(verify_api_key),
) -> GenerateResponse:
    """
    Queue a landing page generation job.

    Accepts a business brief (name, trade, competitors) and returns immediately
    with a job_id. The pipeline runs in the background:
    1. Competitor website extraction (parallel, ~30s)
    2. Industry pattern analysis (~20s)
    3. Landing page generation (~30s)

    Total estimated time: 60-120 seconds depending on network/API latency.

    Use GET /api/v1/pages/status/{job_id} to poll progress.
    """
    logger.info(
        f"Generate request: external_id={brief.external_id}, "
        f"business={brief.business_name}, competitors={len(brief.competitors)}"
    )

    # Create job record
    job = JobManager.create_job(
        external_id=brief.external_id,
        callback_url=brief.callback_url,
    )

    logger.info(f"Created job: {job.job_id}")

    # Queue background task
    background_tasks.add_task(
        run_pipeline,
        job_id=job.job_id,
        external_id=brief.external_id,
        brief=brief.model_dump(),
    )

    return GenerateResponse(
        job_id=job.job_id,
        status="queued",
        external_id=brief.external_id,
        estimated_seconds=120,
    )
