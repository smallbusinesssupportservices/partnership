"""
GenerateLandingPageTool

Generates 3 landing page JSON variants (Professional/Conversational/Bold tones)
in a single OpenAI API call.

Each variant includes:
1. Hero section
2. Trust Strip
3. Services
4. Why Choose Us
5. Social Proof
6. Final CTA

Output matches the fixed template structure for PHP renderer.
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


class GenerateLandingPageTool(BaseTool):
    """
    Generate 3 landing page variants (tone variations).

    Input:
        patterns: dict — output from SynthesizePatternsTool
        business_name: str
        trade: str
        business_address: str

    Returns:
        {
            'variants': [
                {
                    'variant_id': 'professional|conversational|bold',
                    'tone': str,
                    'hero': {'headline', 'subheadline', 'cta_primary', 'phone_label'},
                    'trust_strip': {'signals': [...]},
                    'services': [{'name', 'description'}, ...],
                    'why_choose_us': {'headline', 'points': [{'title', 'body'}, ...]},
                    'social_proof': {'headline', 'testimonials': [...], 'review_summary'},
                    'final_cta': {'headline', 'body', 'button_text', 'urgency_line'}
                },
                ...
            ],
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
        patterns = kwargs.get("patterns")
        business_name = kwargs.get("business_name")
        trade = kwargs.get("trade")
        business_address = kwargs.get("business_address")

        if not patterns or not isinstance(patterns, dict):
            return {"valid": False, "error": "patterns dict is required"}

        if not business_name:
            return {"valid": False, "error": "business_name is required"}

        if not trade:
            return {"valid": False, "error": "trade is required"}

        return {"valid": True}

    def _execute(self, **kwargs) -> Dict[str, Any]:
        """Generate 3 landing page variants."""
        patterns = kwargs.get("patterns")
        business_name = kwargs.get("business_name")
        trade = kwargs.get("trade")
        business_address = kwargs.get("business_address", "Atlanta, GA")

        try:
            # Build generation prompt
            prompt = self._build_generation_prompt(
                patterns, business_name, trade, business_address
            )

            logger.info(f"Generating landing page variants for {business_name}")
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert copywriter and landing page designer. "
                        "Generate compelling, professional landing page content optimized for conversions.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.7,  # Higher temperature for creative variety across 3 tones
                max_tokens=2500,
                response_format={"type": "json_object"},
            )

            # Parse response
            result = json.loads(response.choices[0].message.content)
            tokens_used = response.usage.total_tokens

            return {
                "variants": result.get("variants", []),
                "tokens_used": tokens_used,
            }

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse generation response: {e}")
            return {
                "error": f"JSON parse error: {str(e)}",
                "variants": [],
                "tokens_used": 0,
            }
        except Exception as e:
            logger.error(f"Error generating landing page variants: {e}", exc_info=True)
            return {
                "error": str(e),
                "variants": [],
                "tokens_used": 0,
            }

    def _generate_mock_response(self, **kwargs) -> Dict[str, Any]:
        """Return realistic mock landing page variants."""
        business_name = kwargs.get("business_name", "Example Business")
        trade = kwargs.get("trade", "Service Provider")
        business_address = kwargs.get("business_address", "Your City, State")

        # Extract location from address (city, state format)
        parts = [p.strip() for p in business_address.split(",")]
        if len(parts) >= 2:
            # Format: "123 Main St, Denver, CO" -> "Denver, CO"
            location = parts[-2] + ", " + parts[-1]
        elif len(parts) == 1:
            # Format: "123 Main St" -> try to extract meaningful location
            addr_parts = parts[0].split()
            location = addr_parts[-1] if len(addr_parts) > 2 else "Your Area"
        else:
            location = "Your Area"

        return {
            "variants": [
                {
                    "variant_id": "professional",
                    "tone": "Professional and Trustworthy",
                    "hero": {
                        "headline": f"Expert {trade} Services for {location}",
                        "subheadline": "Licensed, insured, and dedicated to your satisfaction.",
                        "cta_primary": "Schedule Free Consultation",
                        "phone_label": "Call Now",
                    },
                    "trust_strip": {
                        "signals": [
                            "Licensed & Insured",
                            "10+ Years Experience",
                            "4.8★ Google Rating",
                            "Same-Day Service",
                        ]
                    },
                    "services": [
                        {
                            "name": "Service One",
                            "description": "Professional service with expert attention to detail.",
                        },
                        {
                            "name": "Service Two",
                            "description": "Comprehensive solution tailored to your needs.",
                        },
                        {
                            "name": "Service Three",
                            "description": "Reliable service you can depend on.",
                        },
                    ],
                    "why_choose_us": {
                        "headline": "Why Choose Us",
                        "points": [
                            {
                                "title": "Expert Technicians",
                                "body": "Our team brings years of certified experience to every job.",
                            },
                            {
                                "title": "Honest Pricing",
                                "body": "No hidden fees. Free estimates on all services.",
                            },
                            {
                                "title": "Satisfaction Guaranteed",
                                "body": "We stand behind our work with a service guarantee.",
                            },
                        ],
                    },
                    "social_proof": {
                        "headline": f"Trusted by Hundreds of {location} Families",
                        "testimonials": [
                            {
                                "quote": "Professional service, fair pricing, and quick response.",
                                "attribution": "Sarah M., " + location,
                            },
                            {
                                "quote": "They showed up when they said they would.",
                                "attribution": "Michael P., " + location,
                            },
                        ],
                        "review_summary": "4.8★ across 47 Google reviews",
                    },
                    "final_cta": {
                        "headline": "Ready for Expert Service?",
                        "body": "Contact us today for a free consultation. Same-day appointments available.",
                        "button_text": "Get Your Free Estimate",
                        "urgency_line": "Emergency service available 24/7",
                    },
                    "image_guidance": {
                        "hero_image": "Professional photo of technician in uniform at a job site, actively working",
                        "service_images": "Close-up photos of quality workmanship and installation in progress",
                        "supporting_sections": "Team photo section showing certified staff; optional before/after gallery"
                    },
                    "seo": {
                        "meta_title": f"Expert {trade} in {location} | {business_name}",
                        "meta_description": f"Professional {trade} services in {location}. Licensed and insured. Call for a free estimate.",
                        "h1_reinforcement": None,
                        "schema_org_type": "LocalBusiness",
                        "focus_keywords": [f"{trade} {location}", f"professional {trade}", "licensed insured"]
                    },
                },
                {
                    "variant_id": "conversational",
                    "tone": "Friendly and Approachable",
                    "hero": {
                        "headline": f"Quality {trade} You Can Trust",
                        "subheadline": "We treat your home like our own.",
                        "cta_primary": "Chat With Us",
                        "phone_label": "Give Us a Call",
                    },
                    "trust_strip": {
                        "signals": [
                            "Family Owned Since 2012",
                            "Certified & Bonded",
                            "Free Same-Day Quotes",
                            "24/7 Emergency Support",
                        ]
                    },
                    "services": [
                        {
                            "name": "Service One",
                            "description": "We handle this like it's our own home.",
                        },
                        {
                            "name": "Service Two",
                            "description": "Friendly service with no surprises.",
                        },
                        {
                            "name": "Service Three",
                            "description": "Fast, fair, and friendly.",
                        },
                    ],
                    "why_choose_us": {
                        "headline": "Here's Why Neighbors Choose Us",
                        "points": [
                            {
                                "title": "We Listen First",
                                "body": "We ask questions to understand what you really need.",
                            },
                            {
                                "title": "Fair Pricing",
                                "body": "No surprises—we explain everything upfront.",
                            },
                            {
                                "title": "Local and Personal",
                                "body": "We're your neighbors, and we care about your satisfaction.",
                            },
                        ],
                    },
                    "social_proof": {
                        "headline": "See What Your Neighbors Say",
                        "testimonials": [
                            {
                                "quote": "These folks are honest and fast. Highly recommended!",
                                "attribution": "Jessica T., " + location,
                            },
                            {
                                "quote": "Best experience I've had. Will call them again!",
                                "attribution": "David R., " + location,
                            },
                        ],
                        "review_summary": "4.8★ from 47 customers",
                    },
                    "final_cta": {
                        "headline": "Let's Get Started",
                        "body": "Reach out today for a free, no-obligation quote.",
                        "button_text": "Start Your Free Estimate",
                        "urgency_line": "Many same-day appointments available this week",
                    },
                    "image_guidance": {
                        "hero_image": "Warm photo of friendly technician with customer, showing approachable interaction",
                        "service_images": "Authentic photos showing work being done in customer homes, team helping",
                        "supporting_sections": "Team photo in casual setting; customer testimonial photos; community involvement images"
                    },
                    "seo": {
                        "meta_title": f"Quality {trade} You Can Trust | {business_name}",
                        "meta_description": f"We treat your home like our own. {trade} in {location} with family-owned service.",
                        "h1_reinforcement": None,
                        "schema_org_type": "LocalBusiness",
                        "focus_keywords": [f"trusted {trade}", f"{location} {trade} services", "family owned"]
                    },
                },
                {
                    "variant_id": "bold",
                    "tone": "Confident and Action-Driven",
                    "hero": {
                        "headline": f"Stop Settling for Mediocre {trade}",
                        "subheadline": "You deserve the best. And that's what we deliver.",
                        "cta_primary": "Get Your Solution Now",
                        "phone_label": "Call Immediately",
                    },
                    "trust_strip": {
                        "signals": [
                            "Rated #1 in Customer Satisfaction",
                            "Licensed, Bonded & Fully Insured",
                            f"Fastest Response Time in {location}",
                            "100% Satisfaction or Your Money Back",
                        ]
                    },
                    "services": [
                        {
                            "name": "Service One",
                            "description": "Premium service that outperforms expectations.",
                        },
                        {
                            "name": "Service Two",
                            "description": "The solution you've been looking for.",
                        },
                        {
                            "name": "Service Three",
                            "description": "Done right, the first time, every time.",
                        },
                    ],
                    "why_choose_us": {
                        "headline": "Here's What Sets Us Apart",
                        "points": [
                            {
                                "title": "Unmatched Expertise",
                                "body": "Years of specialized experience delivering results competitors can't match.",
                            },
                            {
                                "title": "Transparent & Direct",
                                "body": "No nonsense, no upsells—just honest assessment and real solutions.",
                            },
                            {
                                "title": "Results Guaranteed",
                                "body": "We back our work with an ironclad satisfaction guarantee.",
                            },
                        ],
                    },
                    "social_proof": {
                        "headline": f"{location}'s Customers Choose Us First",
                        "testimonials": [
                            {
                                "quote": "Finally found someone who actually knows what they're doing!",
                                "attribution": "Robert K., " + location,
                            },
                            {
                                "quote": "Worth every penny. No regrets.",
                                "attribution": "Amanda J., " + location,
                            },
                        ],
                        "review_summary": "4.8★ from 47 verified customers",
                    },
                    "final_cta": {
                        "headline": "Stop Wasting Time",
                        "body": "Get your free expert assessment today. Spots limited.",
                        "button_text": "Claim Your Free Assessment",
                        "urgency_line": "Same-day appointments filling up fast",
                    },
                    "image_guidance": {
                        "hero_image": "High-impact photo: expert at work showcasing mastery and results, strong professional presence",
                        "service_images": "Bold before/after transformations; high-quality shots of superior workmanship",
                        "supporting_sections": "Action-oriented imagery; team photos showing expertise and credentials; customer success transformations"
                    },
                    "seo": {
                        "meta_title": f"Best {trade} in {location} | Award-Winning {business_name}",
                        "meta_description": f"Get the best {trade} in {location}. Rated #1. Fast, reliable, guaranteed results.",
                        "h1_reinforcement": None,
                        "schema_org_type": "LocalBusiness",
                        "focus_keywords": [f"best {trade} {location}", f"top {trade}", "expert {trade}"]
                    },
                },
            ],
            "tokens_used": 1200,
        }

    @staticmethod
    def _build_generation_prompt(
        patterns: Dict[str, Any], business_name: str, trade: str, business_address: str
    ) -> str:
        """Build the generation prompt for OpenAI."""
        common_value_props = patterns.get("common_value_props", [])
        gaps = patterns.get("differentiator_gaps", [])
        trade_insights = patterns.get("trade_insights", "")
        design_patterns = patterns.get("design_patterns", {})
        image_patterns = patterns.get("image_patterns", {})

        # Build design guidance
        design_guidance = ""
        if design_patterns:
            primary_colors = design_patterns.get("common_primary_colors", [])
            secondary_colors = design_patterns.get("common_secondary_colors", [])
            fonts = design_patterns.get("common_fonts", [])
            design_strategy = design_patterns.get("design_strategy", "")

            design_guidance = f"""
Design Patterns from Competitors:
- Primary Colors: {', '.join(primary_colors) if primary_colors else 'Not specified'}
- Secondary Colors: {', '.join(secondary_colors) if secondary_colors else 'Not specified'}
- Common Fonts: {', '.join(fonts) if fonts else 'Not specified'}
- Design Strategy: {design_strategy}

IMPORTANT: Each variant should have a DIFFERENT color scheme/design approach:
- Professional variant: Use primary colors for trust and authority
- Conversational variant: Use warmer, more approachable color palette (derive from secondary colors or suggest lighter versions)
- Bold variant: Use high-contrast, action-oriented colors (derive from primary colors but more saturated)"""

        # Build image guidance
        image_guidance = ""
        if image_patterns:
            hero_image_type = image_patterns.get("typical_hero_image_type", "photo")
            common_subjects = image_patterns.get("common_image_subjects", [])
            team_photos_common = image_patterns.get("team_photos_common", False)
            before_after_common = image_patterns.get("before_after_common", False)
            recommended_strategy = image_patterns.get("recommended_image_strategy", "")

            image_guidance = f"""
Image Patterns from Competitors:
- Hero Image Type: {hero_image_type} (photo/illustration/background)
- Common Image Subjects: {', '.join(common_subjects) if common_subjects else 'Not specified'}
- Team Photos Common: {team_photos_common}
- Before/After Galleries Common: {before_after_common}
- Recommended Strategy: {recommended_strategy}

For each variant, provide an image_guidance object describing what images would be most impactful for the landing page."""

        # Build SEO guidance
        seo_guidance = ""
        seo_patterns = patterns.get("seo_patterns", {})
        if seo_patterns:
            title_format = seo_patterns.get("typical_title_format", "")
            desc_style = seo_patterns.get("meta_description_style", "")
            schema_types = seo_patterns.get("common_schema_types", [])
            keywords = seo_patterns.get("keyword_themes", [])
            h1_pattern = seo_patterns.get("h1_patterns", "")
            local_emphasis = seo_patterns.get("local_seo_emphasis", False)

            seo_guidance = f"""
SEO Patterns from Competitors:
- Title Format: {title_format}
- Meta Description Style: {desc_style}
- Common Schema Types: {', '.join(schema_types) if schema_types else 'LocalBusiness'}
- Keyword Themes: {', '.join(keywords) if keywords else 'Not specified'}
- H1 Pattern: {h1_pattern}
- Local SEO Emphasis: {local_emphasis} (include city in title/h1 if True)

For each variant, generate an seo object optimized for the tone of that variant."""

        return f"""Generate 3 compelling landing page variants for a {trade} business called {business_name}.

Business: {business_name}
Trade: {trade}
Location: {business_address}

Competitor Insights:
- Common Value Props: {', '.join(common_value_props[:5])}
- Opportunities (what competitors miss): {', '.join(gaps[:3])}
- Trade Insights: {trade_insights}{design_guidance}{image_guidance}{seo_guidance}

Generate 3 tone variants: Professional, Conversational, and Bold.

Each variant MUST output this EXACT JSON structure:
{{
  "variants": [
    {{
      "variant_id": "professional",
      "tone": "string describing tone",
      "hero": {{
        "headline": "Strong benefit headline (under 10 words)",
        "subheadline": "Supporting statement (1 sentence)",
        "cta_primary": "Action text for button",
        "phone_label": "Label for phone number"
      }},
      "trust_strip": {{
        "signals": ["Trust signal 1", "Trust signal 2", "Trust signal 3", "Trust signal 4"]
      }},
      "services": [
        {{"name": "Service name", "description": "1-sentence description"}},
        {{"name": "Service name", "description": "1-sentence description"}},
        {{"name": "Service name", "description": "1-sentence description"}}
      ],
      "why_choose_us": {{
        "headline": "Headline for this section",
        "points": [
          {{"title": "Point title", "body": "Why you vs competitor (2 sentences)"}},
          {{"title": "Point title", "body": "What problem you solve (2 sentences)"}},
          {{"title": "Point title", "body": "What risk you remove (2 sentences)"}}
        ]
      }},
      "social_proof": {{
        "headline": "Headline for social proof",
        "testimonials": [
          {{"quote": "Real-sounding quote", "attribution": "Name, Atlanta"}},
          {{"quote": "Real-sounding quote", "attribution": "Name, Atlanta"}}
        ],
        "review_summary": "e.g. '4.8★ across 47 Google reviews'"
      }},
      "final_cta": {{
        "headline": "Final CTA headline",
        "body": "CTA explanation (1-2 sentences)",
        "button_text": "Button text here",
        "urgency_line": "optional urgency phrase"
      }},
      "design": {{
        "primary_color": "#RRGGBB hex color for this variant",
        "secondary_color": "#RRGGBB hex color for this variant",
        "accent_color": "#RRGGBB hex color for buttons/highlights",
        "design_note": "Brief description of visual approach (e.g. 'Modern minimalist', 'Bold corporate', 'Warm and approachable')"
      }},
      "image_guidance": {{
        "hero_image": "Description of ideal hero image for this variant (e.g. 'Professional photo of technician at work site')",
        "service_images": "Description of service section images (e.g. 'Close-up photos of work being performed')",
        "supporting_sections": "Any other images recommended (e.g. 'Team photo in About section', 'Before/after gallery showing transformations')"
      }},
      "seo": {{
        "meta_title": "Under 60 chars. Format based on competitor pattern, matches variant tone",
        "meta_description": "Under 155 chars. Action-oriented, matches variant tone",
        "h1_reinforcement": "Optional H1 suggestion if different from hero headline (null if same)",
        "schema_org_type": "LocalBusiness|HomeAndConstructionBusiness|Plumber|HVACBusiness|ElectricalContractor — most specific",
        "focus_keywords": ["keyword phrase 1", "keyword phrase 2", "keyword phrase 3"]
      }}
    }},
    ... repeat for "conversational" and "bold" ...
  ]
}}

REQUIREMENTS:
- Each variant should DIFFERENTIATE from competitors based on the gaps identified
- Professional: formal, trustworthy, credential-focused
- Conversational: friendly, personal, neighbor-focused
- Bold: confident, action-oriented, urgency-driven
- All 3 should highlight different aspects of value (one emphasizes expertise, one emphasizes relationship, one emphasizes results)
- Make service names and descriptions specific to {trade}
- All trust signals, testimonials, and review summaries should feel authentic to {trade}
- Each "why_choose_us" point should directly address competitor gaps
- DESIGN: Each variant must have its OWN unique color scheme that differentiates it visually (primary, secondary, accent colors as hex codes)
- IMAGES: Each variant must have image_guidance describing what types of images would work best (based on competitor patterns provided)

Return ONLY valid JSON, no other text."""
