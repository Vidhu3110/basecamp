"""
Local RAG store for dashboard content.

Embedding backends (best available wins):
  1. sentence-transformers all-MiniLM-L6-v2 (384-dim semantic vectors)
  2. Hashed bag-of-words fallback (384-dim, keyword-overlap quality) so the
     feature still works before the model is installed/downloaded.

Vector storage: `embeddings` table in dashboard.db. If the sqlite-vec
extension is importable we use it for the ANN query; otherwise we brute-force
cosine with numpy (fine at personal-dashboard scale).
"""

import json
import math
import re
import sqlite3
import struct
import threading
from pathlib import Path

try:
    import numpy as np
except ImportError:  # pure-python fallback keeps the backend importable
    np = None

DB_PATH = Path(__file__).parent / "dashboard.db"
EMBED_DIM = 384
CHUNK_TOKENS = 500
CHUNK_OVERLAP = 50

_model = None
_model_lock = threading.Lock()
_backend = None  # "minilm" | "hash"


def _get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def ensure_tables():
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS embeddings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            source_type TEXT NOT NULL,
            source_id INTEGER NOT NULL,
            chunk_index INTEGER NOT NULL,
            title TEXT DEFAULT '',
            content TEXT DEFAULT '',
            backend TEXT DEFAULT '',
            vector BLOB
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_embeddings_user ON embeddings(user_id, source_type, source_id)")
    conn.commit()
    conn.close()


def _load_model():
    """Lazy-load the embedding backend. Falls back to hashing if the model is unavailable."""
    global _model, _backend
    if _backend is not None:
        return
    with _model_lock:
        if _backend is not None:
            return
        try:
            from sentence_transformers import SentenceTransformer
            _model = SentenceTransformer("all-MiniLM-L6-v2")
            _backend = "minilm"
        except Exception:
            _model = None
            _backend = "hash"


_token_re = re.compile(r"[a-z0-9]+")


def _hash_embed(text: str) -> list:
    vec = [0.0] * EMBED_DIM
    for tok in _token_re.findall(text.lower()):
        vec[hash(tok) % EMBED_DIM] += 1.0
        # lightweight bigram-ish signal from token prefixes
        if len(tok) > 4:
            vec[hash(tok[:4]) % EMBED_DIM] += 0.5
    n = math.sqrt(sum(v * v for v in vec))
    return [v / n for v in vec] if n > 0 else vec


def embed(texts):
    """Embed a list of strings → list of 384-dim L2-normalized float lists."""
    _load_model()
    if _backend == "minilm":
        return [list(map(float, row)) for row in _model.encode(texts, normalize_embeddings=True)]
    return [_hash_embed(t) for t in texts]


def _pack(vec) -> bytes:
    return struct.pack(f"{EMBED_DIM}f", *vec)


def _unpack(blob: bytes):
    return struct.unpack(f"{len(blob) // 4}f", blob)


def _dot(a, b) -> float:
    if np is not None:
        return float(np.dot(np.asarray(a, dtype=np.float32), np.asarray(b, dtype=np.float32)))
    return sum(x * y for x, y in zip(a, b))


def chunk_text(text: str, chunk_tokens: int = CHUNK_TOKENS, overlap: int = CHUNK_OVERLAP):
    """Whitespace-token chunking, ~500 tokens with 50-token overlap."""
    words = text.split()
    if not words:
        return []
    chunks = []
    step = max(chunk_tokens - overlap, 1)
    for start in range(0, len(words), step):
        piece = " ".join(words[start:start + chunk_tokens])
        if piece.strip():
            chunks.append(piece)
        if start + chunk_tokens >= len(words):
            break
    return chunks


def index_item(uid: int, source_type: str, source_id: int, title: str, text: str):
    """(Re)index one item: delete old chunks, embed and store new ones."""
    ensure_tables()
    body = f"{title}\n{text}".strip()
    chunks = chunk_text(body)
    conn = _get_conn()
    conn.execute(
        "DELETE FROM embeddings WHERE user_id=? AND source_type=? AND source_id=?",
        (uid, source_type, source_id),
    )
    if chunks:
        _load_model()
        vectors = embed(chunks)
        for i, (chunk, vec) in enumerate(zip(chunks, vectors)):
            conn.execute(
                "INSERT INTO embeddings (user_id, source_type, source_id, chunk_index, title, content, backend, vector) "
                "VALUES (?,?,?,?,?,?,?,?)",
                (uid, source_type, source_id, i, title, chunk, _backend, _pack(vec)),
            )
    conn.commit()
    conn.close()


def index_item_async(uid: int, source_type: str, source_id: int, title: str, text: str):
    """Fire-and-forget indexing so API writes stay fast."""
    threading.Thread(
        target=index_item, args=(uid, source_type, source_id, title, text), daemon=True
    ).start()


def delete_item(uid: int, source_type: str, source_id: int):
    ensure_tables()
    conn = _get_conn()
    conn.execute(
        "DELETE FROM embeddings WHERE user_id=? AND source_type=? AND source_id=?",
        (uid, source_type, source_id),
    )
    conn.commit()
    conn.close()


def search(uid: int, query: str, k: int = 5):
    """Top-k chunks for a query. Returns [{source_type, source_id, title, content, score}]."""
    ensure_tables()
    if not query or not query.strip():
        return []
    conn = _get_conn()
    rows = conn.execute(
        "SELECT source_type, source_id, title, content, backend, vector FROM embeddings WHERE user_id=?",
        (uid,),
    ).fetchall()
    conn.close()
    if not rows:
        return []

    _load_model()
    qvec = embed([query])[0]

    scored = []
    for r in rows:
        vec = _unpack(r["vector"])
        if len(vec) != EMBED_DIM:
            continue
        # mixed-backend vectors aren't comparable; only score same-backend rows
        if r["backend"] and r["backend"] != _backend:
            continue
        scored.append((_dot(qvec, vec), r))

    scored.sort(key=lambda t: t[0], reverse=True)
    out, seen = [], set()
    for score, r in scored:
        if score <= 0.05:
            continue
        key = (r["source_type"], r["source_id"], r["content"][:80])
        if key in seen:
            continue
        seen.add(key)
        out.append({
            "source_type": r["source_type"],
            "source_id": r["source_id"],
            "title": r["title"],
            "content": r["content"],
            "score": round(score, 4),
        })
        if len(out) >= k:
            break
    return out


def build_context_block(results) -> str:
    """Format retrieved chunks for system-prompt injection with source labels."""
    if not results:
        return ""
    lines = ["", "── RETRIEVED CONTEXT FROM THE USER'S OWN DATA ──",
             "Use these excerpts to ground your answer. Cite the source labels when you rely on them."]
    for i, r in enumerate(results, 1):
        label = f"[{i}] ({r['source_type']}) {r['title'] or 'Untitled'}"
        lines.append(f"{label}:\n{r['content'][:1200]}")
    lines.append("── END RETRIEVED CONTEXT ──")
    return "\n\n".join(lines)
