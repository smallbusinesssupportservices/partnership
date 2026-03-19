"""
Pytest configuration and fixtures for PageForge tests.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env.test before any app imports
env_path = Path(__file__).parent.parent / ".env.test"
load_dotenv(env_path)

# Ensure DRY_RUN is always true for tests
os.environ["DRY_RUN"] = "true"
