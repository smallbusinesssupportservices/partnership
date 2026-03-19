"""
PageForge LandingPageCrewMember

Orchestrates the landing page generation workflow (generation stage only).
Receives pre-analyzed industry insights from upstream crews.

Adapted for PageForge (PostgreSQL, no SBSS dependencies):
- No HTTP callbacks to SBSS PHP API
- Takes industry_insights from caller instead of SBSS DB
- Persists to generation_jobs table (for progress tracking)
- Persists to landing_pages table (for final output)

Workflow:
1. Synthesize patterns (pass-through industry insights)
2. Generate 3 tone variants
3. Select best variant
4. Manager approval (single pass)
5. Fetch Pexels stock photos
6. Persist to database

Entry point: LandingPageCrewMember.generate_landing_page(brief_data, industry_insights)
"""

import json
import logging
from typing import Dict, Any, Optional
from datetime import datetime
from pathlib import Path

from app.config import settings, SessionLocal
from app.models import LandingPage, GenerationJob
from tools.synthesize_patterns_tool import SynthesizePatternsToolTool
from tools.generate_landing_page_tool import GenerateLandingPageTool
from tools.select_best_variant_tool import SelectBestVariantTool
from tools.pexels_photo_tool import fetch_pexels_photo

logger = logging.getLogger(__name__)


