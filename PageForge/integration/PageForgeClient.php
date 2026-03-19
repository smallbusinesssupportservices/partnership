<?php
/**
 * PageForgeClient - REST API wrapper for PageForge microservice
 *
 * Handles all communication between SBSS and PageForge landing page service.
 *
 * Usage:
 *   $client = new PageForgeClient();
 *   $jobId = $client->generatePage($brief);
 *   $status = $client->getStatus($jobId);
 *   $page = $client->getPage($externalId);
 *
 * @package SBSS
 */

use Sbss\Lib\Core\Config;
use Sbss\Lib\Core\LoggerFactory;

class PageForgeClient
{
    private string $baseUrl;
    private string $apiKey;
    private \Psr\Log\LoggerInterface $logger;

    /**
     * Initialize PageForge client.
     *
     * @throws Exception If PAGEFORGE_URL or PAGEFORGE_API_KEY not configured
     */
    public function __construct()
    {
        $this->baseUrl = Config::get('PAGEFORGE_URL');
        $this->apiKey = Config::get('PAGEFORGE_API_KEY');
        $this->logger = LoggerFactory::create('pageforge-client', __DIR__ . '/../../logs/pageforge.log');

        if (!$this->baseUrl || !$this->apiKey) {
            throw new Exception('PAGEFORGE_URL and PAGEFORGE_API_KEY must be configured');
        }

        // Remove trailing slash
        $this->baseUrl = rtrim($this->baseUrl, '/');
    }

    /**
     * Queue a landing page generation job.
     *
     * @param array $brief Business brief with keys:
     *   - external_id: SBSS business ID
     *   - business_name: Business name
     *   - trade: Trade/profession (e.g., HVAC, Plumbing)
     *   - business_address: Full address
     *   - gmb_rating: (optional) Google rating
     *   - gmb_review_count: (optional) Review count
     *   - competitors: (optional) Array of ["name" => "...", "website" => "..."]
     *   - callback_url: (optional) Webhook URL for completion
     *
     * @return string Job ID (e.g., "pf_a1b2c3d4")
     * @throws Exception On API error
     */
    public function generatePage(array $brief): string
    {
        $this->logger->info('Generating page', ['external_id' => $brief['external_id']]);

        $response = $this->post('/api/v1/pages/generate', $brief);

        if (!isset($response['job_id'])) {
            throw new Exception("Invalid response from PageForge: missing job_id");
        }

        $this->logger->info('Page generation queued', [
            'job_id' => $response['job_id'],
            'external_id' => $brief['external_id'],
        ]);

        return $response['job_id'];
    }

    /**
     * Get job status.
     *
     * @param string $jobId Job ID from generatePage()
     *
     * @return array Status response with keys:
     *   - job_id: Job ID
     *   - external_id: Business ID
     *   - status: queued|running|completed|failed
     *   - stage: Current pipeline stage
     *   - progress_pct: 0-100
     *   - error_message: (if failed)
     *   - slug: (if completed)
     */
    public function getStatus(string $jobId): array
    {
        $this->logger->debug('Checking job status', ['job_id' => $jobId]);
        return $this->get("/api/v1/pages/status/{$jobId}");
    }

    /**
     * Get generated page by external_id.
     *
     * @param string $externalId SBSS business ID
     *
     * @return array Full page data with all sections (hero, services, design, seo, etc.)
     */
    public function getPage(string $externalId): array
    {
        $this->logger->debug('Fetching page', ['external_id' => $externalId]);
        return $this->get("/api/v1/pages/{$externalId}");
    }

    /**
     * Get page by slug (public page).
     *
     * @param string $slug Page slug (e.g., "pro-hvac-co")
     *
     * @return string HTML content
     */
    public function getPageHtml(string $slug): string
    {
        $this->logger->debug('Fetching HTML page', ['slug' => $slug]);
        return $this->get("/pages/{$slug}", false);
    }

