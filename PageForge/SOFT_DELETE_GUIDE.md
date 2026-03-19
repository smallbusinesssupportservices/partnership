# Soft Delete Implementation

PageForge now supports soft deletes for all major tables: `generation_jobs`, `landing_pages`, `trade_templates`, `competitor_profiles`, and `api_keys`.

## How It Works

Instead of permanently deleting records, a `deleted_at` timestamp is set when a record is deleted. This preserves data for audit trails and allows recovery.

### Database Schema
All tables now have:
```sql
deleted_at TIMESTAMP NULL (indexed)
```

When a record is deleted, `deleted_at` is set to the current timestamp. When `deleted_at IS NULL`, the record is considered active.

## API Usage

### View Deleted Pages
```bash
curl -H "Authorization: Bearer dev_key_12345" \
  http://localhost:8000/admin/deleted/pages?limit=20&offset=0
```

Response:
```json
{
  "deleted_pages": [
    {
      "id": 1,
      "external_id": "sbss_123",
      "business_name": "Acme Corp",
      "slug": "acme-corp",
      "status": "draft",
      "created_at": "2026-03-15T20:00:00",
      "deleted_at": "2026-03-15T20:30:00"
    }
  ],
  "total": 5,
  "limit": 20,
  "offset": 0
}
```

### View Deleted Jobs
```bash
curl -H "Authorization: Bearer dev_key_12345" \
  http://localhost:8000/admin/deleted/jobs?limit=20&offset=0
```

### Restore a Deleted Page
```bash
curl -X POST -H "Authorization: Bearer dev_key_12345" \
  http://localhost:8000/admin/restore/page/sbss_123
```

Response:
```json
{
  "message": "Page sbss_123 restored"
}
```

### Restore a Deleted Job
```bash
curl -X POST -H "Authorization: Bearer dev_key_12345" \
  http://localhost:8000/admin/restore/job/pf_abc123
```

## Python Service Methods

### PageManager
```python
from app.services.page_manager import PageManager

# Soft delete a page (sets deleted_at)
PageManager.delete_page(external_id="sbss_123")

# Restore a page (clears deleted_at)
PageManager.restore_page(external_id="sbss_123")

# Get deleted pages (paginated)
result = PageManager.get_deleted_pages(limit=20, offset=0)
# result: {'total': 5, 'limit': 20, 'offset': 0, 'pages': [...]}
```

### JobManager
```python
from app.services.job_manager import JobManager

# Soft delete a job
JobManager.delete_job(job_id="pf_abc123")

# Restore a job
JobManager.restore_job(job_id="pf_abc123")
```

## Automatic Filtering

All query methods now **automatically exclude soft-deleted records by default**:

```python
# These only return active records (deleted_at IS NULL)
PageManager.get_page_by_external_id(external_id)
PageManager.get_pages_by_status(status)
PageManager.get_recent_pages()
PageManager.count_pages()

JobManager.get_job(job_id)
JobManager.get_recent_jobs()
JobManager.get_jobs_by_status(status)
```

To query deleted records, use the dedicated methods:
```python
PageManager.get_deleted_pages(limit, offset)
# Or raw query:
db.query(LandingPage).filter(LandingPage.deleted_at.isnot(None))
```

## Files Modified

### Models
- `app/models.py`: Added `SoftDeleteMixin` to all major models

### Migrations
- `migrations/006_add_soft_delete.sql`: Added `deleted_at` columns and indexes

### Services
- `app/services/page_manager.py`:
  - Updated all queries to exclude soft-deleted by default
  - Added `delete_page()` and `restore_page()` methods
  - Added `get_deleted_pages()` for viewing deleted records

- `app/services/job_manager.py`:
  - Updated all queries to exclude soft-deleted by default
  - Added `delete_job()` and `restore_job()` methods

- `app/services/soft_delete.py` (new):
  - Utility functions for soft delete operations

### API Endpoints
- `app/routers/admin.py`:
  - `GET /admin/deleted/pages` - List deleted pages
  - `GET /admin/deleted/jobs` - List deleted jobs
  - `POST /admin/restore/page/{external_id}` - Restore a page
  - `POST /admin/restore/job/{job_id}` - Restore a job

## Notes

- All endpoints require `Authorization: Bearer {PAGEFORGE_API_KEY}`
- Soft-deleted records are indexed by `deleted_at` for fast queries
- The public endpoints (e.g., `GET /pages/{slug}`) only show active pages
- Admin dashboard only shows active pages by default
- All timestamp fields use UTC time (`.utcnow()`)
