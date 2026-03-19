<?php
/**
 * /config/db.php — Database Configuration
 *
 * Purpose:
 *   - Provide constants DB_DSN, DB_USER, DB_PASS for database connections.
 * Usage:
 *   - DB::pdo() reads these constants when creating a PDO connection.
 *   - Adjust DB_DSN, DB_USER, DB_PASS to match hosting panel settings.
 *
 * Optional:
 *   - DB_OPTIONS constant can define extra PDO attributes if uncommented.
 *   - Examples: ERRMODE, default fetch mode, persistent connections.
 */
$config = require __DIR__ . '/config.php';

define('DB_DSN', $config['dsn']);
define('DB_USER', $config['user']);
define('DB_PASS', $config['pass']);

// Optional: you can define extra PDO options if needed.
// Uncomment and adjust if you want DB::pdo() to respect them.
/*
const DB_OPTIONS = [
  PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
  PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  PDO::ATTR_EMULATE_PREPARES   => false,
  // PDO::ATTR_PERSISTENT      => true, // if you want persistent connections
];
*/
