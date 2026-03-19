"""
Competitor Profile Collector - Orchestrator for parallel competitor analysis.

This is a plain Python orchestrator (NOT a @CrewBase crew) that runs
WebsiteExtractionCrew in parallel for each competitor domain using ThreadPoolExecutor.

Usage:
    collector = CompetitorProfileCollectorCrew()
    result = collector.collect(competitors=[...])
"""

import argparse
import json
import logging
from typing import Dict, List, Any
from concurrent.futures import ThreadPoolExecutor, as_completed

from pipeline.website_extraction_crew_module import WebsiteExtractionCrew
from app.config import settings

logger = logging.getLogger(__name__)


class CompetitorProfileCollectorCrew:
    """Plain Python orchestrator for collecting competitor profiles in parallel."""

    def __init__(self, dry_run: bool = False, max_workers: int = 5):
        """
        Initialize the collector.

        Args:
            dry_run: If True, use mock responses
            max_workers: Number of parallel workers
        """
        self.dry_run = dry_run
        self.max_workers = max_workers

    def collect(self, competitors: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Collect website profiles for multiple competitors in parallel.

        Args:
            competitors: List of competitor dicts, each with 'domain' field

        Returns:
            Dictionary with competitor_profiles list
        """
        logger.info(f"Collecting profiles for {len(competitors)} competitors (max_workers={self.max_workers})")

        profiles = []
        errors = []

        def extract_one(competitor):
            """Extract profile for one competitor domain."""
            try:
                domain = competitor.get("domain")
                if not domain:
                    logger.warning(f"Competitor missing 'domain' field: {competitor}")
                    return None

                logger.info(f"Extracting profile for: {domain}")

                # Run WebsiteExtractionCrew for this domain
                crew = WebsiteExtractionCrew()
                result = crew.crew().kickoff(inputs={"url": domain})

                # Check if the crew returned an error response (unreachable site)
                if isinstance(result, dict) and result.get("fetch_status") == "error":
                    error_reason = result.get("reason", "Site unreachable")
                    raise Exception(f"{error_reason}")

                return {
                    "domain": domain,
                    "website_profile": result,
                    "success": True,
                }

            except Exception as e:
                error_msg = f"Failed to extract profile for {competitor.get('domain')}: {str(e)}"
                logger.warning(error_msg)
                errors.append(error_msg)
                return {
                    "domain": competitor.get("domain"),
                    "success": False,
                    "error": str(e)
                }

        # Use ThreadPoolExecutor for parallel extraction
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            futures = {
                executor.submit(extract_one, competitor): competitor
                for competitor in competitors
            }

            for future in as_completed(futures):
                try:
                    profile = future.result()
                    if profile is not None:  # Allow both success and failure dicts through
                        profiles.append(profile)
                except Exception as e:
                    logger.error(f"Unexpected error during extraction: {str(e)}")
                    errors.append(str(e))

        logger.info(f"Collected {len(profiles)} profiles successfully")
        if errors:
            logger.warning(f"{len(errors)} extraction(s) failed - skipping these sites for industry analysis:")
            for error in errors[:10]:  # Log first 10 errors
                logger.warning(f"  - {error}")

        return {
            "competitor_profiles": profiles,
            "total_competitors": len(competitors),
            "successful": len(profiles),
            "failed": len(errors),
            "errors": errors if errors else None,
        }


# ============================================================================
# Standalone Runner for Live Testing
# ============================================================================

if __name__ == "__main__":
    import time

    parser = argparse.ArgumentParser(description="Collect competitor profiles")
    parser.add_argument(
        "--domains",
        type=str,
        required=True,
        help="Comma-separated list of competitor domains",
    )
    parser.add_argument(
        "--max-workers",
        type=int,
        default=5,
        help="Number of parallel workers",
    )
    args = parser.parse_args()

    print("=" * 80)
    print("CompetitorProfileCollectorCrew - Live Test")
    print("=" * 80)

    try:
        # Parse domains
        domains = [d.strip() for d in args.domains.split(",") if d.strip()]
        competitors = [{"domain": d} for d in domains]

        print(f"\nCollecting profiles for {len(competitors)} competitor(s)")
        print(f"Domains: {', '.join(domains)}")
        print(f"Max workers: {args.max_workers}\n")

        start_time = time.time()

        collector = CompetitorProfileCollectorCrew(max_workers=args.max_workers)
        result = collector.collect(competitors)

        elapsed = time.time() - start_time

        print("-" * 80)
        print(f"\n✅ Collection completed in {elapsed:.2f} seconds\n")
        print("=" * 80)
        print("RESULT:")
        print("=" * 80)

        print(json.dumps(result, indent=2, default=str))

    except KeyboardInterrupt:
        print("\n\n⚠️  Execution interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\n❌ Error: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
