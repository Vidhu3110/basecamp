"""DSA topic text parsing and catalog building — no hardcoded topic lists."""

import re
from collections import OrderedDict

CATEGORY_COLORS = [
    "#6366f1", "#8b5cf6", "#a855f7", "#ec4899", "#f43f5e",
    "#f97316", "#eab308", "#84cc16", "#22c55e", "#14b8a6",
    "#06b6d4", "#3b82f6", "#e879f9",
]

IMPORT_FORMAT_HELP = """Supported text formats:
  ## Arrays          (category header)
  Two Pointers       (topic under current category)
  - Sliding Window   (bullet topic)
  Graphs: BFS        (category: topic)
  Trees | DFS        (category | topic)
"""


def slug_category(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "general"


def _strip_bullet(line: str) -> str:
    return re.sub(r"^[-*•]\s*", "", line).strip()


def parse_topics_text(text: str) -> list:
    """Parse pasted text into [{name, category, description}]."""
    items = []
    current_category = "General"
    seen = set()

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        # Category headers
        for pattern in (
            r"^#{1,3}\s+(.+)$",
            r"^\[(.+)\]$",
            r"^=+\s*(.+?)\s*=+$",
            r"^---+?\s*(.+?)\s*---+$",
        ):
            m = re.match(pattern, line)
            if m:
                current_category = m.group(1).strip()
                break
        else:
            name = None
            category = current_category

            # Category: Topic  |  Category > Topic  |  Category - Topic
            for sep in (":", "|", ">"):
                if sep in line:
                    left, right = line.split(sep, 1)
                    left, right = left.strip(), _strip_bullet(right)
                    if left and right and len(left) < 48:
                        category, name = left, right
                        break

            if name is None:
                name = _strip_bullet(line)

            if not name:
                continue

            dedupe_key = (category.lower(), name.lower())
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            items.append({"name": name, "category": category, "description": ""})

    return items


def rows_to_categories(rows: list) -> list:
    """Group DB rows into category objects for the API."""
    groups = OrderedDict()
    for row in rows:
        cat_name = (row.get("category") or "General").strip()
        groups.setdefault(cat_name, []).append({
            "key": f"custom-{row['id']}",
            "name": row["name"],
            "description": row.get("description") or "",
            "custom": True,
            "custom_id": row["id"],
        })

    categories = []
    color_map = {}
    for i, (name, topics) in enumerate(groups.items()):
        if name not in color_map:
            color_map[name] = CATEGORY_COLORS[len(color_map) % len(CATEGORY_COLORS)]
        categories.append({
            "id": slug_category(name) or f"cat-{i}",
            "name": name,
            "color": color_map[name],
            "topics": topics,
        })
    return categories


def all_topic_keys(categories: list) -> list:
    return [t["key"] for cat in categories for t in cat["topics"]]


def find_topic(key: str, categories: list):
    for cat in categories:
        for t in cat["topics"]:
            if t["key"] == key:
                return cat, t
    return None, None