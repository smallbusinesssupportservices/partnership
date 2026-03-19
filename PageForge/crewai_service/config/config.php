<?php
/**
 * Database Configuration /config/config.php
 *
 * Loads environment variables and returns DB config.
 * Adds Monolog logging to verify values loaded from .env.
 *
 * @return array Database configuration array (dsn, user, pass)
 *
 * @package Config
 */

require_once __DIR__ . '/../vendor/autoload.php';

use Dotenv\Dotenv;
use Sbss\Lib\Core\LoggerFactory;
use Sbss\Lib\Core\CorrelationId;

// Initialize correlation ID if not already set
if (!CorrelationId::get()) {
    CorrelationId::generate();
}

// --- Setup logger ---
$logger = LoggerFactory::create('config', __DIR__ . '/../logs/config.log');

// --- Load environment ---
try {
    $dotenv = Dotenv::createImmutable(dirname(__DIR__));
    $dotenv->load();

    $logger->info("Loaded .env variables", [
        'DB_HOST' => $_ENV['DB_HOST'] ?? null,
        'DB_NAME' => $_ENV['DB_NAME'] ?? null,
        'DB_USER' => $_ENV['DB_USER'] ?? null,
        // ⚠️ Do NOT log DB_PASS directly for security
        'DB_PASS_SET' => !empty($_ENV['DB_PASS']),
    ]);
} catch (Throwable $e) {
    $logger->error("Failed loading .env", [
        'error' => $e->getMessage(),
    ]);
    throw $e;
}

// --- Return DB config ---
return [
    'dsn'  => "mysql:host={$_ENV['DB_HOST']};dbname={$_ENV['DB_NAME']};charset=utf8mb4",
    'user' => $_ENV['DB_USER'],
    'pass' => $_ENV['DB_PASS'],
];
