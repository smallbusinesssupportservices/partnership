# SBSS ↔ PageForge Integration Guide

Complete guide to integrating PageForge landing page service with SBSS.

## Overview

PageForge is a **standalone microservice** that generates professional landing pages. SBSS integrates with it in two ways:

1. **Manual Generation**: Admin triggers from UI
2. **Batch Generation**: Cron job processes flagged businesses nightly

Both methods use the same `PageForgeClient.php` wrapper.

---

## Installation (Week 4)

### Step 1: Copy Integration Files to SBSS

```bash
# From PageForge repo to SBSS repo
cp PageForge/integration/PageForgeClient.php SBSS/_lib/Services/
cp PageForge/integration/generate-flagged-pages.php SBSS/internal/jobs/
cp PageForge/integration/pageforge-callback.php SBSS/api/pageforge/
cp PageForge/integration/migration-add-pageforge-columns.sql SBSS/database/migrations/
```

### Step 2: Update .env

Add PageForge configuration:

```env
# PageForge Integration
PAGEFORGE_URL=https://pageforge.example.com          # PageForge server URL
PAGEFORGE_API_KEY=sk-pf-...                          # PageForge API key
```

### Step 3: Run Database Migration

```bash
php internal/jobs/migrate.php
```

This adds 6 columns to `businesses` table:
- `pageforge_targeting` - Flag for batch generation
- `pageforge_job_id` - Job ID from PageForge
- `pageforge_status` - Generation status
- `pageforge_slug` - Landing page slug
- `pageforge_error` - Error message if failed
- `pageforge_completed_at` - Completion timestamp

### Step 4: Update business-offering.php (Feature Flag)

Modify the handler that triggers generation:

```php
// api/admin/business-offering.php

case 'triggerGeneration':
    if (Config::get('PAGEFORGE_URL')) {
        // NEW: Use PageForge API
        handleTriggerPageForge($businessId);
    } else {
        // OLD: Use legacy system (fallback)
        handleTriggerLegacy($businessId);
    }
    break;

function handleTriggerPageForge($businessId) {
    $db = DB::pdo();
    $business = getBusiness($db, $businessId);

    $client = new PageForgeClient();

    $brief = [
        'external_id' => $business['record_number'],
        'business_name' => $business['name'],
        'trade' => $business['trade'],
        'business_address' => $business['business_address'],
        'gmb_rating' => (float) $business['gmb_rating'],
        'gmb_review_count' => (int) $business['gmb_review_count'],
        'competitors' => json_decode($business['competitors_data'] ?? '[]', true),
        'callback_url' => Config::get('HOST_URL') . '/api/pageforge/callback',
    ];

    try {
        $jobId = $client->generatePage($brief);

        // Update business record
        $stmt = $db->prepare("
            UPDATE businesses
            SET pageforge_job_id = ?,
                pageforge_status = 'queued',
                updated_at = NOW()
            WHERE id = ?
        ");
        $stmt->execute([$jobId, $businessId]);

        return [
            'status' => 'success',
            'message' => 'Page generation queued',
            'job_id' => $jobId,
        ];
    } catch (Exception $e) {
        return [
            'status' => 'error',
            'message' => 'Failed to queue page generation: ' . $e->getMessage(),
        ];
    }
}
```

### Step 5: Add Cron Job (For Batch Generation)

Add to crontab:

```bash
# Every 30 minutes, process flagged businesses
*/30 * * * * cd /path/to/sbss && php internal/jobs/generate-flagged-pages.php >> logs/cron.log 2>&1
```

---

## How It Works

### Manual Generation (On-Demand)

```
User Clicks "Generate Page" in Admin UI
  ↓
POST /api/admin/business-offering.php?action=triggerGeneration
  ↓
handleTriggerPageForge()
  ↓
PageForgeClient::generatePage($brief)
  ↓
POST to PageForge: /api/v1/pages/generate
  ↓
PageForge returns: {"job_id": "pf_a1b2c3d4"}
  ↓
SBSS updates: businesses.pageforge_job_id = "pf_a1b2c3d4"
              businesses.pageforge_status = "queued"
  ↓
Admin UI can now poll for status via AJAX
```