class LandingPageCrewMember:
    """
    Orchestrates landing page generation for PageForge.

    This is the final stage of the landing page pipeline. Upstream stages
    (Website Extraction → Industry Analysis) produce industry_insights.
    This stage receives those insights and generates the landing page.

    Workflow:
    1. Synthesize patterns (pass-through pre-synthesized industry insights)
    2. Generate 3 tone variants using industry standards + gaps
    3. Select best variant based on differentiation potential
    4. Manager reviews & approves (single pass, no retry)
    5. Fetch Pexels stock photos
    6. Persist to landing_pages table
    7. Return complete result dict
    """

    def __init__(self, dry_run: Optional[bool] = None):
        """Initialize crew member with dry-run setting."""
        if dry_run is None:
            dry_run = settings.DRY_RUN
        self.dry_run = dry_run
        self.settings = settings
        self.job_id = None  # Set by caller for progress tracking

    def generate_landing_page(
        self,
        job_id: str,
        external_id: str,
        brief: Dict[str, Any],
        industry_insights: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Generate a landing page for a business using pre-analyzed industry insights.

        Args:
            job_id: Unique job identifier (for progress tracking)
            external_id: SBSS record_number (opaque to PageForge)
            brief: Business brief with keys:
                - business_name: str
                - trade: str
                - business_address: str
                - gmb_rating: Optional[float]
                - gmb_review_count: Optional[int]
            industry_insights: Pre-synthesized industry patterns from IndustryAnalysisCrew
                (dominant_tone, common_value_props, differentiator_gaps, etc.)

        Returns:
            {
                'success': bool,
                'external_id': str,
                'slug': str,
                'selected_variant_id': str,
                'selected_variant': dict (full variant with all 6 sections),
                'all_variants': list of 3 variants,
                'selection_reasoning': str,
                'manager_approved': bool,
                'competitors_analyzed': int,
                'cost_breakdown': dict,
                'total_cost_usd': float,
                'error': str or None
            }
        """
        self.job_id = job_id
        business_name = brief.get("business_name", "Unknown")

        logger.info(f"Starting landing page generation: {business_name} (job_id={job_id})")

        try:
            # Update job status
            self._update_job_status(job_id, "running", "generation")

            print(f"✅ Starting generation: {business_name} (job_id={job_id})")
            print(f"   Trade: {brief.get('trade')}")
            if brief.get("gmb_rating"):
                print(f"   GMB Rating: {brief.get('gmb_rating')} ({brief.get('gmb_review_count')} reviews)")
            print(f"   Industry insights provided: {bool(industry_insights)}")

            # ==================== STEP 1: Synthesize Patterns ====================
            print("\n🧩 STEP 1: Synthesize Competitive Patterns")
            print("-" * 80)
            self._update_job_progress(job_id, "Synthesize patterns", 20)
            synthesis = self._synthesize_patterns(industry_insights, business_name, brief.get("trade"))

            # Step 2: Generate 3 variants
            print("\n✨ STEP 2: Generate Landing Page Variants")
            print("-" * 80)
            logger.info("Generating 3 landing page variants")
            self._update_job_progress(job_id, "Generating variants", 40)
            generation = self._generate_variants(
                synthesis["patterns"],
                business_name,
                brief.get("trade"),
                brief.get("business_address"),
            )

            if not generation.get("success") or not generation.get("variants"):
                self._update_job_status(job_id, "failed", "generation")
                return {
                    "success": False,
                    "external_id": external_id,
                    "error": "Landing page generation failed",
                }

            # Step 3: Select best variant
            print("\n🎯 STEP 3: Select Best Variant")
            print("-" * 80)
            logger.info("Selecting best variant")
            self._update_job_progress(job_id, "Selecting best variant", 60)
            selection = self._select_best_variant(
                generation["variants"], synthesis["patterns"], business_name
            )

            # Step 4: Manager approval
            print("\n✅ STEP 4: Manager Review")
            print("-" * 80)
            logger.info("Manager review")
            self._update_job_progress(job_id, "Manager approval", 80)
            approval = self._manager_approve(selection["selected_variant"], synthesis["patterns"])

            # Step 5: Generate slug
            slug = self._generate_slug(business_name)

            # Step 6: Fetch Pexels stock photos
            photo_urls = {}
            if not self.dry_run:
                image_guidance = selection["selected_variant"].get("image_guidance", {})
                if image_guidance:
                    self._update_job_progress(job_id, "Fetching stock photos", 85)
                    photo_urls = self._fetch_pexels_photos(image_guidance)

            # Step 7: Build result
            result = {
                "success": True,
                "external_id": external_id,
                "business_name": business_name,
                "slug": slug,
                "selected_variant_id": selection["selected_variant_id"],
                "selected_variant": selection["selected_variant"],
                "all_variants": generation["variants"],
                "selection_reasoning": selection.get("reasoning", ""),
                "manager_approved": approval.get("approved"),
                "competitors_analyzed": synthesis.get("competitors_analyzed", 0),
                "photo_urls": photo_urls,
            }

            # Step 8: Persist to database
            if not self.dry_run:
                self._persist_to_database(job_id, external_id, result)

            # Calculate costs
            total_tokens = (
                synthesis.get("tokens_used", 0)
                + generation.get("tokens_used", 0)
                + selection.get("tokens_used", 0)
                + approval.get("tokens_used", 0)
            )

            result["cost_breakdown"] = {
                "synthesis_tokens": synthesis.get("tokens_used", 0),
                "generation_tokens": generation.get("tokens_used", 0),
                "selection_tokens": selection.get("tokens_used", 0),
                "approval_tokens": approval.get("tokens_used", 0),
                "total_tokens": total_tokens,
            }

            # gpt-4o-mini: $0.15 per 1M input tokens, $0.6 per 1M output tokens
            input_tokens = int(total_tokens * 0.4)
            output_tokens = total_tokens - input_tokens
            result["total_cost_usd"] = (
                (input_tokens / 1_000_000 * 0.15) + (output_tokens / 1_000_000 * 0.6)
            )

            # Mark job complete
            self._update_job_status(job_id, "completed", "done", progress_pct=100)

            logger.info(
                f"Landing page generation complete: {business_name}. "
                f"Cost: ${result['total_cost_usd']:.4f}, Approved: {approval.get('approved')}"
            )

            return result

        except Exception as e:
            error_msg = f"Error generating landing page: {e}"
            logger.error(error_msg, exc_info=True)
            print(f"ERROR: {error_msg}")
            self._update_job_status(job_id, "failed", "generation")
            return {
                "success": False,
                "external_id": external_id,
                "error": str(e),
            }

    # ==================== Helper Methods ====================

    def _update_job_status(
        self, job_id: str, status: str, stage: str, progress_pct: int = None
    ) -> None:
        """Update generation_jobs table with current status."""
        if self.dry_run:
            logger.debug(f"DRY RUN: Job {job_id} status={status}, stage={stage}")
            return

        try:
            db = SessionLocal()
            job = db.query(GenerationJob).filter(GenerationJob.job_id == job_id).first()
            if job:
                job.status = status
                job.stage = stage
                if progress_pct is not None:
                    job.progress_pct = progress_pct
                if status == "running" and not job.started_at:
                    job.started_at = datetime.utcnow()
                if status == "completed":
                    job.completed_at = datetime.utcnow()
                db.commit()
            db.close()
        except Exception as e:
            logger.error(f"Failed to update job status: {e}")

    def _update_job_progress(self, job_id: str, stage_desc: str, progress_pct: int) -> None:
        """Update job progress percentage."""
        if self.dry_run:
            logger.debug(f"DRY RUN: Job {job_id} progress {progress_pct}% - {stage_desc}")
            return

        try:
            db = SessionLocal()
            job = db.query(GenerationJob).filter(GenerationJob.job_id == job_id).first()
            if job:
                job.progress_pct = progress_pct
                db.commit()
            db.close()
        except Exception as e:
            logger.error(f"Failed to update job progress: {e}")

    def _synthesize_patterns(
        self, industry_insights: Dict[str, Any], business_name: str, trade: str
    ) -> Dict[str, Any]:
        """Synthesize competitive patterns (pass-through)."""
        try:
            tool = SynthesizePatternsToolTool(dry_run=self.dry_run)
            result = tool.execute(
                industry_insights=industry_insights,
                business_name=business_name,
                trade=trade,
            )
            return {
                "success": result.get("success", False),
                "patterns": result.get("patterns", {}),
                "tokens_used": result.get("tokens_used", 0),
                "competitors_analyzed": industry_insights.get("competitors_analyzed", 0),
            }
        except Exception as e:
            logger.error(f"Synthesis failed: {e}")
            return {"success": False, "patterns": {}, "tokens_used": 0}

    def _generate_variants(
        self, patterns: Dict, business_name: str, trade: str, business_address: str
    ) -> Dict[str, Any]:
        """Generate 3 landing page tone variants."""
        try:
            tool = GenerateLandingPageTool(dry_run=self.dry_run)
            result = tool.execute(
                patterns=patterns,
                business_name=business_name,
                trade=trade,
                business_address=business_address,
            )
            return {
                "success": result.get("success", False),
                "variants": result.get("variants", []),
                "tokens_used": result.get("tokens_used", 0),
            }
        except Exception as e:
            logger.error(f"Generation failed: {e}")
            return {"success": False, "variants": [], "tokens_used": 0}

    def _select_best_variant(
        self, variants: list, patterns: Dict, business_name: str
    ) -> Dict[str, Any]:
        """Select the best variant from the 3 generated."""
        try:
            tool = SelectBestVariantTool(dry_run=self.dry_run)
            result = tool.execute(
                variants=variants,
                patterns=patterns,
                business_name=business_name,
            )
            return {
                "selected_variant_id": result.get("selected_variant_id"),
                "selected_variant": result.get("selected_variant", {}),
                "reasoning": result.get("reasoning", ""),
                "tokens_used": result.get("tokens_used", 0),
            }
        except Exception as e:
            logger.error(f"Selection failed: {e}")
            # Fallback to first variant
            return {
                "selected_variant_id": "professional",
                "selected_variant": variants[0] if variants else {},
                "reasoning": "Fallback (error occurred)",
                "tokens_used": 0,
            }

    def _manager_approve(self, variant: Dict, patterns: Dict) -> Dict[str, Any]:
        """Manager approval (heuristic validation)."""
        try:
            hero = variant.get("hero", {})
            headline_length = len(hero.get("headline", ""))
            why_choose_us = variant.get("why_choose_us", {})
            points_count = len(why_choose_us.get("points", []))

            # Simple heuristics
            approved = (
                headline_length > 20
                and headline_length < 200
                and points_count >= 3
                and points_count <= 5
            )

            feedback = ""
            if headline_length <= 20:
                feedback = "Headline too short"
            elif headline_length >= 200:
                feedback = "Headline too long"
            elif points_count < 3:
                feedback = "Too few value propositions"
            elif points_count > 5:
                feedback = "Too many value propositions"
            else:
                feedback = "Passed all validation checks"

            return {
                "approved": approved,
                "feedback": feedback,
                "tokens_used": 0,  # No LLM call
            }
        except Exception as e:
            logger.error(f"Approval check failed: {e}")
            return {"approved": True, "feedback": "Approval check skipped due to error", "tokens_used": 0}

    def _generate_slug(self, business_name: str) -> str:
        """Generate URL-safe slug from business name."""
        import re

        slug = business_name.lower()
        slug = re.sub(r"[^a-z0-9]+", "-", slug)
        slug = slug.strip("-")
        return slug[:100]  # Max 100 chars

    def _fetch_pexels_photos(self, image_guidance: Dict[str, Any]) -> Dict[str, str]:
        """Fetch stock photos from Pexels using image guidance."""
        try:
            if not self.settings.PIXELS_IMAGE_API:
                logger.warning("Pexels API key not configured, skipping photo fetch")
                return {}

            photos = {}

            # Try to fetch based on image guidance
            if image_guidance.get("hero_image"):
                photo_url = fetch_pexels_photo(image_guidance["hero_image"])
                if photo_url:
                    photos["hero"] = photo_url

            if image_guidance.get("service_images"):
                photo_url = fetch_pexels_photo(image_guidance["service_images"])
                if photo_url:
                    photos["services"] = photo_url

            if image_guidance.get("supporting_sections"):
                photo_url = fetch_pexels_photo(image_guidance["supporting_sections"])
                if photo_url:
                    photos["supporting"] = photo_url

            return photos
        except Exception as e:
            logger.error(f"Pexels photo fetch failed: {e}")
            return {}

    def _persist_to_database(self, job_id: str, external_id: str, result: Dict[str, Any]) -> bool:
        """Persist result to landing_pages table (PostgreSQL)."""
        if self.dry_run:
            logger.info("DRY RUN: Would persist to landing_pages")
            return True

        try:
            db = SessionLocal()

            selected_variant = result.get("selected_variant", {})

            # Create or update landing page record
            page = db.query(LandingPage).filter(LandingPage.external_id == external_id).first()

            if not page:
                page = LandingPage(
                    job_id=job_id,
                    external_id=external_id,
                )

            page.business_name = result.get("business_name", "Unknown")
            page.slug = result.get("slug", "")
            page.variant_id = result.get("selected_variant_id", "")
            page.hero = selected_variant.get("hero", {})
            page.trust_strip = selected_variant.get("trust_strip", {})
            page.services = selected_variant.get("services", [])
            page.why_choose_us = selected_variant.get("why_choose_us", {})
            page.social_proof = selected_variant.get("social_proof", {})
            page.final_cta = selected_variant.get("final_cta", {})
            page.design = selected_variant.get("design", {})
            page.image_guidance = selected_variant.get("image_guidance", {})
            page.seo = selected_variant.get("seo", {})
            page.photo_urls = result.get("photo_urls", {})
            page.all_variants = result.get("all_variants", [])
            page.selection_reasoning = result.get("selection_reasoning", "")
            page.manager_approved = result.get("manager_approved", False)
            page.competitors_analyzed = result.get("competitors_analyzed", 0)
            page.generation_cost = result.get("total_cost_usd", 0)
            page.generated_at = datetime.utcnow()
            page.status = "draft"

            db.add(page)
            db.commit()

            # Capture slug before closing session to avoid DetachedInstanceError
            slug = page.slug
            db.close()

            logger.info(f"Persisted landing page: external_id={external_id}, slug={slug}")
            return True

        except Exception as e:
            logger.error(f"Error persisting to database: {e}", exc_info=True)
            return False
