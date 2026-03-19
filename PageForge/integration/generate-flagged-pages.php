<?php
/**
 * Background Job: Generate PageForge pages for flagged businesses
 *
 * Polls SBSS database for businesses flagged for PageForge generation and queues them.
 * Run via cron: */30 * * * * cd /path/to/sbss && php integration/generate-flagged-pages.php
 *
 * This job:
 * 1. Selects businesses where pageforge_targeting = true and pageforge_job_id IS NULL
 * 2. Calls PageForge API to queue generation
 * 3. Updates businesses table with job_id and status
 * 4. Handles failures gracefully with logging
 *
 * @package SBSS
 */

require_once __DIR__ . '/../vendor/autoload.php';

use Sbss\Lib\Core\DB;
use Sbss\Lib\Core\Config;
use Sbss\Lib\Core\LoggerFactory;
use Sbss\Lib\Core\ProcessLock;

// Setup
$log = LoggerFactory::create('pageforge-batch', __DIR__ . '/../logs/pageforge-batch.log');
$lock = new ProcessLock('pageforge-batch-generator', 300); // 5 min timeout

// Prevent concurrent execution
if (!$lock->acquire()) {
    $log->warning('Job already running, skipping');
    exit(0);
}

try {
    // Check if PageForge is enabled
    if (!Config::get('PAGEFORGE_URL')) {
        $log->info('PageForge not configured (PAGEFORGE_URL not set), skipping');
        exit(0);
    }

    $log->info('Starting batch generation for flagged businesses');

    $client = new PageForgeClient();
    $db = DB::pdo();

    // Get businesses flagged for generation (not yet queued)
    $stmt = $db->prepare("
        SELECT
            id,
            name,
            record_number,
            trade,
            business_address,
            gmb_rating,
            gmb_review_count,
            competitors_data,
            created_at
        FROM businesses
        WHERE pageforge_targeting = true
        AND pageforge_job_id IS NULL
        AND pageforge_status IS NULL
        ORDER BY created_at ASC
        LIMIT 10
    ");
    $stmt->execute();
    $businesses = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $log->info("Found " . count($businesses) . " businesses to generate");

    if (empty($businesses)) {
        $log->info('No flagged businesses to process');
        exit(0);
    }

    $generated = 0;
    $failed = 0;

    foreach ($businesses as $biz) {
        try {
            // Build brief for PageForge
            $brief = [
                'external_id' => $biz['record_number'] ?? $biz['id'],
                'business_name' => $biz['name'],
                'trade' => $biz['trade'],
                'business_address' => $biz['business_address'],
                'gmb_rating' => (float) $biz['gmb_rating'],
                'gmb_review_count' => (int) $biz['gmb_review_count'],
                'competitors' => !empty($biz['competitors_data'])
                    ? json_decode($biz['competitors_data'], true)
                    : [],
                'callback_url' => Config::get('HOST_URL') . '/api/pageforge/callback',
            ];

            // Queue generation
            $jobId = $client->generatePage($brief);

            // Update business record with job_id
            $updateStmt = $db->prepare("
                UPDATE businesses
                SET pageforge_job_id = ?,
                    pageforge_status = 'queued',
                    updated_at = NOW()
                WHERE id = ?
            ");
            $updateStmt->execute([$jobId, $biz['id']]);

            $log->info("Queued page generation", [
                'business_id' => $biz['id'],
                'business_name' => $biz['name'],
                'job_id' => $jobId,
            ]);

            $generated++;
        } catch (\Exception $e) {
            $log->error("Failed to generate page for {$biz['name']}", [
                'business_id' => $biz['id'],
                'error' => $e->getMessage(),
            ]);

            // Mark as failed
            $failStmt = $db->prepare("
                UPDATE businesses
                SET pageforge_status = 'failed',
                    pageforge_error = ?,
                    updated_at = NOW()
                WHERE id = ?
            ");
            $failStmt->execute([
                substr($e->getMessage(), 0, 255), // Truncate to column width
                $biz['id'],
            ]);

            $failed++;
        }
    }

    $log->info("Batch generation complete", [
        'generated' => $generated,
        'failed' => $failed,
    ]);

    // Log metrics to alert system if failures
    if ($failed > 0) {
        $log->warning("Some page generations failed", [
            'failed_count' => $failed,
            'success_count' => $generated,
        ]);
    }

    exit(0);

} catch (\Exception $e) {
    $log->error("Batch generation job failed", [
        'error' => $e->getMessage(),
        'file' => $e->getFile(),
        'line' => $e->getLine(),
    ]);

    exit(1);

} finally {
    $lock->release();
}
