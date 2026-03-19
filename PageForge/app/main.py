"""
PageForge FastAPI Application Factory

Main entry point for the PageForge landing page generation service.
Orchestrates the FastAPI app with lifespan hooks, routers, and error handling.

Run with:
    uvicorn app.main:app --reload
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings, test_db_connection
from app.database import init_db
from app.routers import generate, status, pages, renderer, admin

logger = logging.getLogger(__name__)


# Lifespan context manager (FastAPI 0.93+)
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    FastAPI lifespan hook: runs on startup and shutdown.

    Startup:
    - Test database connection
    - Initialize database tables
    - Log configuration

    Shutdown:
    - Clean up resources
    """
    # ==================== STARTUP ====================
    logger.info("🚀 PageForge Starting Up")
    logger.info(f"   Environment: DRY_RUN={settings.DRY_RUN}")
    logger.info(f"   Database: {settings.DATABASE_URL}")

    # Test database connection
    if not test_db_connection():
        logger.error("❌ Database connection failed. Exiting.")
        raise RuntimeError("Database connection failed")

    # Initialize database tables
    try:
        if init_db():
            logger.info("✅ Database tables initialized successfully")
        else:
            logger.error("❌ Database initialization failed")
            raise RuntimeError("Database initialization failed")
    except Exception as e:
        logger.error(f"❌ Database initialization error: {e}")
        raise

    logger.info("✅ PageForge Ready")

    yield  # App runs here

    # ==================== SHUTDOWN ====================
    logger.info("🛑 PageForge Shutting Down")


# Create FastAPI app
def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(
        title="PageForge",
        description="Standalone landing page generation service",
        version="1.0.0",
        lifespan=lifespan,
    )

    # ==================== MIDDLEWARE ====================
    # CORS middleware for development (restrict in production)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # TODO: Restrict to SBSS domain in production
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ==================== ROUTERS ====================
    app.include_router(generate.router, prefix="/api/v1", tags=["Generation"])
    app.include_router(status.router, prefix="/api/v1", tags=["Status"])
    app.include_router(pages.router, prefix="/api/v1", tags=["Pages"])
    app.include_router(renderer.router, tags=["Renderer"])
    app.include_router(admin.router, tags=["Admin"])

    # ==================== HEALTH CHECKS ====================
    @app.get("/health", tags=["Health"])
    async def health_check():
        """Health check endpoint for monitoring."""
        from app.database import get_db_tables, get_table_row_count

        try:
            tables = get_db_tables()
            return {
                "status": "healthy",
                "database": "connected",
                "tables": len(tables),
                "version": "1.0.0",
            }
        except Exception as e:
            logger.error(f"Health check failed: {e}")
            return {
                "status": "unhealthy",
                "database": "disconnected",
                "error": str(e),
            }

    # ==================== ERROR HANDLERS ====================
    @app.exception_handler(HTTPException)
    async def http_exception_handler(request, exc):
        """Handle HTTP exceptions."""
        logger.warning(f"HTTP {exc.status_code}: {exc.detail}")
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "error": True},
        )

    @app.exception_handler(Exception)
    async def general_exception_handler(request, exc):
        """Handle general exceptions."""
        logger.error(f"Unhandled exception: {exc}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "detail": "Internal server error",
                "error": True,
                "type": type(exc).__name__,
            },
        )

    # ==================== ROOT ENDPOINT ====================
    @app.get("/", tags=["Info"])
    async def root():
        """Root endpoint with service information."""
        return {
            "service": "PageForge",
            "version": "1.0.0",
            "docs": "/docs",
            "health": "/health",
            "api_v1": "/api/v1",
        }

    logger.info("✅ FastAPI app configured")
    return app


# Create app instance
app = create_app()

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
