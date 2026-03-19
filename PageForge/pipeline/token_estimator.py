"""
Simple token estimator for cost tracking.

Since CrewAI doesn't expose token counts, we estimate based on text length.
Typical ratio: ~4 characters per token for English text.
"""

import json
from typing import Any, Dict


def estimate_tokens(text: str or Dict or list) -> int:
    """
    Estimate token count from text or data structure.
    Uses rough ratio of 4 characters per token.
    """
    if isinstance(text, (dict, list)):
        text = json.dumps(text)

    # Rough estimate: 4 chars = 1 token (gpt-4o-mini)
    # Add 20% overhead for formatting
    char_count = len(str(text))
    return int((char_count / 4) * 1.2)


def estimate_cost(total_tokens: int, model: str = "gpt-4o-mini") -> float:
    """
    Estimate cost from token count.
    gpt-4o-mini: $0.15 per 1M input tokens, $0.6 per 1M output tokens
    Assuming 40% input, 60% output
    """
    if model != "gpt-4o-mini":
        return 0.0

    input_tokens = int(total_tokens * 0.4)
    output_tokens = total_tokens - input_tokens

    cost = (input_tokens / 1_000_000 * 0.15) + (output_tokens / 1_000_000 * 0.6)
    return cost
