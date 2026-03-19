"""
Sitemap-based service page discovery tool.

Discovers service pages by:
1. Checking for sitemap.xml or sitemap.html
2. Parsing the sitemap for service-related URLs
3. Fetching and extracting services from the most relevant page
"""

import requests
import re
import logging
from typing import Dict, Any, List, Optional
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)


def extract_urls_from_sitemap_xml(sitemap_url: str, timeout: int = 30) -> List[str]:
    """
    Parse sitemap.xml and extract all URLs.

    Args:
        sitemap_url: URL to the sitemap.xml
        timeout: Request timeout in seconds

    Returns:
        List of URLs from the sitemap
    """
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        response = requests.get(sitemap_url, timeout=timeout, headers=headers)
        response.raise_for_status()

        # Parse XML
        soup = BeautifulSoup(response.text, 'xml')

        # Extract all <loc> elements (standard sitemap format)
        urls = []
        for loc in soup.find_all('loc'):
            url = loc.get_text(strip=True)
            if url:
                urls.append(url)

        return urls
    except Exception as e:
        logger.debug(f"Failed to parse sitemap XML {sitemap_url}: {e}")
        return []


def extract_urls_from_sitemap_html(sitemap_url: str, timeout: int = 30) -> List[str]:
    """
    Parse sitemap.html (HTML-based sitemap) and extract links.

    Args:
        sitemap_url: URL to the sitemap.html
        timeout: Request timeout in seconds

    Returns:
        List of URLs from the sitemap
    """
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        response = requests.get(sitemap_url, timeout=timeout, headers=headers)
        response.raise_for_status()

        soup = BeautifulSoup(response.text, 'html.parser')

        # Extract all links
        urls = []
        for link in soup.find_all('a', href=True):
            url = link.get('href', '').strip()
            if url and (url.startswith('http') or url.startswith('/')):
                urls.append(url)

        return urls
    except Exception as e:
        logger.debug(f"Failed to parse sitemap HTML {sitemap_url}: {e}")
        return []


def find_service_pages(urls: List[str], base_url: str) -> List[str]:
    """
    Filter URLs to find likely service pages.

    Args:
        urls: List of all URLs from sitemap
        base_url: Base domain URL (for resolving relative URLs)

    Returns:
        List of likely service page URLs, sorted by relevance
    """
    # Keywords that indicate a service page
    service_keywords = [
        'service', 'services', 'offering', 'offerings',
        'product', 'products', 'solution', 'solutions',
        'what', 'we', 'do', 'how', 'help',
        'pricing', 'plans', 'packages', 'specialization',
        'expertise', 'capabilities', 'features', 'benefits'
    ]

    service_pages = []

    for url in urls:
        # Resolve relative URLs
        if not url.startswith('http'):
            url = urljoin(base_url, url)

        url_lower = url.lower()
        path = urlparse(url).path.lower()

        # Skip common non-service pages
        if any(skip in path for skip in ['/blog', '/news', '/press', '/contact', '/about', '/home', '/admin', '/cart', '/checkout', '/login']):
            continue

        # Check if URL contains service keywords
        keyword_count = sum(1 for keyword in service_keywords if keyword in path)

        if keyword_count > 0:
            service_pages.append((url, keyword_count))

    # Sort by keyword count (descending) - more keywords = more relevant
    service_pages.sort(key=lambda x: x[1], reverse=True)

    # Return just the URLs
    return [url for url, _ in service_pages]


