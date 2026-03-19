from bs4 import BeautifulSoup
import re

# Try to import phonenumbers, fall back to regex if not available
try:
    import phonenumbers
    PHONENUMBERS_AVAILABLE = True
except ImportError:
    PHONENUMBERS_AVAILABLE = False


def extract_phone_numbers(text):

    phones = []

    if PHONENUMBERS_AVAILABLE:
        for match in phonenumbers.PhoneNumberMatcher(text, "US"):
            phones.append(phonenumbers.format_number(
                match.number,
                phonenumbers.PhoneNumberFormat.NATIONAL
            ))
    else:
        # Fallback: regex for US phone numbers with word boundaries
        # Match patterns: (678) 552-2259, 678-552-2259, 678.552.2259, etc.
        phone_pattern = r'\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}'
        for match in re.finditer(phone_pattern, text):
            phone = match.group(0).strip()
            # Filter out false positives: numbers that look like version numbers
            if not re.match(r'^\d{1,2}\.\d{1,2}\.\d{4}$', phone):  # Not a version number
                # Normalize to (XXX) XXX-XXXX format
                digits = re.sub(r'\D', '', phone)  # Extract just digits
                if len(digits) == 10:  # Valid US phone number
                    normalized = f"({digits[0:3]}) {digits[3:6]}-{digits[6:10]}"
                    phones.append(normalized)

    # Remove duplicates while preserving order
    seen = set()
    unique_phones = []
    for phone in phones:
        if phone not in seen:
            seen.add(phone)
            unique_phones.append(phone)

    return unique_phones


def extract_emails(text):

    return list(set(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)))


def extract_cta_buttons(soup):

    ctas = []

    # Strategy 1: Look for Elementor button widgets first (most reliable)
    for btn in soup.find_all("a", class_="elementor-button"):
        text = btn.get_text(strip=True)
        if text and len(text) < 80:
            ctas.append(text)

    # Strategy 2: If no Elementor buttons, look for buttons with CTA keywords
    if not ctas:
        keywords = ["call", "schedule", "book", "request", "quote", "contact", "get started", "apply", "start", "service"]

        for btn in soup.find_all(["a", "button"]):
            text = btn.get_text(strip=True)

            if not text or len(text) > 80:  # Skip empty or very long text
                continue

            text_lower = text.lower()

            if any(keyword in text_lower for keyword in keywords):
                ctas.append(text)

    return list(dict.fromkeys(ctas))  # Remove duplicates while preserving order


def extract_navigation(soup):

    nav_items = []

    # Look for nav tag first (standard HTML5)
    nav = soup.find("nav")
    if nav:
        for link in nav.find_all("a"):
            text = link.get_text(strip=True)
            if text and len(text) > 2:  # Avoid empty/single char
                nav_items.append(text)

    # Look for Elementor nav-menu widgets (WordPress/Elementor sites)
    if not nav_items:
        elementor_nav = soup.find("nav", class_="elementor-nav-menu__container")
        if elementor_nav:
            for link in elementor_nav.find_all("a", class_="elementor-item"):
                text = link.get_text(strip=True)
                if text and len(text) > 2:
                    nav_items.append(text)

    # Fall back to header elements for navigation links
    if not nav_items:
        header = soup.find("header")
        if header:
            for link in header.find_all("a"):
                text = link.get_text(strip=True)
                if text and len(text) > 2:
                    nav_items.append(text)

    return list(dict.fromkeys(nav_items))  # Remove duplicates while preserving order


def extract_services(soup):

    services = []

    keywords = ["service", "services", "hvac", "electrical", "plumbing", "handyman", "heating", "cooling"]

    # Look for h4 tags (common in service listings)
    for header in soup.find_all(["h2", "h3", "h4"]):
        text = header.get_text(strip=True)
        text_lower = text.lower()

        # Check if header matches service keywords
        if any(k in text_lower for k in keywords):
            # Check if this looks like a service name (not a section title)
            if text and len(text) < 50:  # Service names are usually short
                services.append(text)

        # Also extract services from parent sections with "services" in title
        if "service" in text_lower:
            section = header.find_parent()
            if section:
                for li in section.find_all("li"):
                    service_text = li.get_text(strip=True)
                    if service_text and len(service_text) < 100:
                        services.append(service_text)

    return list(dict.fromkeys(services))  # Remove duplicates while preserving order


