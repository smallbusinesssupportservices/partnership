"""
Industry Analysis Crew - CrewAI-based crew for analyzing website patterns.

This is a single-agent crew that analyzes website intelligence profiles
to identify common patterns across an industry.

Usage:
    crew = IndustryAnalysisCrew()
    result = crew.crew().kickoff(inputs={"profiles_json": "[{...}, {...}]"})
"""

import sys
import os
import argparse
import json
import logging
from typing import Any, Dict

from pathlib import Path

from crewai import Agent, Task, Crew, Process, LLM
from crewai.project import CrewBase, agent, task, crew

from app.config import settings
from pipeline.token_estimator import estimate_tokens

logger = logging.getLogger(__name__)


@CrewBase
class IndustryAnalysisCrew:
    """Crew for analyzing industry patterns from website profiles."""

    agents_config = str(Path(__file__).parent.parent / "config" / "industry_analysis_agents.yaml")
    tasks_config = str(Path(__file__).parent.parent / "config" / "industry_analysis_tasks.yaml")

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
    def industry_pattern_analyzer(self) -> Agent:
        """Agent that analyzes industry patterns."""
        return Agent(
            **self.agents_config["industry_pattern_analyzer"],
            tools=[],
            llm=self._llm(),
            allow_delegation=False
        )

    # ==================== Tasks ====================

    @task
    def analyze_industry_patterns(self) -> Task:
        """Task to analyze industry patterns."""
        return Task(**self.tasks_config["analyze_industry_patterns"])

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

    # ==================== Entry Point ====================

    def analyze_industry(
        self, profiles: list, trade: str, business_name: str
    ) -> Dict[str, Any]:
        """
        Analyze industry patterns from competitor profiles.

        Args:
            profiles: List of competitor website profiles
            trade: Trade/industry name
            business_name: Name of the target business

        Returns:
            {
                'success': bool,
                'insights': dict (industry patterns),
                'tokens_used': int,
                'error': str (if failed)
            }
        """
        # DRY_RUN support: return mock insights without calling crew
        if settings.DRY_RUN:
            logger.info("DRY_RUN: Returning mock industry insights")
            return {
                'success': True,
                'insights': {
                    'dominant_tone': 'professional and reassuring',
                    'common_value_props': [
                        'Licensed and insured',
                        'Same-day service',
                        'Free estimates',
                        'Honest pricing',
                        'Expert technicians',
                    ],
                    'trust_signal_frequency': {
                        'years_in_business': 5,
                        'customer_reviews': 5,
                        'licenses_certifications': 4,
                        'emergency_availability': 5,
                        'service_guarantees': 3,
                    },
                    'differentiator_gaps': [
                        'No one emphasizing sustainability/eco-friendly options',
                        'Limited payment plan information',
                        'Few competitors highlighting customer education',
                    ],
                    'recommended_cta_patterns': [
                        'Urgent action language (same-day, 24/7)',
                        'Phone number prominence',
                        'Multiple CTA points on page',
                        'Free consultation/estimate offers',
                    ],
                    'section_order_patterns': [
                        'Hero with problem statement first',
                        'Trust indicators immediately after hero',
                        'Services in middle',
                        'Social proof before final CTA',
                    ],
                    'trade_insights': f'In this local service trade ({trade}), customers prioritize trust signals and immediacy. Competitors tend to be generic on differentiation—opportunity exists for clear positioning around specific strengths.',
                    'competitors_analyzed': len(profiles),
                },
                'tokens_used': 0,
            }

        try:
            # Convert profiles: extract text from CrewOutput objects and clean up structure
            cleaned_profiles = []
            for profile in profiles:
                if isinstance(profile, dict):
                    cleaned = {}
                    for key, value in profile.items():
                        # Extract output text from CrewOutput objects
                        if hasattr(value, 'raw_output'):
                            cleaned[key] = value.raw_output
                        else:
                            cleaned[key] = str(value)
                    cleaned_profiles.append(cleaned)
                else:
                    # If it's a CrewOutput or other object, convert to string representation
                    cleaned_profiles.append(str(profile))

            # Run the crew
            profiles_json = json.dumps(cleaned_profiles)
            result = self.crew().kickoff(
                inputs={
                    "profiles_json": profiles_json,
                    "trade": trade,
                    "business_name": business_name,
                }
            )

            # Parse result (CrewOutput object)
            if hasattr(result, 'raw_output'):
                # Extract raw_output from CrewOutput
                raw_text = result.raw_output
                try:
                    insights = json.loads(raw_text) if raw_text.startswith('{') else {'raw': raw_text}
                except (json.JSONDecodeError, AttributeError):
                    insights = {'raw': str(raw_text)}
            elif isinstance(result, str):
                insights = json.loads(result) if result.startswith('{') else {'raw': result}
            elif isinstance(result, dict):
                insights = result
            else:
                # Fallback: convert to string and wrap
                insights = {'raw': str(result)}

            # Always include competitors_analyzed count
            if 'competitors_analyzed' not in insights:
                insights['competitors_analyzed'] = len(profiles)

            # Estimate tokens from crew output
            tokens_used = estimate_tokens(raw_text)

            return {
                'success': True,
                'insights': insights,
                'tokens_used': tokens_used,
            }
        except Exception as e:
            logger.error(f"Industry analysis failed: {e}", exc_info=True)
            return {
                'success': False,
                'insights': {
                    'dominant_tone': 'professional',
                    'common_value_props': [],
                    'differentiator_gaps': [],
                    'trade_insights': 'Unable to analyze competitor patterns.',
                },
                'error': str(e),
                'tokens_used': 0,
            }


# ============================================================================
# Standalone Runner for Live Testing
# ============================================================================

if __name__ == "__main__":
    import time

    parser = argparse.ArgumentParser(description="Analyze industry patterns")
    parser.add_argument(
        "--profiles-file",
        type=str,
        required=True,
        help="Path to JSON file with website profiles array",
    )
    args = parser.parse_args()

    print("=" * 80)
    print("IndustryAnalysisCrew - Live Test")
    print("=" * 80)

    try:
        # Load profiles from file
        if not os.path.exists(args.profiles_file):
            print(f"❌ File not found: {args.profiles_file}")
            sys.exit(1)

        with open(args.profiles_file) as f:
            profiles = json.load(f)

        print(f"\nAnalyzing {len(profiles)} website profiles")
        print(f"Input file: {args.profiles_file}\n")

        start_time = time.time()

        crew_instance = IndustryAnalysisCrew()
        crew_obj = crew_instance.crew()

        print("Starting crew execution...")
        print("-" * 80)

        result = crew_obj.kickoff(inputs={"profiles_json": json.dumps(profiles)})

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