### Batch Generation (Scheduled)

```
Cron runs every 30 minutes
  ↓
generate-flagged-pages.php starts
  ↓
SELECT * FROM businesses WHERE pageforge_targeting = true AND pageforge_job_id IS NULL
  ↓
For each business:
  - Build brief
  - Call PageForgeClient::generatePage()
  - Update pageforge_job_id + status = 'queued'
  ↓
PageForge processes jobs in background
  ↓
When completed, PageForge POSTs webhook to /api/pageforge/callback
  ↓
pageforge-callback.php updates:
    - pageforge_status = 'generated' or 'failed'
    - pageforge_slug = 'pro-hvac-co'
    - pageforge_completed_at = NOW()
```

---

## API Reference

### PageForgeClient Methods

```php
$client = new PageForgeClient();

// Queue generation
$jobId = $client->generatePage([
    'external_id' => 'BLDG-2024-001',
    'business_name' => 'Pro HVAC',
    'trade' => 'HVAC',
    'business_address' => '123 Main St, Denver, CO',
    'gmb_rating' => 4.8,
    'gmb_review_count' => 47,
    'competitors' => [
        ['name' => 'Cool Air', 'website' => 'coolairdenver.com']
    ],
    'callback_url' => 'https://sbss.example.com/api/pageforge/callback',
]);

// Check status
$status = $client->getStatus($jobId);
// Returns: {job_id, external_id, status, stage, progress_pct, error_message, slug}

// Get generated page (JSON)
$page = $client->getPage('BLDG-2024-001');
// Returns: {id, external_id, business_name, slug, hero, services, design, seo, photo_urls, ...}

// Get generated page (HTML)
$html = $client->getPageHtml('pro-hvac-co');

// Update page status
$client->updatePage('BLDG-2024-001', 'ready', 'Admin approved');

// List pages
$pages = $client->listPages('draft', 50);

// Get stats
$stats = $client->getSummary();
// Returns: {total_pages, draft_count, ready_count, sent_count}

// Check health
$health = $client->health();
```

---

## Admin UI Integration

### Status Polling (AJAX)

```javascript
// Fetch page status via AJAX
function pollPageStatus(jobId) {
    fetch(`/api/admin/pageforge-status/${jobId}`)
        .then(r => r.json())
        .then(data => {
            document.querySelector('.progress-bar').style.width = data.progress_pct + '%';
            document.querySelector('.status').textContent = data.status;

            if (data.status === 'completed') {
                showPreview(data.slug);
            } else if (data.status === 'failed') {
                showError(data.error_message);
            } else {
                // Poll again in 2 seconds
                setTimeout(() => pollPageStatus(jobId), 2000);
            }
        });
}
```

### Admin Endpoint to Check Status

```php
// api/admin/pageforge-status.php
case 'get':
    $jobId = $_GET['job_id'];
    $client = new PageForgeClient();
    $status = $client->getStatus($jobId);
    echo json_encode($status);
    break;
```

### Render Preview

```php
// api/admin/pageforge-preview.php
$slug = $_GET['slug'];
$client = new PageForgeClient();
$html = $client->getPageHtml($slug);
echo $html;
```

---

## Batch Processing Configuration

### Environment Variables

```env
# Batch processing settings
PAGEFORGE_BATCH_LIMIT=10              # Max businesses per batch
PAGEFORGE_BATCH_TIMEOUT=300           # Process lock timeout (seconds)
```

### Cron Schedule Options

**Every 30 minutes** (recommended for production):
```bash
*/30 * * * * cd /path/to/sbss && php internal/jobs/generate-flagged-pages.php
```

**Every hour**:
```bash
0 * * * * cd /path/to/sbss && php internal/jobs/generate-flagged-pages.php
```

**Every night at 2 AM** (for batch-only workflow):
```bash
0 2 * * * cd /path/to/sbss && php internal/jobs/generate-flagged-pages.php
```

