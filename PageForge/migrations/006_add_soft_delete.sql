-- Migration 006: Add soft delete support to all tables

ALTER TABLE generation_jobs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS ix_generation_jobs_deleted_at ON generation_jobs(deleted_at);

ALTER TABLE landing_pages ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS ix_landing_pages_deleted_at ON landing_pages(deleted_at);

ALTER TABLE trade_templates ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS ix_trade_templates_deleted_at ON trade_templates(deleted_at);

ALTER TABLE competitor_profiles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS ix_competitor_profiles_deleted_at ON competitor_profiles(deleted_at);

ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
CREATE INDEX IF NOT EXISTS ix_api_keys_deleted_at ON api_keys(deleted_at);
