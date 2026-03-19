from bs4 import BeautifulSoup
import re


TRUST_PATTERNS = {

    "licensed": [
        r"licensed",
        r"licensed\s*&\s*insured",
        r"fully\s+licensed"
    ],

    "insured": [
        r"insured",
        r"fully\s+insured"
    ],

    "years_in_business": [
        r"\d+\+?\s*years?\s+(of\s+)?experience",
        r"serving\s+.*\s+since\s+\d{4}"
    ],

    "reviews": [
        r"google\s+reviews?",
        r"5\s*star",
        r"customer\s+reviews?"
    ],

    "certifications": [
        r"certified",
        r"certification",
        r"factory\s+trained"
    ],

    "associations": [
        r"bbb",
        r"better\s+business\s+bureau",
        r"angi",
        r"homeadvisor"
    ],

    "guarantees": [
        r"satisfaction\s+guarantee",
        r"money\s+back"
    ],

    "emergency_service": [
        r"24\s*/?\s*7",
        r"emergency\s+service"
    ]
}


def trust_signal_extractor(html: str):

    soup = BeautifulSoup(html, "lxml")

    text = soup.get_text().lower()

    signals = {}

    for category, patterns in TRUST_PATTERNS.items():

        matches = []

        for pattern in patterns:

            results = re.findall(pattern, text)

            matches.extend(results)

        if matches:
            signals[category] = True
        else:
            signals[category] = False

    # detect ratings like "4.9 stars"
    rating_match = re.search(r"([0-5]\.\d)\s*stars?", text)

    rating = None

    if rating_match:
        rating = float(rating_match.group(1))

    # detect review counts
    review_count_match = re.search(r"(\d+)\s+reviews", text)

    review_count = None

    if review_count_match:
        review_count = int(review_count_match.group(1))

    return {

        "trust_signals": signals,

        "rating": rating,

        "review_count": review_count
    }