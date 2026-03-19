"""
SynthesizePatternsToolTool

Aggregates competitive analysis across multiple competitors to identify:
- Dominant messaging patterns
- Trust signal frequency
- Common value propositions
- Gaps/opportunities (what competitors are NOT doing)
- Recommended section order
- Tone preferences for the trade/region

Used to inform 3-variant landing page generation.
"""

from tools.base_tool import BaseTool
from app.config import settings
import json
import logging
from typing import Dict, Any, List

try:
    from openai import OpenAI
except ImportError:
    raise ImportError("OpenAI package required. Install with: pip install openai")

logger = logging.getLogger(__name__)


class SynthesizePatternsToolTool(BaseTool):
    """
    Synthesize patterns across multiple competitor analyses.

    Input:
        analyses: list — output from multiple AnalyzeCompetitorTool calls
        business_name: str
        trade: str — e.g. "Plumbing", "HVAC", "General Contracting"

    Returns:
        {
            'patterns': {
                'dominant_tone': str,
                'common_value_props': list,
                'trust_signal_frequency': dict,
                'differentiator_gaps': list (what competitors are NOT doing),
                'recommended_cta_patterns': list,
                'section_order_patterns': list,
                'trade_insights': str
            },
            'competitors_analyzed': int,
            'tokens_used': int
        }
    """

    def __init__(self, dry_run: bool = None):
        if dry_run is None:
            dry_run = settings.DRY_RUN
        super().__init__(dry_run=dry_run)
        self.client = OpenAI(api_key=settings.OPENAI_API_KEY)
        self.model = "gpt-4o-mini"

    def _validate(self, **kwargs) -> Dict[str, Any]:
        """Validate input parameters.

        Supports two modes:
        1. Pre-synthesized: industry_insights (dict from IndustryAnalysisCrew)
        2. Analysis list: analyses (list of competitor analyses)
        """
        industry_insights = kwargs.get("industry_insights")
        analyses = kwargs.get("analyses")
        business_name = kwargs.get("business_name")
        trade = kwargs.get("trade")

        # Either industry_insights or analyses is required (but not both)
        if not industry_insights and (not analyses or not isinstance(analyses, list) or len(analyses) == 0):
            return {"valid": False, "error": "Either industry_insights dict or analyses list is required"}

        if not business_name or not isinstance(business_name, str):
            return {"valid": False, "error": "business_name is required"}

        if not trade or not isinstance(trade, str):
            return {"valid": False, "error": "trade is required"}

        return {"valid": True}

    def _execute(self, **kwargs) -> Dict[str, Any]:
        """Synthesize patterns across all competitor analyses.

        Supports two input modes:
        1. Pre-synthesized mode: industry_insights (from IndustryAnalysisCrew) — pass-through
        2. Analysis mode: analyses list (from individual AnalyzeCompetitorTool calls) — synthesize
        """
        # Fast path: if industry_insights provided (pre-synthesized from IndustryAnalysisCrew)
        industry_insights = kwargs.get("industry_insights")
        if industry_insights and isinstance(industry_insights, dict):
            logger.info("Using pre-synthesized industry insights (from IndustryAnalysisCrew)")
            # Estimate tokens from industry insights
            from pipeline.token_estimator import estimate_tokens
            tokens_used = estimate_tokens(industry_insights)
            return {
                "success": True,
                "patterns": industry_insights,
                "competitors_analyzed": industry_insights.get("competitors_analyzed", 0),
                "tokens_used": tokens_used,
            }

        # Legacy path: synthesize from individual analyses
        analyses = kwargs.get("analyses")
        business_name = kwargs.get("business_name")
        trade = kwargs.get("trade")

        try:
            # Handle None or empty analyses
            if not analyses or not isinstance(analyses, list):
                logger.warning("No valid analyses provided, returning empty synthesis")
                return self._empty_synthesis()

            # Filter out failed analyses
            valid_analyses = [a for a in analyses if a.get("success")]
            if not valid_analyses:
                logger.warning(f"No valid competitor analyses to synthesize")
                return self._empty_synthesis()

            # Build synthesis prompt
            prompt = self._build_synthesis_prompt(valid_analyses, business_name, trade)

            logger.info(
                f"Synthesizing {len(valid_analyses)} competitor analyses for {business_name} ({trade})"
            )
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert competitive strategist and landing page designer. "
                        "Identify patterns across competitor websites to inform positioning strategy.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.1,
                max_tokens=1200,
                response_format={"type": "json_object"},
            )

            # Parse response
            patterns = json.loads(response.choices[0].message.content)
            tokens_used = response.usage.total_tokens

            return {
                "success": True,
                "patterns": patterns.get("patterns", {}),
                "competitors_analyzed": len(valid_analyses),
                "tokens_used": tokens_used,
            }

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse synthesis response: {e}")
            return self._empty_synthesis()
        except Exception as e:
            logger.error(f"Error synthesizing patterns: {e}")
            return self._empty_synthesis()

    def _generate_mock_response(self, **kwargs) -> Dict[str, Any]:
        """Return realistic mock pattern synthesis."""
        return {
            "success": True,
            "patterns": {
                "dominant_tone": "professional and reassuring",
                "common_value_props": [
                    "Licensed and insured",
                    "Same-day service",
                    "Free estimates",
                    "Honest pricing",
                    "Expert technicians",
                ],
                "trust_signal_frequency": {
                    "years_in_business": 5,
                    "customer_reviews": 5,
                    "licenses_certifications": 4,
                    "emergency_availability": 5,
                    "service_guarantees": 3,
                },
                "differentiator_gaps": [
                    "No one emphasizing sustainability/eco-friendly options",
                    "Limited payment plan information",
                    "Few competitors highlighting customer education",
                ],
                "recommended_cta_patterns": [
                    "Urgent action language (same-day, 24/7)",
                    "Phone number prominence",
                    "Multiple CTA points on page",
                    "Free consultation/estimate offers",
                ],
                "section_order_patterns": [
                    "Hero with problem statement first",
                    "Trust indicators immediately after hero",
                    "Services in middle",
                    "Social proof before final CTA",
                ],
                "trade_insights": f"In this local service trade, customers prioritize trust signals (licenses, reviews, years in business) and immediacy (same-day service, emergency availability). Competitors tend to be generic on differentiation—opportunity exists for clear positioning around specific strengths.",
            },
            "competitors_analyzed": 4,
            "tokens_used": 320,
        }

    @staticmethod
    def _empty_synthesis() -> Dict[str, Any]:
        """Return empty synthesis when something fails."""
        return {
            "success": False,
            "patterns": {
                "dominant_tone": "professional",
                "common_value_props": [],
                "trust_signal_frequency": {},
                "differentiator_gaps": [],
                "recommended_cta_patterns": [],
                "section_order_patterns": [],
                "trade_insights": "Unable to analyze competitor patterns.",
            },
            "competitors_analyzed": 0,
            "tokens_used": 0,
        }

    @staticmethod
    def _build_synthesis_prompt(analyses: List[Dict], business_name: str, trade: str) -> str:
        """Build the synthesis prompt for OpenAI."""
        # Prepare summary of all analyses
        analyses_summary = []
        for i, analysis in enumerate(analyses[:5]):  # Limit to 5
            analyses_summary.append(
                f"""
Competitor {i + 1}:
- Sections: {', '.join(analysis.get('section_structure', []))}
- Tone: {analysis.get('messaging_patterns', {}).get('tone', 'N/A')}
- Value Props: {', '.join(analysis.get('messaging_patterns', {}).get('value_propositions', []))}
- Trust Signals: {', '.join(analysis.get('trust_signals', []))}
"""
            )

        return f"""Analyze these competitor website analyses and synthesize key patterns, opportunities, and strategic insights.

Business: {business_name}
Trade/Industry: {trade}

Competitor Analyses:
{''.join(analyses_summary)}

Please analyze and return a JSON object with the following structure:
{{
    "patterns": {{
        "dominant_tone": "string - overall tone seen across competitors",
        "common_value_props": ["list of value propositions seen 3+ times"],
        "trust_signal_frequency": {{"signal": count, ...}},
        "differentiator_gaps": ["list of what competitors are NOT doing or saying - opportunities for differentiation"],
        "recommended_cta_patterns": ["list of effective CTA approaches based on competitor examples"],
        "section_order_patterns": ["list of most effective page section sequences"],
        "trade_insights": "2-3 sentence strategic insight about what matters most in this industry/market"
    }}
}}

Focus on identifying:
1. What message is repeated across all competitors (commodity messaging)
2. What is missing (opportunity gaps)
3. What patterns suggest local/trade-specific best practices
4. How to differentiate {business_name} from these competitors

Return ONLY valid JSON, no other text."""