def sitemap_service_extractor(homepage_url: str, timeout: int = 30, navigation_links: List[str] = None) -> Dict[str, Any]:
    """
    Extract services from a website using multi-strategy discovery.

    Strategy:
    1. Attempt to fetch /sitemap.xml or /sitemap.html
    2. If sitemap found, use it to find service pages
    3. If no sitemap OR sitemap didn't find services, fall back to navigation-based discovery
    4. Fetch the most relevant service page and extract services

    Args:
        homepage_url: The website's homepage URL (or any page from the domain)
        timeout: Request timeout in seconds
        navigation_links: Optional list of navigation menu items to use as fallback

    Returns:
        Dictionary with services list and metadata
    """
    from .dom_section_extractor import dom_section_extractor

    try:
        # Normalize the URL
        if not homepage_url.startswith('http'):
            homepage_url = 'https://' + homepage_url

        # Parse domain
        parsed = urlparse(homepage_url)
        base_domain = f"{parsed.scheme}://{parsed.netloc}"

        logger.info(f"Starting service discovery for {base_domain}")

        # Try to fetch sitemap.xml first
        sitemap_urls = []
        sitemap_found = False

        sitemap_xml_url = urljoin(base_domain, '/sitemap.xml')
        logger.debug(f"Checking sitemap.xml: {sitemap_xml_url}")

        sitemap_urls = extract_urls_from_sitemap_xml(sitemap_xml_url, timeout)
        if sitemap_urls:
            sitemap_found = True
            logger.info(f"Found {len(sitemap_urls)} URLs in sitemap.xml")
        else:
            # Try sitemap.html
            sitemap_html_url = urljoin(base_domain, '/sitemap.html')
            logger.debug(f"Checking sitemap.html: {sitemap_html_url}")
            sitemap_urls = extract_urls_from_sitemap_html(sitemap_html_url, timeout)
            if sitemap_urls:
                sitemap_found = True
                logger.info(f"Found {len(sitemap_urls)} URLs in sitemap.html")

        # Find service-related pages (from sitemap if available)
        service_pages = []
        if sitemap_urls:
            service_pages = find_service_pages(sitemap_urls, base_domain)
            logger.info(f"Identified {len(service_pages)} service-related pages from sitemap")

        # If sitemap didn't find service pages, use navigation links as fallback
        if not service_pages and navigation_links:
            logger.debug(f"No service pages from sitemap, using {len(navigation_links)} navigation links")
            service_keywords = ["service", "services", "offering", "offerings", "product", "products", "solution", "solutions"]

            for nav_item in navigation_links:
                nav_lower = nav_item.lower() if isinstance(nav_item, str) else ""
                if any(keyword in nav_lower for keyword in service_keywords):
                    # Construct possible URL from navigation text
                    # Try common URL patterns: /services, /service, etc.
                    for keyword in service_keywords:
                        if keyword in nav_lower:
                            potential_urls = [
                                urljoin(base_domain, f"/{keyword}"),
                                urljoin(base_domain, f"/{keyword}/"),
                                urljoin(base_domain, f"/{keyword}.html"),
                                urljoin(base_domain, f"/{keyword.rstrip('s')}"),  # Singular form
                            ]
                            service_pages.extend(potential_urls)
                            break

            service_pages = list(dict.fromkeys(service_pages))  # Remove duplicates
            logger.info(f"Generated {len(service_pages)} URLs from navigation links")

        if not service_pages:
            logger.debug("No service pages found from any source")
            return {
                "services": [],
                "source": "discovery",
                "sitemap_found": sitemap_found,
                "service_pages_found": 0,
                "pages_checked": 0,
                "fetch_status": "no_services_pages"
            }

        logger.info(f"Checking {len(service_pages)} potential service pages (max 3)")

        # Try to fetch and extract services from the most relevant pages (top 3)
        all_services = []
        pages_checked = 0

        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Referer': 'https://www.google.com/',
            'Connection': 'keep-alive'
        }

        for service_page_url in service_pages[:3]:  # Check top 3 candidates
            try:
                logger.debug(f"Fetching service page: {service_page_url}")
                response = requests.get(service_page_url, timeout=timeout, headers=headers)
                response.raise_for_status()

                # Extract services from this page
                extracted = dom_section_extractor(response.text)

                if extracted.get("services") and len(extracted["services"]) > 0:
                    all_services.extend(extracted["services"])
                    pages_checked += 1
                    logger.info(f"Found {len(extracted['services'])} services on {service_page_url}")
                    # If we found services, no need to check more pages
                    break

            except requests.RequestException as e:
                logger.debug(f"Failed to fetch {service_page_url}: {e}")
                continue

        return {
            "services": list(dict.fromkeys(all_services)),  # Remove duplicates
            "source": "discovery",
            "sitemap_found": sitemap_found,
            "service_pages_found": len(service_pages),
            "pages_checked": pages_checked,
            "fetch_status": "success"
        }

    except Exception as e:
        logger.error(f"Error in service discovery: {e}")
        import traceback
        logger.debug(traceback.format_exc())
        return {
            "services": [],
            "source": "discovery",
            "fetch_status": "error",
            "error": str(e),
            "pages_checked": 0
        }
