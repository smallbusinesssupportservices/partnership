"""
GET /admin

Admin dashboard: lists recent landing pages with status filter.
Browser-friendly auth via ?key= query parameter.
"""

import logging
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Request, Depends
from fastapi.responses import HTMLResponse, JSONResponse
from jinja2 import Environment, FileSystemLoader
from sqlalchemy.orm import Session

from app.config import settings, get_db
from app.services.page_manager import PageManager
from app.services.job_manager import JobManager
from app.auth import verify_api_key

logger = logging.getLogger(__name__)

router = APIRouter()

template_dir = Path(__file__).parent.parent / "templates"
jinja_env = Environment(loader=FileSystemLoader(str(template_dir)))

VALID_STATUSES = {"draft", "ready", "sent"}


@router.get("/admin", response_class=HTMLResponse, include_in_schema=False)
async def admin_dashboard(request: Request):
    """
    Admin dashboard — lists landing pages, filterable by status.

    Auth: ?key=<PAGEFORGE_API_KEY>
    Filter: ?status=draft|ready|sent (omit for all)
    """
    # --- Auth ---
    provided_key = request.query_params.get("key", "")
    if provided_key != settings.PAGEFORGE_API_KEY:
        template = jinja_env.get_template("admin.html")
        html = template.render(auth_failed=True, now=datetime.now())
        return HTMLResponse(content=html, status_code=401)

    # --- Query params ---
    status_filter = request.query_params.get("status", "").strip() or None
    if status_filter and status_filter not in VALID_STATUSES:
        status_filter = None  # silently ignore invalid values

    # --- Data ---
    if status_filter:
        pages = PageManager.get_pages_by_status(status_filter, limit=50)
    else:
        pages = PageManager.get_recent_pages(limit=50)

    total = PageManager.count_pages()
    draft = PageManager.count_pages_by_status("draft")
    ready = PageManager.count_pages_by_status("ready")
    sent = PageManager.count_pages_by_status("sent")

    # --- Render ---
    template = jinja_env.get_template("admin.html")
    html = template.render(
        auth_failed=False,
        pages=pages,
        status_filter=status_filter,
        summary={"total": total, "draft": draft, "ready": ready, "sent": sent},
        api_key=provided_key,
        now=datetime.now(),
    )
    return HTMLResponse(content=html, status_code=200)


@router.get("/admin/deleted/pages", include_in_schema=False)
async def admin_deleted_pages(
    limit: int = 20,
    offset: int = 0,
    token: str = Depends(verify_api_key)
):
    """
    List soft-deleted landing pages.
    Requires: Authorization: Bearer {PAGEFORGE_API_KEY}
    """
    result = PageManager.get_deleted_pages(limit=limit, offset=offset)

    # Convert Decimal to float for JSON serialization
    pages = []
    for page in result['pages']:
        if page['generation_cost'] is not None:
            page['generation_cost'] = float(page['generation_cost'])
        pages.append(page)

    return JSONResponse({
        "deleted_pages": pages,
        "total": result['total'],
        "limit": result['limit'],
        "offset": result['offset']
    })


@router.get("/admin/deleted/jobs", include_in_schema=False)
async def admin_deleted_jobs(
    limit: int = 20,
    offset: int = 0,
    token: str = Depends(verify_api_key),
    db: Session = Depends(get_db)
):
    """
    List soft-deleted generation jobs.
    Requires: Authorization: Bearer {PAGEFORGE_API_KEY}
    """
    from app.models import GenerationJob

    query = db.query(GenerationJob).filter(GenerationJob.deleted_at.isnot(None))
    total = query.count()
    jobs = query.order_by(GenerationJob.deleted_at.desc()).limit(limit).offset(offset).all()

    return JSONResponse({
        "deleted_jobs": [
            {
                "id": j.id,
                "job_id": j.job_id,
                "external_id": j.external_id,
                "status": j.status,
                "stage": j.stage,
                "progress_pct": j.progress_pct,
                "created_at": j.created_at.isoformat() if j.created_at else None,
                "deleted_at": j.deleted_at.isoformat() if j.deleted_at else None,
            }
            for j in jobs
        ],
        "total": total,
        "limit": limit,
        "offset": offset
    })


@router.post("/admin/restore/page/{external_id}", include_in_schema=False)
async def admin_restore_page(
    external_id: str,
    token: str = Depends(verify_api_key)
):
    """
    Restore a soft-deleted landing page.
    Requires: Authorization: Bearer {PAGEFORGE_API_KEY}
    """
    success = PageManager.restore_page(external_id)
    if success:
        return JSONResponse({"message": f"Page {external_id} restored"})
    else:
        return JSONResponse(
            {"error": f"Page {external_id} not found or restoration failed"},
            status_code=404
        )


@router.post("/admin/restore/job/{job_id}", include_in_schema=False)
async def admin_restore_job(
    job_id: str,
    token: str = Depends(verify_api_key)
):
    """
    Restore a soft-deleted generation job.
    Requires: Authorization: Bearer {PAGEFORGE_API_KEY}
    """
    success = JobManager.restore_job(job_id)
    if success:
        return JSONResponse({"message": f"Job {job_id} restored"})
    else:
        return JSONResponse(
            {"error": f"Job {job_id} not found or restoration failed"},
            status_code=404
        )
