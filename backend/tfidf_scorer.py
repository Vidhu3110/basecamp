"""
TF-IDF + Cosine Similarity Match Scorer (pure Python, no sklearn).

This is intentionally written as a small DSA-style exercise.
The high-level pipeline is complete and usable, but the core math
functions contain clear explanations + TODO markers so you can
fill in / tweak the formulas yourself.

Pipeline:
1. Tokenize JD and Resume (shared vocabulary)
2. Compute TF for each document
3. Compute IDF across the two documents
4. Build TF-IDF weighted vectors
5. Cosine similarity between the two vectors -> 0..1
6. Return 0..100 score
"""

import re
from collections import Counter
import math
from typing import Dict, List, Tuple


def tokenize(text: str) -> List[str]:
    """
    Very simple tokenizer suitable for keyword/skill extraction.
    - Lowercases
    - Extracts word-like tokens (keeps +, #, ., - for tech like C++, Node.js, etc.)
    """
    if not text:
        return []
    text = text.lower()
    # Capture tech-friendly tokens: letters, numbers, and common tech chars
    tokens = re.findall(r"\b[a-z0-9][a-z0-9+#.\-]*\b", text)
    # Drop very short tokens that are usually noise
    return [t for t in tokens if len(t) >= 2]


def term_frequency(tokens: List[str]) -> Dict[str, float]:
    """
    Term Frequency (TF).

    Formula (raw count version — simplest and very common):
        TF(t, d) = count(t in d)

    Alternative popular variants (feel free to swap):
        - Normalized: count(t) / max_count_in_d
        - Log: 1 + log(count(t))

    TODO: This is the TF part you can experiment with.
    Current implementation uses raw counts.
    """
    if not tokens:
        return {}
    counts = Counter(tokens)
    # TODO: Replace this with a different TF weighting if desired.
    # Example: {t: 1 + math.log(c) for t, c in counts.items()}
    return {t: float(c) for t, c in counts.items()}


def inverse_document_frequency(all_docs_tokens: List[List[str]]) -> Dict[str, float]:
    """
    Inverse Document Frequency (IDF) computed across the documents.

    We treat the JD and the Resume as our two "documents".

    Classic formula (smooth version to avoid division by zero):
        IDF(t) = log( N / (1 + DF(t)) )

    where:
        N   = total number of documents (here always 2)
        DF(t) = number of documents containing term t

    Many real systems use:
        log( (1 + N) / (1 + DF) ) + 1
        or
        log(N / DF)   (no smoothing)

    The point of IDF is to down-weight terms that appear in both docs
    and boost terms that are rare (appear in only one).

    TODO: Implement the actual IDF calculation here.
    The skeleton below builds DF but the math is left for you.

    Return: { term: idf_weight , ... }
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
        # ------------------------------------------------------------------
        # FORMULA EXPLANATION
        # IDF(t) = log( N / (1 + DF(t)) )
        #
        # - When a term appears in both docs (DF=2), IDF becomes small.
        # - When a term appears in only one doc (DF=1), IDF is larger.
        # - log dampens the effect.
        # ------------------------------------------------------------------
        # TODO: Replace the line below with your chosen IDF formula.
        # Current: a simple smoothed version.
        if N == 0:
            idf[term] = 0.0
        else:
            idf[term] = math.log(N / (1 + doc_freq))
            # Alternative you might want to try:
            # idf[term] = math.log( (1 + N) / (1 + doc_freq) ) + 1

    return idf


def build_tfidf_vector(tokens: List[str], idf: Dict[str, float]) -> Dict[str, float]:
    """
    Build a TF-IDF vector for one document.

    For each term:
        weight = TF(term) * IDF(term)

    TODO: This is where you combine TF and IDF.
    """
    tf = term_frequency(tokens)
    vec = {}
    for term, tf_val in tf.items():
        idf_val = idf.get(term, 0.0)
        # TODO: your combination here (currently just multiply)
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


def compute_match_score(jd_text: str, resume_text: str) -> float:
    """
    End-to-end TF-IDF + cosine match score.

    Returns a score between 0 and 100 (rounded to 1 decimal).
    """
    jd_tokens = tokenize(jd_text)
    resume_tokens = tokenize(resume_text)

    # The "corpus" for IDF is the two documents
    all_docs = [jd_tokens, resume_tokens]

    idf = inverse_document_frequency(all_docs)

    v_jd = build_tfidf_vector(jd_tokens, idf)
    v_resume = build_tfidf_vector(resume_tokens, idf)

    similarity = cosine_similarity(v_jd, v_resume)

    # Convert 0..1 to 0..100
    score = similarity * 100
    return round(score, 1)


# ------------------------------------------------------------------
# Optional: a small demo you can run directly while experimenting
# ------------------------------------------------------------------
if __name__ == "__main__":
    jd = "We are looking for a senior backend engineer with strong Python, FastAPI, PostgreSQL, Docker, and AWS experience. Kubernetes and CI/CD a plus."
    resume = "I have 6 years of Python backend development. Built several services using FastAPI and SQLAlchemy with Postgres. Deployed to AWS using Docker. Some Kubernetes exposure."

    print("JD tokens sample:", tokenize(jd)[:10])
    print("Score:", compute_match_score(jd, resume))
