"""
PageForge Configuration — PostgreSQL standalone database.
All SBSS-specific dependencies removed. Clean slate for independent deployment.
"""
from pydantic_settings import BaseSettings
from pydantic import ConfigDict, Field
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from typing import Optional, Generator
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

# Find the .env file in the PageForge root
_env_file = None
_current_dir = Path(__file__).parent.parent  # Start from PageForge root
for _ in range(2):  # Look up to 2 directories
    _candidate = _current_dir / ".env"
    if _candidate.exists():
        _env_file = str(_candidate)
        break
    _current_dir = _current_dir.parent


class Settings(BaseSettings):
    """
    PageForge application settings.

    Configuration loaded from .env file in the PageForge root directory.
    All variables required for production (no SBSS-specific defaults).
    """

    # PostgreSQL Database (REQUIRED — no defaults)
    DATABASE_URL: str = Field(
        ...,  # Required
        description="PostgreSQL connection string, e.g., postgresql://user:pass@localhost/pageforge"
    )

    # API Authentication
    PAGEFORGE_API_KEY: str = Field(
        ...,  # Required
        description="API key for SBSS to authenticate requests"
    )

    # OpenAI
    OPENAI_API_KEY: str = Field(
        ...,  # Required
        description="OpenAI API key for gpt-4o-mini calls"
    )

    # Pexels Stock Photos
    PIXELS_IMAGE_API: Optional[str] = Field(
        None,
        description="Pexels API key (note: typo 'PIXELS' is intentional for compatibility)"
    )

    # Google Places (optional, for fallback competitor discovery)
    GOOGLE_PLACES_API: Optional[str] = Field(
        None,
        description="Google Places API key (optional, used for competitor discovery fallback)"
    )

    # Service Configuration
    LOG_LEVEL: str = Field(
        "INFO",
        description="Logging level: DEBUG, INFO, WARNING, ERROR, CRITICAL"
    )
    DRY_RUN: bool = Field(
        True,
        description="Dry-run mode (no real API calls). Set to False in production."
    )

    # Landing Page Generation Tuning
    LANDING_PAGE_MAX_COMPETITORS: int = Field(
        5,
        description="Maximum competitors to fetch per run"
    )
    LANDING_PAGE_FETCH_TIMEOUT: int = Field(
        10,
        description="HTTP fetch timeout in seconds for competitor websites"
    )

    model_config = ConfigDict(
        env_file=_env_file,
        env_file_encoding='utf-8',
        case_sensitive=True,
        extra='ignore'  # Ignore any extra fields from .env
    )


# Initialize settings
settings = Settings()

# Configure logging
logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

# Database connection (PostgreSQL)
engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.LOG_LEVEL == "DEBUG",
    pool_pre_ping=True,  # Validate connections before use
    pool_recycle=3600,   # Recycle connections every hour
    pool_size=5,
    max_overflow=10
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """
    Dependency injection for database sessions.
    Usage in FastAPI:
        @app.get("/route")
        def my_route(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_db_connection() -> bool:
    """
    Test PostgreSQL database connection.
    Returns True if connection successful, False otherwise.
    """
    try:
        from sqlalchemy import text
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        logger.info("✅ Database connection successful")
        return True
    except Exception as e:
        logger.error(f"❌ Database connection failed: {str(e)}")
        return False
