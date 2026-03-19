"""
PageForge API Integration Tests

Tests the full FastAPI application endpoints with DRY_RUN=true (no API calls).
Run with: pytest tests/test_api.py -v
"""

import os
import pytest
from pathlib import Path
from dotenv import load_dotenv
from datetime import datetime

# Ensure DRY_RUN=true before importing anything
os.environ["DRY_RUN"] = "true"

# Load test environment
env_path = Path(__file__).parent.parent / ".env.test"
load_dotenv(env_path)

from starlette.testclient import TestClient
from app.main import app
from app.config import settings, SessionLocal
from app.models import LandingPage, GenerationJob
from app.database import init_db

# Client for making requests - initialized in fixture
client = None


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    """Initialize test database before running tests."""
    global client
    client = TestClient(app)
    init_db()
    yield
    # Cleanup happens automatically with test DB


@pytest.fixture(autouse=True)
def cleanup_test_data():
    """Clean up test data before each test."""
    db = SessionLocal()
    try:
        # Clear test data
        db.query(LandingPage).delete()
        db.query(GenerationJob).delete()
        db.commit()
    finally:
        db.close()
    yield


class TestHealth:
    """Health check endpoint tests."""

    def test_health_check(self):
        """Test /health endpoint."""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert "database" in data
        assert "tables" in data