    /**
     * Update page status and notes.
     *
     * @param string $externalId SBSS business ID
     * @param string $status New status: draft|ready|sent
     * @param string|null $adminNotes Optional admin notes
     *
     * @return array Updated page data
     */
    public function updatePage(string $externalId, string $status, ?string $adminNotes = null): array
    {
        $payload = ['status' => $status];
        if ($adminNotes) {
            $payload['admin_notes'] = $adminNotes;
        }

        $this->logger->info('Updating page status', [
            'external_id' => $externalId,
            'status' => $status,
        ]);

        return $this->patch("/api/v1/pages/{$externalId}", $payload);
    }

    /**
     * Delete a page.
     *
     * @param string $externalId SBSS business ID
     *
     * @return bool True on success
     */
    public function deletePage(string $externalId): bool
    {
        $this->logger->info('Deleting page', ['external_id' => $externalId]);
        $this->delete("/api/v1/pages/{$externalId}");
        return true;
    }

    /**
     * List pages with optional status filter.
     *
     * @param string|null $status Filter by status: draft|ready|sent
     * @param int $limit Max pages to return
     *
     * @return array Array of page objects
     */
    public function listPages(?string $status = null, int $limit = 20): array
    {
        $params = ['limit' => $limit];
        if ($status) {
            $params['status'] = $status;
        }

        $this->logger->debug('Listing pages', $params);
        return $this->get('/api/v1/pages?' . http_build_query($params));
    }

    /**
     * Get page statistics.
     *
     * @return array Stats: total_pages, draft_count, ready_count, sent_count
     */
    public function getSummary(): array
    {
        $this->logger->debug('Fetching summary');
        return $this->get('/api/v1/pages/summary');
    }

    /**
     * Check PageForge health.
     *
     * @return array Health status with database info
     */
    public function health(): array
    {
        return $this->get('/health');
    }

    /**
     * Make GET request to PageForge API.
     *
     * @param string $path API path (e.g., "/api/v1/pages/status/job123")
     * @param bool $json Parse response as JSON (default true)
     *
     * @return mixed Response data
     * @throws Exception On HTTP error
     */
    private function get(string $path, bool $json = true)
    {
        return $this->request('GET', $path, null, $json);
    }

    /**
     * Make POST request to PageForge API.
     *
     * @param string $path API path
     * @param array $data Request body
     *
     * @return array Response data
     * @throws Exception On HTTP error
     */
    private function post(string $path, array $data): array
    {
        return $this->request('POST', $path, $data);
    }

    /**
     * Make PATCH request to PageForge API.
     *
     * @param string $path API path
     * @param array $data Request body
     *
     * @return array Response data
     * @throws Exception On HTTP error
     */
    private function patch(string $path, array $data): array
    {
        return $this->request('PATCH', $path, $data);
    }

    /**
     * Make DELETE request to PageForge API.
     *
     * @param string $path API path
     *
     * @return void
     * @throws Exception On HTTP error
     */
    private function delete(string $path): void
    {
        $this->request('DELETE', $path, null);
    }

    /**
     * Execute HTTP request to PageForge API.
     *
     * @param string $method HTTP method
     * @param string $path API path
     * @param array|null $data Request body
     * @param bool $json Parse response as JSON
     *
     * @return mixed Response data
     * @throws Exception On HTTP error
     */
    private function request(string $method, string $path, ?array $data = null, bool $json = true)
    {
        $url = $this->baseUrl . $path;

        $options = [
            'http' => [
                'method' => $method,
                'header' => [
                    'Authorization: Bearer ' . $this->apiKey,
                    'Content-Type: application/json',
                    'User-Agent: SBSS PageForge Client/1.0',
                    'X-Request-ID: ' . uniqid('sbss-', true),
                ],
                'timeout' => 30,
            ],
        ];

        if ($data) {
            $options['http']['content'] = json_encode($data);
        }

        $context = stream_context_create($options);

        try {
            $response = file_get_contents($url, false, $context);

            if ($response === false) {
                throw new Exception("PageForge request failed: {$method} {$path}");
            }

            if (!$json) {
                return $response; // Return raw HTML
            }

            $decoded = json_decode($response, true);
            if ($decoded === null) {
                throw new Exception("Invalid JSON response from PageForge");
            }

            return $decoded;
        } catch (\Exception $e) {
            $this->logger->error('PageForge request failed', [
                'method' => $method,
                'path' => $path,
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }
}
