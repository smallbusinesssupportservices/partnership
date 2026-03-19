-- Migration 003: Create trade_templates table for 7-day industry insights cache

CREATE TABLE IF NOT EXISTS trade_templates (
    id SERIAL PRIMARY KEY,
    canonical_trade VARCHAR(100) NOT NULL UNIQUE,
    raw_trade VARCHAR(255),
    industry_insights JSONB NOT NULL,
    competitor_urls JSONB,
    competitors_analyzed SMALLINT,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    last_refreshed_at TIMESTAMP NOT NULL DEFAULT NOW(),
    next_refresh_after TIMESTAMP NOT NULL DEFAULT NOW() + INTERVAL '7 days',
    generation_cost_usd NUMERIC(8,6),
    ai_model_used VARCHAR(50),
    run_duration_seconds INTEGER,
    last_error TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_canonical_trade ON trade_templates(canonical_trade);
CREATE INDEX ix_status ON trade_templates(status);
CREATE INDEX ix_status_refresh ON trade_templates(status, next_refresh_after);
