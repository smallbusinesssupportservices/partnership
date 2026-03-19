"""
GET /pages/{slug}

Public landing page renderer. No authentication required.
Returns rendered HTML for a landing page.
"""

import logging
from datetime import datetime

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from jinja2 import Environment, FileSystemLoader
from pathlib import Path

from app.services.page_manager import PageManager

logger = logging.getLogger(__name__)

router = APIRouter()

# Initialize Jinja2 environment
template_dir = Path(__file__).parent.parent / "templates"
jinja_env = Environment(loader=FileSystemLoader(str(template_dir)))


@router.get("/pages/{slug}", response_class=HTMLResponse)
async def get_landing_page_html(slug: str):
    """
    Render a landing page by slug.

    Returns: HTML response (no auth required, public page)
    """
    logger.info(f"Rendering page: {slug}")

    # Fetch page from database
    page = PageManager.get_page_by_slug(slug)
    if not page:
        logger.warning(f"Page not found: {slug}")
        raise HTTPException(status_code=404, detail="Page not found")

    # Convert page to dict
    page_dict = PageManager.to_dict(page)

    # Safely decode JSON fields with defaults
    hero = page_dict.get("hero") or {}
    trust_strip = page_dict.get("trust_strip") or {}
    services = page_dict.get("services") or []
    why_choose = page_dict.get("why_choose_us") or {}
    social_proof = page_dict.get("social_proof") or {}
    final_cta = page_dict.get("final_cta") or {}
    design = page_dict.get("design") or {}
    image_guidance = page_dict.get("image_guidance") or {}
    seo = page_dict.get("seo") or {}
    photo_urls = page_dict.get("photo_urls") or {}

    # Extract design colors with fallbacks
    primary_color = design.get("primary_color", "#1e40af")
    secondary_color = design.get("secondary_color", "#3b82f6")
    accent_color = design.get("accent_color", "#1e40af")

    # SEO tags
    seo_title = seo.get("meta_title", f"{page_dict['business_name']} | Professional Services")
    seo_description = seo.get("meta_description", hero.get("headline", "Professional Services"))

    # Prepare template context
    context = {
        "business_name": page_dict["business_name"],
        "hero": hero,
        "trust_strip": trust_strip,
        "services": services,
        "why_choose": why_choose,
        "social_proof": social_proof,
        "final_cta": final_cta,
        "design": design,
        "image_guidance": image_guidance,
        "seo": seo,
        "photo_urls": photo_urls,
        "primary_color": primary_color,
        "secondary_color": secondary_color,
        "accent_color": accent_color,
        "seo_title": seo_title,
        "seo_description": seo_description,
        "now": datetime.now(),
    }

    # Render template
    try:
        template = jinja_env.get_template("landing_page.html")
        html = template.render(**context)
        return html
    except Exception as e:
        logger.error(f"Template render failed for {slug}: {e}")
        raise HTTPException(status_code=500, detail="Failed to render page")