def extract_images(soup, base_url=""):
    """
    Extract image metadata from the page: hero images, service images, team photos, etc.
    Uses alt text and DOM position to infer image purpose without needing vision APIs.
    """
    images = {
        "hero": None,
        "service_images": [],
        "team_photos": False,
        "before_after": False,
        "logo": None,
        "gallery_count": 0,
        "image_subjects": []
    }

    # Keywords to identify specific image types and subjects
    team_keywords = ["team", "staff", "technician", "crew", "employee", "mechanic", "professional"]
    before_after_keywords = ["before", "after", "before-after", "transformation", "comparison"]
    subject_keywords = {
        "technician": ["technician", "mechanic", "plumber", "electrician", "hvac", "contractor"],
        "equipment": ["equipment", "tool", "truck", "van", "ac unit", "furnace", "system"],
        "home": ["home", "house", "residential", "kitchen", "bathroom", "room", "living"],
        "team": ["team", "staff", "office", "group"],
        "work": ["working", "installation", "repair", "service"],
        "customer": ["customer", "family", "client", "happy", "smiling"]
    }

    all_images = soup.find_all("img")
    images["gallery_count"] = len(all_images)

    # Track image subjects seen
    subjects_found = set()

    for idx, img in enumerate(all_images):
        alt_text = img.get("alt", "").lower()
        src = img.get("src", "")

        # Identify image subjects from alt text
        for subject, keywords in subject_keywords.items():
            if any(kw in alt_text or kw in src.lower() for kw in keywords):
                subjects_found.add(subject)

        # Check for team photos
        if any(kw in alt_text for kw in team_keywords):
            images["team_photos"] = True

        # Check for before/after
        if any(kw in alt_text for kw in before_after_keywords):
            images["before_after"] = True

        # Extract hero image (first significant image, often in hero/banner section)
        if images["hero"] is None and src and idx < 5:  # First few images likely
            parent = img.find_parent()
            parent_class = parent.get("class", []) if parent else []
            parent_id = parent.get("id", "") if parent else ""

            is_hero = any(kw in str(parent_class).lower() or kw in parent_id.lower()
                         for kw in ["hero", "banner", "slide", "featured"])

            if is_hero or idx == 0:  # If marked as hero or is first image
                images["hero"] = {
                    "src": src,
                    "alt": img.get("alt", ""),
                    "type": _infer_image_type(img),
                    "placement": "hero_background" if _is_background_image(img) else "hero_foreground"
                }

        # Extract service images (images in service/card sections)
        if "service" in str(img.find_parent()).lower() or "card" in str(img.find_parent()).lower():
            if src and len(images["service_images"]) < 10:  # Limit to first 10
                images["service_images"].append({
                    "src": src,
                    "alt": img.get("alt", ""),
                    "placement": "service_card"
                })

    # Extract logo (often in header with "logo" in src/alt)
    for img in all_images:
        alt_text = img.get("alt", "").lower()
        src = img.get("src", "").lower()
        parent = img.find_parent()
        parent_tag = parent.name if parent else ""

        if ("logo" in alt_text or "logo" in src) and parent_tag in ["header", "nav"]:
            images["logo"] = {
                "src": img.get("src", ""),
                "alt": img.get("alt", "")
            }
            break

    # Check for inline background images in hero sections
    if images["hero"] is None:
        for elem in soup.find_all(["div", "section"]):
            elem_class = elem.get("class", [])
            elem_id = elem.get("id", "")
            is_hero_section = any(kw in str(elem_class).lower() or kw in elem_id.lower()
                                 for kw in ["hero", "banner", "featured"])

            style = elem.get("style", "")
            if is_hero_section and "background-image" in style:
                # Extract URL from background-image: url(...)
                import re as re_bg
                match = re_bg.search(r'url\(["\']?([^"\')\s]+)["\']?\)', style)
                if match:
                    images["hero"] = {
                        "src": match.group(1),
                        "alt": "Hero background",
                        "type": "background",
                        "placement": "hero_background"
                    }
                    break

    # Compile unique image subjects
    images["image_subjects"] = sorted(list(subjects_found))

    return images


def _infer_image_type(img):
    """Infer if image is a photo, illustration, or other type based on src/alt patterns."""
    src = img.get("src", "").lower()
    alt = img.get("alt", "").lower()

    illustration_keywords = ["illustration", "icon", "graphic", "vector", "svg", "placeholder"]

    if any(kw in src or kw in alt for kw in illustration_keywords):
        return "illustration"

    # Default to photo for business/service images
    return "photo"


def _is_background_image(img):
    """Check if image is likely a background based on parent style attribute."""
    parent = img.find_parent()
    if parent:
        style = parent.get("style", "")
        return "background-image" in style
    return False


