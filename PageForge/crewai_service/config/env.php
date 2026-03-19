<?php
/**
 * Environment Configuration Loader
 *
 * This file handles loading and validation of environment variables from
 * the .env file. It uses vlucas/phpdotenv library to safely load environment
 * variables and validates that required database variables are present.
 *
 * The file uses safeLoad() which loads values without throwing exceptions
 * if the .env file is missing, then validates that critical database
 * environment variables are available.
 *
 * @package Config
 */
declare(strict_types=1);

use Dotenv\Dotenv;

// Load .env from project root
$dotenv = Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad(); // loads values but doesn't throw if missing

// Example: make sure critical vars exist
$dotenv->required(['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS']);
