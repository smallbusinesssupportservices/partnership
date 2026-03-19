"""
JobManager — CRUD operations for generation_jobs table

Tracks pipeline execution state for each landing page generation request.
"""

import logging
import secrets
from datetime import datetime
from typing import Optional, List

from sqlalchemy.orm import Session
from app.models import GenerationJob
from app.config import SessionLocal

logger = logging.getLogger(__name__)


def generate_job_id() -> str:
    """Generate a unique job ID."""
    return f"pf_{secrets.token_hex(4)}"


class JobManager:
    """Manages generation_jobs table operations."""

    @staticmethod
    def create_job(
        external_id: str,
        callback_url: Optional[str] = None,
        db: Optional[Session] = None,
    ) -> GenerationJob:
        """
        Create a new generation job.

        Args:
            external_id: SBSS record_number
            callback_url: Webhook URL for completion notification
            db: SQLAlchemy session (creates one if None)

        Returns:
            GenerationJob instance
        """
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job_id = generate_job_id()

            job = GenerationJob(
                job_id=job_id,
                external_id=external_id,
                status="queued",
                callback_url=callback_url,
            )

            db.add(job)
            db.commit()
            db.refresh(job)

            logger.info(f"Created job: {job_id} for external_id={external_id}")
            return job

        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_job(job_id: str, db: Optional[Session] = None) -> Optional[GenerationJob]:
        """Get a job by job_id (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job = db.query(GenerationJob).filter(
                GenerationJob.job_id == job_id,
                GenerationJob.deleted_at.is_(None)
            ).first()
            return job
        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_job_by_external_id(
        external_id: str, db: Optional[Session] = None
    ) -> Optional[GenerationJob]:
        """Get latest job for an external_id (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job = (
                db.query(GenerationJob)
                .filter(
                    GenerationJob.external_id == external_id,
                    GenerationJob.deleted_at.is_(None)
                )
                .order_by(GenerationJob.created_at.desc())
                .first()
            )
            return job
        finally:
            if close_after:
                db.close()

    @staticmethod
    def update_job_status(
        job_id: str,
        status: str,
        stage: Optional[str] = None,
        progress_pct: Optional[int] = None,
        error_message: Optional[str] = None,
        db: Optional[Session] = None,
    ) -> bool:
        """
        Update job status and optionally stage/progress.

        Args:
            job_id: Job ID to update
            status: New status (queued|running|completed|failed)
            stage: Pipeline stage name
            progress_pct: Progress percentage (0-100)
            error_message: Error message if failed
            db: SQLAlchemy session

        Returns:
            True if successful, False otherwise
        """
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job = db.query(GenerationJob).filter(
                GenerationJob.job_id == job_id,
                GenerationJob.deleted_at.is_(None)
            ).first()
            if not job:
                logger.warning(f"Job not found: {job_id}")
                return False

            job.status = status
            if stage is not None:
                job.stage = stage
            if progress_pct is not None:
                job.progress_pct = progress_pct
            if error_message is not None:
                job.error_message = error_message

            # Set timestamps
            if status == "running" and not job.started_at:
                job.started_at = datetime.utcnow()
            if status in ("completed", "failed"):
                job.completed_at = datetime.utcnow()

            db.commit()
            logger.info(f"Updated job {job_id}: status={status}, stage={stage}, progress={progress_pct}%")
            return True

        except Exception as e:
            logger.error(f"Error updating job {job_id}: {e}")
            return False

        finally:
            if close_after:
                db.close()

    @staticmethod
    def update_progress(
        job_id: str, progress_pct: int, db: Optional[Session] = None
    ) -> bool:
        """Update job progress percentage."""
        return JobManager.update_job_status(job_id, progress_pct=progress_pct, db=db)

    @staticmethod
    def mark_completed(job_id: str, db: Optional[Session] = None) -> bool:
        """Mark job as completed."""
        return JobManager.update_job_status(
            job_id,
            status="completed",
            stage="done",
            progress_pct=100,
            db=db,
        )

    @staticmethod
    def mark_failed(
        job_id: str, error_message: str, db: Optional[Session] = None
    ) -> bool:
        """Mark job as failed."""
        return JobManager.update_job_status(
            job_id,
            status="failed",
            error_message=error_message,
            db=db,
        )

    @staticmethod
    def get_recent_jobs(limit: int = 10, db: Optional[Session] = None) -> List[GenerationJob]:
        """Get most recent jobs (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            jobs = (
                db.query(GenerationJob)
                .filter(GenerationJob.deleted_at.is_(None))
                .order_by(GenerationJob.created_at.desc())
                .limit(limit)
                .all()
            )
            return jobs
        finally:
            if close_after:
                db.close()

    @staticmethod
    def get_jobs_by_status(
        status: str, limit: int = 10, db: Optional[Session] = None
    ) -> List[GenerationJob]:
        """Get jobs filtered by status (excludes soft-deleted)."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            jobs = (
                db.query(GenerationJob)
                .filter(
                    GenerationJob.status == status,
                    GenerationJob.deleted_at.is_(None)
                )
                .order_by(GenerationJob.created_at.desc())
                .limit(limit)
                .all()
            )
            return jobs
        finally:
            if close_after:
                db.close()

    @staticmethod
    def delete_job(job_id: str, db: Optional[Session] = None) -> bool:
        """Soft delete a job by setting deleted_at timestamp."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job = db.query(GenerationJob).filter(GenerationJob.job_id == job_id).first()
            if not job:
                logger.warning(f"Job not found: {job_id}")
                return False
            job.deleted_at = datetime.utcnow()
            db.commit()
            logger.info(f"Soft deleted job: {job_id}")
            return True
        except Exception as e:
            logger.error(f"Error deleting job {job_id}: {e}")
            db.rollback()
            return False
        finally:
            if close_after:
                db.close()

    @staticmethod
    def restore_job(job_id: str, db: Optional[Session] = None) -> bool:
        """Restore a soft-deleted job."""
        if db is None:
            db = SessionLocal()
            close_after = True
        else:
            close_after = False

        try:
            job = db.query(GenerationJob).filter(GenerationJob.job_id == job_id).first()
            if not job:
                logger.warning(f"Job not found: {job_id}")
                return False
            job.deleted_at = None
            db.commit()
            logger.info(f"Restored job: {job_id}")
            return True
        except Exception as e:
            logger.error(f"Error restoring job {job_id}: {e}")
            db.rollback()
            return False
        finally:
            if close_after:
                db.close()
