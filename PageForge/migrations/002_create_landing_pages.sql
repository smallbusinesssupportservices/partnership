-- Migration 002: Create landing_pages table for final output

CREATE TABLE IF NOT EXISTS landing_pages (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(20) NOT NULL REFERENCES generation_jobs(job_id),
    external_id VARCHAR(100) NOT NULL UNIQUE,
    business_name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,

    -- Content sections
    variant_id VARCHAR(20),
    hero JSONB,
    trust_strip JSONB,
    services JSONB,
    why_choose_us JSONB,
    social_proof JSONB,
    final_cta JSONB,

    -- Design & SEO
    design JSONB,
    image_guidance JSONB,
    seo JSONB,
    photo_urls JSONB,

    -- Variants & metadata
    all_variants JSONB,
    selection_reasoning TEXT,
    competitors_analyzed SMALLINT,
    template_used BOOLEAN,
    template_age_days SMALLINT,
    generation_cost NUMERIC(8,6),
    manager_approved BOOLEAN,

    -- Workflow
    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    admin_notes TEXT,

    -- Timestamps
    generated_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_external_id_lp ON landing_pages(external_id);
CREATE INDEX ix_slug ON landing_pages(slug);
CREATE INDEX ix_status ON landing_pages(status);
CREATE INDEX ix_status_created ON landing_pages(status, created_at);
