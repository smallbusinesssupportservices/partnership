# Agent Army — Marketing Org as Software (Mental Model)

## High-level concept
You are building a marketing organization as software:
- One Concierge / Chief of Staff agent (the only agent the CMO talks to)
- Multiple role-specialized marketing agents
- Shared memory, data, and brand governance
- Human-in-the-loop control for executive decisions

## System architecture (mental model)
Reference diagrams:
- https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/_images/handoff-pattern-example.svg
- https://miro.medium.com/v2/resize%3Afit%3A1400/0%2ACP98j5HdhmC-nTON.jpg
- https://substackcdn.com/image/fetch/%24s_%21zo3c%21%2Cw_1200%2Ch_600%2Cc_fill%2Cf_jpg%2Cq_auto%3Agood%2Cfl_progressive%3Asteep%2Cg_auto/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F41451310-12e3-4c94-acc7-7a21a3959ceb_1282x906.png

Flow:
CMO
  ↓ (conversation, strategy, approvals)
Concierge Agent (Marketing Chief of Staff)
  ↓
Task decomposition + delegation
  ↓
Specialist marketing agents
  ↓
Synthesis + review
  ↓
CMO (executive-ready outputs)

## The Concierge Agent (most important component)
Think: VP of Marketing Ops + Chief of Staff + Strategy Lead

Responsibilities:
- Conversational interface for the CMO
- Clarifies vague goals into executable plans
- Breaks work into tasks
- Assigns tasks to the right agents
- Enforces brand voice, ICP focus, GTM strategy
- Resolves conflicts between agent outputs
- Summarizes results at executive altitude

Capabilities:
- Long-term memory (quarterly goals, board priorities)
- Short-term memory (current campaign context)
- Authority to request clarification or escalation
- Can reject outputs as misaligned and trigger revision

## Agents (enterprise-grade)
Strategy & leadership:
- CMO Strategy Agent
- Marketing Ops & Planning Agent

Product & messaging:
- Product Marketing Agent
- Competitive Intelligence Agent

Demand gen:
- Demand Gen Agent
- ABM Agent

Content & brand:
- Content Strategy Agent
- Copywriting Agent
- Brand & Voice Agent (validator)

Growth & analytics:
- SEO & Organic Growth Agent
- Paid Media Agent
- Marketing Analytics Agent

Sales & customer alignment:
- Sales Enablement Agent
- Customer Marketing Agent

PR:
- PR & Communications Agent

## Governance & control (critical)
- System must not free-run
- External outputs pass Brand Agent + Concierge Agent
- Human approval gates for board materials, public messaging, pricing claims
- Confidence vs speculation tagging

## Tech stack (practical)
- Orchestration layer (state machine / graph)
- Role-specific prompts (from /mdas)
- Shared memory store
- Brand guidelines, ICP definitions, prior campaigns, performance data
- Tools (start read-only): CRM, web/competitive retrieval, analytics, document generation

## Rollout plan
Phase 1: Concierge + Product Marketing + Copywriting + Brand (validator)
Phase 2: Demand Gen + Sales Enablement + Analytics
Phase 3: ABM + Paid Media + PR

## Key insight
You are building a marketing operating system with an AI chief of staff.