def extract_seo(soup):
    """
    Extract SEO metadata from page head and body.
    Returns all fields for Stage 2 (IndustryAnalysisCrew) to aggregate into patterns.
    """
    seo = {
        "meta_title": None,
        "meta_description": None,
        "h1_tags": [],
        "h2_tags": [],
        "canonical_url": None,
        "robots": None,
        "og_title": None,
        "og_description": None,
        "schema_types": [],
        "twitter_card": None
    }

    # Extract <title> tag
    title_tag = soup.find("title")
    if title_tag:
        seo["meta_title"] = title_tag.get_text(strip=True)

    # Extract meta description
    meta_desc = soup.find("meta", {"name": "description"})
    if meta_desc and meta_desc.get("content"):
        seo["meta_description"] = meta_desc.get("content")

    # Extract all h1 tags (cap at 3 to control token count)
    h1_tags = soup.find_all("h1")
    seo["h1_tags"] = [h1.get_text(strip=True) for h1 in h1_tags[:3] if h1.get_text(strip=True)]

    # Extract first 5 h2 tags
    h2_tags = soup.find_all("h2")
    seo["h2_tags"] = [h2.get_text(strip=True) for h2 in h2_tags[:5] if h2.get_text(strip=True)]

    # Extract canonical URL
    canonical = soup.find("link", {"rel": "canonical"})
    if canonical and canonical.get("href"):
        seo["canonical_url"] = canonical.get("href")

    # Extract robots meta
    robots = soup.find("meta", {"name": "robots"})
    if robots and robots.get("content"):
        seo["robots"] = robots.get("content")

    # Extract Open Graph tags
    og_title = soup.find("meta", {"property": "og:title"})
    if og_title and og_title.get("content"):
        seo["og_title"] = og_title.get("content")

    og_desc = soup.find("meta", {"property": "og:description"})
    if og_desc and og_desc.get("content"):
        seo["og_description"] = og_desc.get("content")

    # Extract Twitter card
    twitter_card = soup.find("meta", {"name": "twitter:card"})
    if twitter_card and twitter_card.get("content"):
        seo["twitter_card"] = twitter_card.get("content")

    # Extract schema.org JSON-LD @type values
    schema_types = set()
    for script in soup.find_all("script", {"type": "application/ld+json"}):
        try:
            import json
            data = json.loads(script.string)
            if isinstance(data, dict) and "@type" in data:
                schema_type = data["@type"]
                # Handle both single string and list of @type values
                if isinstance(schema_type, list):
                    schema_types.update(schema_type)
                else:
                    schema_types.add(schema_type)
            elif isinstance(data, list):
                # Handle arrays of JSON-LD objects
                for item in data:
                    if isinstance(item, dict) and "@type" in item:
                        schema_type = item["@type"]
                        if isinstance(schema_type, list):
                            schema_types.update(schema_type)
                        else:
                            schema_types.add(schema_type)
        except (json.JSONDecodeError, AttributeError, TypeError):
            # Skip malformed JSON-LD blocks
            pass

    seo["schema_types"] = sorted(list(schema_types))

    return seo


def extract_hero(soup):

    hero = {}

    headers = soup.find_all(["h1"])

    if headers:
        hero["headline"] = headers[0].get_text(strip=True)

    sub = soup.find("h2")

    if sub:
        hero["subheadline"] = sub.get_text(strip=True)

    return hero


def extract_contact(soup):

    phones = []
    emails = []
    address = ""

    # Strategy 1: Look for Elementor icon-list-text spans (common for phone/email in Elementor)
    for span in soup.find_all("span", class_="elementor-icon-list-text"):
        text = span.get_text(strip=True)
        if text:
            # Check if it's a phone number
            phone_match = re.match(r'\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}', text)
            if phone_match:
                digits = re.sub(r'\D', '', text)
                if len(digits) == 10:
                    phones.append(f"({digits[0:3]}) {digits[3:6]}-{digits[6:10]}")
            # Check if it's an email
            elif re.match(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$', text):
                emails.append(text)

    # Strategy 2: Full page text extraction for phone numbers (fallback)
    if not phones:
        text = soup.get_text()
        phones = extract_phone_numbers(text)

    # Strategy 3: Full page text extraction for emails (fallback)
    if not emails:
        text = soup.get_text()
        emails = extract_emails(text)

    # Strategy 4: Try to extract address from footer section
    footer = soup.find("footer")
    if footer:
        footer_text = footer.get_text(strip=True)
        lines = footer_text.split('\n')
        for line in lines:
            line_clean = line.strip()
            # Look for address pattern: starts with digits, contains street keywords or city name
            if (re.match(r'^\d+\s+', line_clean) and
                any(pattern in line_clean for pattern in ["St", "Ave", "Rd", "Blvd", "Dr", "Ln", ","])):
                address = line_clean
                break

    # Remove duplicates while preserving order
    unique_phones = []
    seen = set()
    for phone in phones:
        if phone not in seen:
            seen.add(phone)
            unique_phones.append(phone)

    return {
        "phones": unique_phones,
        "emails": list(set(emails)),
        "address": address if address else None
    }


def dom_section_extractor(html, base_url=""):

    soup = BeautifulSoup(html, "lxml")

    hero = extract_hero(soup)

    navigation = extract_navigation(soup)

    services = extract_services(soup)

    ctas = extract_cta_buttons(soup)

    contact = extract_contact(soup)

    images = extract_images(soup, base_url)

    seo = extract_seo(soup)

    return {

        "hero": hero,

        "navigation": navigation,

        "services": services,

        "cta_buttons": ctas,

        "contact": contact,

        "images": images,

        "seo": seo
    }