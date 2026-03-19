"""
Database initialization and utilities for PageForge.
"""
from sqlalchemy import inspect, MetaData
from app.config import engine, SessionLocal
from app.models import Base
import logging

logger = logging.getLogger(__name__)


def init_db():
    """
    Initialize the database by creating all tables from the ORM models.
    Safe to call multiple times — only creates tables that don't exist.
    """
    try:
        # Create all tables defined in models.py
        Base.metadata.create_all(bind=engine)
        logger.info("✅ Database tables initialized successfully")
        return True
    except Exception as e:
        logger.error(f"❌ Database initialization failed: {str(e)}")
        return False


def get_db_tables():
    """
    Returns a list of all table names in the database.
    Useful for debugging and startup checks.
    """
    inspector = inspect(engine)
    return inspector.get_table_names()


def get_table_row_count(table_name: str) -> int:
    """
    Returns the number of rows in a specific table.
    """
    try:
        from sqlalchemy import text
        with SessionLocal() as db:
            result = db.execute(text(f"SELECT COUNT(*) FROM {table_name}"))
            return result.scalar() or 0
    except Exception as e:
        logger.warning(f"Could not count rows in {table_name}: {str(e)}")
        return -1


def reset_db():
    """
    DANGER: Drop all tables and recreate them.
    Only use for testing or development!
    """
    try:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        logger.warning("⚠️  Database reset complete — all tables dropped and recreated")
        return True
    except Exception as e:
        logger.error(f"❌ Database reset failed: {str(e)}")
        return False
