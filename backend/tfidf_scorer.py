"""
TF-IDF + Cosine Similarity Match Scorer (pure Python, no sklearn).

Simple but effective keyword overlap scoring for JD vs Resume.

Pipeline:
1. Tokenize both (with stopword removal for generic terms)
2. Compute normalized TF
3. Compute IDF across the two docs (positive weights)
4. Build TF-IDF vectors
5. Cosine similarity -> 0..1
6. Return score 0-100 + top matched/missing terms from JD
"""

import re
from collections import Counter
import math
from typing import Dict, List, Tuple


def tokenize(text: str) -> List[str]:
    """
    Tokenizer for keyword/skill extraction.
    - Lowercases
    - Extracts word-like tokens
    - Drops common non-skill words and very generic terms
    """
    if not text:
        return []
    text = text.lower()
    tokens = re.findall(r"\b[a-z0-9][a-z0-9+#.\-]*\b", text)

    stop = {
        'the', 'and', 'for', 'with', 'you', 'your', 'will', 'are', 'have', 'has',
        'our', 'we', 'team', 'work', 'role', 'position', 'job', 'senior', 'junior',
        'engineer', 'developer', 'software', 'experience', 'years', 'ability', 'strong',
        'must', 'should', 'plus', 'required', 'preferred', 'responsibilities', 'requirements',
        'looking', 'experienced', 'in', 'on', 'at', 'to', 'of', 'a', 'an', 'be', 'is', 'are',
        'this', 'that', 'these', 'those', 'from', 'by', 'as', 'need', 'expertise', 'or', 'plus',
        'including', 'such', 'as', 'etc', 'e.g.', 'i.e.'
    }
    return [t for t in tokens if len(t) >= 2 and t not in stop]


def term_frequency(tokens: List[str]) -> Dict[str, float]:
    """
    Term Frequency (TF) normalized by document length (avoids long-doc bias).
    """
    if not tokens:
        return {}
    counts = Counter(tokens)
    doc_len = len(tokens)
    return {t: float(c) / doc_len for t, c in counts.items()}


def inverse_document_frequency(all_docs_tokens: List[List[str]]) -> Dict[str, float]:
    """
    Inverse Document Frequency (IDF) computed across the two documents (JD + resume).

    We use a formula that keeps positive weights for both unique and shared terms
    so that overlapping terms contribute to the similarity score.
    """
    if not all_docs_tokens:
        return {}

    N = len(all_docs_tokens)  # should be 2 in our usage

    # Compute document frequency for every term
    df: Dict[str, int] = {}
    for tokens in all_docs_tokens:
        for t in set(tokens):  # unique per doc
            df[t] = df.get(t, 0) + 1

    idf: Dict[str, float] = {}
    for term, doc_freq in df.items():
        # Fixed working formula for positive weights even on shared terms.
        # IDF(t) = log( (N + 1) / doc_freq )
        # This ensures:
        # - df=1 (only in JD): higher weight
        # - df=2 (in both): still positive weight so overlap contributes to cosine
        # Avoids zero/negative weights that broke similarity.
        if N == 0 or doc_freq == 0:
            idf[term] = 0.0
        else:
            idf[term] = math.log( (N + 1) / doc_freq )

    return idf


def build_tfidf_vector(tokens: List[str], idf: Dict[str, float]) -> Dict[str, float]:
    """
    Build a TF-IDF vector for one document.
    """
    tf = term_frequency(tokens)
    vec = {}
    for term, tf_val in tf.items():
        idf_val = idf.get(term, 0.0)
        vec[term] = tf_val * idf_val
    return vec


def cosine_similarity(vec1: Dict[str, float], vec2: Dict[str, float]) -> float:
    """
    Cosine similarity between two sparse vectors (dicts of term -> weight).

    Formula:
        cosine = dot(vec1, vec2) / ( ||vec1|| * ||vec2|| )

    where:
        dot = sum( v1[t] * v2[t]  for t in intersection )
        ||v|| = sqrt( sum( v[t]^2 ) )

    Returns value in [0, 1] (we clamp just in case).
    """
    if not vec1 or not vec2:
        return 0.0

    # Intersection of terms
    common = set(vec1.keys()) & set(vec2.keys())

    dot = 0.0
    for t in common:
        dot += vec1[t] * vec2[t]

    # Euclidean norms
    norm1 = math.sqrt(sum(v * v for v in vec1.values()))
    norm2 = math.sqrt(sum(v * v for v in vec2.values()))

    if norm1 == 0 or norm2 == 0:
        return 0.0

    sim = dot / (norm1 * norm2)
    # Clamp to [0,1]
    return max(0.0, min(1.0, sim))


def compute_match_score(jd_text: str, resume_text: str):
    """
    End-to-end TF-IDF + cosine match score.

    Returns (score_0_100, matched_terms, missing_terms)
    matched_terms = terms that are important in JD and present in resume
    missing_terms = important JD terms with low/no presence in resume

    The lists are already cleaned of very generic words.
    """
    jd_tokens = tokenize(jd_text)
    resume_tokens = tokenize(resume_text)

    # The "corpus" for IDF is the two documents
    all_docs = [jd_tokens, resume_tokens]

    idf = inverse_document_frequency(all_docs)

    v_jd = build_tfidf_vector(jd_tokens, idf)
    v_resume = build_tfidf_vector(resume_tokens, idf)

    similarity = cosine_similarity(v_jd, v_resume)
    score = round(similarity * 100, 1)

    # Compute algorithmic matched / missing from the weighted vectors
    resume_set = set(resume_tokens)

    # Terms with high weight in JD
    jd_important = sorted(v_jd.items(), key=lambda x: x[1], reverse=True)[:25]

    matched = []
    missing = []
    for term, weight in jd_important:
        if term in resume_set:
            matched.append(term)
        else:
            missing.append(term)

    # Dedup and limit
    matched = list(dict.fromkeys(matched))[:8]
    missing = list(dict.fromkeys(missing))[:8]

    return score, matched, missing


# ------------------------------------------------------------------
# Optional: a small demo you can run directly while experimenting
# ------------------------------------------------------------------
if __name__ == "__main__":
    jd = "We are looking for a senior backend engineer with strong Python, FastAPI, PostgreSQL, Docker, and AWS experience. Kubernetes and CI/CD a plus."
    resume = "I have 6 years of Python backend development. Built several services using FastAPI and SQLAlchemy with Postgres. Deployed to AWS using Docker. Some Kubernetes exposure."

    print("JD tokens sample:", tokenize(jd)[:10])
    print("Score:", compute_match_score(jd, resume))
