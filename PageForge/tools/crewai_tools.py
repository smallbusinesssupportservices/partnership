"""
CrewAI BaseTool wrappers for existing tool functions.

Each wrapper inherits from crewai.tools.BaseTool and delegates to the
existing Python tool functions. Typed _run() signatures allow CrewAI
to auto-generate Pydantic args schemas.
"""

from crewai.tools import BaseTool
from typing import Dict, List, Any, Optional
import json
import logging

logger = logging.getLogger(__name__)

# ============================================================================
# HTML Cleaner Function - Remove non-content elements
# ============================================================================

def html_cleaner(html: str) -> Dict[str, Any]:
    """Clean HTML by removing scripts, styles, and non-content elements while preserving structure."""
    try:
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(html, 'lxml')

        # Remove script, style, noscript, svg tags
        for tag in soup.find_all(['script', 'style', 'noscript', 'svg']):
            tag.decompose()

        # Return cleaned HTML
        cleaned = str(soup)
        return {
            "cleaned_html": cleaned,
            "status": "success"
        }
    except Exception as e:
        logger.error(f"Error cleaning HTML: {e}")
        return {
            "cleaned_html": html,
            "status": "error",
            "error": str(e)
        }

# Import real tool implementations
try:
    from .css_downloader import css_downloader
except Exception as e:
    logger.warning(f"Could not import css_downloader: {e}")
    def css_downloader(*args, **kwargs):
        return {"error": "css_downloader not available"}

# Headless fetcher not used - using FetchCompetitorHtmlToolCrewAI instead
def headless_fetcher(*args, **kwargs):
    return {"error": "Use FetchCompetitorHtmlToolCrewAI instead"}

try:
    from .css_parser import css_parser
except Exception as e:
    logger.warning(f"Could not import css_parser: {e}")
    def css_parser(css_text: str) -> Dict[str, Any]:
        """Fallback CSS parser using regex."""
        import re

        # Extract colors
        color_pattern = r'#[0-9a-fA-F]{3,6}|rgb\([^)]+\)'
        colors = re.findall(color_pattern, css_text)[:5]

        # Extract fonts
        font_pattern = r'font-family:\s*["\']?([^";,]+)'
        fonts = list(set(re.findall(font_pattern, css_text)))[:3]

        # Extract common sizes
        size_pattern = r'font-size:\s*(\d+(?:px|em|rem|%)?)'
        sizes = re.findall(size_pattern, css_text)

        return {
            "primary_colors": colors[:2] if colors else [],
            "secondary_colors": colors[2:] if len(colors) > 2 else [],
            "fonts": fonts,
            "sizes": sizes[:3] if sizes else []
        }

try:
    from .sitemap_service_extractor import sitemap_service_extractor
except Exception as e:
    logger.warning(f"Could not import sitemap_service_extractor: {e}")
    def sitemap_service_extractor(homepage_url: str, timeout: int = 30) -> Dict[str, Any]:
        """Fallback sitemap service extractor (not available)."""
        return {"services": [], "source": "sitemap", "fetch_status": "not_available"}

try:
    from .dom_section_extractor import dom_section_extractor
except Exception as e:
    logger.warning(f"Could not import dom_section_extractor: {e}")
    def dom_section_extractor(html: str) -> Dict[str, Any]:
        """Fallback DOM section extractor using regex instead of phonenumbers."""
        import re
        from html.parser import HTMLParser

        class SectionExtractor(HTMLParser):
            def __init__(self):
                super().__init__()
                self.hero = {"title": "", "description": ""}
                self.services = []
                self.contact = {}
                self.ctas = []
                self.in_hero = False
                self.in_services = False
                self.current_text = ""

            def handle_starttag(self, tag, attrs):
                if tag in ("h1", "h2") and not self.in_hero:
                    self.in_hero = True
                if tag in ("h3",) and "service" in str(attrs).lower():
                    self.in_services = True
                if tag == "a" and any("contact" in str(v).lower() for _, v in attrs):
                    for _, v in attrs:
                        if v:
                            self.ctas.append(v)

            def handle_data(self, data):
                text = data.strip()
                if self.in_hero and text and not self.hero["title"]:
                    self.hero["title"] = text[:100]
                    self.in_hero = False

        extractor = SectionExtractor()
        try:
            extractor.feed(html[:5000])
        except:
            pass

        # Extract phone numbers with regex
        phone_pattern = r'\b(?:\+?1[-.]?)?\(?([0-9]{3})\)?[-.]?([0-9]{3})[-.]?([0-9]{4})\b'
        phones = re.findall(phone_pattern, html)

        # Extract emails
        email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
        emails = re.findall(email_pattern, html)

        if phones:
            extractor.contact["phone"] = f"{''.join(phones[0])}"
        if emails:
            extractor.contact["email"] = emails[0]

        return {
            "hero": extractor.hero,
            "services": extractor.services,
            "ctas": extractor.ctas,
            "contact": extractor.contact
        }

