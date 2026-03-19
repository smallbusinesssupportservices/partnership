"""
Website Extraction Crew - CrewAI-based crew for extracting structured intelligence from websites.

This crew analyzes websites through a sequential pipeline:
1. Fetch HTML - Download fully rendered HTML using headless browser
2. Clean HTML - Remove scripts and non-structural elements
3. Extract Sections - Extract hero, services, CTAs, contact information
4. Extract Design - Analyze colors, fonts, layout, and visual characteristics
5. Build Intelligence - Combine all signals into a normalized website_profile JSON

Usage:
    crew = WebsiteExtractionCrew()
    result = crew.crew().kickoff(inputs={"url": "https://example.com"})
"""

import argparse
import json
import logging
from typing import Any, Dict
from pathlib import Path

from crewai import Agent, Task, Crew, Process, LLM
from crewai.project import CrewBase, agent, task, crew

from tools.crewai_tools import (
    FetchAndExtractWebsiteSectionsTool,
    TrustSignalExtractorTool,
    EnhancedServiceExtractorTool,
    SitemapServiceExtractorTool,
)
from app.config import settings

logger = logging.getLogger(__name__)

# Use absolute paths for YAML configs (fixes relative path issues)
_crew_dir = Path(__file__).parent.parent
_agents_config_path = str(_crew_dir / "config" / "website_extraction_agents.yaml")
_tasks_config_path = str(_crew_dir / "config" / "website_extraction_proper_tasks.yaml")


@CrewBase
class WebsiteExtractionCrew:
    """Crew for extracting structured website intelligence.

    Uses 2-task sequential pipeline to avoid context corruption:
    1. Extract sections - Agent fetches and analyzes HTML directly (no HTML in context)
    2. Build profile - Agent uses extracted JSON (small, ~5KB)

    This avoids the problem of large HTML (71KB+) being corrupted by LLM context
    by having agents fetch data themselves rather than passing it through context.
    """

    agents_config = _agents_config_path
    tasks_config = _tasks_config_path

    @staticmethod
    def _llm():
        """Get configured LLM instance."""
        return LLM(
            model="gpt-4o-mini",
            api_key=settings.OPENAI_API_KEY,
            temperature=0
        )

    # ==================== Agents ====================

    @agent
    def website_section_extractor(self) -> Agent:
        """Extract key sections from URL and linked pages if needed."""
        return Agent(
            **self.agents_config["website_section_extractor"],
            tools=[FetchAndExtractWebsiteSectionsTool(), EnhancedServiceExtractorTool(), SitemapServiceExtractorTool()],
            llm=self._llm(),
            allow_delegation=False
        )

    @agent
    def website_intelligence_builder(self) -> Agent:
        """Build final website profile from extracted sections."""
        return Agent(
            **self.agents_config["website_intelligence_builder"],
            tools=[TrustSignalExtractorTool()],
            llm=self._llm(),
            allow_delegation=False
        )

    # ==================== Tasks ====================

    @task
    def extract_website_sections(self) -> Task:
        """Task to extract website sections from homepage."""
        config = self.tasks_config["extract_website_sections"].copy()
        config["max_iterations"] = 1  # Single iteration - no retries
        return Task(**config)

    @task
    def extract_services_from_linked_pages(self) -> Task:
        """Task to extract services from linked pages if not found on homepage."""
        config = self.tasks_config["extract_services_from_linked_pages"].copy()
        config["max_iterations"] = 1  # Single iteration - no retries
        return Task(**config)

    @task
    def build_website_intelligence(self) -> Task:
        """Task to build website intelligence profile from all extractions."""
        config = self.tasks_config["build_website_intelligence"].copy()
        config["max_iterations"] = 1  # Single iteration - no retries
        return Task(**config)

    # ==================== Crew ====================

    @crew
    def crew(self) -> Crew:
        """Assemble the crew."""
        return Crew(
            agents=self.agents,
            tasks=self.tasks,
            process=Process.sequential,
            verbose=True,
            memory=False
        )


# ============================================================================
# Standalone Runner for Live Testing
# ============================================================================

if __name__ == "__main__":
    import time

    # Enable debug logging
    logging.basicConfig(level=logging.DEBUG, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

    parser = argparse.ArgumentParser(description="Extract website intelligence")
    parser.add_argument(
        "--url",
        type=str,
        required=True,
        help="Website URL to analyze",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        default=False,
        help="Run in dry-run mode (no actual API calls)",
    )
    args = parser.parse_args()

    print("=" * 80)
    print("WebsiteExtractionCrew - Live Test")
    print("=" * 80)
    print(f"\nAnalyzing URL: {args.url}")
    print(f"Mode: {'DRY-RUN' if args.dry_run else 'LIVE'}\n")

    try:
        start_time = time.time()

        crew_instance = WebsiteExtractionCrew()
        crew_obj = crew_instance.crew()

        print("Starting crew execution...")
        print("-" * 80)
        logger.info("🚀 Crew starting with URL: %s", args.url)

        result = crew_obj.kickoff(inputs={"url": args.url})

        elapsed = time.time() - start_time

        print("-" * 80)
        print(f"\n✅ Crew execution completed in {elapsed:.2f} seconds\n")
        print("=" * 80)
        print("RESULT:")
        print("=" * 80)

        if isinstance(result, dict):
            print(json.dumps(result, indent=2, default=str))
        else:
            print(result)

    except KeyboardInterrupt:
        print("\n\n⚠️  Execution interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\n❌ Error: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
