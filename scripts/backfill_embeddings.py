#!/usr/bin/env python3
"""Backfill RAG embeddings for all existing notes, HLD notes, and bookmarks.

Usage:  python3 scripts/backfill_embeddings.py
Re-runnable: each item's chunks are replaced atomically per item.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

import rag  # noqa: E402
import sqlite3  # noqa: E402

DB = Path(__file__).resolve().parent.parent / "backend" / "dashboard.db"


def main():
    rag.ensure_tables()
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row

    notes = conn.execute("SELECT id, user_id, title, content, folder, tags FROM notes").fetchall()
    bookmarks = conn.execute("SELECT id, user_id, title, url, category FROM bookmarks").fetchall()
    conn.close()

    total = 0
    import json
    for n in notes:
        try:
            tags_lower = [t.lower() for t in json.loads(n["tags"] or "[]")]
        except Exception:
            tags_lower = []
        is_hld = (n["folder"] or "").upper() in ("HLD", "LLD", "SYSTEM DESIGN") or any(t in tags_lower for t in ("hld", "lld", "system design", "design"))
        source_type = "hld-note" if is_hld else "note"
        rag.index_item(n["user_id"], source_type, n["id"], n["title"], n["content"] or "")
        total += 1
        print(f"  indexed {source_type} #{n['id']}: {n['title'][:60]}")

    for b in bookmarks:
        rag.index_item(b["user_id"], "bookmark", b["id"], b["title"], f"{b['url']} {b['category']}")
        total += 1
        print(f"  indexed bookmark #{b['id']}: {b['title'][:60]}")

    print(f"\nDone. {total} items embedded (backend: {rag._backend}).")


if __name__ == "__main__":
    main()
