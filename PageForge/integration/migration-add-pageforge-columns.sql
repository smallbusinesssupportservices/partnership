-- Add PageForge integration columns to businesses table
-- Run: php internal/jobs/migrate.php

ALTER TABLE `businesses` ADD COLUMN `pageforge_targeting` BOOLEAN DEFAULT false
    COMMENT 'Flag business for automatic PageForge page generation';

ALTER TABLE `businesses` ADD COLUMN `pageforge_job_id` VARCHAR(20)
    COMMENT 'PageForge job ID (e.g., pf_a1b2c3d4)';

ALTER TABLE `businesses` ADD COLUMN `pageforge_status` VARCHAR(20)
    COMMENT 'Generation status: queued|generated|failed|unknown';

ALTER TABLE `businesses` ADD COLUMN `pageforge_slug` VARCHAR(255) UNIQUE
    COMMENT 'Landing page slug (e.g., pro-hvac-co)';

ALTER TABLE `businesses` ADD COLUMN `pageforge_error` VARCHAR(255)
    COMMENT 'Error message if generation failed';

ALTER TABLE `businesses` ADD COLUMN `pageforge_completed_at` TIMESTAMP NULL
    COMMENT 'When page generation completed';

-- Create indexes for efficient queries
CREATE INDEX `idx_pageforge_targeting` ON `businesses` (`pageforge_targeting`);
CREATE INDEX `idx_pageforge_status` ON `businesses` (`pageforge_status`);
CREATE INDEX `idx_pageforge_job_id` ON `businesses` (`pageforge_job_id`);
