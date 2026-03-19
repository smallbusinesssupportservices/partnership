"""
PageManager — CRUD operations for landing_pages table

Manages the landing page output records.
"""

import logging
from typing import Optional, List, Dict, Any
from datetime import datetime

from sqlalchemy.orm import Session
from app.models import LandingPage
from app.config import SessionLocal

logger = logging.getLogger(__name__)


class PageManager:
    """Manages landing_pages table operations."""

    @staticmethod
    def get_page_by_external_id(
        external_id: str, db: Optional[Session] = None
    ) -> Optional[LandingPage]:
        """Get landing page by external_id (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            page = (
                db.query(LandingPage)
                .filter(
                    LandingPage.external_id == external_id,
                    LandingPage.deleted_at.is_(None)
                )
                .first()
            )
            return page
        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_page_by_slug(slug: str, db: Optional[Session] = None) -> Optional[LandingPage]:
        """Get landing page by slug (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            page = db.query(LandingPage).filter(
                LandingPage.slug == slug,
                LandingPage.deleted_at.is_(None)
            ).first()
            return page
        finally:
            if close_after:
                db.close()

    @staticmethod
    def to_dict(page: LandingPage) -> Dict[str, Any]:
        """Convert LandingPage model to dictionary."""
        if not page:
            return None

        return {
            "id": page.id,
            "job_id": page.job_id,
            "external_id": page.external_id,
            "business_name": page.business_name,
            "slug": page.slug,
            "variant_id": page.variant_id,
            "hero": page.hero,
            "trust_strip": page.trust_strip,
            "services": page.services,
            "why_choose_us": page.why_choose_us,
            "social_proof": page.social_proof,
            "final_cta": page.final_cta,
            "design": page.design,
            "image_guidance": page.image_guidance,
            "seo": page.seo,
            "photo_urls": page.photo_urls,
            "all_variants": page.all_variants,
            "selection_reasoning": page.selection_reasoning,
            "competitors_analyzed": page.competitors_analyzed,
            "template_used": page.template_used,
            "template_age_days": page.template_age_days,
            "generation_cost": page.generation_cost,
            "manager_approved": page.manager_approved,
            "status": page.status,
            "admin_notes": page.admin_notes,
            "generated_at": page.generated_at.isoformat() if page.generated_at else None,
            "created_at": page.created_at.isoformat() if page.created_at else None,
            "updated_at": page.updated_at.isoformat() if page.updated_at else None,
            "deleted_at": page.deleted_at.isoformat() if page.deleted_at else None,
        }

    @staticmethod
    def update_page_status(
        external_id: str,
        status: str,
        admin_notes: Optional[str] = None,
        db: Optional[Session] = None,
    ) -> bool:
        """
        Update page status (draft → ready → sent).

        Args:
            external_id: Page external_id
            status: New status
            admin_notes: Optional admin comments
            db: SQLAlchemy session

        Returns:
            True if successful
        """
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            page = PageManager.get_page_by_external_id(external_id, db)
            if not page:
                logger.warning(f"Page not found: {external_id}")
                return False

            page.status = status
            if admin_notes is not None:
                page.admin_notes = admin_notes

            db.commit()
            logger.info(f"Updated page {external_id}: status={status}")
            return True

        except Exception as e:
            logger.error(f"Error updating page {external_id}: {e}")
            return False

        finally:
            if close_after:
                db.close()

    @staticmethod
    def delete_page(external_id: str, db: Optional[Session] = None) -> bool:
        """Soft delete a landing page by setting deleted_at."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            page = db.query(LandingPage).filter(LandingPage.external_id == external_id).first()
            if not page:
                logger.warning(f"Page not found: {external_id}")
                return False

            page.deleted_at = datetime.utcnow()
            db.commit()
            logger.info(f"Soft deleted page: {external_id}")
            return True

        except Exception as e:
            logger.error(f"Error deleting page {external_id}: {e}")
            db.rollback()
            return False

        finally:
            if close_after:
                db.close()

    @staticmethod
    def restore_page(external_id: str, db: Optional[Session] = None) -> bool:
        """Restore a soft-deleted landing page."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            page = db.query(LandingPage).filter(LandingPage.external_id == external_id).first()
            if not page:
                logger.warning(f"Page not found: {external_id}")
                return False

            page.deleted_at = None
            db.commit()
            logger.info(f"Restored page: {external_id}")
            return True

        except Exception as e:
            logger.error(f"Error restoring page {external_id}: {e}")
            db.rollback()
            return False

        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_pages_by_status(
        status: str, limit: int = 20, db: Optional[Session] = None
    ) -> List[Dict[str, Any]]:
        """Get pages filtered by status (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            pages = (
                db.query(LandingPage)
                .filter(
                    LandingPage.status == status,
                    LandingPage.deleted_at.is_(None)
                )
                .order_by(LandingPage.created_at.desc())
                .limit(limit)
                .all()
            )
            return [PageManager.to_dict(p) for p in pages]
        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_recent_pages(limit: int = 20, db: Optional[Session] = None) -> List[Dict[str, Any]]:
        """Get most recent pages (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            pages = (
                db.query(LandingPage)
                .filter(LandingPage.deleted_at.is_(None))
                .order_by(LandingPage.created_at.desc())
                .limit(limit)
                .all()
            )
            return [PageManager.to_dict(p) for p in pages]
        finally:
            if close_after:
                db.close()

    @staticmethod
    def count_pages(db: Optional[Session] = None) -> int:
        """Total count of active landing pages."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            count = db.query(LandingPage).filter(LandingPage.deleted_at.is_(None)).count()
            return count
        finally:
            if close_after:
                db.close()

    @staticmethod
    def count_pages_by_status(status: str, db: Optional[Session] = None) -> int:
        """Count active pages by status."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            count = db.query(LandingPage).filter(
                LandingPage.status == status,
                LandingPage.deleted_at.is_(None)
            ).count()
            return count
        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_deleted_pages(limit: int = 20, offset: int = 0, db: Optional[Session] = None) -> Dict[str, Any]:
        """Get soft-deleted pages with pagination."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            query = db.query(LandingPage).filter(LandingPage.deleted_at.isnot(None))
            total = query.count()
            pages = query.order_by(LandingPage.deleted_at.desc()).limit(limit).offset(offset).all()
            return {
                'total': total,
                'limit': limit,
                'offset': offset,
                'pages': [PageManager.to_dict(p) for p in pages]
            }
        finally:
            if close_after:
                db.close()