try:
    from .hero_visual_analyzer import hero_visual_analyzer
except Exception as e:
    logger.warning(f"Could not import hero_visual_analyzer: {e}")
    def hero_visual_analyzer(html: str) -> Dict[str, Any]:
        """Fallback hero visual analyzer using HTML structure analysis."""
        import re

        html_lower = html.lower()

        # Detect hero patterns
        has_hero = bool(re.search(r'<section|<div[^>]*hero|<div[^>]*banner|<div[^>]*jumbotron', html_lower))

        # Detect background image
        has_bg_image = bool(re.search(r'background-image|background:', html_lower))

        # Detect video
        has_video = bool(re.search(r'<video|youtube|vimeo', html_lower))

        # Detect overlay
        has_overlay = bool(re.search(r'overlay|gradient', html_lower))

        # Estimate brightness (simple heuristic)
        brightness = "unknown"

        return {
            "has_hero_section": has_hero,
            "hero_background_type": "video" if has_video else "image" if has_bg_image else "color",
            "has_overlay": has_overlay,
            "brightness": brightness,
            "primary_color": "unknown",
            "secondary_color": "unknown"
        }

try:
    from .layout_density_analyzer import layout_density_analyzer
except Exception as e:
    logger.warning(f"Could not import layout_density_analyzer: {e}")
    def layout_density_analyzer(html: str) -> Dict[str, Any]:
        """Fallback layout density analyzer using HTML structure."""
        import re

        # Count various HTML elements
        sections = len(re.findall(r'<section', html, re.I))
        divs = len(re.findall(r'<div', html, re.I))
        images = len(re.findall(r'<img', html, re.I))
        buttons = len(re.findall(r'<button|<a[^>]*class="btn', html, re.I))
        text_content = re.sub(r'<[^>]+>', '', html)
        word_count = len(text_content.split())

        # Estimate layout density
        total_elements = sections + divs + images + buttons
        density = "high" if total_elements > 100 else "medium" if total_elements > 30 else "low"

        return {
            "density": density,
            "sections": sections,
            "containers": divs,
            "images": images,
            "buttons": buttons,
            "estimated_word_count": word_count
        }

try:
    from .trust_signal_extractor import trust_signal_extractor
except Exception as e:
    logger.warning(f"Could not import trust_signal_extractor: {e}")
    def trust_signal_extractor(html: str) -> Dict[str, Any]:
        """Fallback trust signal extractor using regex."""
        import re

        html_lower = html.lower()

        return {
            "licensed": bool(re.search(r'\blicensed\b', html_lower)),
            "insured": bool(re.search(r'\binsured\b', html_lower)),
            "years_in_business": bool(re.search(r'(\d+)\s*years', html_lower)),
            "reviews": bool(re.search(r'review|rating|star', html_lower)),
            "certifications": bool(re.search(r'certif|award|accredit', html_lower)),
            "associations": bool(re.search(r'member|association|bbb', html_lower)),
            "guarantees": bool(re.search(r'guarantee|warranty|promise', html_lower)),
            "emergency_service": bool(re.search(r'emergency|24/7|24 hours', html_lower))
        }

def google_places_competitor_search(*args, **kwargs):
    return {"error": "google_places_competitor_search requires Google API key"}

def competitor_profile_collector_tool(*args, **kwargs):
    return {"error": "Use CompetitorProfileCollectorCrew instead"}


class HeadlessFetcherTool(BaseTool):
    """Fetch rendered HTML and screenshot from a URL using headless browser."""
    name: str = "headless_fetcher"
    description: str = "Fetch fully rendered HTML and full-page screenshot from a website URL using a headless Chromium browser"

    def _run(self, url: str, timeout: int = 15000) -> Dict[str, Any]:
        """
        Fetch HTML and screenshot from URL.

        Args:
            url: The website URL to fetch
            timeout: Timeout in milliseconds

        Returns:
            Dictionary with url, html, network_css list, and base64_png screenshot
        """
        return headless_fetcher(url, timeout)