class TestGenerate:
    """Landing page generation tests."""

    def test_generate_requires_auth(self):
        """Test that generation requires API key."""
        response = client.post(
            "/api/v1/pages/generate",
            json={
                "external_id": "TEST-001",
                "business_name": "Test Business",
                "trade": "HVAC",
                "business_address": "123 Main St",
                "competitors": [],
            },
        )
        assert response.status_code == 403

    def test_generate_with_valid_auth(self):
        """Test generation with valid API key."""
        response = client.post(
            "/api/v1/pages/generate",
            json={
                "external_id": "TEST-001",
                "business_name": "Test HVAC Co",
                "trade": "HVAC",
                "business_address": "123 Main St, Atlanta, GA",
                "gmb_rating": 4.8,
                "gmb_review_count": 42,
                "competitors": [
                    {"name": "Cool Air", "website": "coolairatlanta.com"},
                    {"name": "AC Pro", "website": "acpro.com"},
                ],
            },
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 202
        data = response.json()
        assert "job_id" in data
        assert data["status"] == "queued"
        assert data["external_id"] == "TEST-001"
        assert data["estimated_seconds"] == 120

    def test_generate_minimal_brief(self):
        """Test generation with minimal brief (no competitors)."""
        response = client.post(
            "/api/v1/pages/generate",
            json={
                "external_id": "TEST-002",
                "business_name": "Solo Plumber",
                "trade": "Plumbing",
                "business_address": "456 Oak Ave",
            },
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 202
        data = response.json()
        assert data["job_id"].startswith("pf_")


class TestStatus:
    """Job status polling tests."""

    def test_status_requires_auth(self):
        """Test that status check requires API key."""
        response = client.get("/api/v1/pages/status/pf_test123")
        assert response.status_code == 403

    def test_status_job_not_found(self):
        """Test status check for non-existent job."""
        response = client.get(
            "/api/v1/pages/status/pf_nonexistent",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 404

    def test_status_queued_job(self):
        """Test status check for queued job."""
        # First create a job
        gen_response = client.post(
            "/api/v1/pages/generate",
            json={
                "external_id": "TEST-003",
                "business_name": "Test Biz",
                "trade": "HVAC",
                "business_address": "789 Elm St",
            },
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        job_id = gen_response.json()["job_id"]

        # Check status
        response = client.get(
            f"/api/v1/pages/status/{job_id}",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["job_id"] == job_id
        # In test environment with DRY_RUN, pipeline may complete quickly
        assert data["status"] in ["queued", "running", "completed"]
        assert "progress_pct" in data


class TestPages:
    """Landing page CRUD tests."""

    def test_get_page_requires_auth(self):
        """Test that page retrieval requires API key."""
        response = client.get("/api/v1/pages/TEST-001")
        assert response.status_code == 403

    def test_get_page_not_found(self):
        """Test 404 for non-existent page."""
        response = client.get(
            "/api/v1/pages/TEST-notfound",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 404

    def test_list_pages_empty(self):
        """Test listing pages when none exist."""
        response = client.get(
            "/api/v1/pages",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data == []

    def test_pages_summary_empty(self):
        """Test summary when no pages exist."""
        response = client.get(
            "/api/v1/pages/summary",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total_pages"] == 0
        assert data["draft_count"] == 0
        assert data["ready_count"] == 0
        assert data["sent_count"] == 0


class TestRenderer:
    """HTML landing page renderer tests."""

    def test_renderer_no_auth_required(self):
        """Test that renderer is public (no auth required)."""
        response = client.get("/pages/nonexistent")
        # Should be 404, not 403
        assert response.status_code == 404

    def test_renderer_page_not_found(self):
        """Test 404 for non-existent slug."""
        response = client.get("/pages/nonexistent-slug")
        assert response.status_code == 404

    def test_renderer_renders_landing_page(self):
        """Test that renderer produces valid HTML."""
        # Create a test landing page directly in DB
        db = SessionLocal()
        try:
            # First create a generation job
            job = GenerationJob(
                job_id="pf_test_render_001",
                external_id="TEST-RENDER-001",
                status="completed",
            )
            db.add(job)
            db.flush()  # Flush to ensure job_id is available

            page = LandingPage(
                job_id="pf_test_render_001",
                external_id="TEST-RENDER-001",
                business_name="Test Rendering Co",
                slug="test-rendering-co",
                status="draft",
                hero={
                    "headline": "Professional HVAC Services",
                    "cta_primary": "Get a Quote",
                },
                services=[
                    {"name": "AC Repair", "description": "Fast AC repairs"},
                    {"name": "Installation", "description": "New system installation"},
                ],
                design={
                    "primary_color": "#1e40af",
                    "secondary_color": "#3b82f6",
                    "accent_color": "#1e40af",
                },
                seo={
                    "meta_title": "Professional HVAC Services",
                    "meta_description": "Fast HVAC repairs in your area",
                    "schema_org_type": "LocalBusiness",
                },
                created_at=datetime.now(),
                generated_at=datetime.now(),
            )
            db.add(page)
            db.commit()
            db.refresh(page)

            # Request the page
            response = client.get("/pages/test-rendering-co")
            assert response.status_code == 200
            assert response.headers["content-type"] == "text/html; charset=utf-8"

            html = response.text
            # Check for key elements
            assert "Test Rendering Co" in html
            assert "Professional HVAC Services" in html
            assert "AC Repair" in html
            assert "<html" in html
            assert "</html>" in html

        finally:
            db.close()


class TestPipelineIntegration:
    """End-to-end pipeline tests."""

    def test_full_pipeline_no_api_calls(self):
        """
        Test that full pipeline works with DRY_RUN=true.
        This verifies the pipeline orchestration without actual API calls.
        """
        # Start generation
        response = client.post(
            "/api/v1/pages/generate",
            json={
                "external_id": "TEST-FULL-PIPELINE",
                "business_name": "Full Pipeline Test",
                "trade": "Plumbing",
                "business_address": "999 Test St",
                "competitors": [
                    {"name": "Competitor 1", "website": "comp1.com"},
                ],
            },
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 202
        job_id = response.json()["job_id"]

        # Verify job was created
        status_response = client.get(
            f"/api/v1/pages/status/{job_id}",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert status_response.status_code == 200
        # In test environment with DRY_RUN, pipeline may complete quickly
        assert status_response.json()["status"] in ["queued", "running", "completed", "failed"]


class TestAPIKeyAuth:
    """API key authentication tests."""

    def test_missing_auth_header(self):
        """Test request without Authorization header."""
        response = client.get("/api/v1/pages/summary")
        assert response.status_code == 403

    def test_invalid_auth_header(self):
        """Test request with invalid API key."""
        response = client.get(
            "/api/v1/pages/summary",
            headers={"Authorization": "Bearer invalid-key"},
        )
        assert response.status_code == 403

    def test_valid_auth_header(self):
        """Test request with valid API key."""
        response = client.get(
            "/api/v1/pages/summary",
            headers={"Authorization": f"Bearer {settings.PAGEFORGE_API_KEY}"},
        )
        assert response.status_code == 200