---

## Monitoring & Logging

### Log Files

```
logs/pageforge-client.log          # Manual generation requests
logs/pageforge-batch.log           # Batch cron job runs
logs/pageforge-callback.log        # Webhook completions
```

### Monitoring Checklist

1. **Check batch job is running**:
   ```bash
   tail -f logs/pageforge-batch.log
   ```

2. **Monitor API health**:
   ```bash
   curl https://pageforge.example.com/health
   ```

3. **Check for failed generations**:
   ```sql
   SELECT * FROM businesses WHERE pageforge_status = 'failed';
   ```

4. **Monitor callback receipts**:
   ```bash
   tail -f logs/pageforge-callback.log
   ```

---

## Troubleshooting

### "PAGEFORGE_URL and PAGEFORGE_API_KEY must be configured"

```
✗ Problem: Environment variables not set
✓ Solution: Add PAGEFORGE_URL and PAGEFORGE_API_KEY to .env
```

### "PageForge request failed: 403"

```
✗ Problem: API key is wrong or expired
✓ Solution: Verify PAGEFORGE_API_KEY matches PageForge config
```

### "Job already running, skipping"

```
✗ Problem: Batch job is already executing
✓ Solution: Normal - prevents concurrent runs. Check logs for actual errors
```

### Pages not generating in batch

```
✓ Check cron is running: grep CRON /var/log/syslog
✓ Check flag is set: SELECT pageforge_targeting FROM businesses LIMIT 1;
✓ Check for errors: SELECT pageforge_error FROM businesses WHERE pageforge_status = 'failed';
✓ Check PageForge health: curl https://pageforge.example.com/health
```

### Callback webhook not received

```
✓ Verify callback_url is correct in generation request
✓ Check PageForge can reach SBSS: curl https://sbss.example.com/api/pageforge/callback
✓ Check logs: tail -f logs/pageforge-callback.log
✓ Enable PageForge debug logging
```

---

## Rollback Plan

If PageForge has issues, rollback to legacy system in 30 seconds:

```bash
# .env
PAGEFORGE_URL=                    # (leave empty or remove)

# business-offering.php will automatically use legacy path
```

No code changes needed. The feature flag will fallback to the old system.

---

## Testing Integration

### 1. Test Manual Generation

```php
// Quick test in admin panel
$client = new PageForgeClient();
$jobId = $client->generatePage([
    'external_id' => 'TEST-001',
    'business_name' => 'Test Business',
    'trade' => 'HVAC',
    'business_address' => '123 Main St',
    'competitors' => [],
]);
echo "Job ID: $jobId";
```

### 2. Test Batch Processing

```bash
# Manual run (don't wait for cron)
php internal/jobs/generate-flagged-pages.php

# Check results
tail -f logs/pageforge-batch.log
```

### 3. Test Webhook

```bash
# Simulate PageForge callback
curl -X POST http://localhost:8000/api/pageforge/callback \
  -H "Content-Type: application/json" \
  -d '{
    "job_id": "pf_test123",
    "external_id": "TEST-001",
    "status": "completed",
    "slug": "test-business"
  }'
```

---

## Week 4 Checklist

- [ ] Copy integration files to SBSS
- [ ] Update .env with PAGEFORGE_URL and PAGEFORGE_API_KEY
- [ ] Run database migration
- [ ] Add feature flag logic to business-offering.php
- [ ] Add cron job to crontab
- [ ] Test manual generation (1 page)
- [ ] Test batch processing (5 flagged businesses)
- [ ] Test webhook callback
- [ ] Monitor logs for 24 hours
- [ ] Switch PAGEFORGE_URL to empty to test rollback
- [ ] Re-enable PageForge in production

---

## Support & Docs

- **PageForge Docs**: See `PageForge/ARCHITECTURE.md`
- **API Reference**: See `PageForge/QUICK_START.md`
- **Status Page**: `https://pageforge.example.com/health`
- **Logs**: `logs/pageforge-*.log`
