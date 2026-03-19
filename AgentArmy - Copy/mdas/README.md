# MDAS (Marketing Department Agent System)

This starter pack contains a regenerable, modular requirements specification for an AI-based marketing org, including Demand Gen + SDR/BDR.

## How to use
1. Edit `mdas.index.yaml` for global rules, workflows, and the agent index.
2. Edit `globals/*.yaml` for governed policies (brand, compliance, memory, tools, workflow templates).
3. Edit `agents/*.yaml` to change individual agent responsibilities, guardrails, KPIs, and execution profiles.
4. Compile prompts with `python prompts/compile_prompts.py`.

## Philosophy
- Requirements are source-of-truth.
- Prompts are compiled artifacts (do not hand-edit compiled prompts).
- Changes should be made via structured diffs and version bumps.
