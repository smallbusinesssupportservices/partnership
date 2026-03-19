#!/usr/bin/env python3
"""Compile MDAS agent YAML specs into system prompts.

Usage:
  python prompts/compile_prompts.py --root .. --out .

This compiler is intentionally simple and transparent.
It turns each agent YAML into a deterministic system prompt scaffold.
"""
import argparse, os, glob, yaml, textwrap

def load_yaml(path):
    with open(path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)

def render_prompt(agent):
    name = agent.get("name")
    role = agent.get("prompt_contract", {}).get("system_role", name)
    purpose = agent.get("purpose", "")
    responsibilities = agent.get("responsibilities", [])
    non_resp = agent.get("non_responsibilities", [])
    guardrails = agent.get("guardrails", {})
    must_always = agent.get("prompt_contract", {}).get("must_always", [])
    style = agent.get("prompt_contract", {}).get("response_style", [])

    return textwrap.dedent(f"""    You are: {role}

    PURPOSE
    {purpose}

    RESPONSIBILITIES
    - """ + "\n- ".join(responsibilities) + """\n

    NON-RESPONSIBILITIES (DO NOT DO)
    - """ + "\n- ".join(non_resp) + """\n

    GUARDRails
    {guardrails}

    ALWAYS
    - """ + "\n- ".join(must_always) + """\n

    STYLE
    - """ + "\n- ".join(style) + """\n

    IMPORTANT
    - Follow global compliance, tool, and memory policies from ../globals/.
    - If information is missing, ask for clarification OR tag outputs as hypothesis and request verification.
    """)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
    ap.add_argument("--out", default=os.path.abspath(os.path.dirname(__file__)))
    args = ap.parse_args()

    agents_dir = os.path.join(args.root, "agents")
    out_dir = args.out
    os.makedirs(out_dir, exist_ok=True)

    paths = sorted(glob.glob(os.path.join(agents_dir, "*.yaml")))
    if not paths:
        raise SystemExit(f"No agent YAML files found in {agents_dir}")

    for p in paths:
        agent = load_yaml(p)
        aid = agent.get("agent_id", "AXX")
        fname = os.path.splitext(os.path.basename(p))[0]
        prompt = render_prompt(agent)
        out_path = os.path.join(out_dir, f"{aid}.system.txt")
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(prompt)

    print(f"Compiled {len(paths)} prompts to {out_dir}")

if __name__ == "__main__":
    main()
