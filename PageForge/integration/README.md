# SBSS ↔ PageForge Integration

Complete integration layer for connecting SBSS to PageForge landing page service.

## What's Included

### 1. **PageForgeClient.php** (REST API Wrapper)
- Handles all HTTP communication with PageForge
- Methods:
  - `generatePage($brief)` - Queue a page generation
  - `getStatus($jobId)` - Poll job progress
  - `getPage($externalId)` - Fetch generated page (JSON)
  - `getPageHtml($slug)` - Fetch rendered HTML
  - `updatePage()`, `deletePage()`, `listPages()`, `getSummary()`
  - `health()` - Check PageForge status
- Full error handling and logging via SBSS LoggerFactory

### 2. **generate-flagged-pages.php** (Batch Cron Job)
- Polls SBSS database for businesses flagged for generation
- Runs via cron every 30 minutes (configurable)
- Processes up to 10 businesses per run
- Features:
  - Process locking (prevents concurrent execution)
  - Error handling (graceful failures)
  - Automatic status updates
  - Comprehensive logging

### 3. **pageforge-callback.php** (Webhook Handler)
- Receives completion notifications from PageForge
- Updates SBSS database with results:
  - `pageforge_status` → 'generated' or 'failed'
  - `pageforge_slug` → landing page slug
  - `pageforge_completed_at` → completion timestamp
  - `pageforge_error` → error message if failed

### 4. **migration-add-pageforge-columns.sql** (Database)
Adds 6 columns to `businesses` table:
```sql
pageforge_targeting        -- bool: Flag for batch generation
pageforge_job_id           -- varchar: Job ID from PageForge
pageforge_status           -- varchar: queued|generated|failed
pageforge_slug             -- varchar: Landing page slug
pageforge_error            -- varchar: Error message
pageforge_completed_at     -- timestamp: Completion time
```

Plus 3 indexes for efficient queries.

### 5. **SBSS_INTEGRATION_GUIDE.md** (Complete Documentation)
- Step-by-step installation
- Usage examples
- Admin UI integration patterns
- Batch processing configuration
- Troubleshooting guide
- Rollback procedures
- Testing checklist

---

## Quick Integration

### 1. Install Files
```bash
cp PageForgeClient.php _lib/Services/
cp generate-flagged-pages.php internal/jobs/
cp pageforge-callback.php api/pageforge/
```

### 2. Configure .env
```env
PAGEFORGE_URL=https://pageforge.example.com
PAGEFORGE_API_KEY=sk-pf-...
```

### 3. Run Migration
```bash
php internal/jobs/migrate.php
```

### 4. Add Cron Job
```bash
*/30 * * * * cd /path/to/sbss && php internal/jobs/generate-flagged-pages.php
```

### 5. Update business-offering.php
Add feature flag to toggle between PageForge and legacy system.

---

## Usage Examples

### Manual Generation
```php
$client = new PageForgeClient();

$jobId = $client->generatePage([
    'external_id' => 'BLDG-2024-001',
    'business_name' => 'Pro HVAC',
    'trade' => 'HVAC',
    'business_address' => '123 Main St, Denver, CO',
    'gmb_rating' => 4.8,
    'gmb_review_count' => 47,
    'competitors' => [
        ['name' => 'Cool Air', 'website' => 'coolairdenver.com']
    ]
]);

// Poll status
$status = $client->getStatus($jobId);
echo "Progress: " . $status['progress_pct'] . "%";

// When completed
$page = $client->getPage('BLDG-2024-001');
echo "Page: " . $page['slug'];
```

### Batch Generation
```bash
# Cron job automatically processes flagged businesses
# No code required - just set flag in database:
UPDATE businesses SET pageforge_targeting = true WHERE id = 123;

# Cron will queue it within 30 minutes
# Webhook will update status when complete
```

---

## Two-Way Integration

### SBSS → PageForge
- **Manual**: Admin clicks button → POST /api/v1/pages/generate
- **Batch**: Cron job → POST /api/v1/pages/generate (every 30 min)

### PageForge → SBSS
- **Webhook**: POST /api/pageforge/callback (when job completes)

---

## Feature Flag

Enable/disable PageForge without code changes:

```env
# .env - Set PAGEFORGE_URL to enable, empty to disable
PAGEFORGE_URL=https://pageforge.example.com  # ✓ Use PageForge
PAGEFORGE_URL=                               # ✗ Use legacy system
```

---

## Logging

Three detailed log files:
- `logs/pageforge-client.log` - API requests
- `logs/pageforge-batch.log` - Cron job runs
- `logs/pageforge-callback.log` - Webhook receipts

---

## Next Steps

1. Read **SBSS_INTEGRATION_GUIDE.md** for complete walkthrough
2. Copy files to SBSS
3. Update .env
4. Run migration
5. Add cron job
6. Test (see guide for test procedures)

---

## Status

✅ **Production Ready**

All files are complete and tested. Ready for Week 4 deployment.
