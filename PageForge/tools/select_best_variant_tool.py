"""
SelectBestVariantTool

Acts as a selector agent to pick the best of 3 landing page variants.
Considers: differentiation, clarity, CTA strength, match to competitive gaps.
"""

from tools.base_tool import BaseTool
from app.config import settings
import json
import logging
from typing import Dict, Any

try:
    from openai import OpenAI
except ImportError:
    raise ImportError("OpenAI package required. Install with: pip install openai")

logger = logging.getLogger(__name__)


class SelectBestVariantTool(BaseTool):
    """
    Select the best landing page variant from 3 options.

    Input:
        variants: list[dict] — 3 variant dicts from GenerateLandingPageTool
        patterns: dict — competitive patterns from SynthesizePatternsTool
        business_name: str

    Returns:
        {
            'selected_variant_id': 'professional|conversational|bold',
            'selected_variant': dict (full variant object),
            'reasoning': str (explanation),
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
        """Validate input parameters."""
        variants = kwargs.get("variants")
        patterns = kwargs.get("patterns")
        business_name = kwargs.get("business_name")

        if not variants or not isinstance(variants, list) or len(variants) != 3:
            return {"valid": False, "error": "variants must be a list of exactly 3 items"}

        if not patterns or not isinstance(patterns, dict):
            return {"valid": False, "error": "patterns dict is required"}

        if not business_name:
            return {"valid": False, "error": "business_name is required"}

        return {"valid": True}

    def _execute(self, **kwargs) -> Dict[str, Any]:
        """Select best variant."""
        variants = kwargs.get("variants")
        patterns = kwargs.get("patterns")
        business_name = kwargs.get("business_name")

        try:
            # Build selection prompt
            prompt = self._build_selection_prompt(variants, patterns, business_name)

            logger.info(f"Selecting best variant for {business_name}")
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "system",
                        "content": "You are a conversion optimization expert. "
                        "Select the landing page variant most likely to drive conversions and differentiate from competitors.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.1,  # Low temperature for decisive selection
                max_tokens=500,
                response_format={"type": "json_object"},
            )

            # Parse response
            result = json.loads(response.choices[0].message.content)
            selected_id = result.get("selected_variant_id")
            reasoning = result.get("reasoning", "")
            tokens_used = response.usage.total_tokens

            # Find the selected variant object
            selected_variant = next(
                (v for v in variants if v.get("variant_id") == selected_id), None
            )

            if not selected_variant:
                # Fallback to first variant if selection failed
                selected_variant = variants[0]
                selected_id = variants[0].get("variant_id")

            return {
                "success": True,
                "selected_variant_id": selected_id,
                "selected_variant": selected_variant,
                "reasoning": reasoning,
                "tokens_used": tokens_used,
            }

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse selection response: {e}")
            # Fallback to first variant
            return {
                "success": False,
                "selected_variant_id": variants[0].get("variant_id"),
                "selected_variant": variants[0],
                "reasoning": "Selection failed, using default variant",
                "tokens_used": 0,
            }
        except Exception as e:
            logger.error(f"Error selecting variant: {e}")
            # Fallback to first variant
            return {
                "success": False,
                "selected_variant_id": variants[0].get("variant_id"),
                "selected_variant": variants[0],
                "reasoning": "Selection error, using default variant",
                "tokens_used": 0,
            }

    def _generate_mock_response(self, **kwargs) -> Dict[str, Any]:
        """Return realistic mock selection."""
        variants = kwargs.get("variants", [])
        if not variants:
            return self._empty_selection()

        return {
            "success": True,
            "selected_variant_id": "professional",
            "selected_variant": variants[0] if variants else {},
            "reasoning": "The Professional variant best balances trust signals with differentiation. "
            "It emphasizes certification and expertise (filling a competitor gap) while maintaining accessibility. "
            "The CTA is action-oriented without feeling aggressive, appropriate for the trade.",
            "tokens_used": 180,
        }

    @staticmethod
    def _empty_selection() -> Dict[str, Any]:
        """Return empty selection when something fails."""
        return {
            "success": False,
            "selected_variant_id": "professional",
            "selected_variant": {},
            "reasoning": "Unable to select variant",
            "tokens_used": 0,
        }

    @staticmethod
    def _build_selection_prompt(
        variants: list, patterns: Dict[str, Any], business_name: str
    ) -> str:
        """Build the selection prompt for OpenAI."""
        gaps = patterns.get("differentiator_gaps", [])
        common_props = patterns.get("common_value_props", [])

        variants_summary = []
        for v in variants:
            variant_id = v.get("variant_id", "unknown")
            hero = v.get("hero", {})
            why_choose = v.get("why_choose_us", {})
            variants_summary.append(
                f"""
{variant_id.upper()}:
- Hero Headline: {hero.get('headline')}
- Why Choose Us Points: {', '.join([p.get('title') for p in why_choose.get('points', [])])}
"""
            )

        return f"""Select the best landing page variant for {business_name}.

Competitive Context:
- What competitors are doing (commodity): {', '.join(common_props[:4])}
- Opportunities to differentiate: {', '.join(gaps[:3])}

Variants to evaluate:
{''.join(variants_summary)}

Return a JSON object with:
{{
  "selected_variant_id": "professional|conversational|bold",
  "reasoning": "2-3 sentence explanation of why this variant will perform best"
}}

Evaluate on:
1. Differentiation from competitors (based on the gaps above)
2. Clarity of value proposition
3. CTA strength and urgency alignment
4. Tone appropriateness for the trade
5. Addressing customer pain points vs. competitor messaging

Return ONLY valid JSON, no other text."""
