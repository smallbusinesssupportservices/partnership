"""
PexelsPhotoTool

Fetches a single stock photo URL from the Pexels API for a given search query.
Used by LandingPageCrewMember to cache real photos at generation time.

API key configured via PIXELS_IMAGE_API in .env
"""

import logging
import requests
from typing import Optional

logger = logging.getLogger(__name__)

PEXELS_SEARCH_URL = "https://api.pexels.com/v1/search"


def fetch_pexels_photo(query: str) -> Optional[str]:
    """
    Fetch a single landscape photo URL from Pexels for the given search query.

    Args:
        query: Search query string (e.g. "HVAC technician at work site")

    Returns:
        Photo URL string (large: ~1280px wide) or None if fetch fails/key missing.
    """
    from app.config import settings
    api_key = settings.PIXELS_IMAGE_API
    if not api_key:
        logger.warning("PIXELS_IMAGE_API not configured; skipping photo fetch")
        return None

    # Truncate to 60 chars — Pexels works best with short, focused queries
    short_query = query[:60].split(",")[0].strip()

    try:
        response = requests.get(
            PEXELS_SEARCH_URL,
            headers={
                "Authorization": api_key,
                "User-Agent": "PageForge/1.0",
            },
            params={
                "query": short_query,
                "per_page": 1,
                "orientation": "landscape",
            },
            timeout=10,
        )
        response.raise_for_status()
        data = response.json()

        photos = data.get("photos", [])
        if not photos:
            logger.warning(f"No Pexels photos found for query: '{short_query}'")
            return None

        url = photos[0]["src"]["large"]
        logger.info(f"Pexels photo fetched for '{short_query}': {url}")
        return url

    except requests.RequestException as e:
        logger.warning(f"Pexels API request failed for '{short_query}': {e}")
        return None
    except (KeyError, IndexError) as e:
        logger.warning(f"Unexpected Pexels API response for '{short_query}': {e}")
        return None
