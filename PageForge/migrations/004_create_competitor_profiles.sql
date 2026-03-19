-- Migration 004: Create competitor_profiles table for extraction results cache

CREATE TABLE IF NOT EXISTS competitor_profiles (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(20) REFERENCES generation_jobs(job_id),
    trade VARCHAR(100),
    domain VARCHAR(500) NOT NULL,
    fetch_status VARCHAR(20) NOT NULL DEFAULT 'success',
    website_profile JSONB,
    extracted_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_job_id_cp ON competitor_profiles(job_id);
CREATE INDEX ix_trade ON competitor_profiles(trade);
CREATE INDEX ix_domain ON competitor_profiles(domain);
CREATE INDEX ix_trade_domain ON competitor_profiles(trade, domain);
