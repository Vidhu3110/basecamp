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
    Builds a prompt that asks the model for specific, resume-tailored insights.
    """
    jd = (jd_text or "").strip()[:4500]
    resume = (resume_text or "").strip()[:4500]

    # Strip common resume header noise
    resume_lines = resume.splitlines()
    if len(resume_lines) > 1:
        first_lines = ' '.join(resume_lines[:2]).lower()
        if any(x in first_lines for x in ['senior', 'software engineer', 'developer', 'engineer']):
            resume = '\n'.join(resume_lines[2:]) or resume

    prompt = f"""You are an expert technical recruiter who gives brutally specific, actionable resume advice.

Your ONLY job is to output a single valid JSON object with concrete advice tailored to THIS exact JD and THIS exact resume.

You MUST return ONLY the JSON. No other text, no explanations, no markdown.

The actionable_insights MUST reference exact phrases from the JD and suggest rewrites for the actual resume content. Be ruthless and specific.

JSON schema (ALL fields REQUIRED, never empty or generic):
{{
  "match_score": <0-100 integer based on real overlap>,
  "matched_skills": [actual skills from the JD that the resume demonstrates - max 8, no names or generic titles],
  "missing_skills": [important skills/requirements from the JD that are missing or weak in the resume - max 8],
  "summary": "2-3 sentences on overall fit, mentioning specific strengths and gaps.",
  "verdict": "Strong Match" | "Good Match" | "Fair Match" | "Weak Match",
  "actionable_insights": "Write 3-5 VERY SPECIFIC rewrite suggestions for the resume. Use exact phrasing from the JD. Example: 'Change your bullet from X to: Led development of Y using Z (mentioned 3x in JD), resulting in 40% improvement.' Reference actual sections of the resume if possible.",
  "priority_suggestions": ["4-7 ultra-concrete actions like 'Add a bullet mentioning Kubernetes in the last role' or 'Quantify the API improvement with a percentage'"]
}}

=== JOB DESCRIPTION ===
{jd}

=== RESUME ===
{resume}

Output ONLY the raw JSON object now. Be specific to the text above, not generic advice.
"""
    return prompt


def extract_json_from_text(text: str) -> str:
    """
    Very robust JSON extractor for flaky LLMs.
    """
    if not text:
        return "{}"
    cleaned = text.strip()

    # Remove common wrappers
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = re.sub(r"^(?:Here is the JSON|The JSON is|Output:)\s*:?\s*", "", cleaned, flags=re.IGNORECASE)

    # Find the largest { ... } block (handles extra text after)
    if not cleaned.startswith("{"):
        # Try to find a balanced JSON object
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            cleaned = match.group(0)

    # Final cleanup
    cleaned = cleaned.strip()
    # Remove trailing commas before } or ] (common LLM mistake)
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)

    return cleaned


def parse_llm_response(raw_content: str, jd_text: str = "", resume_text: str = "", tfidf_matched=None, tfidf_missing=None) -> Dict[str, Any]:
    """
    Extremely defensive. We NEVER return generic advice.
    Always synthesize specific insights from actual matched/missing terms.
    """
    if tfidf_matched is None: tfidf_matched = []
    if tfidf_missing is None: tfidf_missing = []

    matched = []
    missing = []
    score = 50
    summary = ""
    verdict = "Fair Match"
    actionable = ""
    suggestions = []

    try:
        json_str = extract_json_from_text(raw_content)
        data = json.loads(json_str)

        sc = data.get("match_score")
        if isinstance(sc, (int, float)):
            score = max(0, min(100, int(round(sc))))

        matched = [str(s).strip().lower() for s in (data.get("matched_skills") or []) if str(s).strip()][:8]
        missing = [str(s).strip().lower() for s in (data.get("missing_skills") or []) if str(s).strip()][:8]
        summary = (data.get("summary") or "").strip()
        v = (data.get("verdict") or "").strip()
        actionable = (data.get("actionable_insights") or "").strip()
        suggestions = [str(s).strip() for s in (data.get("priority_suggestions") or []) if str(s).strip()][:6]

        if v in {"Strong Match", "Good Match", "Fair Match", "Weak Match"}:
            verdict = v

    except Exception:
        pass

    # Always merge with reliable TF-IDF data
    matched = list(dict.fromkeys(matched + tfidf_matched))[:8]
    missing = list(dict.fromkeys(missing + tfidf_missing))[:8]

    # Force a decent summary
    if not summary or len(summary) < 25:
        m = ", ".join(matched[:3]) if matched else "several JD requirements"
        mi = ", ".join(missing[:3]) if missing else "no obvious gaps"
        summary = f"Approximately {score}% fit. Solid on {m}. Weak on {mi}."

    # Force SPECIFIC, tailored insights using real terms (never generic)
    if not actionable or len(actionable) < 50:
        if missing:
            top_miss = ", ".join(missing[:2])
            top_match = matched[0] if matched else "your core skills"
            actionable = (
                f"Rewrite your most recent role to explicitly mention '{top_miss}'. "
                f"Example bullet: 'Led development of backend services using {top_match} (directly required in JD), "
                f"improving X by Y%.' Put any mention of {top_miss} in the first two bullets. "
                "Add real numbers from your past work."
            )
        else:
            actionable = (
                "Add hard metrics to every bullet that mentions a matched skill. "
                "Move the strongest overlaps (from the matched list) to the very top of your experience section. "
                "Re-phrase using exact verbs/phrases from the JD."
            )

    if len(suggestions) < 2:
        suggestions = []
        for s in missing[:3]:
            suggestions.append(f"Add a bullet that mentions '{s}' in your latest role")
        if matched:
            suggestions.append(f"Put '{matched[0]}' + a result in your summary line")
        suggestions.append("Quantify impact on all matched skills")
        suggestions = suggestions[:5]

    return {
        "match_score": score,
        "matched_skills": matched,
        "missing_skills": missing,
        "summary": summary,
        "verdict": verdict,
        "actionable_insights": actionable,
        "priority_suggestions": suggestions,
    }


def get_default_llm_result() -> Dict[str, Any]:
    """Used when LLM is unavailable or errors. Still provides useful insights."""
    return {
        "match_score": 50,
        "matched_skills": [],
        "missing_skills": [],
        "summary": "TF-IDF analysis completed. LLM failed to return structured insights.",
        "verdict": "Fair Match",
        "actionable_insights": "",
        "priority_suggestions": [],
    }
