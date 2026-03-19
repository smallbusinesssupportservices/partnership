"""
SQLAlchemy ORM models for PageForge PostgreSQL database.
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, SmallInteger, Numeric, Boolean, JSON, ForeignKey, Index
from sqlalchemy.orm import declarative_base
from sqlalchemy.sql import func
from datetime import datetime

Base = declarative_base()


class SoftDeleteMixin:
    """Mixin to add soft delete functionality to models."""
    deleted_at = Column(DateTime, nullable=True, index=True)


class GenerationJob(Base, SoftDeleteMixin):
    """Tracks pipeline execution state for each landing page generation."""
    __tablename__ = "generation_jobs"

    id = Column(Integer, primary_key=True)
    job_id = Column(String(20), unique=True, nullable=False, index=True)
    external_id = Column(String(100), nullable=False, index=True)  # SBSS record_number
    status = Column(String(20), nullable=False, default='queued', index=True)  # queued|running|completed|failed
    stage = Column(String(50), nullable=True)  # competitor_extraction|industry_analysis|generation|done
    progress_pct = Column(SmallInteger, nullable=False, default=0)
    callback_url = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index('ix_external_id_status', 'external_id', 'status'),
    )


class LandingPage(Base, SoftDeleteMixin):
    """Final output — all content, design, and metadata as JSON."""
    __tablename__ = "landing_pages"

    id = Column(Integer, primary_key=True)
    job_id = Column(String(20), ForeignKey('generation_jobs.job_id'), nullable=False)
    external_id = Column(String(100), unique=True, nullable=False, index=True)  # SBSS record_number
    business_name = Column(String(255), nullable=False)
    slug = Column(String(255), unique=True, nullable=False, index=True)

    # Content sections (all JSONB)
    variant_id = Column(String(20), nullable=True)  # professional|conversational|bold
    hero = Column(JSON, nullable=True)
    trust_strip = Column(JSON, nullable=True)
    services = Column(JSON, nullable=True)
    why_choose_us = Column(JSON, nullable=True)
    social_proof = Column(JSON, nullable=True)
    final_cta = Column(JSON, nullable=True)

    # Design & SEO
    design = Column(JSON, nullable=True)  # primary_color, secondary_color, accent_color
    image_guidance = Column(JSON, nullable=True)  # hero_image, service_images, supporting_sections
    seo = Column(JSON, nullable=True)  # meta_title, meta_description, schema_org_type, focus_keywords
    photo_urls = Column(JSON, nullable=True)  # {hero, services, supporting}

    # Variants & metadata
    all_variants = Column(JSON, nullable=True)  # All 3 generated variants for comparison
    selection_reasoning = Column(Text, nullable=True)
    competitors_analyzed = Column(SmallInteger, nullable=True)
    template_used = Column(Boolean, nullable=True)
    template_age_days = Column(SmallInteger, nullable=True)
    generation_cost = Column(Numeric(8, 6), nullable=True)
    manager_approved = Column(Boolean, nullable=True)

    # Workflow
    status = Column(String(20), nullable=False, default='draft', index=True)  # draft|ready|sent
    admin_notes = Column(Text, nullable=True)

    # Timestamps
    generated_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index('ix_status_created', 'status', 'created_at'),
    )


class TradeTemplate(Base, SoftDeleteMixin):
    """
    7-day cache for industry insights per canonical trade.
    Saves Stage 1+2 pipeline costs (~$0.008) for repeat trades.
    """
    __tablename__ = "trade_templates"

    id = Column(Integer, primary_key=True)
    canonical_trade = Column(String(100), unique=True, nullable=False, index=True)
    raw_trade = Column(String(255), nullable=True)  # Original user input
    industry_insights = Column(JSON, nullable=False)  # Full insights from Stage 2
    competitor_urls = Column(JSON, nullable=True)  # URLs used to build cache
    competitors_analyzed = Column(SmallInteger, nullable=True)
    status = Column(String(20), nullable=False, default='active', index=True)  # active|stale|building|failed
    last_refreshed_at = Column(DateTime, nullable=False, default=func.now())
    next_refresh_after = Column(DateTime, nullable=False, default=func.now())
    generation_cost_usd = Column(Numeric(8, 6), nullable=True)
    ai_model_used = Column(String(50), nullable=True)
    run_duration_seconds = Column(Integer, nullable=True)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index('ix_status_refresh', 'status', 'next_refresh_after'),
    )


class CompetitorProfile(Base, SoftDeleteMixin):
    """Per-domain extraction results cache."""
    __tablename__ = "competitor_profiles"

    id = Column(Integer, primary_key=True)
    job_id = Column(String(20), ForeignKey('generation_jobs.job_id'), nullable=True)
    trade = Column(String(100), nullable=True, index=True)
    domain = Column(String(500), nullable=False, index=True)
    fetch_status = Column(String(20), nullable=False, default='success')  # success|failed|timeout
    website_profile = Column(JSON, nullable=True)
    extracted_at = Column(DateTime, nullable=False, default=func.now())

    __table_args__ = (
        Index('ix_trade_domain', 'trade', 'domain'),
    )


class APIKey(Base, SoftDeleteMixin):
    """API keys for client authentication (SBSS and future clients)."""
    __tablename__ = "api_keys"

    id = Column(Integer, primary_key=True)
    client_name = Column(String(100), nullable=False)
    key_hash = Column(String(64), unique=True, nullable=False, index=True)  # SHA-256 of raw key
    is_active = Column(Boolean, nullable=False, default=True, index=True)
    created_at = Column(DateTime, nullable=False, default=func.now())
    last_used_at = Column(DateTime, nullable=True)