class CssDownloaderTool(BaseTool):
    """Download and collect CSS from a website."""
    name: str = "css_downloader"
    description: str = "Download external and inline CSS stylesheets from HTML, returning combined CSS text"

    def _run(self, base_url: str, html: str, network_css: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Download CSS from HTML document.

        Args:
            base_url: Base URL for resolving relative stylesheet links
            html: HTML content
            network_css: List of CSS URLs captured from network requests

        Returns:
            Dictionary with css_urls list and css_text (combined CSS)
        """
        return css_downloader(base_url, html, network_css or [])


class CssParserTool(BaseTool):
    """Parse CSS to extract colors, fonts, and variables."""
    name: str = "css_parser"
    description: str = "Parse CSS text to extract color palettes, font families, and CSS variables"

    def _run(self, css_text: str) -> Dict[str, Any]:
        """
        Parse CSS for design elements.

        Args:
            css_text: CSS content as string

        Returns:
            Dictionary with unique_colors, primary_color, color_frequency, fonts, css_variables
        """
        return css_parser(css_text)


class DomSectionExtractorTool(BaseTool):
    """Extract structured sections from HTML DOM."""
    name: str = "dom_section_extractor"
    description: str = "Extract structured content sections (hero, services, contact, CTAs) from HTML DOM"

    def _run(self, html: str) -> Dict[str, Any]:
        """
        Extract sections from HTML.

        Args:
            html: HTML content

        Returns:
            Dictionary with hero, navigation, services, cta_buttons, contact sections
        """
        return dom_section_extractor(html)


class FetchAndExtractWebsiteSectionsTool(BaseTool):
    """Fetch and extract website sections in one tool (avoids HTML in context)."""
    name: str = "fetch_and_extract_sections"
    description: str = "Fetch website HTML from URL and extract sections in one operation (hero, services, CTAs, contact) without passing large HTML through context"

    def _run(self, url: str, timeout: int = 30, discover_services: bool = True) -> Dict[str, Any]:
        """
        Fetch HTML and extract sections in single operation.
        If services are not found on homepage and discover_services is True,
        automatically attempt to discover services via sitemap.

        Args:
            url: The website URL to analyze
            timeout: HTTP request timeout in seconds (default 30 to handle slow sites)
            discover_services: If True, automatically search sitemap for services if homepage has none

        Returns:
            Dictionary with extracted sections (hero, navigation, services, cta_buttons, contact)
        """
        import requests
        import time

        try:
            # Fetch the HTML with realistic browser headers and retry logic
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Accept-Encoding': 'gzip, deflate',
                'Referer': 'https://www.google.com/',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            }

            # Retry with exponential backoff for transient errors
            max_retries = 2
            for attempt in range(max_retries + 1):
                try:
                    response = requests.get(url, timeout=timeout, headers=headers, allow_redirects=True)
                    response.raise_for_status()
                    html = response.text
                    break
                except requests.exceptions.HTTPError as e:
                    if response.status_code == 403 and attempt < max_retries:
                        # 403 Forbidden - retry with slight delay
                        time.sleep(0.5 * (attempt + 1))
                        continue
                    raise
                except requests.exceptions.Timeout:
                    if attempt < max_retries:
                        time.sleep(0.5 * (attempt + 1))
                        continue
                    raise

            # Extract sections directly - don't return HTML
            result = dom_section_extractor(html, base_url=url)
            result["url"] = url
            result["fetch_status"] = "success"

            # Log what was found on homepage
            logger.info(f"Homepage extraction: {len(result.get('services', []))} services found")

            # If no services found and discovery enabled, try sitemap with navigation fallback
            if discover_services and (not result.get("services") or len(result["services"]) == 0):
                logger.info(f"[SERVICE DISCOVERY] No services on homepage, attempting auto-discovery...")
                try:
                    # Pass navigation links as fallback for sitemap discovery
                    nav_links = result.get("navigation", [])
                    logger.info(f"[SERVICE DISCOVERY] Navigation links available: {nav_links}")

                    sitemap_result = sitemap_service_extractor(url, timeout, nav_links)
                    logger.info(f"[SERVICE DISCOVERY] Discovery result: {sitemap_result}")

                    if sitemap_result.get("services") and len(sitemap_result["services"]) > 0:
                        result["services"] = sitemap_result["services"]
                        result["services_source"] = "discovered"
                        result["discovery_metadata"] = sitemap_result
                        logger.info(f"[SERVICE DISCOVERY SUCCESS] Found {len(sitemap_result['services'])} services: {sitemap_result['services']}")
                    else:
                        logger.info(f"[SERVICE DISCOVERY] Discovery returned 0 services")
                except Exception as e:
                    logger.error(f"[SERVICE DISCOVERY ERROR] Exception: {e}")
                    import traceback
                    logger.error(traceback.format_exc())
                    # Don't fail - just keep the empty services list
            else:
                logger.info(f"[SERVICE DISCOVERY] Skipped (discover_services={discover_services})")

            return result

        except requests.RequestException as e:
            logger.warning(f"Failed to fetch {url}: {str(e)}")
            return {
                "url": url,
                "fetch_status": "error",
                "fetch_error": f"HTTP error: {str(e)}",
                "hero": {"headline": "", "subheadline": ""},
                "navigation": [],
                "services": [],
                "cta_buttons": [],
                "contact": {}
            }
        except Exception as e:
            logger.warning(f"Error analyzing {url}: {str(e)}")
            return {
                "url": url,
                "fetch_status": "error",
                "fetch_error": f"Error: {str(e)}",
                "hero": {"headline": "", "subheadline": ""},
                "navigation": [],
                "services": [],
                "cta_buttons": [],
                "contact": {}
            }


class EnhancedServiceExtractorTool(BaseTool):
    """Fetch services from linked pages if not found on homepage."""
    name: str = "extract_services_from_linked_pages"
    description: str = "If homepage services are empty, fetch and extract services from /services or related pages found in navigation"

    def _run(self, homepage_url: str, navigation_links: List[str], initial_services: List[str], timeout: int = 30) -> Dict[str, Any]:
        """
        Extract services from linked pages if homepage has no services.

        Args:
            homepage_url: Base URL to resolve relative links against
            navigation_links: List of navigation link URLs/paths found on homepage
            initial_services: Services already found on homepage
            timeout: HTTP request timeout in seconds (default 30 to handle slow sites)

        Returns:
            Dictionary with combined services from all pages checked
        """
        import requests
        from urllib.parse import urljoin

        # If services already found on homepage, skip checking links
        if initial_services and len([s for s in initial_services if s and s.strip()]) > 0:
            logger.debug(f"Services found on homepage ({len(initial_services)} items), skipping linked pages")
            return {
                "services": initial_services,
                "source": "homepage",
                "pages_checked": 0,
                "fetch_status": "success"
            }

        logger.debug(f"No services on homepage. Checking {len(navigation_links)} navigation links for service pages...")

        # Look for service-related links in navigation
        service_keywords = ["service", "offer", "solution", "product", "package", "plan", "help", "support", "consulting"]
        service_candidates = []

        for link in navigation_links:
            link_lower = link.lower() if isinstance(link, str) else ""
            if any(keyword in link_lower for keyword in service_keywords):
                service_candidates.append(link)

        # Try to fetch up to 3 candidate pages
        import time
        all_services = []
        pages_checked = 0
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Referer': 'https://www.google.com/',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1'
        }

        for candidate in service_candidates[:3]:
            try:
                # Resolve relative URLs to absolute URLs
                full_url = urljoin(homepage_url, candidate) if not candidate.startswith('http') else candidate
                logger.debug(f"Fetching services from: {full_url}")

                # Retry logic for transient errors
                max_retries = 2
                for attempt in range(max_retries + 1):
                    try:
                        response = requests.get(full_url, timeout=timeout, headers=headers, allow_redirects=True)
                        response.raise_for_status()
                        break
                    except requests.exceptions.HTTPError as e:
                        if response.status_code == 403 and attempt < max_retries:
                            time.sleep(0.5 * (attempt + 1))
                            continue
                        raise
                    except requests.exceptions.Timeout:
                        if attempt < max_retries:
                            time.sleep(0.5 * (attempt + 1))
                            continue
                        raise

                # Extract sections from the linked page
                extracted = dom_section_extractor(response.text)

                if extracted.get("services") and len(extracted["services"]) > 0:
                    all_services.extend(extracted["services"])
                    pages_checked += 1
                    logger.debug(f"Found {len(extracted['services'])} services on {full_url}")

            except Exception as e:
                logger.debug(f"Could not fetch {candidate}: {str(e)}")
                pass  # Skip failed pages, try next one

        # Return combined services (prefer linked pages if found, else original)
        combined_services = all_services if all_services else initial_services
        source = "linked_pages" if all_services else "homepage"

        logger.debug(f"Service extraction complete: {len(combined_services)} total services from {source} (checked {pages_checked} linked pages)")

        return {
            "services": combined_services,
            "source": source,
            "pages_checked": pages_checked,
            "fetch_status": "success"
        }


class HeroVisualAnalyzerTool(BaseTool):
    """Analyze hero section visual characteristics from screenshot."""
    name: str = "hero_visual_analyzer"
    description: str = "Analyze hero section visual characteristics (colors, brightness, background type) from a base64 PNG screenshot"

    def _run(self, base64_png: str) -> Dict[str, Any]:
        """
        Analyze hero visual elements.

        Args:
            base64_png: Base64-encoded PNG screenshot

        Returns:
            Dictionary with hero_background_type, hero_dominant_colors, hero_brightness
        """
        return hero_visual_analyzer(base64_png)


class LayoutDensityAnalyzerTool(BaseTool):
    """Analyze page layout structure and density."""
    name: str = "layout_density_analyzer"
    description: str = "Analyze page layout structure including section count, image density, CTA buttons, and word count"

    def _run(self, html: str) -> Dict[str, Any]:
        """
        Analyze layout structure.

        Args:
            html: HTML content

        Returns:
            Dictionary with dom_nodes, sections, images, cta_buttons, word_count, layout_type
        """
        return layout_density_analyzer(html)


class TrustSignalExtractorTool(BaseTool):
    """Extract trust signals and credibility indicators from HTML."""
    name: str = "trust_signal_extractor"
    description: str = "Extract trust signals (licenses, insurance, years in business, reviews, certifications) from HTML content"

    def _run(self, html: str) -> Dict[str, Any]:
        """
        Extract trust signals.

        Args:
            html: HTML content

        Returns:
            Dictionary with trust_signals (dict of boolean indicators), rating, review_count
        """
        return trust_signal_extractor(html)


class GooglePlacesCompetitorSearchTool(BaseTool):
    """Search for competitor businesses using Google Places API."""
    name: str = "google_places_competitor_search"
    description: str = "Search for competitor businesses in a specific trade and zip code using Google Places API"

    def _run(self, trade: str, zip_code: str, api_key: str, max_competitors: int = 10) -> Dict[str, Any]:
        """
        Search for competitors.

        Args:
            trade: Trade/profession keyword (e.g., 'HVAC', 'plumbing')
            zip_code: Zip code to search in
            api_key: Google Places API key
            max_competitors: Maximum number of competitors to return

        Returns:
            Dictionary with trade, zip_code, competitors list (each with name, domain, rating, review_count)
        """
        return google_places_competitor_search(trade, zip_code, api_key, max_competitors)


class CompetitorProfileCollectorToolWrapper(BaseTool):
    """Collect website profiles for multiple competitors in parallel."""
    name: str = "competitor_profile_collector"
    description: str = "Collect website intelligence profiles for multiple competitor domains by running website extraction in parallel"

    def _run(self, competitors: List[Dict[str, Any]], max_workers: int = 5) -> Dict[str, Any]:
        """
        Collect competitor profiles.

        Args:
            competitors: List of competitor dicts with 'domain' field
            max_workers: Number of parallel workers

        Returns:
            Dictionary with competitor_profiles list (each has domain and website_profile)
        """
        # Import here to avoid circular dependency
        from website_extraction_crew_module import WebsiteExtractionCrew

        return competitor_profile_collector_tool(
            competitors,
            website_extraction_crew=None,  # Will be passed by the orchestrator
            max_workers=max_workers
        )


class FetchCompetitorHtmlToolCrewAI(BaseTool):
    """Fetch and parse HTML from a competitor website (CrewAI compatible version)."""
    name: str = "fetch_competitor_html"
    description: str = "Fetch and parse HTML from a competitor website URL using HTTP requests"

    def _run(self, url: str, timeout: int = 10) -> Dict[str, Any]:
        """
        Fetch HTML from competitor website.

        Args:
            url: The website URL to fetch
            timeout: HTTP request timeout in seconds

        Returns:
            Dictionary with url, title, headings, meta_description, cta_texts, body_text, fetch_error
        """
        import requests
        from html.parser import HTMLParser

        try:
            # Fetch the HTML
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            response = requests.get(url, timeout=timeout, headers=headers)
            response.raise_for_status()
            html = response.text

            # Parse title
            title = ""
            if "<title>" in html:
                start = html.find("<title>") + 7
                end = html.find("</title>")
                if end > start:
                    title = html[start:end].strip()

            # Extract headings and text
            class HTMLExtractor(HTMLParser):
                def __init__(self):
                    super().__init__()
                    self.headings = []
                    self.paragraphs = []
                    self.in_heading = False
                    self.in_p = False
                    self.current_text = ""
                    self.in_body = False

                def handle_starttag(self, tag, attrs):
                    if tag == "body":
                        self.in_body = True
                    elif tag in ("h1", "h2", "h3") and self.in_body:
                        self.in_heading = True
                    elif tag == "p" and self.in_body:
                        self.in_p = True
                        self.current_text = ""

                def handle_endtag(self, tag):
                    if tag in ("h1", "h2", "h3"):
                        if self.current_text.strip():
                            self.headings.append(self.current_text.strip())
                        self.in_heading = False
                        self.current_text = ""
                    elif tag == "p":
                        if self.current_text.strip():
                            self.paragraphs.append(self.current_text.strip())
                        self.in_p = False
                        self.current_text = ""

                def handle_data(self, data):
                    if self.in_heading or self.in_p:
                        self.current_text += data.strip() + " "

            extractor = HTMLExtractor()
            extractor.feed(html)

            # Get meta description
            meta_desc = ""
            if 'name="description"' in html:
                start = html.find('name="description"')
                content_start = html.find('content="', start)
                if content_start > 0:
                    content_start += 9
                    content_end = html.find('"', content_start)
                    meta_desc = html[content_start:content_end]

            return {
                "url": url,
                "title": title,
                "headings": extractor.headings[:20],  # Limit to 20
                "meta_description": meta_desc,
                "body_text": " ".join(extractor.paragraphs)[:3000],  # Limit text
                "html": html,  # Raw HTML for dom_section_extractor
                "fetch_error": None
            }

        except requests.RequestException as e:
            logger.warning(f"Failed to fetch {url}: {str(e)}")
            return {
                "url": url,
                "title": "",
                "headings": [],
                "meta_description": "",
                "body_text": "",
                "html": "",
                "fetch_error": f"HTTP error: {str(e)}"
            }
        except Exception as e:
            logger.warning(f"Error parsing {url}: {str(e)}")
            return {
                "url": url,
                "title": "",
                "headings": [],
                "meta_description": "",
                "body_text": "",
                "html": "",
                "fetch_error": f"Parse error: {str(e)}"
            }


class HtmlCleanerToolCrewAI(BaseTool):
    """Clean HTML by removing scripts, styles, and non-content elements."""
    name: str = "clean_html"
    description: str = "Remove scripts, styles, and non-content elements from HTML while preserving structure for analysis"

    def _run(self, html: str) -> Dict[str, Any]:
        """
        Clean HTML document.

        Args:
            html: Raw HTML content

        Returns:
            Dictionary with cleaned_html and status
        """
        return html_cleaner(html)


class SitemapServiceExtractorTool(BaseTool):
    """Discover and extract services from service pages using sitemap and navigation."""
    name: str = "discover_services_via_sitemap"
    description: str = "Discover service pages using website sitemap (XML or HTML) with fallback to navigation links, then extract services from the most relevant page"

    def _run(self, homepage_url: str, timeout: int = 30, navigation_links: Optional[List[str]] = None) -> Dict[str, Any]:
        """
        Extract services by discovering service pages via sitemap or navigation.

        Args:
            homepage_url: Website URL to analyze
            timeout: HTTP request timeout in seconds (default 30)
            navigation_links: Optional list of navigation menu items for fallback discovery

        Returns:
            Dictionary with services list and discovery metadata
        """
        return sitemap_service_extractor(homepage_url, timeout, navigation_links)
