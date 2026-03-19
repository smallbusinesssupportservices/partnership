-- Migration 001: Create generation_jobs table for pipeline execution tracking

CREATE TABLE IF NOT EXISTS generation_jobs (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(20) UNIQUE NOT NULL,
    external_id VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'queued',
    stage VARCHAR(50),
    progress_pct SMALLINT NOT NULL DEFAULT 0,
    callback_url TEXT,
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);

CREATE INDEX ix_job_id ON generation_jobs(job_id);
CREATE INDEX ix_external_id ON generation_jobs(external_id);
CREATE INDEX ix_status ON generation_jobs(status);
CREATE INDEX ix_external_id_status ON generation_jobs(external_id, status);
