<?php
/**
 * PageForge Webhook Callback Handler
 *
 * Receives completion notifications from PageForge when landing pages finish generating.
 * Triggered by callback_url sent in /api/v1/pages/generate request.
 *
 * URL: POST /api/pageforge/callback
 *
 * @package SBSS
 */

require_once __DIR__ . '/../vendor/autoload.php';

use Sbss\Lib\Core\DB;
use Sbss\Lib\Core\LoggerFactory;

$log = LoggerFactory::create('pageforge-callback', __DIR__ . '/../logs/pageforge-callback.log');

// Only accept POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

// Get JSON payload
$json = file_get_contents('php://input');
$payload = json_decode($json, true);

$log->info('Received PageForge callback', [
    'job_id' => $payload['job_id'] ?? null,
    'external_id' => $payload['external_id'] ?? null,
    'status' => $payload['status'] ?? null,
]);

// Validate required fields
if (empty($payload['job_id']) || empty($payload['external_id']) || empty($payload['status'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing required fields: job_id, external_id, status']);
    exit;
}

try {
    $db = DB::pdo();

    // Map PageForge status to SBSS status
    $sbssStatus = match ($payload['status']) {
        'completed' => 'generated',
        'failed' => 'failed',
        'queued', 'running' => 'queued',
        default => 'unknown',
    };

    // Update business record with completion info
    $stmt = $db->prepare("
        UPDATE businesses
        SET pageforge_status = ?,
            pageforge_job_id = ?,
            pageforge_slug = ?,
            pageforge_completed_at = NOW(),
            updated_at = NOW()
        WHERE record_number = ? OR id = ?
    ");

    $stmt->execute([
        $sbssStatus,
        $payload['job_id'],
        $payload['slug'] ?? null,
        $payload['external_id'],
        $payload['external_id'],
    ]);

    // Log completion
    $log->info('Business updated with PageForge result', [
        'external_id' => $payload['external_id'],
        'job_id' => $payload['job_id'],
        'pageforge_status' => $payload['status'],
        'sbss_status' => $sbssStatus,
    ]);

    // If failed, log error
    if ($payload['status'] === 'failed' && !empty($payload['error_message'])) {
        $updateError = $db->prepare("
            UPDATE businesses
            SET pageforge_error = ?
            WHERE record_number = ? OR id = ?
        ");
        $updateError->execute([
            substr($payload['error_message'], 0, 255),
            $payload['external_id'],
            $payload['external_id'],
        ]);

        $log->error('PageForge generation failed', [
            'external_id' => $payload['external_id'],
            'job_id' => $payload['job_id'],
            'error' => $payload['error_message'],
        ]);
    }

    // Return success
    http_response_code(200);
    echo json_encode([
        'status' => 'received',
        'external_id' => $payload['external_id'],
        'job_id' => $payload['job_id'],
    ]);

} catch (\Exception $e) {
    $log->error('Callback processing failed', [
        'error' => $e->getMessage(),
        'external_id' => $payload['external_id'] ?? null,
        'job_id' => $payload['job_id'] ?? null,
    ]);

    http_response_code(500);
    echo json_encode(['error' => 'Internal error']);
}
