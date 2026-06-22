"""
Match Scorer service helpers.

Keeps:
- The LLM prompt (structured output request)
- Safe JSON extraction/parsing helpers

The actual call to the LLM reuses the existing _ai_complete
helper from main.py so we don't duplicate API key / provider logic.
"""

import json
import re
from typing import Any, Dict, List


def build_llm_prompt(jd_text: str, resume_text: str) -> str:
    """
    Builds a prompt that asks the model (Llama 3.3 70B via Groq or whatever provider)
    for a structured JSON response with:
      - match_score (0-100)
      - matched_skills
      - missing_skills
      - summary (2-3 sentences)

    We intentionally keep the texts truncated to stay within reasonable context.
    """
    jd = (jd_text or "").strip()[:4500]
    resume = (resume_text or "").strip()[:4500]

    prompt = f"""You are an expert technical recruiter and hiring manager.

Your job is to perform a precise keyword + skill gap analysis between a Job Description and a candidate's Resume.

Return ONLY a single valid JSON object. No markdown, no explanations outside the JSON.

JSON schema:
{{
  "match_score": <integer 0-100>,
  "matched_skills": [<string>, ...],
  "missing_skills": [<string>, ...],
  "summary": "<2-3 sentence qualitative summary of fit, mentioning seniority fit, domain alignment, and any red flags>"
}}

Rules:
- match_score should reflect overall fit considering skills, experience level implied, and relevance.
- matched_skills should be the most important overlapping keywords/skills/technologies (be specific).
- missing_skills should be the notable gaps that would matter for this role.
- Keep lists concise (max ~12 items each).
- Use lower-case for most skills unless they are proper nouns (e.g. "AWS", "Python").

=== JOB DESCRIPTION ===
{jd}

=== RESUME ===
{resume}

Now output the JSON only.
"""
    return prompt


def extract_json_from_text(text: str) -> str:
    """
    Strips common LLM wrappers (```json ... ```) and returns the raw JSON string.
    Same cleaning pattern used in other parts of the dashboard.
    """
    if not text:
        return "{}"
    cleaned = text.strip()

    # Remove ```json or ``` fences
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)

    # Try to find the first { ... } block if there's extra text
    if not cleaned.startswith("{"):
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            cleaned = match.group(0)

    return cleaned.strip()


def parse_llm_response(raw_content: str) -> Dict[str, Any]:
    """
    Takes the raw assistant message content and returns a normalized dict:
    {
      "match_score": int,
      "matched_skills": list[str],
      "missing_skills": list[str],
      "summary": str
    }
    """
    default = {
        "match_score": 50,
        "matched_skills": [],
        "missing_skills": [],
        "summary": "Unable to generate a detailed summary.",
    }

    try:
        json_str = extract_json_from_text(raw_content)
        data = json.loads(json_str)

        score = data.get("match_score")
        if isinstance(score, (int, float)):
            score = max(0, min(100, int(round(score))))
        else:
            score = 50

        matched = data.get("matched_skills") or []
        missing = data.get("missing_skills") or []
        summary = (data.get("summary") or "").strip()

        if not isinstance(matched, list):
            matched = []
        if not isinstance(missing, list):
            missing = []

        # Clean up
        matched = [str(s).strip().lower() for s in matched if str(s).strip()][:12]
        missing = [str(s).strip().lower() for s in missing if str(s).strip()][:12]

        if not summary:
            summary = "The LLM did not provide a textual summary."

        return {
            "match_score": score,
            "matched_skills": matched,
            "missing_skills": missing,
            "summary": summary,
        }
    except Exception:
        # Fall back gracefully
        return default


def get_default_llm_result() -> Dict[str, Any]:
    """Used when LLM is unavailable or errors."""
    return {
        "match_score": 0,
        "matched_skills": [],
        "missing_skills": [],
        "summary": "LLM analysis unavailable. The algorithmic TF-IDF score above is still valid.",
    }
