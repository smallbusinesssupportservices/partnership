"""
Soft delete utilities for PageForge models.
Provides mixin and helper functions for soft-delete operations.
"""
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import and_


class SoftDeleteService:
    """Helper service for soft delete operations."""

    @staticmethod
    def soft_delete(db: Session, model_instance) -> bool:
        """
        Soft delete a single instance by setting deleted_at timestamp.
        Returns True if successful, False otherwise.
        """
        try:
            model_instance.deleted_at = datetime.utcnow()
            db.commit()
            return True
        except Exception as e:
            db.rollback()
            return False

    @staticmethod
    def restore(db: Session, model_instance) -> bool:
        """
        Restore a soft-deleted instance by clearing deleted_at.
        Returns True if successful, False otherwise.
        """
        try:
            model_instance.deleted_at = None
            db.commit()
            return True
        except Exception as e:
            db.rollback()
            return False

    @staticmethod
    def get_deleted_records(db: Session, model_class, limit: int = 100, offset: int = 0):
        """
        Query all soft-deleted records of a specific model type.
        Returns paginated results with total count.
        """
        try:
            query = db.query(model_class).filter(model_class.deleted_at.isnot(None))
            total = query.count()
            records = query.order_by(model_class.deleted_at.desc()).limit(limit).offset(offset).all()
            return {
                'total': total,
                'limit': limit,
                'offset': offset,
                'records': records
            }
        except Exception as e:
            return {
                'total': 0,
                'limit': limit,
                'offset': offset,
                'records': [],
                'error': str(e)
            }

    @staticmethod
    def get_active_records(db: Session, model_class, limit: int = 100, offset: int = 0):
        """
        Query all active (non-deleted) records of a specific model type.
        Returns paginated results with total count.
        """
        try:
            query = db.query(model_class).filter(model_class.deleted_at.is_(None))
            total = query.count()
            records = query.limit(limit).offset(offset).all()
            return {
                'total': total,
                'limit': limit,
                'offset': offset,
                'records': records
            }
        except Exception as e:
            return {
                'total': 0,
                'limit': limit,
                'offset': offset,
                'records': [],
                'error': str(e)
            }
