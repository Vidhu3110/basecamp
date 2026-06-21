"""Aggregated interview-prep metrics — single query surface for Prep Hub."""

from datetime import datetime, timedelta

from dsa_topics import all_topic_keys, rows_to_categories

CANONICAL_PATTERNS = [
    "graphs", "dp", "two-pointer", "binary search", "heap", "monotonic deque", "sliding window",
]

STALE_PATTERN_DAYS = 14


def _leetcode_streak_days(conn, uid: int) -> int:
    dates = set()
    for row in conn.execute(
        "SELECT updated_at FROM leetcode WHERE user_id=? AND status='done'",
        (uid,),
    ).fetchall():
        ts = row["updated_at"]
        if ts:
            dates.add(str(ts)[:10])
    streak = 0
    day = datetime.now().date()
    while day.isoformat() in dates:
        streak += 1
        day -= timedelta(days=1)
    return streak


def _dsa_custom_rows(conn, uid: int) -> list:
    return [
        dict(r)
        for r in conn.execute(
            "SELECT id, name, description, category FROM dsa_custom_topics WHERE user_id=? ORDER BY created_at",
            (uid,),
        ).fetchall()
    ]


def _dsa_progress_map(conn, uid: int) -> dict:
    rows = conn.execute(
        "SELECT topic_key, status, completed_at, revised_at FROM dsa_topic_progress WHERE user_id=?",
        (uid,),
    ).fetchall()
    return {r["topic_key"]: dict(r) for r in rows}


def _dsa_stats(categories: list, progress: dict) -> dict:
    keys = all_topic_keys(categories)
    pending = revise = mastered = 0
    for key in keys:
        st = progress.get(key, {}).get("status", "pending")
        if st == "revise":
            revise += 1
        elif st == "mastered":
            mastered += 1
        else:
            pending += 1
    studied = revise + mastered
    total = len(keys)
    return {
        "total": total,
        "pending": pending,
        "revise": revise,
        "mastered": mastered,
        "studied": studied,
        "pct": round(studied / total * 100, 1) if total else 0,
    }


def _stale_patterns(conn, uid: int) -> list:
    rows = conn.execute(
        "SELECT pattern, last_solved FROM pattern_log WHERE user_id=?",
        (uid,),
    ).fetchall()
    last = {r["pattern"]: r["last_solved"] for r in rows}
    today = datetime.now()
    suggestions = []
    for p in CANONICAL_PATTERNS:
        ls = last.get(p)
        if ls:
            try:
                days = (today - datetime.strptime(ls[:10], "%Y-%m-%d")).days
            except Exception:
                days = 999
        else:
            days = None
        if days is None or days >= STALE_PATTERN_DAYS:
            suggestions.append({
                "pattern": p,
                "last_solved": ls,
                "days_since": days,
                "reason": f"Not practiced in {days} days" if days is not None else "Never practiced",
                "status": "stale",
            })
    return suggestions


def build_prep_overview(conn, uid: int) -> dict:
    """Build unified prep dashboard payload. Caller owns the connection."""
    # ── LeetCode ──────────────────────────────────────────────────────────────
    lc_by_status = {}
    lc_by_difficulty = {"Easy": 0, "Medium": 0, "Hard": 0}
    lc_done_by_diff = {"Easy": 0, "Medium": 0, "Hard": 0}
    for row in conn.execute(
        "SELECT status, difficulty, COUNT(*) as cnt FROM leetcode WHERE user_id=? GROUP BY status, difficulty",
        (uid,),
    ).fetchall():
        st, diff, cnt = row["status"], row["difficulty"] or "Medium", row["cnt"]
        lc_by_status[st] = lc_by_status.get(st, 0) + cnt
        if diff in lc_by_difficulty:
            lc_by_difficulty[diff] += cnt
            if st == "done":
                lc_done_by_diff[diff] += cnt

    total_lc = sum(lc_by_status.values())
    done_lc = lc_by_status.get("done", 0)

    # ── Flashcards ────────────────────────────────────────────────────────────
    fc_row = conn.execute(
        "SELECT COUNT(*) as total, "
        "SUM(CASE WHEN ease < 3 THEN 1 ELSE 0 END) as learning, "
        "SUM(CASE WHEN ease >= 3 THEN 1 ELSE 0 END) as mastered "
        "FROM flashcards WHERE user_id=?",
        (uid,),
    ).fetchone()
    fc_total = fc_row["total"] or 0
    fc_learning = fc_row["learning"] or 0
    fc_mastered = fc_row["mastered"] or 0

    # ── Prep checklist ────────────────────────────────────────────────────────
    prep_row = conn.execute(
        "SELECT COUNT(*) as total, SUM(done) as done FROM prep_checklist WHERE user_id=?",
        (uid,),
    ).fetchone()
    prep_total = prep_row["total"] or 0
    prep_done = prep_row["done"] or 0

    # ── DSA topics ────────────────────────────────────────────────────────────
    categories = rows_to_categories(_dsa_custom_rows(conn, uid))
    progress = _dsa_progress_map(conn, uid)
    dsa = _dsa_stats(categories, progress)

    # ── Mock interviews (7-day window) ────────────────────────────────────────
    mock_row = conn.execute(
        "SELECT AVG(score) as avg_score, COUNT(*) as sessions "
        "FROM interview_sessions WHERE user_id=? AND score IS NOT NULL "
        "AND created_at >= datetime('now', '-7 days')",
        (uid,),
    ).fetchone()
    mock_avg = round(mock_row["avg_score"], 1) if mock_row["avg_score"] is not None else None
    mock_sessions_7d = mock_row["sessions"] or 0

    mock_all = conn.execute(
        "SELECT COUNT(*) as c FROM interview_sessions WHERE user_id=?",
        (uid,),
    ).fetchone()["c"] or 0

    # ── Goals ─────────────────────────────────────────────────────────────────
    goals = []
    for g in conn.execute(
        "SELECT id, title, target, current, unit, deadline, color FROM goals WHERE user_id=? ORDER BY created_at DESC",
        (uid,),
    ).fetchall():
        row = dict(g)
        target = row["target"] or 0
        row["pct"] = round(row["current"] / target * 100, 1) if target else 0
        goals.append(row)

    # ── Revision queue ────────────────────────────────────────────────────────
    revision = [
        dict(r)
        for r in conn.execute(
            "SELECT id, topic, reason, created_at FROM revision_queue "
            "WHERE user_id=? AND done=0 ORDER BY created_at DESC LIMIT 8",
            (uid,),
        ).fetchall()
    ]

    patterns = _stale_patterns(conn, uid)

    return {
        "leetcode": {
            "total": total_lc,
            "done": done_lc,
            "todo": lc_by_status.get("todo", 0),
            "in_progress": lc_by_status.get("in_progress", 0),
            "by_difficulty": lc_by_difficulty,
            "done_by_difficulty": lc_done_by_diff,
            "streak_days": _leetcode_streak_days(conn, uid),
            "pct": round(done_lc / total_lc * 100, 1) if total_lc else 0,
        },
        "patterns": patterns,
        "flashcards": {
            "total": fc_total,
            "learning": fc_learning,
            "mastered": fc_mastered,
            "due_today": fc_learning,
        },
        "prep_checklist": {
            "done": prep_done,
            "total": prep_total,
            "pct": round(prep_done / prep_total * 100, 1) if prep_total else 0,
        },
        "dsa_topics": dsa,
        "mock_interviews": {
            "avg_score_7d": mock_avg,
            "sessions_7d": mock_sessions_7d,
            "sessions_total": mock_all,
        },
        "goals": goals,
        "revision_queue": revision,
    }