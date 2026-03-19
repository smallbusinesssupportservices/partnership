# PageForge CrewAI Service

Multi-agent orchestration framework for landing page generation.

## Architecture

Three-stage pipeline for converting business data into professional landing pages:

1. **Stage 1: Competitor Extraction** (Parallel, ~30s)
   - Crew: `CompetitorProfileCollectorCrew`
   - Fetches competitor websites and extracts key information
   - Returns structured profiles with services, design patterns, trust signals

2. **Stage 2: Industry Analysis** (~20s)
   - Crew: `IndustryAnalysisCrew`
   - Analyzes competitor patterns across the trade
   - Identifies common messaging, value propositions, design trends
   - Outputs industry insights and gaps for the business

3. **Stage 3: Landing Page Generation** (~30s)
   - Crew: `LandingPageCrewMember`
   - Generates 3 tone variants (Professional, Conversational, Bold)
   - Selects best variant based on competitive positioning
   - Persists to database with photos and metadata

## Directory Structure

```
crewai_service/
├── agents/              # Agent YAML definitions
├── tasks/               # Task YAML definitions
├── crews/               # Crew composition YAMLs
├── crew_members/        # Individual crew member implementations
├── __init__.py
└── README.md
```

## Crews

### CompetitorProfileCollectorCrew
**File**: `pipeline/competitor_profile_collector_crew.py`
**Type**: Orchestrator (Python class, NOT @CrewBase)
**Purpose**: Run WebsiteExtractionCrew in parallel for each competitor

```python
collector = CompetitorProfileCollectorCrew()
result = collector.collect_profiles(
    competitors=["coolairatlanta.com", "acpro.com"],
    trade="HVAC"
)
```

### WebsiteExtractionCrew
**File**: `pipeline/website_extraction_crew_module.py`
**Type**: @CrewBase crew
**Purpose**: Extract structured data from a single competitor website
**YAML**: `config/website_extraction_agents.yaml`, `config/website_extraction_proper_tasks.yaml`

### IndustryAnalysisCrew
**File**: `pipeline/industry_analysis_crew_module.py`
**Type**: @CrewBase crew
**Purpose**: Analyze competitive patterns and generate industry insights
**YAML**: `config/industry_analysis_agents.yaml`, `config/industry_analysis_tasks.yaml`

### LandingPageCrewMember
**File**: `pipeline/landing_page_crew.py`
**Type**: Crew member (orchestrator, NOT @CrewBase)
**Purpose**: Generate 3 landing page variants and select the best
**Tools**:
- `SynthesizePatternsToolTool`: Pattern aggregation
- `GenerateLandingPageTool`: 3-tone variant generation
- `SelectBestVariantTool`: Variant selection
- `fetch_pexels_photo()`: Stock photo fetching

## Tools

All tools inherit from `BaseTool` and support dry-run mode.

### Core Generation Tools
- `tools/synthesize_patterns_tool.py` - Aggregate competitive patterns
- `tools/generate_landing_page_tool.py` - Generate 3 landing page variants
- `tools/select_best_variant_tool.py` - Select best variant
- `tools/pexels_photo_tool.py` - Fetch stock photos

### Website Extraction Tools
- `tools/crewai_tools.py` - HTTP fetching and DOM parsing
- `tools/dom_section_extractor.py` - Extract hero, services, trust signals, images
- `tools/sitemap_service_extractor.py` - Discover service pages from sitemap
- `tools/css_parser.py` - Extract CSS and design colors
- `tools/css_downloader.py` - Download stylesheets

### Analysis Tools
- `tools/hero_visual_analyzer.py` - Analyze hero section design
- `tools/layout_density_analyzer.py` - Analyze page density patterns
- `tools/trust_signal_extractor.py` - Identify trust signals

## Configuration

Environment variables (from `.env`):
```env
DATABASE_URL=postgresql://user:pass@localhost/pageforge
OPENAI_API_KEY=sk-proj-...
PIXELS_IMAGE_API=pexels-api-key
PAGEFORGE_API_KEY=sk-pf-...
DRY_RUN=false  # Set to true for testing (no API calls)
```

## Running the Pipeline

### Entry Point: `app/routers/generate.py`
```python
# POST /api/v1/pages/generate
{
    "external_id": "BLDG-2024-001234",
    "business_name": "Atlanta Pro HVAC LLC",
    "trade": "HVAC",
    "business_address": "123 Peachtree St, Atlanta, GA 30309",
    "gmb_rating": 4.7,
    "gmb_review_count": 83,
    "competitors": [
        {"name": "Cool Air Atlanta", "website": "coolairatlanta.com"}
    ],
    "callback_url": "https://sbss.example.com/callback"
}
```

Response (202 Accepted):
```json
{
    "job_id": "pf_a1b2c3d4",
    "status": "queued",
    "external_id": "BLDG-2024-001234",
    "estimated_seconds": 120
}
```

### Background Task Execution
`app/routers/generate.py::run_pipeline()` orchestrates:
1. CompetitorProfileCollectorCrew → profiles
2. IndustryAnalysisCrew → industry_insights
3. LandingPageCrewMember → landing_page (persisted)
4. Webhook POST (if callback_url provided)

## Testing

Run all tests with dry-run (no API calls):
```bash
DRY_RUN=true pytest tests/ -v
```

Run CrewAI validation:
```bash
python test_crewai_validation.py
```

## Database

Landing pages stored in `landing_pages` table with:
- `hero`, `services`, `why_choose_us`, `social_proof`, `final_cta` (JSONB sections)
- `design` (colors: primary, secondary, accent)
- `image_guidance` (image suggestions from competitor analysis)
- `photo_urls` (actual Pexels URLs)
- `seo` (meta title, description, schema.org type)
- `status` (draft|ready|sent)
- `admin_notes` (optional annotations)

Job tracking in `generation_jobs` table:
- `status` (queued|running|completed|failed)
- `stage` (competitor_extraction|industry_analysis|generation|done)
- `progress_pct` (0-100)
- `error_message` (if failed)

## Extending

### Add a New Tool
1. Create `tools/my_tool.py` inheriting from `BaseTool`
2. Implement `_validate()`, `_execute()`, `_generate_mock_response()`
3. Register in crew YAML under `tools:`

### Add a New Agent
1. Create `config/my_agents.yaml` with agent definitions
2. Load in crew class via `@agent` decorator
3. Wire to tasks in crew YAML

### Add a New Task
1. Create task YAML in `config/my_tasks.yaml`
2. Reference tools and agent
3. Register in crew under `@task` decorator

## Troubleshooting

**CrewAI won't load**: Check YAML paths are absolute (`Path(__file__).parent / "config/..."`)

**API key errors**: Verify `OPENAI_API_KEY` and `PIXELS_IMAGE_API` in `.env`

**Database errors**: Ensure PostgreSQL is running and `DATABASE_URL` is correct

**Mock responses in tests**: Use `DRY_RUN=true` to skip all external API calls

## References

- [CrewAI Documentation](https://docs.crewai.com)
- [OpenAI API](https://platform.openai.com/docs)
- [Pexels API](https://www.pexels.com/api/)
