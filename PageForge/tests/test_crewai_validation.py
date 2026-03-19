#!/usr/bin/env python3
"""
Quick validation that CrewAI crews load correctly.
Run with: python test_crewai_validation.py
"""

import sys
import os
from pathlib import Path
from dotenv import load_dotenv

# Ensure app module is in path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Load .env.test for validation
env_path = Path(__file__).parent / ".env.test"
load_dotenv(env_path)

print("=" * 60)
print("CREWAI CREW VALIDATION TEST")
print("=" * 60)

# Test 1: Import settings
print("\n[1] Testing settings import...")
try:
    from app.config import settings
    print(f"✓ Settings loaded")
    print(f"  - DATABASE_URL: {settings.DATABASE_URL[:30]}...")
    print(f"  - OpenAI API key: {settings.OPENAI_API_KEY[:10]}...")
except Exception as e:
    print(f"✗ Settings import failed: {e}")
    sys.exit(1)

# Test 2: Import WebsiteExtractionCrew
print("\n[2] Testing WebsiteExtractionCrew import...")
try:
    from pipeline.website_extraction_crew_module import WebsiteExtractionCrew
    print(f"✓ WebsiteExtractionCrew imported")
except Exception as e:
    print(f"✗ WebsiteExtractionCrew import failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# Test 3: Import IndustryAnalysisCrew
print("\n[3] Testing IndustryAnalysisCrew import...")
try:
    from pipeline.industry_analysis_crew_module import IndustryAnalysisCrew
    print(f"✓ IndustryAnalysisCrew imported")
except Exception as e:
    print(f"✗ IndustryAnalysisCrew import failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# Test 4: Import CompetitorProfileCollectorCrew
print("\n[4] Testing CompetitorProfileCollectorCrew import...")
try:
    from pipeline.competitor_profile_collector_crew import CompetitorProfileCollectorCrew
    print(f"✓ CompetitorProfileCollectorCrew imported")
except Exception as e:
    print(f"✗ CompetitorProfileCollectorCrew import failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# Test 5: Import LandingPageCrewMember
print("\n[5] Testing LandingPageCrewMember import...")
try:
    from pipeline.landing_page_crew import LandingPageCrewMember
    print(f"✓ LandingPageCrewMember imported")
except Exception as e:
    print(f"✗ LandingPageCrewMember import failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("\n" + "=" * 60)
print("✓ ALL CREWAI CREWS VALIDATED SUCCESSFULLY")
print("=" * 60)
print("\nReady for Week 3: HTML renderer + tests")
