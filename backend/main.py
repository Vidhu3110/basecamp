from dotenv import load_dotenv
from pathlib import Path
# Load .env from backend/ first, then fall back to project root
load_dotenv(Path(__file__).parent / ".env")
load_dotenv(Path(__file__).parent.parent / ".env")
from fastapi import FastAPI, HTTPException, Depends, status, UploadFile, File, Form, WebSocket, WebSocketDisconnect, Request
from typing import Optional  # ensure Optional is available (already used elsewhere)
from collections import defaultdict
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse, HTMLResponse
from pydantic import BaseModel
from typing import Optional, List
import sqlite3, hashlib, secrets, json, time, os, re, shutil, asyncio
import httpx, aiofiles
from datetime import datetime
import platform, subprocess
import random
import rag
from dsa_topics import all_topic_keys, find_topic, parse_topics_text, rows_to_categories, IMPORT_FORMAT_HELP
from services.prep_service import build_prep_overview
from tfidf_scorer import compute_match_score as tfidf_compute_match_score
from services.match_service import (
    build_llm_prompt,
    parse_llm_response,
    get_default_llm_result,
)

# ─── AI Provider config ────────────────────────────────────────────────────────
# Set AI_PROVIDER in .env to pin a provider. If unset, auto-selects with strong
# preference for Ollama on local "PC" / dev machines (no cloud keys required).
#   All platforms (local-first) → ollama → gemini → groq → cerebras → openrouter
#   (Falls back only if Ollama not available and a cloud key is present.)
# Options: groq | gemini | cerebras | openrouter | ollama | deepseek | deepseek-native

def _auto_provider() -> str:
    """Pick best available provider. Prioritizes Ollama for local/PC use."""
    _sys_platform = platform.system()

    # Local/PC friendly order: Ollama first (no key), then capable cloud fallbacks.
    # This makes it "just work" when running on a personal machine without paid API keys.
    ordered = ["ollama", "gemini", "groq", "cerebras", "openrouter"]

    key_map = {
        "gemini":    "GEMINI_API_KEY",
        "groq":      "GROQ_API_KEY",
        "cerebras":  "CEREBRAS_API_KEY",
        "openrouter":"OPENROUTER_API_KEY",
        "deepseek":  "OPENROUTER_API_KEY",
        "deepseek-native": "DEEPSEEK_API_KEY",
        "ollama":    None,   # no key needed
    }
    for p in ordered:
        required_key = key_map.get(p)
        if required_key is None:
            return p          # ollama — no key required. Preferred for local PC.
        if os.getenv(required_key, "").strip():
            return p          # first provider with a key set
    return "ollama"           # last-resort now also ollama (will error nicely if not running)

_PROVIDER = os.getenv("AI_PROVIDER", "").lower().strip() or _auto_provider()

_PROVIDERS = {
    "groq": {
        "base":  "https://api.groq.com/openai/v1/chat/completions",
        "key":   lambda: os.getenv("GROQ_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "llama-3.3-70b-versatile"),
        "env":   "GROQ_API_KEY",
    },
    "gemini": {
        "base":  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "key":   lambda: os.getenv("GEMINI_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "gemini-2.0-flash"),
        "env":   "GEMINI_API_KEY",
    },
    "cerebras": {
        "base":  "https://api.cerebras.ai/v1/chat/completions",
        "key":   lambda: os.getenv("CEREBRAS_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "gpt-oss-120b"),
        "env":   "CEREBRAS_API_KEY",
    },
    "openrouter": {
        "base":  "https://openrouter.ai/api/v1/chat/completions",
        "key":   lambda: os.getenv("OPENROUTER_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "meta-llama/llama-3.1-8b-instruct:free"),
        "env":   "OPENROUTER_API_KEY",
    },
    # DeepSeek R1/V3 via OpenRouter — completely free, no credit card
    "deepseek": {
        "base":  "https://openrouter.ai/api/v1/chat/completions",
        "key":   lambda: os.getenv("OPENROUTER_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "deepseek/deepseek-r1:free"),
        "env":   "OPENROUTER_API_KEY",
    },
    # DeepSeek native API — has free credits on signup
    "deepseek-native": {
        "base":  "https://api.deepseek.com/v1/chat/completions",
        "key":   lambda: os.getenv("DEEPSEEK_API_KEY", ""),
        "model": os.getenv("AI_MODEL", "deepseek-chat"),
        "env":   "DEEPSEEK_API_KEY",
    },
    "ollama": {
        "base":  os.getenv("OLLAMA_URL", "http://localhost:11434") + "/v1/chat/completions",
        "key":   lambda: "ollama",
        "model": os.getenv("AI_MODEL", "llama3.2"),
        "env":   None,  # no key needed
    },
}

def _ai_cfg():
    cfg = _PROVIDERS.get(_PROVIDER, _PROVIDERS["groq"])
    return cfg["base"], cfg["key"](), cfg["model"], cfg["env"]


AI_MODEL_CATALOG = {
    "gemini": [
        {"id": "gemini-2.0-flash", "label": "Gemini 2.0 Flash", "tool_support": True},
        {"id": "gemini-2.5-flash", "label": "Gemini 2.5 Flash", "tool_support": True},
    ],
    "groq": [
        {"id": "llama-3.3-70b-versatile", "label": "Llama 3.3 70B Versatile (Groq)", "tool_support": True},
        {"id": "meta-llama/llama-4-scout-17b-16e-instruct", "label": "Llama 4 Scout 17B (Groq)", "tool_support": True},
    ],
    "openrouter": [
        {"id": "meta-llama/llama-3.1-8b-instruct:free", "label": "Llama 3.1 8B Instruct (Free)", "tool_support": True},
        {"id": "qwen/qwen3-14b:free", "label": "Qwen3 14B (Free)", "tool_support": True},
    ],
    "deepseek": [
        {"id": "deepseek/deepseek-r1:free", "label": "DeepSeek R1 (Free)", "tool_support": True},
        {"id": "deepseek/deepseek-chat-v3-0324:free", "label": "DeepSeek V3 (Free)", "tool_support": True},
    ],
    "deepseek-native": [
        {"id": "deepseek-chat", "label": "DeepSeek Chat", "tool_support": True},
        {"id": "deepseek-reasoner", "label": "DeepSeek Reasoner", "tool_support": True},
    ],
    "cerebras": [
        {"id": "gpt-oss-120b", "label": "GPT-OSS 120B (Cerebras)", "tool_support": True},
    ],
    "ollama": [
        {"id": "qwen2.5:3b-instruct", "label": "Qwen2.5 3B Instruct (Local)", "tool_support": True},
        {"id": "qwen2.5:7b-instruct", "label": "Qwen2.5 7B Instruct (Local)", "tool_support": True},
        {"id": "qwen2.5:14b-instruct", "label": "Qwen2.5 14B Instruct (Local)", "tool_support": True},
        {"id": "llama3.1:8b-instruct", "label": "Llama 3.1 8B Instruct (Local)", "tool_support": True},
    ],
}


def _resolve_ai_cfg(provider_override: Optional[str] = None, model_override: Optional[str] = None):
    provider = (provider_override or _PROVIDER or "gemini").lower().strip()
    cfg = _PROVIDERS.get(provider, _PROVIDERS.get(_PROVIDER, _PROVIDERS["gemini"]))
    base = cfg["base"]
    key = cfg["key"]()
    model = (model_override or cfg["model"] or "").strip()
    env_name = cfg["env"]
    return provider, base, key, model, env_name


def _parse_int(value, default=0):
    try:
        if value is None:
            return default
        return int(float(str(value).strip()))
    except Exception:
        return default


def _detect_total_ram_gb() -> float:
    try:
        if platform.system() == "Windows":
            out = subprocess.check_output(
                ["powershell", "-NoProfile", "-Command", "(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory"],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=3,
            ).strip()
            return round(_parse_int(out) / (1024 ** 3), 1)
        if platform.system() == "Linux":
            with open("/proc/meminfo", "r", encoding="utf-8") as f:
                for line in f:
                    if line.startswith("MemTotal:"):
                        kb = _parse_int(line.split()[1])
                        return round(kb / (1024 ** 2), 1)
        if platform.system() == "Darwin":
            out = subprocess.check_output(["sysctl", "-n", "hw.memsize"], text=True, timeout=3).strip()
            return round(_parse_int(out) / (1024 ** 3), 1)
    except Exception:
        pass
    return 0.0


def _detect_gpus() -> list:
    gpus = []
    # First try NVIDIA path for accurate VRAM.
    nvidia_cmds = ["nvidia-smi"]
    if platform.system() == "Windows":
        nvidia_cmds.extend([
            r"C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe",
            r"C:\Windows\System32\nvidia-smi.exe",
        ])
    for cmd in nvidia_cmds:
        try:
            out = subprocess.check_output(
                [cmd, "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=3,
            )
            for line in out.splitlines():
                if not line.strip():
                    continue
                parts = [p.strip() for p in line.split(",")]
                if len(parts) >= 2:
                    gpus.append({
                        "name": parts[0],
                        "vram_gb": round(_parse_int(parts[1]) / 1024, 1),
                    })
            if gpus:
                break
        except Exception:
            continue

    # Windows fallback for non-NVIDIA cards.
    if not gpus and platform.system() == "Windows":
        try:
            raw = subprocess.check_output(
                [
                    "powershell", "-NoProfile", "-Command",
                    "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress",
                ],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=4,
            ).strip()
            if raw:
                parsed = json.loads(raw)
                items = parsed if isinstance(parsed, list) else [parsed]
                for item in items:
                    name = (item.get("Name") or "Unknown GPU").strip()
                    vram = round(_parse_int(item.get("AdapterRAM")) / (1024 ** 3), 1)
                    gpus.append({"name": name, "vram_gb": max(vram, 0.0)})
        except Exception:
            pass

    return gpus


def _recommend_local_tool_model(total_ram_gb: float, gpus: list) -> dict:
    max_vram = max([gpu.get("vram_gb", 0.0) for gpu in gpus] + [0.0])
    if max_vram >= 22 or total_ram_gb >= 64:
        return {
            "provider": "ollama",
            "model": "qwen2.5:14b-instruct",
            "why": "Your system can handle a stronger local tool-capable model with better reliability for multi-step calls.",
            "min_vram_gb": 16,
        }
    if max_vram >= 10 or total_ram_gb >= 32:
        return {
            "provider": "ollama",
            "model": "qwen2.5:7b-instruct",
            "why": "Good balance of speed and tool-calling quality for local usage.",
            "min_vram_gb": 8,
        }
    return {
        "provider": "ollama",
        "model": "qwen2.5:3b-instruct",
        "why": "Lightweight option for limited VRAM/RAM. Tool-calls work, but reasoning quality is lower than 7B/14B.",
        "min_vram_gb": 4,
    }

app = FastAPI(title="Personal Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH    = os.path.join(os.path.dirname(__file__), "dashboard.db")
DOCS_DIR        = Path(__file__).parent / "user_documents"
BACKUP_DIR      = Path(__file__).parent / "backups"
HLD_IMAGES_DIR  = Path(__file__).parent / "hld_images"
RESUMES_DIR     = Path(__file__).parent / "user_resumes"
LATEX_DIR       = Path(__file__).parent / "latex_build"
RESUMES_DIR.mkdir(parents=True, exist_ok=True)
LATEX_DIR.mkdir(parents=True, exist_ok=True)
security   = HTTPBearer()

# ─── Optional Turso cloud sync ──────────────────────────────────────────────
# Set TURSO_DB_URL + TURSO_AUTH_TOKEN in backend/.env to enable.
# Get free DB at https://turso.tech — run: pip install libsql-experimental
_TURSO_URL   = os.getenv("TURSO_DB_URL", "")
_TURSO_TOKEN = os.getenv("TURSO_AUTH_TOKEN", "")
_USE_TURSO   = False
if _TURSO_URL and _TURSO_TOKEN:
    try:
        import libsql_experimental as _libsql
        _USE_TURSO = True
        print(f"✅ Turso cloud sync active: {_TURSO_URL}")
    except ImportError:
        print("⚠️  TURSO vars set but libsql-experimental not installed → SQLite fallback")
        print("   Fix: pip install libsql-experimental")

# ─── DB INIT ──────────────────────────────────────────────────────────────────

def get_db():
    if _USE_TURSO:
        conn = _libsql.connect(_TURSO_URL, auth_token=_TURSO_TOKEN)
    else:
        conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    # ── WAL mode: massively faster concurrent reads, non-blocking writes ──────
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    conn.execute("PRAGMA cache_size=-65536")   # 64 MB page cache
    conn.execute("PRAGMA temp_store=MEMORY")
    c = conn.cursor()
    c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            bio TEXT DEFAULT '',
            role TEXT DEFAULT '',
            avatar_color TEXT DEFAULT '#8b5cf6',
            github TEXT DEFAULT '',
            linkedin TEXT DEFAULT '',
            website TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS todos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            status TEXT DEFAULT 'todo',
            priority TEXT DEFAULT 'medium',
            due_date TEXT,
            category TEXT DEFAULT 'This week',
            task_type TEXT DEFAULT 'General',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            content TEXT DEFAULT '',
            folder TEXT DEFAULT 'General',
            tags TEXT DEFAULT '[]',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS leetcode (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            url TEXT DEFAULT '',
            difficulty TEXT DEFAULT 'Medium',
            status TEXT DEFAULT 'todo',
            tags TEXT DEFAULT '[]',
            notes TEXT DEFAULT '',
            description TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS latex_documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            content TEXT DEFAULT '',
            pdf_filename TEXT DEFAULT '',
            updated_at TEXT DEFAULT (datetime('now')),
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS user_resumes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            label TEXT DEFAULT '',
            tags TEXT DEFAULT '[]',
            filename TEXT NOT NULL,
            original_name TEXT NOT NULL,
            file_type TEXT DEFAULT 'application/pdf',
            file_size INTEGER DEFAULT 0,
            uploaded_at TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_resumes_user ON user_resumes(user_id);
        CREATE TABLE IF NOT EXISTS job_applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            company_name TEXT NOT NULL,
            date_applied TEXT DEFAULT '',
            progress TEXT DEFAULT 'Applied',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS bookmarks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            url TEXT NOT NULL,
            category TEXT DEFAULT 'General',
            icon TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS gmail_config (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE,
            credentials_json TEXT DEFAULT '',
            filter_keywords TEXT DEFAULT '["interview","offer","recruitment","hiring","position","opportunity","assessment","coding","technical","round"]',
            last_sync TEXT DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS email_cache (
            id TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            subject TEXT,
            sender TEXT,
            date TEXT,
            snippet TEXT,
            is_interview INTEGER DEFAULT 0,
            cached_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS code_files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            language TEXT DEFAULT 'python',
            content TEXT DEFAULT '',
            category TEXT DEFAULT 'General',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS habits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            emoji TEXT DEFAULT '💪',
            color TEXT DEFAULT '#8b5cf6',
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS habit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            habit_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            date TEXT NOT NULL,
            UNIQUE(habit_id, date)
        );
        CREATE TABLE IF NOT EXISTS goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            target REAL DEFAULT 100,
            current REAL DEFAULT 0,
            unit TEXT DEFAULT '',
            deadline TEXT DEFAULT '',
            color TEXT DEFAULT '#8b5cf6',
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS journal_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            date TEXT NOT NULL,
            mood TEXT DEFAULT 'good',
            content TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now')),
            UNIQUE(user_id, date)
        );
        CREATE TABLE IF NOT EXISTS flashcards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            front TEXT NOT NULL,
            back TEXT NOT NULL,
            tags TEXT DEFAULT '',
            ease INTEGER DEFAULT 1,
            created_at TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS prep_checklist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            category TEXT NOT NULL,
            text TEXT NOT NULL,
            done INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now'))
        );
        -- ── AI Conversations (persistent history) ──────────────────────────
        CREATE TABLE IF NOT EXISTS ai_conversations (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            title         TEXT NOT NULL DEFAULT 'New Conversation',
            messages_json TEXT DEFAULT '[]',
            summary       TEXT DEFAULT '',
            topics        TEXT DEFAULT '[]',
            created_at    TEXT DEFAULT (datetime('now')),
            updated_at    TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_ai_conv_user ON ai_conversations(user_id, updated_at);
        -- ── AI User Patterns (what user is working on / interests) ──────────
        CREATE TABLE IF NOT EXISTS ai_user_patterns (
            user_id       INTEGER PRIMARY KEY,
            topic_counts  TEXT DEFAULT '{}',
            recent_queries TEXT DEFAULT '[]',
            last_updated  TEXT DEFAULT (datetime('now'))
        );
        -- ── Indexes for fast per-user lookups ──────────────────────────────
        CREATE INDEX IF NOT EXISTS idx_todos_user        ON todos(user_id);
        CREATE INDEX IF NOT EXISTS idx_notes_user        ON notes(user_id, updated_at);
        CREATE INDEX IF NOT EXISTS idx_leetcode_user     ON leetcode(user_id);
        CREATE INDEX IF NOT EXISTS idx_jobs_user         ON job_applications(user_id);
        CREATE INDEX IF NOT EXISTS idx_bookmarks_user    ON bookmarks(user_id);
        CREATE INDEX IF NOT EXISTS idx_habits_user       ON habits(user_id);
        CREATE INDEX IF NOT EXISTS idx_habit_logs        ON habit_logs(habit_id, user_id, date);
        CREATE INDEX IF NOT EXISTS idx_goals_user        ON goals(user_id);
        CREATE INDEX IF NOT EXISTS idx_journal_user      ON journal_entries(user_id, date);
        CREATE INDEX IF NOT EXISTS idx_flashcards_user   ON flashcards(user_id, ease);
        CREATE INDEX IF NOT EXISTS idx_prep_user         ON prep_checklist(user_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_token    ON sessions(token);
        CREATE INDEX IF NOT EXISTS idx_email_cache_user  ON email_cache(user_id, date);
        -- ── Documents ──────────────────────────────────────────────────────
        CREATE TABLE IF NOT EXISTS documents (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            filename      TEXT NOT NULL,
            original_name TEXT NOT NULL,
            file_type     TEXT NOT NULL,
            file_size     INTEGER DEFAULT 0,
            category      TEXT DEFAULT 'Other',
            description   TEXT DEFAULT '',
            tags          TEXT DEFAULT '[]',
            uploaded_at   TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
        CREATE TABLE IF NOT EXISTS vault_pins (
            user_id  INTEGER PRIMARY KEY,
            pin_hash TEXT NOT NULL
        );
        -- ── Timetable / Day Scheduler ───────────────────────────────────────
        CREATE TABLE IF NOT EXISTS timetable_events (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            title         TEXT NOT NULL,
            category      TEXT DEFAULT 'Study',
            color         TEXT DEFAULT '#8b5cf6',
            day_of_week   INTEGER NOT NULL,
            start_time    TEXT NOT NULL,
            end_time      TEXT NOT NULL,
            notes         TEXT DEFAULT '',
            is_recurring  INTEGER DEFAULT 1,
            specific_date TEXT DEFAULT '',
            created_at    TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_timetable_user ON timetable_events(user_id, day_of_week);

        -- ── Drawings ────────────────────────────────────────────────────────
        CREATE TABLE IF NOT EXISTS drawings (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            title         TEXT NOT NULL,
            category      TEXT DEFAULT 'General',
            content       TEXT DEFAULT '{"elements":[],"appState":{},"files":{}}',
            created_at    TEXT DEFAULT (datetime('now')),
            updated_at    TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_drawings_user ON drawings(user_id);

        -- ── Resume / JD Match Scorer ────────────────────────────────────────
        CREATE TABLE IF NOT EXISTS match_history (
            id                    INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id               INTEGER NOT NULL,
            jd_text               TEXT NOT NULL,
            resume_text           TEXT NOT NULL,
            tfidf_score           REAL,
            llm_score             REAL,
            matched_skills        TEXT DEFAULT '[]',
            missing_skills        TEXT DEFAULT '[]',
            summary               TEXT DEFAULT '',
            verdict               TEXT DEFAULT '',
            actionable_insights   TEXT DEFAULT '',
            priority_suggestions  TEXT DEFAULT '[]',
            created_at            TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_match_history_user ON match_history(user_id, created_at);
    """)
    # FTS5 virtual table must be created separately (not inside executescript)
    conn.execute("""
        CREATE VIRTUAL TABLE IF NOT EXISTS fts_search
        USING fts5(content, type UNINDEXED, title, ref_id UNINDEXED, user_id UNINDEXED)
    """)
    conn.commit()
    conn.close()

def migrate_db():
    """Add new columns to existing databases without breaking old data."""
    conn = get_db()
    existing = {row[1] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
    migrations = [
        ("bio",          "TEXT DEFAULT ''"),
        ("role",         "TEXT DEFAULT ''"),
        ("avatar_color", "TEXT DEFAULT '#8b5cf6'"),
        ("github",       "TEXT DEFAULT ''"),
        ("linkedin",     "TEXT DEFAULT ''"),
        ("website",      "TEXT DEFAULT ''"),
    ]
    for col, typedef in migrations:
        if col not in existing:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col} {typedef}")
    conn.commit()
    # Migrate code_files table
    cf_cols = {row[1] for row in conn.execute("PRAGMA table_info(code_files)").fetchall()}
    if "category" not in cf_cols:
        conn.execute("ALTER TABLE code_files ADD COLUMN category TEXT DEFAULT 'General'")
    conn.commit()
    # Migrate todos table
    todos_cols = {row[1] for row in conn.execute("PRAGMA table_info(todos)").fetchall()}
    if "category" not in todos_cols:
        conn.execute("ALTER TABLE todos ADD COLUMN category TEXT DEFAULT 'This week'")
    if "task_type" not in todos_cols:
        conn.execute("ALTER TABLE todos ADD COLUMN task_type TEXT DEFAULT 'General'")
    conn.commit()
    # Migrate documents table to add tags
    doc_cols = {row[1] for row in conn.execute("PRAGMA table_info(documents)").fetchall()}
    if "tags" not in doc_cols:
        conn.execute("ALTER TABLE documents ADD COLUMN tags TEXT DEFAULT '[]'")
        conn.commit()
        # Backfill tags from description
        rows = conn.execute("SELECT id, description FROM documents").fetchall()
        for r in rows:
            desc = r["description"] or ""
            if "\nTags: " in desc:
                parts = desc.split("\nTags: ")
                real_desc = parts[0]
                tags_str = parts[1]
                tags_list = [t.strip() for t in tags_str.split(",") if t.strip()]
                conn.execute(
                     "UPDATE documents SET description=?, tags=? WHERE id=?",
                     (real_desc, json.dumps(tags_list), r["id"])
                )
        conn.commit()

    # Migrate leetcode table to add description + solution workspace fields
    lc_cols = {row[1] for row in conn.execute("PRAGMA table_info(leetcode)").fetchall()}
    if "description" not in lc_cols:
        conn.execute("ALTER TABLE leetcode ADD COLUMN description TEXT DEFAULT ''")
        conn.commit()
    for col, ddl in [
        ("solution_code", "ALTER TABLE leetcode ADD COLUMN solution_code TEXT DEFAULT ''"),
        ("language", "ALTER TABLE leetcode ADD COLUMN language TEXT DEFAULT 'cpp'"),
        ("line_notes", "ALTER TABLE leetcode ADD COLUMN line_notes TEXT DEFAULT '{}'"),
        ("highlights", "ALTER TABLE leetcode ADD COLUMN highlights TEXT DEFAULT '[]'"),
        ("problem_number", "ALTER TABLE leetcode ADD COLUMN problem_number INTEGER"),
    ]:
        if col not in lc_cols:
            conn.execute(ddl)
            conn.commit()
    # Create cook tracker tables if they don't exist
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS households (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            household_code TEXT UNIQUE NOT NULL,
            created_at     TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS household_members (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id  INTEGER NOT NULL,
            member_name   TEXT NOT NULL,
            device_token  TEXT NOT NULL,
            joined_at     TEXT DEFAULT (datetime('now')),
            last_seen     TEXT DEFAULT (datetime('now')),
            UNIQUE(household_id, device_token)
        );
        CREATE INDEX IF NOT EXISTS idx_members_house ON household_members(household_id);
        CREATE TABLE IF NOT EXISTS cook_profile (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id   INTEGER UNIQUE NOT NULL,
            name           TEXT NOT NULL,
            monthly_salary REAL NOT NULL,
            join_date      TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS payments (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id INTEGER NOT NULL,
            amount       REAL NOT NULL,
            date         TEXT NOT NULL,
            status       TEXT NOT NULL,
            added_by     TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_payments_house ON payments(household_id);
        CREATE TABLE IF NOT EXISTS loans (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id  INTEGER NOT NULL,
            amount_taken  REAL DEFAULT 0,
            amount_repaid REAL DEFAULT 0,
            date          TEXT NOT NULL,
            added_by      TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_loans_house ON loans(household_id);
        CREATE TABLE IF NOT EXISTS attendance (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id INTEGER NOT NULL,
            date         TEXT NOT NULL,
            status       TEXT NOT NULL,
            added_by     TEXT NOT NULL,
            UNIQUE(household_id, date)
        );
        CREATE INDEX IF NOT EXISTS idx_attend_house ON attendance(household_id);
        CREATE TABLE IF NOT EXISTS inventory (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id INTEGER NOT NULL,
            item_name    TEXT NOT NULL,
            qty_bought   REAL NOT NULL,
            unit         TEXT NOT NULL,
            date_added   TEXT NOT NULL,
            added_by     TEXT NOT NULL,
            category     TEXT DEFAULT 'Other'
        );
        CREATE INDEX IF NOT EXISTS idx_inventory_house ON inventory(household_id);
        CREATE TABLE IF NOT EXISTS usage_log (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            inventory_id INTEGER NOT NULL,
            date         TEXT NOT NULL,
            qty_used     REAL NOT NULL,
            added_by     TEXT NOT NULL,
            log_type     TEXT DEFAULT 'COUNT',
            opening_wt   REAL,
            closing_wt   REAL,
            suspicious   INTEGER DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_usage_inv ON usage_log(inventory_id);
        CREATE TABLE IF NOT EXISTS shopping_list (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id INTEGER NOT NULL,
            item_name    TEXT NOT NULL,
            qty_needed   REAL NOT NULL,
            unit         TEXT NOT NULL,
            tag          TEXT NOT NULL,
            recipe_name  TEXT,
            added_by     TEXT NOT NULL,
            is_bought    INTEGER DEFAULT 0,
            created_at   TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_shopping_house ON shopping_list(household_id);
        CREATE TABLE IF NOT EXISTS weight_log (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            household_id INTEGER NOT NULL,
            item_name    TEXT NOT NULL,
            date         TEXT NOT NULL,
            opening_wt   REAL NOT NULL,
            closing_wt   REAL NOT NULL,
            unit         TEXT NOT NULL,
            added_by     TEXT NOT NULL,
            flag         INTEGER DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_weight_house ON weight_log(household_id);
    """)
    conn.commit()

    # Migrate match_history for JD matcher insights
    mh_cols = {row[1] for row in conn.execute("PRAGMA table_info(match_history)").fetchall()}
    if "verdict" not in mh_cols:
        conn.execute("ALTER TABLE match_history ADD COLUMN verdict TEXT DEFAULT ''")
    if "actionable_insights" not in mh_cols:
        conn.execute("ALTER TABLE match_history ADD COLUMN actionable_insights TEXT DEFAULT ''")
    if "priority_suggestions" not in mh_cols:
        conn.execute("ALTER TABLE match_history ADD COLUMN priority_suggestions TEXT DEFAULT '[]'")
    conn.commit()
    conn.close()

init_db()
migrate_db()


# ─── AUTO-BACKUP SCHEDULER ────────────────────────────────────────────────────

async def _backup_loop():
    """Runs as a background asyncio task; creates a DB backup every 24 hours."""
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    while True:
        await asyncio.sleep(86400)   # 24 h
        try:
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            dest = BACKUP_DIR / f"dashboard_{ts}.db"
            shutil.copy2(DB_PATH, dest)
            # Keep only the 7 most-recent backups
            backups = sorted(BACKUP_DIR.glob("dashboard_*.db"))
            for old in backups[:-7]:
                old.unlink(missing_ok=True)
        except Exception as e:
            print(f"[backup] error: {e}")


@app.on_event("startup")
async def startup_event():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    HLD_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    asyncio.create_task(_backup_loop())

def migrate_db():
    """Add new columns to email_cache if upgrading from an older schema."""
    conn = get_db()
    existing = {r[1] for r in conn.execute("PRAGMA table_info(email_cache)").fetchall()}
    new_cols = [
        ("thread_id",  "TEXT DEFAULT ''"),
        ("label_ids",  "TEXT DEFAULT '[]'"),
        ("is_unread",  "INTEGER DEFAULT 0"),
        ("sentiment",  "TEXT DEFAULT ''"),
    ]
    for col, defn in new_cols:
        if col not in existing:
            conn.execute(f"ALTER TABLE email_cache ADD COLUMN {col} {defn}")
    conn.commit()
    conn.close()

migrate_db()


def _migrate_user_resumes_multi():
    """Allow multiple resumes per user (drop legacy UNIQUE on user_id)."""
    conn = get_db()
    row = conn.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name='user_resumes'"
    ).fetchone()
    if not row:
        conn.close()
        return
    ddl = row[0] or ""
    if "user_id" in ddl and "UNIQUE" in ddl:
        conn.executescript("""
            CREATE TABLE user_resumes_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                label TEXT DEFAULT '',
                filename TEXT NOT NULL,
                original_name TEXT NOT NULL,
                file_type TEXT DEFAULT 'application/pdf',
                file_size INTEGER DEFAULT 0,
                uploaded_at TEXT DEFAULT (datetime('now'))
            );
            INSERT INTO user_resumes_new (id, user_id, filename, original_name, file_type, file_size, uploaded_at)
                SELECT id, user_id, filename, original_name, file_type, file_size, uploaded_at FROM user_resumes;
            DROP TABLE user_resumes;
            ALTER TABLE user_resumes_new RENAME TO user_resumes;
            CREATE INDEX IF NOT EXISTS idx_resumes_user ON user_resumes(user_id);
        """)
        conn.commit()
    else:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(user_resumes)").fetchall()}
        if "label" not in cols:
            conn.execute("ALTER TABLE user_resumes ADD COLUMN label TEXT DEFAULT ''")
            conn.commit()
        if "tags" not in cols:
            conn.execute("ALTER TABLE user_resumes ADD COLUMN tags TEXT DEFAULT '[]'")
            conn.commit()
    conn.close()


_migrate_user_resumes_multi()


def _ensure_feature_tables():
    """Tables for RAG, revision queue, pattern tracking, and mock interviews."""
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS revision_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            topic TEXT NOT NULL,
            reason TEXT DEFAULT '',
            done INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now'))
        )""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS pattern_log (
            user_id INTEGER NOT NULL,
            pattern TEXT NOT NULL,
            last_solved TEXT NOT NULL,
            PRIMARY KEY (user_id, pattern)
        )""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS interview_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            topic TEXT NOT NULL,
            question TEXT NOT NULL,
            answer TEXT DEFAULT '',
            score INTEGER,
            feedback TEXT DEFAULT '',
            created_at TEXT DEFAULT (datetime('now'))
        )""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS dsa_topic_progress (
            user_id INTEGER NOT NULL,
            topic_key TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            completed_at TEXT,
            revised_at TEXT,
            PRIMARY KEY (user_id, topic_key)
        )""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS dsa_custom_topics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            category TEXT DEFAULT 'Custom',
            created_at TEXT DEFAULT (datetime('now'))
        )""")
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_dsa_custom_user ON dsa_custom_topics(user_id)""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS daily_recaps (
            user_id INTEGER NOT NULL,
            recap_date TEXT NOT NULL,
            activity_hash TEXT NOT NULL,
            quote TEXT NOT NULL,
            summary TEXT NOT NULL,
            highlights_json TEXT DEFAULT '[]',
            ai_generated INTEGER DEFAULT 1,
            updated_at TEXT DEFAULT (datetime('now')),
            PRIMARY KEY (user_id, recap_date)
        )""")
    try:
        conn.execute("ALTER TABLE daily_recaps ADD COLUMN ai_generated INTEGER DEFAULT 1")
    except sqlite3.OperationalError:
        pass
    conn.execute("""
        CREATE TABLE IF NOT EXISTS coding_patterns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            category TEXT DEFAULT '',
            description TEXT DEFAULT '',
            code TEXT DEFAULT '',
            examples TEXT DEFAULT '',
            difficulty TEXT DEFAULT 'Medium',
            language TEXT DEFAULT 'python',
            line_notes TEXT DEFAULT '{}',
            highlights TEXT DEFAULT '[]',
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        )""")
    for col, ddl in (
        ("language", "ALTER TABLE coding_patterns ADD COLUMN language TEXT DEFAULT 'python'"),
        ("line_notes", "ALTER TABLE coding_patterns ADD COLUMN line_notes TEXT DEFAULT '{}'"),
        ("highlights", "ALTER TABLE coding_patterns ADD COLUMN highlights TEXT DEFAULT '[]'"),
    ):
        try:
            cols = {r[1] for r in conn.execute("PRAGMA table_info(coding_patterns)").fetchall()}
            if col not in cols:
                conn.execute(ddl)
        except sqlite3.OperationalError:
            pass
    conn.execute("""
        CREATE INDEX IF NOT EXISTS idx_coding_patterns_user ON coding_patterns(user_id, category)""")
    conn.execute("""
        CREATE TABLE IF NOT EXISTS pattern_folders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            sort_order INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now')),
            UNIQUE(user_id, name)
        )""")
    try:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(coding_patterns)").fetchall()}
        if "folder_id" not in cols:
            conn.execute("ALTER TABLE coding_patterns ADD COLUMN folder_id INTEGER")
    except sqlite3.OperationalError:
        pass
    # Migrate legacy category strings into pattern_folders
    for row in conn.execute(
        "SELECT DISTINCT user_id, category FROM coding_patterns WHERE category IS NOT NULL AND TRIM(category) != ''"
    ).fetchall():
        uid, cat = row[0], (row[1] or "General").strip()
        existing = conn.execute(
            "SELECT id FROM pattern_folders WHERE user_id=? AND name=?", (uid, cat)
        ).fetchone()
        if existing:
            fid = existing[0]
        else:
            cur = conn.execute(
                "INSERT INTO pattern_folders (user_id, name) VALUES (?,?)", (uid, cat)
            )
            fid = cur.lastrowid
        conn.execute(
            "UPDATE coding_patterns SET folder_id=? WHERE user_id=? AND category=? AND (folder_id IS NULL OR folder_id=0)",
            (fid, uid, row[1]),
        )
    conn.execute("""
        CREATE TABLE IF NOT EXISTS daily_leetcode (
            user_id INTEGER NOT NULL,
            challenge_date TEXT NOT NULL,
            problem_id INTEGER NOT NULL,
            completed INTEGER DEFAULT 0,
            completed_at TEXT,
            PRIMARY KEY (user_id, challenge_date)
        )""")

    # ── Global FTS5 search index table ──
    conn.execute("""
    CREATE VIRTUAL TABLE IF NOT EXISTS global_search_index USING fts5(
        item_id,
        user_id,
        type,
        title,
        content
    )""")

    # Triggers for notes
    conn.execute("DROP TRIGGER IF EXISTS notes_after_insert")
    conn.execute("DROP TRIGGER IF EXISTS notes_after_delete")
    conn.execute("DROP TRIGGER IF EXISTS notes_after_update")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS notes_after_insert AFTER INSERT ON notes BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (
            new.id,
            new.user_id,
            CASE
                WHEN UPPER(new.folder) IN ('HLD', 'LLD', 'SYSTEM DESIGN')
                     OR new.tags LIKE '%"hld"%'
                     OR new.tags LIKE '%"lld"%'
                     OR new.tags LIKE '%"system design"%'
                THEN 'hld'
                ELSE 'note'
            END,
            new.title,
            new.content
        );
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS notes_after_delete AFTER DELETE ON notes BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type IN ('note', 'hld');
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS notes_after_update AFTER UPDATE ON notes BEGIN
        DELETE FROM global_search_index WHERE item_id = new.id AND type IN ('note', 'hld');
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (
            new.id,
            new.user_id,
            CASE
                WHEN UPPER(new.folder) IN ('HLD', 'LLD', 'SYSTEM DESIGN')
                     OR new.tags LIKE '%"hld"%'
                     OR new.tags LIKE '%"lld"%'
                     OR new.tags LIKE '%"system design"%'
                THEN 'hld'
                ELSE 'note'
            END,
            new.title,
            new.content
        );
    END""")

    # Triggers for todos
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS todos_after_insert AFTER INSERT ON todos BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'todo', new.title, new.description);
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS todos_after_delete AFTER DELETE ON todos BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'todo';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS todos_after_update AFTER UPDATE ON todos BEGIN
        UPDATE global_search_index SET title = new.title, content = new.description
        WHERE item_id = new.id AND type = 'todo';
    END""")

    # Triggers for flashcards
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS flashcards_after_insert AFTER INSERT ON flashcards BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'flashcard', new.front, new.back);
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS flashcards_after_delete AFTER DELETE ON flashcards BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'flashcard';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS flashcards_after_update AFTER UPDATE ON flashcards BEGIN
        UPDATE global_search_index SET title = new.front, content = new.back
        WHERE item_id = new.id AND type = 'flashcard';
    END""")

    # Triggers for journal_entries
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS journal_after_insert AFTER INSERT ON journal_entries BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'journal', new.date, new.content);
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS journal_after_delete AFTER DELETE ON journal_entries BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'journal';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS journal_after_update AFTER UPDATE ON journal_entries BEGIN
        UPDATE global_search_index SET title = new.date, content = new.content
        WHERE item_id = new.id AND type = 'journal';
    END""")

    # Triggers for leetcode (title + notes + description + tags)
    conn.execute("DROP TRIGGER IF EXISTS leetcode_after_insert")
    conn.execute("DROP TRIGGER IF EXISTS leetcode_after_delete")
    conn.execute("DROP TRIGGER IF EXISTS leetcode_after_update")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS leetcode_after_insert AFTER INSERT ON leetcode BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'leetcode', new.title,
                COALESCE(new.notes,'') || ' ' || COALESCE(new.description,'') || ' ' || COALESCE(new.tags,'') || ' ' || COALESCE(new.difficulty,'') || ' ' || COALESCE(CAST(new.problem_number AS TEXT),''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS leetcode_after_delete AFTER DELETE ON leetcode BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'leetcode';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS leetcode_after_update AFTER UPDATE ON leetcode BEGIN
        UPDATE global_search_index SET title = new.title,
            content = COALESCE(new.notes,'') || ' ' || COALESCE(new.description,'') || ' ' || COALESCE(new.tags,'') || ' ' || COALESCE(new.difficulty,'') || ' ' || COALESCE(CAST(new.problem_number AS TEXT),'')
        WHERE item_id = new.id AND type = 'leetcode';
    END""")

    # Triggers for bookmarks
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS bookmarks_after_insert AFTER INSERT ON bookmarks BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'bookmark', new.title, new.url || ' ' || COALESCE(new.category,''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS bookmarks_after_delete AFTER DELETE ON bookmarks BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'bookmark';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS bookmarks_after_update AFTER UPDATE ON bookmarks BEGIN
        UPDATE global_search_index SET title = new.title, content = new.url || ' ' || COALESCE(new.category,'')
        WHERE item_id = new.id AND type = 'bookmark';
    END""")

    # Triggers for job applications
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS jobs_after_insert AFTER INSERT ON job_applications BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'job', new.company_name, COALESCE(new.progress,'') || ' ' || COALESCE(new.date_applied,''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS jobs_after_delete AFTER DELETE ON job_applications BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'job';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS jobs_after_update AFTER UPDATE ON job_applications BEGIN
        UPDATE global_search_index SET title = new.company_name,
            content = COALESCE(new.progress,'') || ' ' || COALESCE(new.date_applied,'')
        WHERE item_id = new.id AND type = 'job';
    END""")

    # Triggers for resumes
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS resumes_after_insert AFTER INSERT ON user_resumes BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'resume', COALESCE(new.label, new.original_name),
                new.original_name || ' ' || COALESCE(new.tags,''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS resumes_after_delete AFTER DELETE ON user_resumes BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'resume';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS resumes_after_update AFTER UPDATE ON user_resumes BEGIN
        UPDATE global_search_index SET title = COALESCE(new.label, new.original_name),
            content = new.original_name || ' ' || COALESCE(new.tags,'')
        WHERE item_id = new.id AND type = 'resume';
    END""")

    # Triggers for code files
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS code_files_after_insert AFTER INSERT ON code_files BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'editor', new.name, COALESCE(new.content,'') || ' ' || COALESCE(new.language,''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS code_files_after_delete AFTER DELETE ON code_files BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'editor';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS code_files_after_update AFTER UPDATE ON code_files BEGIN
        UPDATE global_search_index SET title = new.name,
            content = COALESCE(new.content,'') || ' ' || COALESCE(new.language,'')
        WHERE item_id = new.id AND type = 'editor';
    END""")

    # Triggers for drawings (title + category only — skip heavy JSON)
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS drawings_after_insert AFTER INSERT ON drawings BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'draw', new.title, COALESCE(new.category,''));
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS drawings_after_delete AFTER DELETE ON drawings BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'draw';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS drawings_after_update AFTER UPDATE ON drawings BEGIN
        UPDATE global_search_index SET title = new.title, content = COALESCE(new.category,'')
        WHERE item_id = new.id AND type = 'draw';
    END""")

    # Triggers for habits
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS habits_after_insert AFTER INSERT ON habits BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'habit', new.name, '');
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS habits_after_delete AFTER DELETE ON habits BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'habit';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS habits_after_update AFTER UPDATE ON habits BEGIN
        UPDATE global_search_index SET title = new.name, content = ''
        WHERE item_id = new.id AND type = 'habit';
    END""")

    # Triggers for goals
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS goals_after_insert AFTER INSERT ON goals BEGIN
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        VALUES (new.id, new.user_id, 'goal', new.title, new.unit);
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS goals_after_delete AFTER DELETE ON goals BEGIN
        DELETE FROM global_search_index WHERE item_id = old.id AND type = 'goal';
    END""")
    conn.execute("""
    CREATE TRIGGER IF NOT EXISTS goals_after_update AFTER UPDATE ON goals BEGIN
        UPDATE global_search_index SET title = new.title, content = new.unit
        WHERE item_id = new.id AND type = 'goal';
    END""")

    # Rebuild full-text search index from active database tables
    conn.execute("DELETE FROM global_search_index")
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'todo', title, description FROM todos
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id,
               CASE
                   WHEN UPPER(folder) IN ('HLD', 'LLD', 'SYSTEM DESIGN')
                        OR tags LIKE '%"hld"%'
                        OR tags LIKE '%"lld"%'
                        OR tags LIKE '%"system design"%'
                   THEN 'hld'
                   ELSE 'note'
               END,
               title, content FROM notes
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'flashcard', front, back FROM flashcards
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'journal', date, content FROM journal_entries
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'leetcode', title,
               COALESCE(notes,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(tags,'') || ' ' || COALESCE(difficulty,'')
        FROM leetcode
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'habit', name, '' FROM habits
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'goal', title, unit FROM goals
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'bookmark', title, url || ' ' || COALESCE(category,'') FROM bookmarks
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'job', company_name, COALESCE(progress,'') || ' ' || COALESCE(date_applied,'') FROM job_applications
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'resume', COALESCE(label, original_name), original_name || ' ' || COALESCE(tags,'') FROM user_resumes
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'editor', name, COALESCE(content,'') || ' ' || COALESCE(language,'') FROM code_files
    """)
    conn.execute("""
        INSERT INTO global_search_index(item_id, user_id, type, title, content)
        SELECT id, user_id, 'draw', title, COALESCE(category,'') FROM drawings
    """)

    conn.commit()
    conn.close()
    rag.ensure_tables()

_ensure_feature_tables()

# ─── AUTH ─────────────────────────────────────────────────────────────────────

def hash_password(pw: str) -> str:
    return hashlib.sha256(pw.encode()).hexdigest()

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    conn = get_db()
    row = conn.execute(
        "SELECT user_id FROM sessions WHERE token=? AND expires_at>?",
        (token, time.time())
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return row["user_id"]

class AuthRequest(BaseModel):
    username: str
    password: str

@app.post("/api/auth/register")
def register(req: AuthRequest):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO users (username, password_hash) VALUES (?,?)",
            (req.username, hash_password(req.password))
        )
        conn.commit()
        return {"message": "User created"}
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=400, detail="Username already exists")
    finally:
        conn.close()

@app.post("/api/auth/login")
def login(req: AuthRequest):
    conn = get_db()
    user = conn.execute(
        "SELECT id FROM users WHERE username=? AND password_hash=?",
        (req.username, hash_password(req.password))
    ).fetchone()
    if not user:
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = secrets.token_hex(32)
    expires = time.time() + 86400 * 30  # 30 days
    conn.execute("INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)", (token, user["id"], expires))
    conn.commit()
    conn.close()
    return {"token": token, "username": req.username}

@app.post("/api/auth/logout")
def logout(token: str, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM sessions WHERE token=?", (token,))
    conn.commit()
    conn.close()
    return {"message": "Logged out"}

@app.get("/api/auth/me")
def me(uid: int = Depends(verify_token)):
    conn = get_db()
    user = conn.execute("SELECT id, username, bio, role, avatar_color, github, linkedin, website FROM users WHERE id=?", (uid,)).fetchone()
    conn.close()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return dict(user)

class ProfileUpdate(BaseModel):
    bio: Optional[str] = None
    role: Optional[str] = None
    avatar_color: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None
    website: Optional[str] = None

@app.put("/api/auth/profile")
def update_profile(req: ProfileUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    fields, vals = [], []
    for k, v in req.dict(exclude_none=True).items():
        fields.append(f"{k}=?"); vals.append(v)
    if fields:
        vals.append(uid)
        conn.execute(f"UPDATE users SET {', '.join(fields)} WHERE id=?", vals)
        conn.commit()
    user = conn.execute("SELECT id, username, bio, role, avatar_color, github, linkedin, website FROM users WHERE id=?", (uid,)).fetchone()
    conn.close()
    return dict(user)

# ─── TODOS ────────────────────────────────────────────────────────────────────

class TodoCreate(BaseModel):
    title: str
    description: str = ""
    status: str = "todo"
    priority: str = "medium"
    due_date: Optional[str] = None
    category: str = "This week"
    task_type: str = "General"

class TodoUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[str] = None
    category: Optional[str] = None
    task_type: Optional[str] = None

@app.get("/api/todos")
def get_todos(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM todos WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/todos")
def create_todo(todo: TodoCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO todos (user_id,title,description,status,priority,due_date,category,task_type) VALUES (?,?,?,?,?,?,?,?)",
        (uid, todo.title, todo.description, todo.status, todo.priority, todo.due_date, todo.category, todo.task_type)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM todos WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.patch("/api/todos/{todo_id}")
def update_todo(todo_id: int, update: TodoUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    todo = conn.execute("SELECT * FROM todos WHERE id=? AND user_id=?", (todo_id, uid)).fetchone()
    if not todo:
        raise HTTPException(status_code=404, detail="Not found")
    fields = {k: v for k, v in update.dict().items() if v is not None}
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE todos SET {sets} WHERE id=?", (*fields.values(), todo_id))
    conn.commit()
    row = conn.execute("SELECT * FROM todos WHERE id=?", (todo_id,)).fetchone()
    conn.close()
    return dict(row)

@app.delete("/api/todos/{todo_id}")
def delete_todo(todo_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM todos WHERE id=? AND user_id=?", (todo_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

# ─── NOTES ────────────────────────────────────────────────────────────────────

class NoteCreate(BaseModel):
    title: str
    content: str = ""
    folder: str = "General"
    tags: List[str] = []

class NoteUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    folder: Optional[str] = None
    tags: Optional[List[str]] = None

@app.get("/api/notes")
def get_notes(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM notes WHERE user_id=? ORDER BY updated_at DESC", (uid,)).fetchall()
    conn.close()
    result = []
    for r in rows:
        d = dict(r)
        d["tags"] = json.loads(d["tags"])
        result.append(d)
    return result

@app.post("/api/notes")
def create_note(note: NoteCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO notes (user_id,title,content,folder,tags) VALUES (?,?,?,?,?)",
        (uid, note.title, note.content, note.folder, json.dumps(note.tags))
    )
    conn.commit()
    row = conn.execute("SELECT * FROM notes WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    d = dict(row)
    d["tags"] = json.loads(d["tags"])
    tags_lower = [t.lower() for t in d.get("tags", [])]
    is_hld = (d.get("folder") or "").upper() in ("HLD", "LLD", "SYSTEM DESIGN") or any(t in tags_lower for t in ("hld", "lld", "system design", "design"))
    rag.index_item_async(uid, "hld-note" if is_hld else "note", d["id"], d["title"], d["content"])
    return d

@app.patch("/api/notes/{note_id}")
def update_note(note_id: int, update: NoteUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    note = conn.execute("SELECT * FROM notes WHERE id=? AND user_id=?", (note_id, uid)).fetchone()
    if not note:
        raise HTTPException(status_code=404, detail="Not found")
    fields = {k: v for k, v in update.dict().items() if v is not None}
    if "tags" in fields:
        fields["tags"] = json.dumps(fields["tags"])
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE notes SET {sets} WHERE id=?", (*fields.values(), note_id))
    conn.commit()
    row = conn.execute("SELECT * FROM notes WHERE id=?", (note_id,)).fetchone()
    conn.close()
    d = dict(row)
    d["tags"] = json.loads(d["tags"])
    tags_lower = [t.lower() for t in d.get("tags", [])]
    is_hld = (d.get("folder") or "").upper() in ("HLD", "LLD", "SYSTEM DESIGN") or any(t in tags_lower for t in ("hld", "lld", "system design", "design"))
    rag.index_item_async(uid, "hld-note" if is_hld else "note", d["id"], d["title"], d["content"])
    return d

@app.delete("/api/notes/{note_id}")
def delete_note(note_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM notes WHERE id=? AND user_id=?", (note_id, uid))
    conn.commit()
    conn.close()
    rag.delete_item(uid, "note", note_id)
    rag.delete_item(uid, "hld-note", note_id)
    return {"message": "Deleted"}

@app.get("/api/notes/folders")
def get_folders(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT DISTINCT folder FROM notes WHERE user_id=?", (uid,)).fetchall()
    conn.close()
    return [r["folder"] for r in rows]

@app.post("/api/notes/auto-organize")
async def auto_organize_notes(uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        notes = conn.execute("SELECT id, title, content, folder, tags FROM notes WHERE user_id=?", (uid,)).fetchall()
        if not notes:
            return {"message": "No notes to organize."}
        
        design_notes = []
        for n in notes:
            folder = n["folder"]
            tags_parsed = json.loads(n["tags"]) if n["tags"] else []
            if folder in ["HLD", "LLD", "System Design"] or any(t in tags_parsed for t in ["hld", "lld", "system design"]):
                design_notes.append({
                    "id": n["id"],
                    "title": n["title"],
                    "content": (n["content"] or "")[:400]
                })
                
        if not design_notes:
            return {"message": "No system design notes found."}
            
        prompt = f"""You are a senior system design interviewer and software architect. Given a list of system design and low-level design notes (with titles and content snippets), suggest highly relevant, concise technical tags for each.
Choose tags from the standard system design categories such as:
- hld, lld, system-design, caching, database, scaling, load-balancing, rate-limiting, message-queues, sharding, microservices, consistent-hashing, security, networking, api-design, design-patterns, pub-sub
- or specific topics: tinyurl, crawler, uber, whatsapp, etc.

Here is the list of notes:
{json.dumps(design_notes)}

Respond ONLY with a valid JSON object mapping each note ID (as a string key) to a list of tags (as a JSON array of strings).
Example:
{{
  "12": ["hld", "rate-limiting", "api-design"],
  "15": ["lld", "design-patterns"]
}}
Do not include any Markdown formatting, code block markers, or extra text.
"""
        try:
            msg = await _ai_complete([
                {"role": "system", "content": "You are a JSON assistant."},
                {"role": "user", "content": prompt}
            ])
            res_text = msg.get("content", "").strip()
            if res_text.startswith("```"):
                res_text = re.sub(r"^```(?:json)?\n", "", res_text)
                res_text = re.sub(r"\n```$", "", res_text)
            res_json = json.loads(res_text)
            for n_id_str, tags_list in res_json.items():
                n_id = int(n_id_str)
                old_note = conn.execute("SELECT tags FROM notes WHERE id=?", (n_id,)).fetchone()
                old_tags = json.loads(old_note["tags"]) if (old_note and old_note["tags"]) else []
                status_tag = [t for t in old_tags if t.startswith("status:")]
                cleaned_ai_tags = [t.strip().lower() for t in tags_list]
                new_tags = list(set(cleaned_ai_tags + status_tag))
                conn.execute("UPDATE notes SET tags=? WHERE id=? AND user_id=?", (json.dumps(new_tags), n_id, uid))
            conn.commit()
        except Exception as e:
            print("Error in AI organize notes:", e)
            for n in notes:
                n_id, title, content, folder = n["id"], n["title"], n["content"] or "", n["folder"]
                if folder in ["HLD", "LLD", "System Design"]:
                    old_tags = json.loads(n["tags"]) if n["tags"] else []
                    status_tag = [t for t in old_tags if t.startswith("status:")]
                    tags_list = [folder.lower()]
                    title_c = title.lower()
                    if "cache" in title_c or "redis" in title_c: tags_list.append("caching")
                    if "db" in title_c or "sql" in title_c or "database" in title_c: tags_list.append("database")
                    if "queue" in title_c or "kafka" in title_c or "pub" in title_c: tags_list.append("message-queues")
                    if "url" in title_c or "short" in title_c: tags_list.append("tinyurl")
                    if "load" in title_c or "balancer" in title_c: tags_list.append("load-balancing")
                    new_tags = list(set(tags_list + status_tag))
                    conn.execute("UPDATE notes SET tags=? WHERE id=? AND user_id=?", (json.dumps(new_tags), n_id, uid))
            conn.commit()
    finally:
        conn.close()
    return {"message": "Organized notes successfully"}


# ─── DRAWINGS ──────────────────────────────────────────────────────────────────

class DrawingCreate(BaseModel):
    title: str
    category: str = "General"
    content: str = '{"elements":[],"appState":{},"files":{}}'

class DrawingUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    content: Optional[str] = None

@app.get("/api/drawings")
def get_drawings(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM drawings WHERE user_id=? ORDER BY updated_at DESC", (uid,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/drawings")
def create_drawing(drawing: DrawingCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO drawings (user_id, title, category, content) VALUES (?, ?, ?, ?)",
        (uid, drawing.title, drawing.category, drawing.content)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM drawings WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.get("/api/drawings/{drawing_id}")
def get_drawing(drawing_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Drawing not found")
    return dict(row)

@app.put("/api/drawings/{drawing_id}")
def update_drawing(drawing_id: int, drawing: DrawingUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    # verify existence
    row = conn.execute("SELECT * FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Drawing not found")
        
    fields, vals = [], []
    drawing_dict = drawing.dict(exclude_unset=True)
    for k, v in drawing_dict.items():
        fields.append(f"{k}=?")
        vals.append(v)
    
    if fields:
        fields.append("updated_at=datetime('now')")
        vals.extend([drawing_id, uid])
        conn.execute(f"UPDATE drawings SET {', '.join(fields)} WHERE id=? AND user_id=?", vals)
        conn.commit()
        
    updated = conn.execute("SELECT * FROM drawings WHERE id=?", (drawing_id,)).fetchone()
    conn.close()
    return dict(updated)

@app.delete("/api/drawings/{drawing_id}", status_code=204)
def delete_drawing(drawing_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Drawing not found")
    conn.execute("DELETE FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid))
    conn.commit()
    conn.close()
    return None

@app.post("/api/drawings/auto-organize")
async def auto_organize_drawings(uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        drawings = conn.execute("SELECT id, title, category FROM drawings WHERE user_id=?", (uid,)).fetchall()
        if not drawings:
            return []
            
        prompt = f"""You are an AI assistant helping organize a user's drawing boards/sketches.
Categorize each drawing into one of the following exact categories:
- 'Sketches' (for casual, messy drawings, random art, whiteboard doodles, or generic quick sketches)
- 'System Architecture' (for databases, servers, cloud architecture, system design, high level design, backend components, scaling diagrams)
- 'Flowcharts' (for logic flows, process steps, sequence diagrams, workflow paths, arrows/logic)
- 'UI Wireframes' (for user interface screens, web designs, mobile apps layout, landing pages, frontend mockups)
- 'General' (if it doesn't clearly fit any of the above)

Here are the drawing titles:
{json.dumps([{"id": d["id"], "title": d["title"]} for d in drawings])}

Respond ONLY with a valid JSON object mapping each drawing ID (as a string key) to one of the exact category names listed above.
Do not include any Markdown formatting, code block markers, or extra text.
"""
        try:
            msg = await _ai_complete([
                {"role": "system", "content": "You are a JSON assistant."},
                {"role": "user", "content": prompt}
            ])
            res_text = msg.get("content", "").strip()
            if res_text.startswith("```"):
                res_text = re.sub(r"^```(?:json)?\n", "", res_text)
                res_text = re.sub(r"\n```$", "", res_text)
            res_json = json.loads(res_text)
            for d_id_str, category_name in res_json.items():
                d_id = int(d_id_str)
                cleaned_cat = category_name.strip()
                if cleaned_cat in ['Sketches', 'System Architecture', 'Flowcharts', 'UI Wireframes', 'General']:
                    conn.execute("UPDATE drawings SET category=?, updated_at=datetime('now') WHERE id=? AND user_id=?", (cleaned_cat, d_id, uid))
            conn.commit()
        except Exception as e:
            print("Error in AI organize drawings, falling back to rule-based:", e)
            for d in drawings:
                d_id = d["id"]
                title_lower = d["title"].lower()
                category_name = 'General'
                
                if any(x in title_lower for x in ["system", "architecture", "db", "database", "server", "hld", "cloud", "scaling", "distribute", "cluster"]):
                    category_name = 'System Architecture'
                elif any(x in title_lower for x in ["flow", "chart", "diagram", "sequence", "step", "pipeline"]):
                    category_name = 'Flowcharts'
                elif any(x in title_lower for x in ["ui", "ux", "wireframe", "mockup", "screen", "design", "page", "frontend", "layout"]):
                    category_name = 'UI Wireframes'
                elif any(x in title_lower for x in ["sketch", "draw", "doodle", "art", "whiteboard"]):
                    category_name = 'Sketches'
                
                conn.execute("UPDATE drawings SET category=?, updated_at=datetime('now') WHERE id=? AND user_id=?", (category_name, d_id, uid))
            conn.commit()
            
        updated_rows = conn.execute("SELECT * FROM drawings WHERE user_id=? ORDER BY updated_at DESC", (uid,)).fetchall()
        return [dict(r) for r in updated_rows]
    finally:
        conn.close()


# ─── LEETCODE ─────────────────────────────────────────────────────────────────

class LCCreate(BaseModel):
    title: str
    url: str = ""
    difficulty: str = "Medium"
    status: str = "todo"
    tags: List[str] = []
    notes: str = ""
    description: str = ""
    solution_code: str = ""
    language: str = "cpp"
    line_notes: Optional[dict] = None
    highlights: Optional[list] = None
    problem_number: Optional[int] = None

class LCUpdate(BaseModel):
    title: Optional[str] = None
    url: Optional[str] = None
    difficulty: Optional[str] = None
    status: Optional[str] = None
    tags: Optional[List[str]] = None
    notes: Optional[str] = None
    description: Optional[str] = None
    solution_code: Optional[str] = None
    language: Optional[str] = None
    line_notes: Optional[dict] = None
    highlights: Optional[list] = None
    problem_number: Optional[int] = None

@app.get("/api/leetcode")
def get_lc(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM leetcode WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
    conn.close()
    return [_lc_row_to_dict(r) for r in rows]

@app.post("/api/leetcode/auto-organize")
async def auto_organize_leetcode(uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        problems = conn.execute("SELECT id, title, tags FROM leetcode WHERE user_id=?", (uid,)).fetchall()
        if not problems:
            return {"message": "No problems to organize."}
        
        problem_list = [{"id": r["id"], "title": r["title"]} for r in problems]
        
        prompt = f"""You are an expert DSA coach. Given a list of LeetCode problems, categorize each into appropriate tags.
Choose tags from the standard LeetCode categories such as:
- graphs, dp, two-pointer, binary search, heap, monotonic deque, sliding window (prefer these canonical patterns if applicable)
- arrays, strings, trees, linked lists, hash table, sorting, greedy, recursion, math, backtracking, bit manipulation

Here is the list of problems:
{json.dumps(problem_list)}

Respond ONLY with a valid JSON object mapping each problem ID (as a string key) to a list of tags (as a JSON array of strings).
Example:
{{
  "1": ["arrays", "two-pointer"],
  "2": ["dp", "recursion"]
}}
Do not include any Markdown formatting, code block markers, or extra text.
"""
        try:
            msg = await _ai_complete([
                {"role": "system", "content": "You are a JSON assistant."},
                {"role": "user", "content": prompt}
            ])
            res_text = msg.get("content", "").strip()
            if res_text.startswith("```"):
                res_text = re.sub(r"^```(?:json)?\n", "", res_text)
                res_text = re.sub(r"\n```$", "", res_text)
            res_json = json.loads(res_text)
            for p_id_str, tags_list in res_json.items():
                p_id = int(p_id_str)
                conn.execute("UPDATE leetcode SET tags=? WHERE id=? AND user_id=?", (json.dumps(tags_list), p_id, uid))
            conn.commit()
        except Exception as e:
            print("Error in AI organize leetcode:", e)
            for p in problems:
                p_id, title, tags = p["id"], p["title"], p["tags"]
                tags_list = json.loads(tags) if tags else []
                if not tags_list:
                    if "Tree" in title or "BST" in title: tags_list.append("Trees")
                    elif "Graph" in title: tags_list.append("Graphs")
                    elif "Array" in title: tags_list.append("Arrays")
                    elif "String" in title: tags_list.append("Strings")
                    elif "List" in title: tags_list.append("Linked Lists")
                    else: tags_list.append("Algorithms")
                    conn.execute("UPDATE leetcode SET tags=? WHERE id=? AND user_id=?", (json.dumps(tags_list), p_id, uid))
            conn.commit()
    finally:
        conn.close()
    return {"message": "Organized successfully"}

@app.post("/api/leetcode")
def create_lc(lc: LCCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO leetcode (user_id,title,url,difficulty,status,tags,notes,description,solution_code,language,line_notes,highlights,problem_number) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            uid, lc.title, lc.url, lc.difficulty, lc.status, json.dumps(lc.tags), lc.notes, lc.description,
            lc.solution_code, lc.language, json.dumps(lc.line_notes or {}), json.dumps(lc.highlights or []),
            lc.problem_number,
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM leetcode WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return _lc_row_to_dict(row)

@app.patch("/api/leetcode/{lc_id}")
def update_lc(lc_id: int, update: LCUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    lc = conn.execute("SELECT * FROM leetcode WHERE id=? AND user_id=?", (lc_id, uid)).fetchone()
    if not lc:
        raise HTTPException(status_code=404, detail="Not found")
    fields = {k: v for k, v in update.dict().items() if v is not None}
    if "tags" in fields:
        fields["tags"] = json.dumps(fields["tags"])
    if "line_notes" in fields:
        fields["line_notes"] = json.dumps(fields["line_notes"])
    if "highlights" in fields:
        fields["highlights"] = json.dumps(fields["highlights"])
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE leetcode SET {sets} WHERE id=?", (*fields.values(), lc_id))
    conn.commit()
    row = conn.execute("SELECT * FROM leetcode WHERE id=?", (lc_id,)).fetchone()
    conn.close()
    d = _lc_row_to_dict(row)
    if update.status == "done":
        _touch_patterns(uid, _canonical_patterns_from_tags(d["tags"]))
    return d

def _lc_row_to_dict(row) -> dict:
    d = dict(row)
    d["tags"] = json.loads(d.get("tags") or "[]")
    raw_notes = d.get("line_notes") or "{}"
    try:
        d["line_notes"] = json.loads(raw_notes) if isinstance(raw_notes, str) else (raw_notes or {})
    except json.JSONDecodeError:
        d["line_notes"] = {}
    raw_hl = d.get("highlights") or "[]"
    try:
        d["highlights"] = json.loads(raw_hl) if isinstance(raw_hl, str) else (raw_hl or [])
    except json.JSONDecodeError:
        d["highlights"] = []
    return d


def _pick_daily_leetcode_problem(conn, uid: int, today: str):
    """Deterministically pick one unsolved problem from the user's LeetCode list."""
    challenge = conn.execute(
        "SELECT * FROM daily_leetcode WHERE user_id=? AND challenge_date=?",
        (uid, today),
    ).fetchone()
    if challenge:
        problem = conn.execute(
            "SELECT * FROM leetcode WHERE id=? AND user_id=?",
            (challenge["problem_id"], uid),
        ).fetchone()
        if problem:
            return _lc_row_to_dict(problem), bool(challenge["completed"])
        conn.execute(
            "DELETE FROM daily_leetcode WHERE user_id=? AND challenge_date=?",
            (uid, today),
        )

    eligible = conn.execute(
        "SELECT * FROM leetcode WHERE user_id=? AND status != 'done' ORDER BY id",
        (uid,),
    ).fetchall()
    if not eligible:
        return None, True

    seed = int(hashlib.md5(f"{uid}:{today}".encode()).hexdigest(), 16)
    picked = eligible[seed % len(eligible)]
    conn.execute(
        "INSERT INTO daily_leetcode (user_id, challenge_date, problem_id, completed) VALUES (?,?,?,0)",
        (uid, today, picked["id"]),
    )
    conn.commit()
    return _lc_row_to_dict(picked), False


@app.get("/api/leetcode/daily")
def get_daily_leetcode(uid: int = Depends(verify_token)):
    today = datetime.now().date().isoformat()
    conn = get_db()
    try:
        total = conn.execute("SELECT COUNT(*) as c FROM leetcode WHERE user_id=?", (uid,)).fetchone()["c"]
        if total == 0:
            return {
                "required": False,
                "completed": True,
                "problem": None,
                "message": "Add LeetCode problems to unlock daily challenges.",
            }
        problem, completed = _pick_daily_leetcode_problem(conn, uid, today)
        if not problem:
            return {
                "required": False,
                "completed": True,
                "problem": None,
                "message": "All problems solved — you're caught up!",
            }
        return {
            "required": True,
            "completed": completed,
            "challenge_date": today,
            "problem": problem,
            "message": "Complete today's challenge to unlock the dashboard.",
        }
    finally:
        conn.close()


class DailyLeetcodeCompleteBody(BaseModel):
    problem_id: int


@app.post("/api/leetcode/daily/complete")
def complete_daily_leetcode(body: DailyLeetcodeCompleteBody, uid: int = Depends(verify_token)):
    today = datetime.now().date().isoformat()
    conn = get_db()
    try:
        challenge = conn.execute(
            "SELECT * FROM daily_leetcode WHERE user_id=? AND challenge_date=?",
            (uid, today),
        ).fetchone()
        if not challenge:
            raise HTTPException(status_code=404, detail="No daily challenge for today")
        if challenge["problem_id"] != body.problem_id:
            raise HTTPException(status_code=400, detail="Problem does not match today's challenge")
        now = datetime.now().isoformat()
        conn.execute(
            "UPDATE daily_leetcode SET completed=1, completed_at=? WHERE user_id=? AND challenge_date=?",
            (now, uid, today),
        )
        conn.execute(
            "UPDATE leetcode SET status='done', updated_at=? WHERE id=? AND user_id=?",
            (now, body.problem_id, uid),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM leetcode WHERE id=? AND user_id=?", (body.problem_id, uid)).fetchone()
        problem = _lc_row_to_dict(row) if row else None
        if problem:
            _touch_patterns(uid, _canonical_patterns_from_tags(problem["tags"]))
        return {"completed": True, "problem": problem}
    finally:
        conn.close()


@app.delete("/api/leetcode/{lc_id}")
def delete_lc(lc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM leetcode WHERE id=? AND user_id=?", (lc_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

# ─── JOB APPLICATIONS ─────────────────────────────────────────────────────────

JOB_PROGRESS_OPTIONS = ("Applied", "Assessment", "Interviewing", "Offer", "Rejected")

class JobApplicationCreate(BaseModel):
    company_name: str
    date_applied: str = ""
    progress: str = "Applied"

class JobApplicationUpdate(BaseModel):
    company_name: Optional[str] = None
    date_applied: Optional[str] = None
    progress: Optional[str] = None

@app.get("/api/jobs")
def get_jobs(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM job_applications WHERE user_id=? ORDER BY date_applied DESC, id DESC",
        (uid,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/jobs")
def create_job(job: JobApplicationCreate, uid: int = Depends(verify_token)):
    name = (job.company_name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Company name is required")
    progress = job.progress if job.progress in JOB_PROGRESS_OPTIONS else "Applied"
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO job_applications (user_id, company_name, date_applied, progress) VALUES (?,?,?,?)",
        (uid, name, job.date_applied or "", progress),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM job_applications WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.patch("/api/jobs/{job_id}")
def update_job(job_id: int, update: JobApplicationUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM job_applications WHERE id=? AND user_id=?", (job_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Not found")
    fields = {k: v for k, v in update.dict().items() if v is not None}
    if "company_name" in fields:
        fields["company_name"] = fields["company_name"].strip()
        if not fields["company_name"]:
            conn.close()
            raise HTTPException(status_code=400, detail="Company name is required")
    if "progress" in fields and fields["progress"] not in JOB_PROGRESS_OPTIONS:
        fields["progress"] = "Applied"
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE job_applications SET {sets} WHERE id=?", (*fields.values(), job_id))
    conn.commit()
    updated = conn.execute("SELECT * FROM job_applications WHERE id=?", (job_id,)).fetchone()
    conn.close()
    return dict(updated)

@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM job_applications WHERE id=? AND user_id=?", (job_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

# ─── LATEX DOCUMENTS ──────────────────────────────────────────────────────────

LATEX_DEFAULT = r"""\documentclass[11pt]{article}
\usepackage[margin=1in]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{hyperref}

\title{My Document}
\author{Basecamp}
\date{\today}

\begin{document}
\maketitle

\section{Introduction}
Start writing your \LaTeX{} document here.

\end{document}
"""

class LatexCreate(BaseModel):
    name: str = "main.tex"
    content: str = ""

class LatexUpdate(BaseModel):
    name: Optional[str] = None
    content: Optional[str] = None

@app.get("/api/latex")
def list_latex(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, pdf_filename, updated_at, created_at FROM latex_documents WHERE user_id=? ORDER BY updated_at DESC",
        (uid,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/latex")
def create_latex(body: LatexCreate, uid: int = Depends(verify_token)):
    name = (body.name or "main.tex").strip() or "main.tex"
    content = body.content if body.content else LATEX_DEFAULT
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO latex_documents (user_id, name, content) VALUES (?,?,?)",
        (uid, name, content),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM latex_documents WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.get("/api/latex/{doc_id}")
def get_latex(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Document not found")
    return dict(row)

@app.put("/api/latex/{doc_id}")
def update_latex(doc_id: int, body: LatexUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Document not found")
    fields = {k: v for k, v in body.dict().items() if v is not None}
    if "name" in fields:
        fields["name"] = fields["name"].strip() or row["name"]
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE latex_documents SET {sets} WHERE id=?", (*fields.values(), doc_id))
    conn.commit()
    updated = conn.execute("SELECT * FROM latex_documents WHERE id=?", (doc_id,)).fetchone()
    conn.close()
    return dict(updated)

@app.delete("/api/latex/{doc_id}", status_code=204)
def delete_latex(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT pdf_filename FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid)).fetchone()
    if row and row["pdf_filename"]:
        pdf_path = LATEX_DIR / row["pdf_filename"]
        if pdf_path.exists():
            pdf_path.unlink()
    conn.execute("DELETE FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid))
    conn.commit()
    conn.close()

def _compile_latex_pdf(uid: int, doc_id: int, content: str) -> tuple:
    """Compile LaTeX to PDF. Returns (pdf_filename, error_message)."""
    work = LATEX_DIR / f"u{uid}_d{doc_id}_{int(time.time())}"
    work.mkdir(parents=True, exist_ok=True)
    tex_path = work / "document.tex"
    tex_path.write_text(content, encoding="utf-8")
    pdf_local = work / "document.pdf"
    log_text = ""
    for cmd in (
        ["pdflatex", "-interaction=nonstopmode", "-halt-on-error", "document.tex"],
        ["pdflatex", "-interaction=nonstopmode", "-halt-on-error", "document.tex"],
    ):
        try:
            result = subprocess.run(
                cmd, cwd=str(work), capture_output=True, text=True, timeout=45,
            )
            log_path = work / "document.log"
            if log_path.exists():
                log_text = log_path.read_text(encoding="utf-8", errors="replace")[-4000:]
            if result.returncode != 0 or not pdf_local.exists():
                continue
            safe_pdf = f"latex_{uid}_{doc_id}.pdf"
            dest = LATEX_DIR / safe_pdf
            shutil.copy2(pdf_local, dest)
            shutil.rmtree(work, ignore_errors=True)
            return safe_pdf, ""
        except FileNotFoundError:
            shutil.rmtree(work, ignore_errors=True)
            return "", "pdflatex not installed. Use in-app Preview (no install), or optionally: brew install --cask basictex (~100MB, not 7GB MacTeX)"
        except subprocess.TimeoutExpired:
            shutil.rmtree(work, ignore_errors=True)
            return "", "Compilation timed out."
        except Exception as e:
            shutil.rmtree(work, ignore_errors=True)
            return "", str(e)
    shutil.rmtree(work, ignore_errors=True)
    err = log_text.strip() or "Compilation failed."
    return "", err[-2000:]

@app.post("/api/latex/{doc_id}/compile")
def compile_latex(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Document not found")
    pdf_name, err = _compile_latex_pdf(uid, doc_id, row["content"] or "")
    if not pdf_name:
        conn.close()
        raise HTTPException(400, err or "Compilation failed")
    if row["pdf_filename"] and row["pdf_filename"] != pdf_name:
        old = LATEX_DIR / row["pdf_filename"]
        if old.exists():
            old.unlink()
    conn.execute(
        "UPDATE latex_documents SET pdf_filename=?, updated_at=datetime('now') WHERE id=?",
        (pdf_name, doc_id),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM latex_documents WHERE id=?", (doc_id,)).fetchone()
    conn.close()
    return {"message": "Compiled", "document": dict(updated)}

@app.get("/api/latex/{doc_id}/pdf")
def get_latex_pdf(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT pdf_filename, name FROM latex_documents WHERE id=? AND user_id=?", (doc_id, uid)).fetchone()
    conn.close()
    if not row or not row["pdf_filename"]:
        raise HTTPException(404, "PDF not compiled yet")
    path = LATEX_DIR / row["pdf_filename"]
    if not path.exists():
        raise HTTPException(404, "PDF file missing")
    base = Path(row["name"]).stem or "document"
    return FileResponse(str(path), media_type="application/pdf", filename=f"{base}.pdf")

# ─── RESUME UPLOAD (multiple per user) ────────────────────────────────────────

_RESUME_TYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

def _validate_resume_file(file: UploadFile):
    fn = (file.filename or "").lower()
    ct = (file.content_type or "").lower()
    allowed_ct = ct in _RESUME_TYPES or ct in ("", "application/octet-stream", "binary/octet-stream")
    allowed_ext = fn.endswith((".pdf", ".doc", ".docx"))
    if not allowed_ct and not allowed_ext:
        raise HTTPException(400, "Only PDF or Word documents are allowed")
    if not allowed_ext:
        raise HTTPException(400, "File must have a .pdf, .doc, or .docx extension")

def _parse_resume_tags(raw) -> list:
    if raw is None or raw == "":
        return []
    if isinstance(raw, list):
        return [str(t).strip() for t in raw if str(t).strip()]
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(t).strip() for t in parsed if str(t).strip()]
    except (json.JSONDecodeError, TypeError):
        pass
    return [t.strip() for t in str(raw).split(",") if t.strip()]

def _resume_to_dict(row) -> dict:
    d = dict(row)
    d["tags"] = _parse_resume_tags(d.get("tags"))
    return d

class ResumeUpdate(BaseModel):
    tags: Optional[List[str]] = None
    label: Optional[str] = None

@app.get("/api/resumes")
def list_resumes(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM user_resumes WHERE user_id=? ORDER BY uploaded_at DESC, id DESC",
        (uid,),
    ).fetchall()
    conn.close()
    return [_resume_to_dict(r) for r in rows]

@app.post("/api/resumes")
async def upload_resume(
    file: UploadFile = File(...),
    tags: str = Form(""),
    uid: int = Depends(verify_token),
):
    _validate_resume_file(file)
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large — max 10 MB")
    original = file.filename or "resume.pdf"
    ext = Path(original).suffix.lower() or ".pdf"
    safe_name = f"resume_{uid}_{int(time.time() * 1000)}{ext}"
    dest = RESUMES_DIR / safe_name
    async with aiofiles.open(dest, "wb") as f:
        await f.write(content)
    label = Path(original).stem
    tag_list = _parse_resume_tags(tags)
    conn = get_db()
    cur = conn.execute(
        """INSERT INTO user_resumes (user_id, label, tags, filename, original_name, file_type, file_size)
           VALUES (?,?,?,?,?,?,?)""",
        (uid, label, json.dumps(tag_list), safe_name, original, file.content_type or "application/pdf", len(content)),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM user_resumes WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return _resume_to_dict(row)

@app.patch("/api/resumes/{resume_id}")
def update_resume(resume_id: int, body: ResumeUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_resumes WHERE id=? AND user_id=?", (resume_id, uid)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Resume not found")
    fields = {}
    if body.tags is not None:
        clean = []
        seen = set()
        for t in body.tags:
            s = str(t).strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                clean.append(s)
        fields["tags"] = json.dumps(clean)
    if body.label is not None:
        fields["label"] = body.label.strip()
    if not fields:
        conn.close()
        return _resume_to_dict(row)
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE user_resumes SET {sets} WHERE id=?", (*fields.values(), resume_id))
    conn.commit()
    updated = conn.execute("SELECT * FROM user_resumes WHERE id=?", (resume_id,)).fetchone()
    conn.close()
    return _resume_to_dict(updated)

@app.get("/api/resumes/{resume_id}/download")
def download_resume(resume_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_resumes WHERE id=? AND user_id=?", (resume_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Resume not found")
    path = RESUMES_DIR / row["filename"]
    if not path.exists():
        raise HTTPException(404, "File missing on disk")
    return FileResponse(str(path), filename=row["original_name"], media_type=row["file_type"])

@app.delete("/api/resumes/{resume_id}", status_code=204)
def delete_resume(resume_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT filename FROM user_resumes WHERE id=? AND user_id=?", (resume_id, uid)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Resume not found")
    path = RESUMES_DIR / row["filename"]
    if path.exists():
        path.unlink()
    conn.execute("DELETE FROM user_resumes WHERE id=? AND user_id=?", (resume_id, uid))
    conn.commit()
    conn.close()

# Legacy single-resume routes (redirect to plural API)
@app.get("/api/resume")
def get_resume_legacy(uid: int = Depends(verify_token)):
    rows = list_resumes(uid)
    return rows[0] if rows else None

@app.post("/api/resume")
async def upload_resume_legacy(file: UploadFile = File(...), uid: int = Depends(verify_token)):
    return await upload_resume(file, uid)

@app.get("/api/resume/download")
def download_resume_legacy(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT id FROM user_resumes WHERE user_id=? ORDER BY uploaded_at DESC LIMIT 1", (uid,)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "No resume uploaded")
    return download_resume(row["id"], uid)

@app.delete("/api/resume", status_code=204)
def delete_resume_legacy(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT id FROM user_resumes WHERE user_id=? ORDER BY uploaded_at DESC LIMIT 1", (uid,)
    ).fetchone()
    if row:
        delete_resume(row["id"], uid)
    conn.close()

_lc_number_index: dict[int, str] = {}
_lc_number_index_loaded = False


async def _load_lc_number_index(client: httpx.AsyncClient) -> None:
    """Cache LeetCode frontend problem id → title slug."""
    global _lc_number_index, _lc_number_index_loaded
    if _lc_number_index_loaded:
        return
    try:
        resp = await client.get(
            "https://leetcode.com/api/problems/all/",
            headers={"User-Agent": "Mozilla/5.0", "Referer": "https://leetcode.com"},
            timeout=15.0,
        )
        if resp.status_code == 200:
            for pair in resp.json().get("stat_status_pairs", []):
                stat = pair.get("stat") or {}
                num = stat.get("frontend_question_id")
                slug = stat.get("question__title_slug")
                if num and slug:
                    _lc_number_index[int(num)] = slug
            _lc_number_index_loaded = True
    except Exception as e:
        print("LeetCode number index load error:", e)


async def _slug_from_problem_number(client: httpx.AsyncClient, number: int) -> Optional[str]:
    await _load_lc_number_index(client)
    return _lc_number_index.get(number)


@app.get("/api/leetcode/fetch-meta")
async def fetch_lc_meta(url: str, uid: int = Depends(verify_token)):
    """Fetch LeetCode problem metadata (title, difficulty, tags, description) from the public GraphQL API."""
    raw = url.strip()
    m = re.search(r'leetcode\.com/problems/([^/?#]+)', raw)
    slug = None
    if m:
        slug = m.group(1).strip("/")
    elif re.fullmatch(r'#?\d+', raw):
        async with httpx.AsyncClient() as client:
            slug = await _slug_from_problem_number(client, int(raw.lstrip('#')))
        if not slug:
            raise HTTPException(status_code=404, detail=f"LeetCode problem #{raw.lstrip('#')} not found")
    else:
        # Search by keyword using LeetCode search API
        search_query = """
        query problemsetQuestionList($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
          problemsetQuestionList: questionList(
            categorySlug: $categorySlug
            limit: $limit
            skip: $skip
            filters: $filters
          ) {
            questions: data {
              titleSlug
            }
          }
        }
        """
        async with httpx.AsyncClient() as client:
            try:
                resp = await client.post(
                    "https://leetcode.com/graphql",
                    json={
                        "query": search_query,
                        "variables": {
                            "categorySlug": "",
                            "skip": 0,
                            "limit": 1,
                            "filters": {"searchKeywords": url.strip()}
                        }
                    },
                    headers={
                        "Content-Type": "application/json",
                        "Referer": "https://leetcode.com",
                        "User-Agent": "Mozilla/5.0",
                    },
                    timeout=10.0,
                )
                if resp.status_code == 200:
                    q_data = resp.json().get("data", {}).get("problemsetQuestionList", {}).get("questions", [])
                    if q_data:
                        slug = q_data[0]["titleSlug"]
            except Exception as e:
                print("Search error:", e)

        if not slug:
            # Fallback to creating a slug from the text directly
            slug = url.lower().replace(" ", "-")
            slug = re.sub(r'[^a-z0-9\-]', '', slug)
            slug = re.sub(r'-+', '-', slug).strip("-")

    graphql_query = """
    query getQuestion($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        title
        difficulty
        content
        questionFrontendId
        topicTags { name }
      }
    }
    """

    async with httpx.AsyncClient() as client:
        try:
            resp = await client.post(
                "https://leetcode.com/graphql",
                json={"query": graphql_query, "variables": {"titleSlug": slug}},
                headers={
                    "Content-Type": "application/json",
                    "Referer": "https://leetcode.com",
                    "User-Agent": "Mozilla/5.0",
                },
                timeout=10.0,
            )
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Network error: {e}")

    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="LeetCode API error")

    data = resp.json().get("data", {}).get("question")
    if not data:
        raise HTTPException(status_code=404, detail="Problem not found — check the URL or search query")

    problem_number = data.get("questionFrontendId")
    if problem_number is not None:
        try:
            problem_number = int(problem_number)
        except (TypeError, ValueError):
            problem_number = None

    return {
        "title": data["title"],
        "difficulty": data["difficulty"],
        "tags": [t["name"] for t in data.get("topicTags", [])],
        "description": data.get("content") or "",
        "url": f"https://leetcode.com/problems/{slug}",
        "problem_number": problem_number,
    }

# ─── BOOKMARKS ────────────────────────────────────────────────────────────────

class BookmarkCreate(BaseModel):
    title: str
    url: str
    category: str = "General"
    icon: str = ""

@app.get("/api/bookmarks")
def get_bookmarks(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM bookmarks WHERE user_id=? ORDER BY category, title", (uid,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/bookmarks")
def create_bookmark(bm: BookmarkCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO bookmarks (user_id,title,url,category,icon) VALUES (?,?,?,?,?)",
        (uid, bm.title, bm.url, bm.category, bm.icon)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM bookmarks WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    d = dict(row)
    rag.index_item_async(uid, "bookmark", d["id"], d["title"], f"{d['url']} {d['category']}")
    return d

@app.delete("/api/bookmarks/{bm_id}")
def delete_bookmark(bm_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM bookmarks WHERE id=? AND user_id=?", (bm_id, uid))
    conn.commit()
    conn.close()
    rag.delete_item(uid, "bookmark", bm_id)
    return {"message": "Deleted"}

def _is_safe_bookmark_url(url: str) -> bool:
    from urllib.parse import urlparse
    import ipaddress
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return False
    host = (parsed.hostname or "").lower()
    if not host or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        return False
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return False
    except ValueError:
        pass
    return True

def _bookmark_download_filename(title: str, content_type: str) -> str:
    ext_map = {
        "text/html": ".html",
        "application/pdf": ".pdf",
        "text/plain": ".txt",
        "application/json": ".json",
        "text/css": ".css",
        "application/javascript": ".js",
        "text/javascript": ".js",
    }
    ext = ext_map.get(content_type.split(";")[0].strip().lower(), ".html")
    safe = re.sub(r"[^\w\s\-]", "", title or "bookmark").strip() or "bookmark"
    return f"{safe[:80]}{ext}"

async def _fetch_external_html(url: str) -> str:
    async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
        resp = await client.get(
            url,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                ),
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
        )
        resp.raise_for_status()
    content_type = resp.headers.get("content-type", "text/html").split(";")[0].strip().lower()
    if "html" not in content_type and content_type not in ("text/plain", "application/xhtml+xml"):
        raise HTTPException(400, f"Unsupported content type: {content_type}")
    return resp.text

@app.get("/api/bookmarks/{bm_id}/download")
async def download_bookmark_page(bm_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM bookmarks WHERE id=? AND user_id=?", (bm_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Bookmark not found")

    url = row["url"]
    if not url.startswith("http"):
        url = "https://" + url
    if not _is_safe_bookmark_url(url):
        raise HTTPException(400, "URL not allowed for download")

    try:
        html = await _fetch_external_html(url)
    except httpx.HTTPError as exc:
        raise HTTPException(502, f"Could not fetch page: {exc}") from exc

    content_type = "text/html"
    resp_content = html.encode("utf-8")
    filename = _bookmark_download_filename(row["title"], content_type)
    return StreamingResponse(
        iter([resp_content]),
        media_type=content_type or "application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

# ─── GMAIL CONFIG ─────────────────────────────────────────────────────────────

class GmailConfig(BaseModel):
    filter_keywords: List[str]

@app.get("/api/gmail/config")
def get_gmail_config(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM gmail_config WHERE user_id=?", (uid,)).fetchone()
    conn.close()
    if not row:
        return {"filter_keywords": ["interview","offer","recruitment","hiring","position","opportunity","assessment","coding","technical","round"], "last_sync": ""}
    d = dict(row)
    d["filter_keywords"] = json.loads(d["filter_keywords"])
    return d

@app.post("/api/gmail/config")
def save_gmail_config(cfg: GmailConfig, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("""
        INSERT INTO gmail_config (user_id, filter_keywords) VALUES (?,?)
        ON CONFLICT(user_id) DO UPDATE SET filter_keywords=excluded.filter_keywords
    """, (uid, json.dumps(cfg.filter_keywords)))
    conn.commit()
    conn.close()
    return {"message": "Saved"}

@app.get("/api/gmail/emails")
def get_emails(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM email_cache WHERE user_id=? ORDER BY date DESC LIMIT 100",
        (uid,)
    ).fetchall()
    conn.close()
    result = []
    for r in rows:
        d = dict(r)
        try:
            d["label_ids"] = json.loads(d.get("label_ids") or "[]")
        except Exception:
            d["label_ids"] = []
        result.append(d)
    return result

@app.post("/api/gmail/emails/sync")
def sync_emails(emails: List[dict], uid: int = Depends(verify_token)):
    """Frontend calls this after fetching from Gmail API with its own token"""
    conn = get_db()
    for e in emails:
        conn.execute("""
            INSERT OR REPLACE INTO email_cache
              (id, user_id, subject, sender, date, snippet, is_interview,
               thread_id, label_ids, is_unread, sentiment)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)
        """, (
            e["id"], uid,
            e.get("subject",""), e.get("sender",""), e.get("date",""),
            e.get("snippet",""), e.get("is_interview", 0),
            e.get("thread_id",""),
            json.dumps(e.get("label_ids",[])),
            e.get("is_unread", 0),
            e.get("sentiment",""),
        ))
    conn.execute("UPDATE gmail_config SET last_sync=? WHERE user_id=?", (datetime.now().isoformat(), uid))
    conn.commit()
    conn.close()
    return {"synced": len(emails)}

# ─── STATS ────────────────────────────────────────────────────────────────────

@app.get("/api/stats")
def get_stats(uid: int = Depends(verify_token)):
    conn = get_db()
    todos = conn.execute("SELECT status, COUNT(*) as cnt FROM todos WHERE user_id=? GROUP BY status", (uid,)).fetchall()
    lc = conn.execute("SELECT status, COUNT(*) as cnt FROM leetcode WHERE user_id=? GROUP BY status", (uid,)).fetchall()
    notes_count = conn.execute("SELECT COUNT(*) as cnt FROM notes WHERE user_id=?", (uid,)).fetchone()
    bookmarks_count = conn.execute("SELECT COUNT(*) as cnt FROM bookmarks WHERE user_id=?", (uid,)).fetchone()
    emails_count = conn.execute("SELECT COUNT(*) as cnt FROM email_cache WHERE user_id=? AND is_interview=1", (uid,)).fetchone()
    conn.close()
    return {
        "todos": {r["status"]: r["cnt"] for r in todos},
        "leetcode": {r["status"]: r["cnt"] for r in lc},
        "notes": notes_count["cnt"],
        "bookmarks": bookmarks_count["cnt"],
        "interview_emails": emails_count["cnt"],
    }

# ─── CODE EDITOR ──────────────────────────────────────────────────────────────

class CodeFileCreate(BaseModel):
    name: str
    language: str = "python"
    content: str = ""
    category: str = "General"

class CodeFileUpdate(BaseModel):
    name: Optional[str] = None
    language: Optional[str] = None
    content: Optional[str] = None
    category: Optional[str] = None

def _enrich_files_with_leetcode(files_list: list, uid: int, conn):
    # Fetch all leetcode problems for the user
    probs = conn.execute(
        "SELECT id, title, difficulty, status, tags FROM leetcode WHERE user_id=?",
        (uid,)
    ).fetchall()
    
    lc_map = {}
    for p in probs:
        lc_map[p["title"].strip().lower()] = {
            "leetcode_id": p["id"],
            "difficulty": p["difficulty"],
            "status": p["status"],
            "tags": json.loads(p["tags"] or "[]")
        }
        
    for f in files_list:
        name_no_ext = f["name"]
        if "." in name_no_ext:
            name_no_ext = name_no_ext.rsplit(".", 1)[0]
        norm_name = name_no_ext.strip().lower()
        
        if norm_name in lc_map:
            f["leetcode"] = lc_map[norm_name]
        elif f["category"] and f["category"].lower() == "leetcode":
            f["leetcode"] = {
                "difficulty": "Medium",
                "status": "todo",
                "tags": []
            }
        else:
            f["leetcode"] = None
    return files_list

@app.get("/api/code/files")
def list_code_files(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC",
        (uid,)
    ).fetchall()
    files_list = [dict(r) for r in rows]
    _enrich_files_with_leetcode(files_list, uid, conn)
    conn.close()
    return files_list

@app.post("/api/code/files", status_code=201)
def create_code_file(body: CodeFileCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO code_files (user_id, name, language, content, category) VALUES (?,?,?,?,?)",
        (uid, body.name, body.language, body.content, body.category)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM code_files WHERE id=?", (cur.lastrowid,)).fetchone()
    f_dict = dict(row)
    _enrich_files_with_leetcode([f_dict], uid, conn)
    conn.close()
    return f_dict

@app.get("/api/code/files/{file_id}")
def get_code_file(file_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM code_files WHERE id=? AND user_id=?", (file_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "File not found")
    f_dict = dict(row)
    _enrich_files_with_leetcode([f_dict], uid, conn)
    conn.close()
    return f_dict

@app.put("/api/code/files/{file_id}")
def update_code_file(file_id: int, body: CodeFileUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM code_files WHERE id=? AND user_id=?", (file_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "File not found")
    name     = body.name     if body.name     is not None else row["name"]
    language = body.language if body.language is not None else row["language"]
    content  = body.content  if body.content  is not None else row["content"]
    category = body.category if body.category is not None else (row["category"] if "category" in row.keys() else "General")
    conn.execute(
        "UPDATE code_files SET name=?, language=?, content=?, category=?, updated_at=datetime('now') WHERE id=? AND user_id=?",
        (name, language, content, category, file_id, uid)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM code_files WHERE id=?", (file_id,)).fetchone()
    f_dict = dict(row)
    _enrich_files_with_leetcode([f_dict], uid, conn)
    conn.close()
    return f_dict

@app.delete("/api/code/files/{file_id}", status_code=204)
def delete_code_file(file_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM code_files WHERE id=? AND user_id=?", (file_id, uid))
    conn.commit()
    conn.close()

class CodeSyncLeetcodeRequest(BaseModel):
    provider: Optional[str] = None
    model: Optional[str] = None

@app.post("/api/code/sync-leetcode")
async def sync_leetcode_files(body: CodeSyncLeetcodeRequest, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        # 1. Fetch all leetcode problems for the user
        probs = conn.execute(
            "SELECT id, title, url, difficulty, status, tags, notes, description FROM leetcode WHERE user_id=?",
            (uid,)
        ).fetchall()
        
        # 2. Fetch existing code files to avoid duplicates
        existing = conn.execute(
            "SELECT name FROM code_files WHERE user_id=?",
            (uid,)
        ).fetchall()
        existing_names = {f["name"].lower() for f in existing}
        
        # 3. For each problem, sync it to code_files if not exists
        for p in probs:
            title = p["title"].strip()
            url = p["url"] or ""
            notes = p["notes"] or ""
            
            # Detect language and extract code from notes if present
            # We look for a code block like ```cpp or ```python or ```
            language = "cpp"
            ext = ".cpp"
            content = ""
            
            code_match = re.search(r"```(cpp|c\+\+|python|py|java|javascript|js|typescript|ts|go|rust|rs|sql|bash|sh|html|css|json|markdown|md)?\n([\s\S]*?)```", notes)
            if code_match:
                lang_tag = code_match.group(1)
                code_text = code_match.group(2)
                if lang_tag:
                    lang_tag = lang_tag.lower()
                    if lang_tag in ["py", "python"]:
                        language = "python"
                        ext = ".py"
                    elif lang_tag in ["cpp", "c++"]:
                        language = "cpp"
                        ext = ".cpp"
                    elif lang_tag in ["java"]:
                        language = "java"
                        ext = ".java"
                    elif lang_tag in ["js", "javascript"]:
                        language = "javascript"
                        ext = ".js"
                    elif lang_tag in ["ts", "typescript"]:
                        language = "typescript"
                        ext = ".ts"
                    elif lang_tag in ["go"]:
                        language = "go"
                        ext = ".go"
                    elif lang_tag in ["rs", "rust"]:
                        language = "rust"
                        ext = ".rs"
                    elif lang_tag in ["sql"]:
                        language = "sql"
                        ext = ".sql"
                    elif lang_tag in ["sh", "bash"]:
                        language = "bash"
                        ext = ".sh"
                content = code_text.strip()
            
            if not content:
                # generate standard boilerplate template based on detected language
                if language == "cpp":
                    content = f"// Solution for {title}\n// Link: {url}\n\n#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {{\npublic:\n    \n}};\n"
                elif language == "python":
                    content = f"# Solution for {title}\n# Link: {url}\n\nclass Solution:\n    def solve(self):\n        pass\n"
                else:
                    content = f"// Solution for {title}\n// Link: {url}\n"
                    
            filename = f"{title}{ext}"
            
            if filename.lower() not in existing_names:
                conn.execute(
                    "INSERT INTO code_files (user_id, name, language, content, category) VALUES (?,?,?,?,?)",
                    (uid, filename, language, content, "LeetCode")
                )
                existing_names.add(filename.lower())
                
        conn.commit()
        
        # 4. Return the full list of files enriched with LeetCode metadata
        rows = conn.execute(
            "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC",
            (uid,)
        ).fetchall()
        files_list = [dict(r) for r in rows]
        _enrich_files_with_leetcode(files_list, uid, conn)
        return files_list
    finally:
        conn.close()

class CodeOrganizeRequest(BaseModel):
    provider: Optional[str] = None
    model: Optional[str] = None

@app.post("/api/code/auto-organize")
async def auto_organize_code_files(body: CodeOrganizeRequest, uid: int = Depends(verify_token)):
    """Use AI to assign meaningful categories to all code files."""
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(body.provider, body.model)
    if not api_key:
        raise HTTPException(503, f"AI not configured — set {env_name}")

    conn = get_db()
    try:
        files = conn.execute(
            "SELECT id, name, language, content FROM code_files WHERE user_id=?", (uid,)
        ).fetchall()
    finally:
        conn.close()

    if not files:
        conn2 = get_db()
        rows = [dict(r) for r in conn2.execute(
            "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC", (uid,)
        ).fetchall()]
        _enrich_files_with_leetcode(rows, uid, conn2)
        conn2.close()
        return rows


    entries = []
    for f in files:
        snippet = (f["content"] or "")[:400]
        entries.append({"id": f["id"], "name": f["name"], "language": f["language"] or "unknown", "snippet": snippet})

    system_prompt = (
        "You are a code library organizer. Given a list of code files, assign each one a short category name "
        "(1-3 words, Title Case) that groups similar files together — e.g. 'Algorithms', 'Data Structures', "
        "'Web Scraping', 'Machine Learning', 'Utilities', 'Interview Prep', 'Projects', 'Practice', etc. "
        "Respond ONLY with a raw JSON array. Each element: {\"id\": <int>, \"category\": \"<string>\"}. "
        "No markdown, no explanation."
    )

    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(entries, ensure_ascii=False)},
        ],
        "max_tokens": 1000,
        "temperature": 0.2,
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=45.0,
        )

    if resp.status_code != 200:
        raise HTTPException(502, f"AI API error: {resp.text[:200]}")

    raw = resp.json()["choices"][0]["message"]["content"].strip()
    if raw.startswith("```"):
        raw = "\n".join(raw.split("\n")[1:]).rsplit("```", 1)[0]

    try:
        results = json.loads(raw)
        if not isinstance(results, list):
            raise ValueError("expected list")
    except Exception:
        raise HTTPException(502, f"AI returned invalid JSON: {raw[:200]}")

    conn = get_db()
    try:
        for item in results:
            fid = item.get("id")
            cat = item.get("category", "General")
            if fid:
                conn.execute(
                    "UPDATE code_files SET category=? WHERE id=? AND user_id=?",
                    (cat, fid, uid)
                )
        conn.commit()
        rows = [dict(r) for r in conn.execute(
            "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC", (uid,)
        ).fetchall()]
        _enrich_files_with_leetcode(rows, uid, conn)
    finally:
        conn.close()

    return rows

class RunRequest(BaseModel):
    language: str
    content: str

@app.post("/api/code/run")
def run_code(body: RunRequest, uid: int = Depends(verify_token)):
    import subprocess, tempfile, os as _os
    lang = body.language
    code = body.content

    def _run(cmd, timeout=10):
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
            return {"stdout": r.stdout, "stderr": r.stderr, "returncode": r.returncode}
        except subprocess.TimeoutExpired:
            return {"stdout": "", "stderr": "⏱ Timeout: execution exceeded limit", "returncode": 124}
        except FileNotFoundError as e:
            return {"stdout": "", "stderr": f"Runtime not found: {e}", "returncode": 127}

    import sys as _sys, shutil as _shutil
    is_win = platform.system() == "Windows"

    def _find(cmd):
        """Return full path of cmd, or None if not found."""
        return _shutil.which(cmd)

    if lang == "python":
        py = _sys.executable  # exact interpreter running this backend
        with tempfile.NamedTemporaryFile(suffix=".py", mode="w", delete=False, encoding="utf-8") as f:
            f.write(code); fname = f.name
        try:    return _run([py, fname])
        finally: _os.unlink(fname)

    elif lang == "javascript":
        node = _find("node") or _find("node.exe")
        if not node:
            return {"stdout": "", "stderr": "Runtime not found: node is not installed or not in PATH", "returncode": 127}
        with tempfile.NamedTemporaryFile(suffix=".js", mode="w", delete=False, encoding="utf-8") as f:
            f.write(code); fname = f.name
        try:    return _run([node, fname])
        finally: _os.unlink(fname)

    elif lang in ("cpp", "c"):
        ext = ".cpp" if lang == "cpp" else ".c"
        compiler_name = "g++" if lang == "cpp" else "gcc"
        compiler = _find(compiler_name) or _find(compiler_name + ".exe")
        if not compiler:
            return {"stdout": "", "stderr": f"Runtime not found: {compiler_name} is not installed or not in PATH", "returncode": 127}
        with tempfile.NamedTemporaryFile(suffix=ext, mode="w", delete=False, encoding="utf-8") as f:
            f.write(code); src = f.name
        out = src + (".exe" if is_win else ".out")
        try:
            comp = _run([compiler, src, "-o", out, "-std=c++17"], timeout=20)
            if comp["returncode"] != 0:
                return comp
            return _run([out])
        finally:
            _os.unlink(src)
            if _os.path.exists(out): _os.unlink(out)

    elif lang == "java":
        javac = _find("javac") or _find("javac.exe")
        java  = _find("java")  or _find("java.exe")
        if not javac or not java:
            return {"stdout": "", "stderr": "Runtime not found: Java (javac/java) is not installed or not in PATH", "returncode": 127}
        with tempfile.TemporaryDirectory() as tmpdir:
            import re
            m = re.search(r'public\s+class\s+(\w+)', code)
            classname = m.group(1) if m else "Main"
            src = _os.path.join(tmpdir, f"{classname}.java")
            with open(src, "w", encoding="utf-8") as f: f.write(code)
            comp = _run([javac, src], timeout=20)
            if comp["returncode"] != 0:
                return comp
            return _run([java, "-cp", tmpdir, classname])

    elif lang == "bash":
        bash = _find("bash") or _find("bash.exe")
        if not bash:
            return {"stdout": "", "stderr": "Runtime not found: bash is not installed or not in PATH", "returncode": 127}
        with tempfile.NamedTemporaryFile(suffix=".sh", mode="w", delete=False, encoding="utf-8") as f:
            f.write(code); fname = f.name
        try:    return _run([bash, fname])
        finally: _os.unlink(fname)

    else:
        return {"stdout": "", "stderr": f"▸ Run not supported for {lang}", "returncode": 1}

# ─── AI CHAT ──────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    messages: List[dict]
    system: str = ""
    provider: Optional[str] = None
    model: Optional[str] = None
    max_tokens: Optional[int] = None


@app.get("/api/ai/active-provider")
def get_active_provider(uid: int = Depends(verify_token)):
    cfg = _PROVIDERS.get(_PROVIDER, _PROVIDERS["gemini"])
    return {
        "provider": _PROVIDER,
        "model":    cfg["model"],
        "platform": platform.system(),
        "pinned":   bool(os.getenv("AI_PROVIDER", "").strip()),
    }

@app.get("/api/ai/models")
def get_ai_models(uid: int = Depends(verify_token)):
    providers = []
    for name, cfg in _PROVIDERS.items():
        key = cfg["key"]()
        env_name = cfg["env"]
        providers.append({
            "id": name,
            "configured": True if env_name is None else bool(key),
            "requires_env": env_name,
            "default_model": cfg["model"],
            "models": AI_MODEL_CATALOG.get(name, []),
        })

    return {
        "current_provider": _PROVIDER,
        "current_model": _PROVIDERS.get(_PROVIDER, _PROVIDERS["gemini"])["model"],
        "providers": providers,
    }


@app.get("/api/ai/local-recommendation")
def get_local_model_recommendation(uid: int = Depends(verify_token)):
    total_ram_gb = _detect_total_ram_gb()
    gpus = _detect_gpus()
    rec = _recommend_local_tool_model(total_ram_gb, gpus)
    return {
        "system": {
            "os": platform.system(),
            "ram_gb": total_ram_gb,
            "gpus": gpus,
        },
        "recommended": rec,
        "supports_tools": True,
        "notes": [
            "For local inference, Ollama must be installed and running.",
            "Pull the model before use: ollama pull <model-name>",
            "If your local model is too slow, use a smaller model or cloud provider.",
        ],
        "quickstart": {
            "install": "https://ollama.com/download",
            "pull_command": f"ollama pull {rec['model']}",
            "test_command": f"ollama run {rec['model']}",
        },
    }

def _rag_retrieve(req: "ChatRequest", uid: int):
    """Top-5 chunks for the latest user message. Returns (sources, context_block)."""
    try:
        last_user = next((m["content"] for m in reversed(req.messages)
                          if m.get("role") == "user" and isinstance(m.get("content"), str)), "")
        results = rag.search(uid, last_user, k=5)
        return results, rag.build_context_block(results)
    except Exception:
        return [], ""


@app.post("/api/ai/chat")
async def ai_chat(req: ChatRequest, uid: int = Depends(verify_token)):
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(req.provider, req.model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    sources, rag_block = _rag_retrieve(req, uid)
    messages = []
    if req.system or rag_block:
        messages.append({"role": "system", "content": (req.system + rag_block).strip()})
    messages.extend(req.messages)

    payload = {
        "model": ai_model,
        "messages": messages,
        "max_tokens": req.max_tokens if req.max_tokens else 1024,
        "temperature": 0.7,
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=60.0
        )

    if resp.status_code != 200:
        detail = resp.json().get("error", {}).get("message", "AI API error")
        raise HTTPException(status_code=502, detail=detail)

    data = resp.json()
    content = data["choices"][0]["message"]["content"]
    return {"content": content, "sources": sources}


@app.post("/api/ai/chat/stream")
async def ai_chat_stream(req: ChatRequest, uid: int = Depends(verify_token)):
    """SSE endpoint — streams tokens from the configured AI provider."""
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(req.provider, req.model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    sources, rag_block = _rag_retrieve(req, uid)
    messages = []
    if req.system or rag_block:
        messages.append({"role": "system", "content": (req.system + rag_block).strip()})
    messages.extend(req.messages)

    payload = {
        "model": ai_model,
        "messages": messages,
        "max_tokens": 1024,
        "temperature": 0.7,
        "stream": True,
    }

    async def event_generator():
        if sources:
            yield f"data: {json.dumps({'sources': sources})}\n\n"
        async with httpx.AsyncClient() as client:
            try:
                async with client.stream(
                    "POST",
                    ai_url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload,
                    timeout=60.0,
                ) as response:
                    async for line in response.aiter_lines():
                        if not line.startswith("data: "):
                            continue
                        chunk = line[6:]
                        if chunk.strip() == "[DONE]":
                            yield "data: [DONE]\n\n"
                            return
                        try:
                            data = json.loads(chunk)
                            delta = data["choices"][0]["delta"].get("content", "")
                            if delta:
                                yield f"data: {json.dumps({'delta': delta})}\n\n"
                        except Exception:
                            continue
            except Exception as e:
                yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ─── AI AGENT (tool-calling loop) ─────────────────────────────────────────────

AGENT_TOOLS = [
    # ── READ ──────────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_todos","description":"Fetch all tasks/todos for the user. Always call this before answering questions about tasks.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"get_notes","description":"Fetch all notes (titles + metadata). Use get_note_content to read a specific note's body.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"get_note_content","description":"Read the full content/body of a specific note by its ID.","parameters":{"type":"object","properties":{"note_id":{"type":"integer","description":"The note ID"}},"required":["note_id"]}}},
    {"type":"function","function":{"name":"get_leetcode","description":"Fetch all LeetCode problems being tracked.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"get_bookmarks","description":"Fetch all bookmarks.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"get_stats","description":"Get dashboard statistics (task counts, LC counts, notes count, etc.).","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"get_emails","description":"Fetch the user's cached interview/recruitment emails from Gmail. Use this when asked about interviews, offers, recruiters, schedules, or any email-related question. Returns subject, sender, date, snippet, Gmail link, and sentiment for each email.","parameters":{"type":"object","properties":{"filter":{"type":"string","description":"Optional keyword to filter emails by subject or sender (case-insensitive)"}},"required":[]}}},
    # ── TODOS ─────────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"create_todo","description":"Create a new task/todo.","parameters":{"type":"object","properties":{"title":{"type":"string"},"description":{"type":"string"},"priority":{"type":"string","enum":["low","medium","high"]},"status":{"type":"string","enum":["todo","in_progress","done"]},"due_date":{"type":"string","description":"YYYY-MM-DD"}},"required":["title"]}}},
    {"type":"function","function":{"name":"update_todo","description":"Update a task's status, priority, title, or due date. Call get_todos first to find the ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"title":{"type":"string"},"status":{"type":"string","enum":["todo","in_progress","done"]},"priority":{"type":"string","enum":["low","medium","high"]},"due_date":{"type":"string"},"description":{"type":"string"}},"required":["id"]}}},
    {"type":"function","function":{"name":"delete_todo","description":"Delete a task permanently.","parameters":{"type":"object","properties":{"id":{"type":"integer"}},"required":["id"]}}},
    # ── NOTES ─────────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"create_note","description":"Create a new note. Content supports full markdown.","parameters":{"type":"object","properties":{"title":{"type":"string"},"content":{"type":"string","description":"Full note body in markdown"},"folder":{"type":"string"},"tags":{"type":"array","items":{"type":"string"}}},"required":["title"]}}},
    {"type":"function","function":{"name":"update_note","description":"Update an existing note's title, content, folder, or tags. Call get_notes first to find the ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"title":{"type":"string"},"content":{"type":"string"},"folder":{"type":"string"},"tags":{"type":"array","items":{"type":"string"}}},"required":["id"]}}},
    {"type":"function","function":{"name":"delete_note","description":"Delete a note permanently.","parameters":{"type":"object","properties":{"id":{"type":"integer"}},"required":["id"]}}},
    # ── LEETCODE ──────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"create_leetcode","description":"Add a new LeetCode problem to track.","parameters":{"type":"object","properties":{"title":{"type":"string"},"url":{"type":"string"},"difficulty":{"type":"string","enum":["Easy","Medium","Hard"]},"status":{"type":"string","enum":["todo","in_progress","done"]},"tags":{"type":"array","items":{"type":"string"}},"notes":{"type":"string"}},"required":["title"]}}},
    {"type":"function","function":{"name":"update_leetcode","description":"Update a LeetCode problem's status, notes, or difficulty. Call get_leetcode first for the ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"status":{"type":"string","enum":["todo","in_progress","done"]},"notes":{"type":"string"},"difficulty":{"type":"string","enum":["Easy","Medium","Hard"]},"tags":{"type":"array","items":{"type":"string"}}},"required":["id"]}}},
    {"type":"function","function":{"name":"delete_leetcode","description":"Delete a tracked LeetCode problem.","parameters":{"type":"object","properties":{"id":{"type":"integer"}},"required":["id"]}}},
    # ── BOOKMARKS ─────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"create_bookmark","description":"Save a new bookmark.","parameters":{"type":"object","properties":{"title":{"type":"string"},"url":{"type":"string"},"category":{"type":"string"}},"required":["title","url"]}}},
    {"type":"function","function":{"name":"delete_bookmark","description":"Delete a bookmark.","parameters":{"type":"object","properties":{"id":{"type":"integer"}},"required":["id"]}}},
    # ── HABITS ────────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_habits","description":"Get all habits and their completion logs for the past 30 days, including today's status and streak counts.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"log_habit_today","description":"Toggle a habit as done/undone for a date (defaults to today). Call get_habits first to find the habit ID.","parameters":{"type":"object","properties":{"habit_id":{"type":"integer"},"date":{"type":"string","description":"YYYY-MM-DD, defaults to today"}},"required":["habit_id"]}}},
    {"type":"function","function":{"name":"create_habit","description":"Create a new daily habit to track.","parameters":{"type":"object","properties":{"name":{"type":"string"},"emoji":{"type":"string","description":"An emoji representing the habit"},"color":{"type":"string","description":"Hex color"}},"required":["name"]}}},
    # ── GOALS ─────────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_goals","description":"Get all goals with current progress, target, unit, and deadline.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"update_goal_progress","description":"Update the current progress value for a goal. Call get_goals first to find the ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"current":{"type":"number","description":"New current progress value"}},"required":["id","current"]}}},
    {"type":"function","function":{"name":"create_goal","description":"Create a new goal to track.","parameters":{"type":"object","properties":{"title":{"type":"string"},"target":{"type":"number"},"current":{"type":"number"},"unit":{"type":"string","description":"e.g. problems, pages, hours"},"deadline":{"type":"string","description":"YYYY-MM-DD"},"color":{"type":"string"}},"required":["title","target"]}}},
    # ── JOURNAL ───────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_journal","description":"Get recent journal entries with mood and content.","parameters":{"type":"object","properties":{"limit":{"type":"integer","description":"Number of recent entries to return, default 7"}},"required":[]}}},
    {"type":"function","function":{"name":"write_journal","description":"Write or update today's (or any date's) journal entry. If an entry exists for that date it will be updated.","parameters":{"type":"object","properties":{"date":{"type":"string","description":"YYYY-MM-DD, defaults to today"},"mood":{"type":"string","enum":["great","good","okay","tired","rough"]},"content":{"type":"string","description":"The journal entry text"}},"required":["content"]}}},
    # ── FLASHCARDS ────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_flashcards","description":"Get all flashcards. ease<3=Learning, ease>=3=Mastered. Use tag filter to get topic-specific cards.","parameters":{"type":"object","properties":{"tag":{"type":"string","description":"Optional tag to filter by"}},"required":[]}}},
    {"type":"function","function":{"name":"create_flashcard","description":"Create a single flashcard.","parameters":{"type":"object","properties":{"front":{"type":"string","description":"Question or prompt side"},"back":{"type":"string","description":"Answer side"},"tags":{"type":"string","description":"Comma-separated tags e.g. 'BGP,networking'"}},"required":["front","back"]}}},
    {"type":"function","function":{"name":"create_flashcards_bulk","description":"Create multiple flashcards at once. ALWAYS use this when generating study cards for a topic — do not call create_flashcard in a loop.","parameters":{"type":"object","properties":{"cards":{"type":"array","items":{"type":"object","properties":{"front":{"type":"string"},"back":{"type":"string"},"tags":{"type":"string"}},"required":["front","back"]},"description":"Array of flashcard objects"}},"required":["cards"]}}},
    # ── PREP CHECKLIST ────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_prep","description":"Get the full interview prep checklist with categories, items, and done status. Shows overall completion %.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"create_prep_item","description":"Add a new topic to the interview prep checklist. Use category to group topics (e.g. 'Networking', 'System Design', 'Algorithms'). Defaults to 'General' if omitted.","parameters":{"type":"object","properties":{"text":{"type":"string","description":"The prep topic name, e.g. 'Consistent Hashing'"},"category":{"type":"string","description":"Section/category name. Defaults to General."},"done":{"type":"boolean","description":"Whether already completed. Default false."}},"required":["text"]}}},
    {"type":"function","function":{"name":"create_prep_items_bulk","description":"Add multiple topics to the interview prep checklist at once. Use when suggesting a list of study topics — do not call create_prep_item in a loop.","parameters":{"type":"object","properties":{"items":{"type":"array","items":{"type":"object","properties":{"text":{"type":"string"},"category":{"type":"string"},"done":{"type":"boolean"}},"required":["text"]},"description":"Array of prep topic objects"}},"required":["items"]}}},
    {"type":"function","function":{"name":"toggle_prep_item","description":"Mark a prep checklist item as done or not done. Call get_prep first to find the item ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"done":{"type":"boolean"}},"required":["id","done"]}}},
    # ── FULL CONTEXT ──────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_full_context","description":"Get a complete snapshot of ALL dashboard data: todos, habits, goals, LeetCode, prep checklist %, recent journal mood, flashcard counts. Use this for daily briefings, 'how am I doing', or 'what should I focus on' questions.","parameters":{"type":"object","properties":{},"required":[]}}},
]


async def execute_tool(name: str, args: dict, uid: int) -> str:
    conn = get_db()
    try:
        # ── READ ──────────────────────────────────────────────────────────────
        if name == "get_todos":
            rows = conn.execute("SELECT * FROM todos WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
            return json.dumps([dict(r) for r in rows])

        elif name == "get_notes":
            rows = conn.execute("SELECT id,title,folder,tags,updated_at FROM notes WHERE user_id=? ORDER BY updated_at DESC", (uid,)).fetchall()
            result = []
            for r in rows:
                d = dict(r); d["tags"] = json.loads(d["tags"]); result.append(d)
            return json.dumps(result)

        elif name == "get_note_content":
            row = conn.execute("SELECT * FROM notes WHERE id=? AND user_id=?", (args["note_id"], uid)).fetchone()
            if not row: return json.dumps({"error": "Note not found"})
            d = dict(row); d["tags"] = json.loads(d["tags"])
            return json.dumps(d)

        elif name == "get_leetcode":
            rows = conn.execute("SELECT * FROM leetcode WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
            result = []
            for r in rows:
                d = dict(r); d["tags"] = json.loads(d["tags"]); result.append(d)
            return json.dumps(result)

        elif name == "get_bookmarks":
            rows = conn.execute("SELECT * FROM bookmarks WHERE user_id=? ORDER BY category,title", (uid,)).fetchall()
            return json.dumps([dict(r) for r in rows])

        elif name == "get_emails":
            filter_kw = args.get("filter", "").lower()
            rows = conn.execute(
                "SELECT id, subject, sender, date, snippet, is_interview, is_unread, sentiment "
                "FROM email_cache WHERE user_id=? ORDER BY date DESC LIMIT 50",
                (uid,)
            ).fetchall()
            result = []
            for r in rows:
                d = dict(r)
                if filter_kw and filter_kw not in (d.get("subject","") + d.get("sender","")).lower():
                    continue
                d["gmail_link"] = f"https://mail.google.com/mail/u/0/#inbox/{d['id']}"
                result.append(d)
            if not result:
                return json.dumps({"message": "No emails found. Emails are only available after the user syncs Gmail on the Gmail page."})
            return json.dumps(result)

        elif name == "get_stats":
            todos = conn.execute("SELECT status,COUNT(*) as c FROM todos WHERE user_id=? GROUP BY status",(uid,)).fetchall()
            lc    = conn.execute("SELECT status,COUNT(*) as c FROM leetcode WHERE user_id=? GROUP BY status",(uid,)).fetchall()
            nc    = conn.execute("SELECT COUNT(*) as c FROM notes WHERE user_id=?",(uid,)).fetchone()
            bc    = conn.execute("SELECT COUNT(*) as c FROM bookmarks WHERE user_id=?",(uid,)).fetchone()
            return json.dumps({"todos":{r["status"]:r["c"] for r in todos},"leetcode":{r["status"]:r["c"] for r in lc},"notes":nc["c"],"bookmarks":bc["c"]})

        # ── TODOS ──────────────────────────────────────────────────────────────
        elif name == "create_todo":
            cur = conn.execute(
                "INSERT INTO todos (user_id,title,description,status,priority,due_date) VALUES (?,?,?,?,?,?)",
                (uid, args["title"], args.get("description",""), args.get("status","todo"), args.get("priority","medium"), args.get("due_date"))
            )
            conn.commit()
            row = conn.execute("SELECT * FROM todos WHERE id=?", (cur.lastrowid,)).fetchone()
            return json.dumps({"ok": True, "item": dict(row)})

        elif name == "update_todo":
            todo = conn.execute("SELECT * FROM todos WHERE id=? AND user_id=?", (args["id"], uid)).fetchone()
            if not todo: return json.dumps({"error": "Not found"})
            fields = {k:v for k,v in args.items() if k != "id" and v is not None}
            fields["updated_at"] = datetime.now().isoformat()
            conn.execute(f"UPDATE todos SET {','.join(f'{k}=?' for k in fields)} WHERE id=?", (*fields.values(), args["id"]))
            conn.commit()
            row = conn.execute("SELECT * FROM todos WHERE id=?", (args["id"],)).fetchone()
            return json.dumps({"ok": True, "item": dict(row)})

        elif name == "delete_todo":
            conn.execute("DELETE FROM todos WHERE id=? AND user_id=?", (args["id"], uid))
            conn.commit()
            return json.dumps({"ok": True, "deleted_id": args["id"]})

        # ── NOTES ──────────────────────────────────────────────────────────────
        elif name == "create_note":
            cur = conn.execute(
                "INSERT INTO notes (user_id,title,content,folder,tags) VALUES (?,?,?,?,?)",
                (uid, args["title"], args.get("content",""), args.get("folder","General"), json.dumps(args.get("tags",[])))
            )
            conn.commit()
            row = conn.execute("SELECT * FROM notes WHERE id=?", (cur.lastrowid,)).fetchone()
            d = dict(row); d["tags"] = json.loads(d["tags"])
            return json.dumps({"ok": True, "item": d})

        elif name == "update_note":
            note = conn.execute("SELECT * FROM notes WHERE id=? AND user_id=?", (args["id"], uid)).fetchone()
            if not note: return json.dumps({"error": "Not found"})
            fields = {k:v for k,v in args.items() if k != "id" and v is not None}
            if "tags" in fields: fields["tags"] = json.dumps(fields["tags"])
            fields["updated_at"] = datetime.now().isoformat()
            conn.execute(f"UPDATE notes SET {','.join(f'{k}=?' for k in fields)} WHERE id=?", (*fields.values(), args["id"]))
            conn.commit()
            row = conn.execute("SELECT * FROM notes WHERE id=?", (args["id"],)).fetchone()
            d = dict(row); d["tags"] = json.loads(d["tags"])
            return json.dumps({"ok": True, "item": d})

        elif name == "delete_note":
            conn.execute("DELETE FROM notes WHERE id=? AND user_id=?", (args["id"], uid))
            conn.commit()
            return json.dumps({"ok": True, "deleted_id": args["id"]})

        # ── LEETCODE ──────────────────────────────────────────────────────────
        elif name == "create_leetcode":
            cur = conn.execute(
                "INSERT INTO leetcode (user_id,title,url,difficulty,status,tags,notes) VALUES (?,?,?,?,?,?,?)",
                (uid, args["title"], args.get("url",""), args.get("difficulty","Medium"), args.get("status","todo"), json.dumps(args.get("tags",[])), args.get("notes",""))
            )
            conn.commit()
            row = conn.execute("SELECT * FROM leetcode WHERE id=?", (cur.lastrowid,)).fetchone()
            d = dict(row); d["tags"] = json.loads(d["tags"])
            return json.dumps({"ok": True, "item": d})

        elif name == "update_leetcode":
            lc = conn.execute("SELECT * FROM leetcode WHERE id=? AND user_id=?", (args["id"], uid)).fetchone()
            if not lc: return json.dumps({"error": "Not found"})
            fields = {k:v for k,v in args.items() if k != "id" and v is not None}
            if "tags" in fields: fields["tags"] = json.dumps(fields["tags"])
            fields["updated_at"] = datetime.now().isoformat()
            conn.execute(f"UPDATE leetcode SET {','.join(f'{k}=?' for k in fields)} WHERE id=?", (*fields.values(), args["id"]))
            conn.commit()
            row = conn.execute("SELECT * FROM leetcode WHERE id=?", (args["id"],)).fetchone()
            d = dict(row); d["tags"] = json.loads(d["tags"])
            return json.dumps({"ok": True, "item": d})

        elif name == "delete_leetcode":
            conn.execute("DELETE FROM leetcode WHERE id=? AND user_id=?", (args["id"], uid))
            conn.commit()
            return json.dumps({"ok": True, "deleted_id": args["id"]})

        # ── BOOKMARKS ─────────────────────────────────────────────────────────
        elif name == "create_bookmark":
            cur = conn.execute(
                "INSERT INTO bookmarks (user_id,title,url,category) VALUES (?,?,?,?)",
                (uid, args["title"], args["url"], args.get("category","General"))
            )
            conn.commit()
            row = conn.execute("SELECT * FROM bookmarks WHERE id=?", (cur.lastrowid,)).fetchone()
            return json.dumps({"ok": True, "item": dict(row)})

        elif name == "delete_bookmark":
            conn.execute("DELETE FROM bookmarks WHERE id=? AND user_id=?", (args["id"], uid))
            conn.commit()
            return json.dumps({"ok": True, "deleted_id": args["id"]})

        # ── HABITS ────────────────────────────────────────────────────────────
        elif name == "get_habits":
            habits = [dict(r) for r in conn.execute("SELECT * FROM habits WHERE user_id=? ORDER BY created_at", (uid,)).fetchall()]
            today = datetime.now().strftime("%Y-%m-%d")
            for h in habits:
                logs = conn.execute("SELECT date FROM habit_logs WHERE habit_id=? AND user_id=? ORDER BY date DESC", (h['id'], uid)).fetchall()
                log_dates = [r['date'] for r in logs]
                h['done_today'] = today in log_dates
                # calc streak
                streak = 0
                from datetime import date, timedelta
                check = date.today()
                while str(check) in log_dates:
                    streak += 1
                    check -= timedelta(days=1)
                h['streak'] = streak
                h['recent_logs'] = log_dates[:14]
            return json.dumps(habits)

        elif name == "log_habit_today":
            log_date = args.get("date", datetime.now().strftime("%Y-%m-%d"))
            existing = conn.execute("SELECT id FROM habit_logs WHERE habit_id=? AND date=? AND user_id=?", (args["habit_id"], log_date, uid)).fetchone()
            if existing:
                conn.execute("DELETE FROM habit_logs WHERE habit_id=? AND date=? AND user_id=?", (args["habit_id"], log_date, uid))
                conn.commit()
                return json.dumps({"ok": True, "action": "unlogged", "date": log_date})
            else:
                conn.execute("INSERT OR IGNORE INTO habit_logs (habit_id,user_id,date) VALUES (?,?,?)", (args["habit_id"], uid, log_date))
                conn.commit()
                return json.dumps({"ok": True, "action": "logged", "date": log_date})

        elif name == "create_habit":
            conn.execute("INSERT INTO habits (user_id,name,emoji,color) VALUES (?,?,?,?)",
                         (uid, args["name"], args.get("emoji","💪"), args.get("color","#8b5cf6")))
            conn.commit()
            return json.dumps({"ok": True, "name": args["name"]})

        # ── GOALS ─────────────────────────────────────────────────────────────
        elif name == "get_goals":
            rows = [dict(r) for r in conn.execute("SELECT * FROM goals WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()]
            for r in rows:
                r['pct'] = round((r['current'] / r['target'] * 100) if r['target'] else 0, 1)
            return json.dumps(rows)

        elif name == "update_goal_progress":
            conn.execute("UPDATE goals SET current=? WHERE id=? AND user_id=?", (args["current"], args["id"], uid))
            conn.commit()
            row = dict(conn.execute("SELECT * FROM goals WHERE id=?", (args["id"],)).fetchone())
            return json.dumps({"ok": True, "item": row})

        elif name == "create_goal":
            conn.execute("INSERT INTO goals (user_id,title,target,current,unit,deadline,color) VALUES (?,?,?,?,?,?,?)",
                         (uid, args["title"], args["target"], args.get("current",0), args.get("unit",""), args.get("deadline",""), args.get("color","#8b5cf6")))
            conn.commit()
            return json.dumps({"ok": True, "title": args["title"]})

        # ── JOURNAL ───────────────────────────────────────────────────────────
        elif name == "get_journal":
            limit = args.get("limit", 7)
            rows = [dict(r) for r in conn.execute("SELECT * FROM journal_entries WHERE user_id=? ORDER BY date DESC LIMIT ?", (uid, limit)).fetchall()]
            return json.dumps(rows)

        elif name == "write_journal":
            j_date = args.get("date", datetime.now().strftime("%Y-%m-%d"))
            mood = args.get("mood", "good")
            content = args["content"]
            existing = conn.execute("SELECT id FROM journal_entries WHERE user_id=? AND date=?", (uid, j_date)).fetchone()
            if existing:
                conn.execute("UPDATE journal_entries SET mood=?,content=? WHERE id=? AND user_id=?", (mood, content, existing["id"], uid))
                conn.commit()
                return json.dumps({"ok": True, "action": "updated", "date": j_date, "mood": mood})
            else:
                conn.execute("INSERT INTO journal_entries (user_id,date,mood,content) VALUES (?,?,?,?)", (uid, j_date, mood, content))
                conn.commit()
                return json.dumps({"ok": True, "action": "created", "date": j_date, "mood": mood})

        # ── FLASHCARDS ────────────────────────────────────────────────────────
        elif name == "get_flashcards":
            tag_filter = args.get("tag", "")
            rows = [dict(r) for r in conn.execute("SELECT * FROM flashcards WHERE user_id=? ORDER BY ease, created_at", (uid,)).fetchall()]
            if tag_filter:
                rows = [r for r in rows if tag_filter.lower() in r.get("tags","").lower()]
            for r in rows:
                r['status'] = "Mastered" if r['ease'] >= 3 else "Learning"
            return json.dumps(rows)

        elif name == "create_flashcard":
            conn.execute("INSERT INTO flashcards (user_id,front,back,tags) VALUES (?,?,?,?)",
                         (uid, args["front"], args["back"], args.get("tags","")))
            conn.commit()
            return json.dumps({"ok": True, "front": args["front"]})

        elif name == "create_flashcards_bulk":
            cards = args.get("cards", [])
            for c in cards:
                conn.execute("INSERT INTO flashcards (user_id,front,back,tags) VALUES (?,?,?,?)",
                             (uid, c["front"], c["back"], c.get("tags","")))
            conn.commit()
            return json.dumps({"ok": True, "created": len(cards)})

        # ── PREP CHECKLIST ────────────────────────────────────────────────────
        elif name == "get_prep":
            rows = [dict(r) for r in conn.execute("SELECT * FROM prep_checklist WHERE user_id=? ORDER BY category, id", (uid,)).fetchall()]
            for r in rows: r['done'] = bool(r['done'])
            total = len(rows); done = sum(1 for r in rows if r['done'])
            grouped = {}
            for r in rows:
                grouped.setdefault(r['category'], []).append(r)
            return json.dumps({"items": rows, "grouped": grouped, "total": total, "done": done,
                               "pct": round(done/total*100,1) if total else 0})

        elif name == "create_prep_item":
            text = (args.get("text") or "").strip()
            if not text:
                return json.dumps({"error": "text is required"})
            category = (args.get("category") or "General").strip() or "General"
            cur = conn.execute(
                "INSERT INTO prep_checklist (user_id,category,text,done) VALUES (?,?,?,?)",
                (uid, category, text, int(args.get("done", False))))
            conn.commit()
            row = conn.execute("SELECT * FROM prep_checklist WHERE id=?", (cur.lastrowid,)).fetchone()
            item = dict(row)
            item["done"] = bool(item["done"])
            return json.dumps({"ok": True, "item": item})

        elif name == "create_prep_items_bulk":
            items = args.get("items", [])
            created = []
            for it in items:
                text = (it.get("text") or "").strip()
                if not text:
                    continue
                category = (it.get("category") or "General").strip() or "General"
                cur = conn.execute(
                    "INSERT INTO prep_checklist (user_id,category,text,done) VALUES (?,?,?,?)",
                    (uid, category, text, int(it.get("done", False))))
                row = conn.execute("SELECT * FROM prep_checklist WHERE id=?", (cur.lastrowid,)).fetchone()
                d = dict(row)
                d["done"] = bool(d["done"])
                created.append(d)
            conn.commit()
            return json.dumps({"ok": True, "created": len(created), "items": created})

        elif name == "toggle_prep_item":
            conn.execute("UPDATE prep_checklist SET done=? WHERE id=? AND user_id=?", (int(args["done"]), args["id"], uid))
            conn.commit()
            return json.dumps({"ok": True, "id": args["id"], "done": args["done"]})

        # ── FULL CONTEXT ──────────────────────────────────────────────────────
        elif name == "get_full_context":
            # Todos
            todos = conn.execute("SELECT status,COUNT(*) as c FROM todos WHERE user_id=? GROUP BY status",(uid,)).fetchall()
            todo_stats = {r["status"]:r["c"] for r in todos}
            # LeetCode
            lc = conn.execute("SELECT status,difficulty,COUNT(*) as c FROM leetcode WHERE user_id=? GROUP BY status,difficulty",(uid,)).fetchall()
            lc_stats = {}
            for r in lc:
                lc_stats.setdefault(r["status"],{})[r["difficulty"]] = r["c"]
            # Habits
            habits = conn.execute("SELECT id,name,emoji FROM habits WHERE user_id=?",(uid,)).fetchall()
            today_str = datetime.now().strftime("%Y-%m-%d")
            habit_today = []
            for h in habits:
                done = conn.execute("SELECT id FROM habit_logs WHERE habit_id=? AND date=? AND user_id=?",(h["id"],today_str,uid)).fetchone()
                habit_today.append({"name":h["name"],"emoji":h["emoji"],"done_today":bool(done)})
            # Goals
            goals = [dict(r) for r in conn.execute("SELECT title,current,target,unit,deadline FROM goals WHERE user_id=?",(uid,)).fetchall()]
            for g in goals: g['pct'] = round(g['current']/g['target']*100,1) if g['target'] else 0
            # Prep
            prep_total = conn.execute("SELECT COUNT(*) as c FROM prep_checklist WHERE user_id=?",(uid,)).fetchone()["c"]
            prep_done  = conn.execute("SELECT COUNT(*) as c FROM prep_checklist WHERE user_id=? AND done=1",(uid,)).fetchone()["c"]
            # Journal (last 3)
            journal = [dict(r) for r in conn.execute("SELECT date,mood,substr(content,1,100) as preview FROM journal_entries WHERE user_id=? ORDER BY date DESC LIMIT 3",(uid,)).fetchall()]
            # Flashcards
            fc_total    = conn.execute("SELECT COUNT(*) as c FROM flashcards WHERE user_id=?",(uid,)).fetchone()["c"]
            fc_mastered = conn.execute("SELECT COUNT(*) as c FROM flashcards WHERE user_id=? AND ease>=3",(uid,)).fetchone()["c"]
            # Notes & bookmarks
            notes_c = conn.execute("SELECT COUNT(*) as c FROM notes WHERE user_id=?",(uid,)).fetchone()["c"]
            bm_c    = conn.execute("SELECT COUNT(*) as c FROM bookmarks WHERE user_id=?",(uid,)).fetchone()["c"]
            return json.dumps({
                "today": today_str,
                "todos": todo_stats,
                "leetcode": lc_stats,
                "habits_today": habit_today,
                "goals": goals,
                "prep": {"total":prep_total,"done":prep_done,"pct":round(prep_done/prep_total*100,1) if prep_total else 0},
                "journal_recent": journal,
                "flashcards": {"total":fc_total,"mastered":fc_mastered,"learning":fc_total-fc_mastered},
                "notes": notes_c,
                "bookmarks": bm_c,
            })

        else:
            return json.dumps({"error": f"Unknown tool: {name}"})

    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()


@app.post("/api/ai/agent")
async def ai_agent(req: ChatRequest, uid: int = Depends(verify_token)):
    """
    Agentic AI endpoint: Groq function-calling loop.
    Streams SSE events:
      {"type":"tool_call",  "id":"...", "name":"...", "args":{...}}
      {"type":"tool_result","id":"...", "name":"...", "summary":"..."}
      {"type":"delta",      "delta":"..."}
      data: [DONE]
    """
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(req.provider, req.model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured. Add it to backend/.env")

    today = datetime.now().strftime("%A, %d %B %Y")

    # ── Inject user patterns + recent conversation context ──────────────────
    memory_context = ""
    try:
        conn = get_db()
        pattern_row = conn.execute("SELECT * FROM ai_user_patterns WHERE user_id=?", (uid,)).fetchone()
        if pattern_row:
            topic_counts = json.loads(pattern_row["topic_counts"] or "{}")
            recent_queries = json.loads(pattern_row["recent_queries"] or "[]")
            if topic_counts:
                top = sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)[:5]
                top_str = ", ".join(f"{t} ({c}x)" for t, c in top)
                memory_context += f"\n\nUSER FOCUS AREAS (learned from history): {top_str}"
            if recent_queries:
                recent_str = "; ".join(recent_queries[:5])
                memory_context += f"\nRECENT QUESTIONS: {recent_str}"

        # Pull last 3 conversation summaries for context
        recent_convs = conn.execute(
            "SELECT title, summary, topics FROM ai_conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 3",
            (uid,)
        ).fetchall()
        if recent_convs:
            conv_ctx = []
            for rc in recent_convs:
                if rc["summary"]:
                    conv_ctx.append(f"- {rc['title']}: {rc['summary']}")
            if conv_ctx:
                memory_context += f"\n\nRECENT CONVERSATION HISTORY:\n" + "\n".join(conv_ctx)
        conn.close()
    except Exception:
        pass

    rag_sources, rag_block = _rag_retrieve(req, uid)

    system = (req.system or "") + f"\n\nToday is {today}.\n\nIMPORTANT: When the user asks anything about interviews, recruiters, offers, job schedules, companies contacting them, or email — ALWAYS call get_emails first. Include the gmail_link from the results so the user can open the email directly." + memory_context + rag_block

    messages: list = [{"role": "system", "content": system}]
    messages.extend(req.messages)

    async def event_stream():
        if rag_sources:
            yield f"data: {json.dumps({'type': 'sources', 'sources': rag_sources})}\n\n"
        MAX_TURNS = 8
        for turn in range(MAX_TURNS):
            payload = {
                "model": ai_model,
                "messages": messages,
                "tools": AGENT_TOOLS,
                "tool_choice": "auto",
                "max_tokens": 2048,
                "temperature": 0.4,
            }

            async with httpx.AsyncClient() as client:
                try:
                    resp = await client.post(
                        ai_url,
                        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                        json=payload,
                        timeout=40.0,
                    )
                except Exception as e:
                    yield f"data: {json.dumps({'type':'error','message':str(e)})}\n\n"
                    return

            if resp.status_code != 200:
                try:
                    body = resp.json()
                    # body can be a dict {"error":{...}} or a list [{error:{...}}]
                    if isinstance(body, list):
                        body = body[0] if body else {}
                    err = body.get("error", {}).get("message", "") or str(body)
                except Exception:
                    err = resp.text[:300] or "AI API error"
                if "rate limit" in err.lower() or "rate_limit" in err.lower() or "quota" in err.lower():
                    import re as _re
                    wait = _re.search(r'try again in ([^\.]+)', err)
                    wait_str = wait.group(1).strip() if wait else "a few minutes"
                    friendly = f"⏳ **Rate limit / quota reached.** Please try again in **{wait_str}**.\n\nTip: Switch to Gemini (1M tokens/day free) — get a key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) then set `AI_PROVIDER=gemini` in `.env`."
                    for i in range(0, len(friendly), 6):
                        yield f"data: {json.dumps({'type':'delta','delta':friendly[i:i+6]})}\n\n"
                    yield "data: [DONE]\n\n"
                else:
                    yield f"data: {json.dumps({'type':'error','message':err})}\n\n"
                return

            result      = resp.json()
            choice      = result["choices"][0]
            msg         = choice["message"]
            finish      = choice["finish_reason"]

            # Strip provider-specific fields (e.g. Cerebras `reasoning`) before appending
            clean_msg = {k: v for k, v in msg.items() if k in ("role", "content", "tool_calls", "tool_call_id")}
            messages.append(clean_msg)

            # ── Tool calls ────────────────────────────────────────────────────
            if finish == "tool_calls":
                for tc in msg.get("tool_calls", []):
                    name = tc["function"]["name"]
                    try:
                        args = json.loads(tc["function"]["arguments"])
                    except Exception:
                        args = {}

                    yield f"data: {json.dumps({'type':'tool_call','id':tc['id'],'name':name,'args':args})}\n\n"

                    tool_result = await execute_tool(name, args, uid)

                    # Build a short human-readable summary
                    try:
                        parsed = json.loads(tool_result)
                        if isinstance(parsed, list):
                            if name == "get_emails":
                                summary = f"{len(parsed)} email{'s' if len(parsed)!=1 else ''} found"
                            else:
                                summary = f"{len(parsed)} item{'s' if len(parsed)!=1 else ''}"
                        elif parsed.get("ok"):
                            if parsed.get("created"):
                                n = parsed["created"]
                                summary = f"{n} item{'s' if n != 1 else ''} created"
                            else:
                                item = parsed.get("item", {})
                                summary = item.get("title") or item.get("text") or item.get("url") or "done"
                        elif parsed.get("error"):
                            summary = f"⚠ {parsed['error']}"
                        elif parsed.get("message"):
                            summary = parsed["message"]
                        else:
                            summary = "done"
                    except Exception:
                        summary = tool_result[:80]

                    yield f"data: {json.dumps({'type':'tool_result','id':tc['id'],'name':name,'summary':summary})}\n\n"

                    messages.append({"role":"tool","tool_call_id":tc["id"],"content":tool_result})

                continue  # next turn

            # ── Final text response — stream it ────────────────────────────────
            content = msg.get("content") or ""
            if content:
                # Stream in small chunks for typing effect
                CHUNK = 6
                for i in range(0, len(content), CHUNK):
                    yield f"data: {json.dumps({'type':'delta','delta':content[i:i+CHUNK]})}\n\n"

            yield "data: [DONE]\n\n"
            return

        # Fallback if loop maxed out
        yield f"data: {json.dumps({'type':'delta','delta':'Done.'})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control":"no-cache","X-Accel-Buffering":"no"},
    )


# ─── AI CONVERSATIONS (persistent history) ────────────────────────────────────

class SaveConversationRequest(BaseModel):
    title: str = "New Conversation"
    messages: List[dict]
    topics: List[str] = []
    conversation_id: Optional[int] = None  # if set, update existing


def _extract_topics(messages: list) -> list:
    """Extract topic keywords from a conversation for pattern learning."""
    topic_keywords = {
        "leetcode": ["leetcode", "algorithm", "dsa", "problem", "array", "tree", "graph", "dp", "dynamic programming"],
        "interview": ["interview", "offer", "recruiter", "hiring", "assessment", "technical round"],
        "habits": ["habit", "streak", "daily", "routine", "log"],
        "goals": ["goal", "progress", "target", "milestone"],
        "journal": ["journal", "diary", "mood", "reflect", "entry"],
        "flashcards": ["flashcard", "bgp", "ospf", "networking", "review", "study"],
        "todos": ["todo", "task", "kanban", "priority", "deadline"],
        "notes": ["note", "write", "document"],
        "prep": ["prep", "checklist", "preparation", "system design", "hld"],
        "gmail": ["email", "mail", "gmail", "inbox"],
        "system_design": ["system design", "hld", "architecture", "scale", "distributed"],
    }
    text = " ".join(
        m.get("content", "") for m in messages if isinstance(m.get("content"), str)
    ).lower()
    found = []
    for topic, keywords in topic_keywords.items():
        if any(kw in text for kw in keywords):
            found.append(topic)
    return found


@app.get("/api/ai/conversations")
def list_conversations(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, title, topics, summary, created_at, updated_at FROM ai_conversations "
        "WHERE user_id=? ORDER BY updated_at DESC LIMIT 50",
        (uid,)
    ).fetchall()
    conn.close()
    result = []
    for r in rows:
        result.append({
            "id": r["id"],
            "title": r["title"],
            "topics": json.loads(r["topics"] or "[]"),
            "summary": r["summary"],
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        })
    return result


@app.get("/api/ai/conversations/{conv_id}")
def get_conversation(conv_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM ai_conversations WHERE id=? AND user_id=?", (conv_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {
        "id": row["id"],
        "title": row["title"],
        "messages": json.loads(row["messages_json"] or "[]"),
        "topics": json.loads(row["topics"] or "[]"),
        "summary": row["summary"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


@app.post("/api/ai/conversations")
def save_conversation(body: SaveConversationRequest, uid: int = Depends(verify_token)):
    conn = get_db()
    topics = body.topics or _extract_topics(body.messages)
    # Auto-generate title from first user message if default
    title = body.title
    if title == "New Conversation":
        for m in body.messages:
            if m.get("role") == "user" and m.get("content"):
                content = str(m["content"])
                title = content[:60] + ("…" if len(content) > 60 else "")
                break

    # Auto-generate summary from last assistant message
    summary = ""
    for m in reversed(body.messages):
        if m.get("role") == "assistant" and m.get("content"):
            content = str(m["content"])
            summary = content[:120] + ("…" if len(content) > 120 else "")
            break

    messages_json = json.dumps(body.messages)
    topics_json = json.dumps(topics)
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    if body.conversation_id:
        conn.execute(
            "UPDATE ai_conversations SET title=?, messages_json=?, topics=?, summary=?, updated_at=? "
            "WHERE id=? AND user_id=?",
            (title, messages_json, topics_json, summary, now, body.conversation_id, uid)
        )
        conv_id = body.conversation_id
    else:
        cur = conn.execute(
            "INSERT INTO ai_conversations (user_id, title, messages_json, topics, summary, created_at, updated_at) "
            "VALUES (?,?,?,?,?,?,?)",
            (uid, title, messages_json, topics_json, summary, now, now)
        )
        conv_id = cur.lastrowid

    # Update user patterns
    _update_user_patterns(conn, uid, body.messages, topics)
    conn.commit()
    conn.close()
    return {"id": conv_id, "title": title, "topics": topics}


@app.delete("/api/ai/conversations/{conv_id}", status_code=204)
def delete_conversation(conv_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM ai_conversations WHERE id=? AND user_id=?", (conv_id, uid))
    conn.commit()
    conn.close()


def _update_user_patterns(conn, uid: int, messages: list, topics: list):
    """Update topic counts and recent queries for the user."""
    row = conn.execute("SELECT * FROM ai_user_patterns WHERE user_id=?", (uid,)).fetchone()
    if row:
        topic_counts = json.loads(row["topic_counts"] or "{}")
        recent_queries = json.loads(row["recent_queries"] or "[]")
    else:
        topic_counts = {}
        recent_queries = []

    for topic in topics:
        topic_counts[topic] = topic_counts.get(topic, 0) + 1

    # Collect user queries (last 20)
    for m in messages:
        if m.get("role") == "user" and m.get("content"):
            content = str(m["content"])[:100]
            if content not in recent_queries:
                recent_queries.insert(0, content)
    recent_queries = recent_queries[:20]

    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        "INSERT OR REPLACE INTO ai_user_patterns (user_id, topic_counts, recent_queries, last_updated) "
        "VALUES (?,?,?,?)",
        (uid, json.dumps(topic_counts), json.dumps(recent_queries), now)
    )


@app.get("/api/ai/patterns")
def get_user_patterns(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM ai_user_patterns WHERE user_id=?", (uid,)).fetchone()
    conn.close()
    if not row:
        return {"topic_counts": {}, "recent_queries": [], "top_topics": []}
    topic_counts = json.loads(row["topic_counts"] or "{}")
    recent_queries = json.loads(row["recent_queries"] or "[]")
    top_topics = sorted(topic_counts.items(), key=lambda x: x[1], reverse=True)[:5]
    return {
        "topic_counts": topic_counts,
        "recent_queries": recent_queries,
        "top_topics": [t[0] for t in top_topics],
    }


# ─── HABITS ──────────────────────────────────────────────────────────────────

class HabitBody(BaseModel):
    name: str
    emoji: str = '💪'
    color: str = '#8b5cf6'

class HabitLogBody(BaseModel):
    date: str

@app.get("/api/habits")
def get_habits(uid: int = Depends(verify_token)):
    conn = get_db()
    habits = [dict(r) for r in conn.execute("SELECT * FROM habits WHERE user_id=? ORDER BY created_at", (uid,)).fetchall()]
    logs = {}
    for h in habits:
        rows = conn.execute("SELECT date FROM habit_logs WHERE habit_id=? AND user_id=?", (h['id'], uid)).fetchall()
        logs[h['id']] = [r['date'] for r in rows]
    conn.close()
    return {"habits": habits, "logs": logs}

@app.post("/api/habits")
def add_habit(body: HabitBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("INSERT INTO habits (user_id,name,emoji,color) VALUES (?,?,?,?)", (uid, body.name, body.emoji, body.color))
    conn.commit(); conn.close()
    return {"message": "ok"}

@app.post("/api/habits/{habit_id}/log")
def toggle_log(habit_id: int, body: HabitLogBody, uid: int = Depends(verify_token)):
    conn = get_db()
    existing = conn.execute("SELECT id FROM habit_logs WHERE habit_id=? AND date=? AND user_id=?", (habit_id, body.date, uid)).fetchone()
    if existing:
        conn.execute("DELETE FROM habit_logs WHERE habit_id=? AND date=? AND user_id=?", (habit_id, body.date, uid))
    else:
        conn.execute("INSERT OR IGNORE INTO habit_logs (habit_id,user_id,date) VALUES (?,?,?)", (habit_id, uid, body.date))
    conn.commit(); conn.close()
    return {"message": "ok"}

@app.delete("/api/habits/{habit_id}", status_code=204)
def delete_habit(habit_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM habit_logs WHERE habit_id=? AND user_id=?", (habit_id, uid))
    conn.execute("DELETE FROM habits WHERE id=? AND user_id=?", (habit_id, uid))
    conn.commit(); conn.close()

# ─── GOALS ───────────────────────────────────────────────────────────────────

class GoalBody(BaseModel):
    title: str
    target: float = 100
    current: float = 0
    unit: str = ''
    deadline: str = ''
    color: str = '#8b5cf6'


# ─── Match Scorer (Resume / JD) ───────────────────────────────────────────────

class MatchAnalyzeRequest(BaseModel):
    jd_text: str
    resume_text: str


class MatchSaveRequest(BaseModel):
    jd_snippet: str = ""
    resume_snippet: str = ""
    tfidf_score: float = 0.0
    llm_score: float = 0.0
    matched_skills: List[str] = []
    missing_skills: List[str] = []
    summary: str = ""
    verdict: str = ""
    actionable_insights: str = ""
    priority_suggestions: List[str] = []


@app.get("/api/goals")
def get_goals(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM goals WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()]
    conn.close(); return rows

@app.post("/api/goals")
def add_goal(body: GoalBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("INSERT INTO goals (user_id,title,target,current,unit,deadline,color) VALUES (?,?,?,?,?,?,?)",
                 (uid, body.title, body.target, body.current, body.unit, body.deadline, body.color))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.put("/api/goals/{goal_id}")
def update_goal(goal_id: int, body: GoalBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("UPDATE goals SET title=?,target=?,current=?,unit=?,deadline=?,color=? WHERE id=? AND user_id=?",
                 (body.title, body.target, body.current, body.unit, body.deadline, body.color, goal_id, uid))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.delete("/api/goals/{goal_id}", status_code=204)
def delete_goal(goal_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM goals WHERE id=? AND user_id=?", (goal_id, uid))
    conn.commit(); conn.close()


# ─── RESUME / JD MATCH SCORER ─────────────────────────────────────────────────

def _get_match_verdict(tfidf_score: float, llm_score: float, llm_verdict: str = "") -> str:
    """Return a clear human-readable verdict.
    Prefers LLM verdict when sensible, otherwise derives from average score.
    """
    valid = {"Strong Match", "Good Match", "Fair Match", "Weak Match"}
    if llm_verdict in valid:
        return llm_verdict

    avg = (float(tfidf_score or 0) + float(llm_score or 0)) / 2
    if avg >= 80:
        return "Strong Match"
    elif avg >= 65:
        return "Good Match"
    elif avg >= 45:
        return "Fair Match"
    else:
        return "Weak Match"


def _extract_text_from_pdf(file: UploadFile) -> str:
    """Extract text from an uploaded PDF resume using pdfplumber (same as Documents feature)."""
    try:
        import pdfplumber
        file.file.seek(0)
        with pdfplumber.open(file.file) as pdf:
            pages_text = []
            for page in pdf.pages[:10]:  # generous limit for resumes
                t = page.extract_text()
                if t:
                    pages_text.append(t)
            text = "\n".join(pages_text)
            if text.strip():
                return text[:8000]
    except Exception as e:
        # Fallback: try to read raw
        try:
            file.file.seek(0)
            raw = file.file.read()
            text = raw.decode("latin-1", errors="ignore")
            lines = [l.strip() for l in text.splitlines() if len(l.strip()) > 3 and l.strip().isprintable()]
            return "\n".join(lines[:200])[:5000]
        except Exception:
            pass
    return ""


@app.post("/api/match-scorer/analyze")
async def match_analyze(
    request: Request,
    jd_text: str = Form(None),
    resume_text: str = Form(""),
    resume_pdf: Optional[UploadFile] = File(None),
    uid: int = Depends(verify_token),
):
    """Run both TF-IDF algorithmic score + LLM (structured) analysis.
    Supports plain text (JSON or form) or uploading a resume PDF.
    """
    content_type = request.headers.get("content-type", "")

    if "application/json" in content_type:
        # Support old pure-text JSON calls
        body = await request.json()
        jd = (body.get("jd_text") or "").strip()
        resume = (body.get("resume_text") or "").strip()
    else:
        jd = (jd_text or "").strip()
        resume = (resume_text or "").strip()

        # If PDF uploaded, extract text (overrides or supplements resume_text)
        if resume_pdf is not None:
            extracted = _extract_text_from_pdf(resume_pdf)
            if extracted:
                if resume:
                    resume = resume + "\n\n" + extracted
                else:
                    resume = extracted

    # 1. Algorithmic TF-IDF + cosine (your exercise file)
    tfidf_score = 50.0
    tfidf_matched = []
    tfidf_missing = []
    try:
        tfidf_score, tfidf_matched, tfidf_missing = tfidf_compute_match_score(jd, resume)
    except Exception:
        pass

    # 2. LLM structured analysis (reuses existing provider + _ai_complete)
    llm_result = get_default_llm_result()
    try:
        prompt = build_llm_prompt(jd, resume)
        msg = await _ai_complete(
            [
                {"role": "system", "content": "You are a precise technical recruiter. You ONLY respond with valid JSON matching the requested schema. Never add explanations or markdown."},
                {"role": "user", "content": prompt},
            ],
            provider=None,
            model=None,
            max_tokens=1400,
            temperature=0.1,
        )
        content = msg.get("content", "")
        llm_result = parse_llm_response(content, jd, resume, tfidf_matched, tfidf_missing)
    except Exception as e:
        # Keep tfidf_score valid even if LLM is down
        llm_result = parse_llm_response("", jd, resume, tfidf_matched, tfidf_missing)
        llm_result["summary"] = f"LLM analysis unavailable ({str(e)[:80]}). TF-IDF score is still computed."

    verdict = _get_match_verdict(
        tfidf_score,
        llm_result.get("match_score", 0),
        llm_result.get("verdict", "")
    )

    # Merge LLM lists with TF-IDF algorithmic terms (TF-IDF is more reliable for actual keyword presence)
    llm_matched = llm_result.get("matched_skills", []) or []
    llm_missing = llm_result.get("missing_skills", []) or []

    # Prefer TF-IDF (algo) for actual term presence, supplement with LLM for synonyms/context
    final_matched = list(dict.fromkeys(tfidf_matched + llm_matched))[:10]
    final_missing = list(dict.fromkeys(tfidf_missing + llm_missing))[:10]

    # If LLM completely failed to give useful lists, fall back more heavily to TF-IDF
    if len(llm_matched) < 2:
        final_matched = tfidf_matched[:8] or llm_matched
    if len(llm_missing) < 1 and tfidf_missing:
        final_missing = tfidf_missing[:8]

    # Final cleanup of unhelpful generic terms for display
    junk = {'senior', 'software', 'engineer', 'developer'}
    final_matched = [m for m in final_matched if m not in junk]
    final_missing = [m for m in final_missing if m not in junk]

    # Force good insights if LLM gave garbage
    ins = llm_result.get("actionable_insights", "") or ""
    sugg = llm_result.get("priority_suggestions", []) or []
    if len(ins) < 40 or len(sugg) < 2:
        temp = parse_llm_response("", jd, resume, final_matched, final_missing)
        ins = temp["actionable_insights"]
        sugg = temp["priority_suggestions"]

    return {
        "tfidf_score": tfidf_score,
        "llm_score": llm_result.get("match_score", 50),
        "matched_skills": final_matched,
        "missing_skills": final_missing,
        "summary": llm_result.get("summary", ""),
        "verdict": verdict,
        "actionable_insights": ins,
        "priority_suggestions": sugg,
        "resume_source": "pdf" if (resume_pdf is not None) else "text",
    }


@app.post("/api/match-scorer/save")
def match_save(req: MatchSaveRequest, uid: int = Depends(verify_token)):
    """Persist a past analysis (stores snippets to keep history light)."""
    conn = get_db()
    try:
        conn.execute(
            """INSERT INTO match_history
               (user_id, jd_text, resume_text, tfidf_score, llm_score, matched_skills, missing_skills, summary, verdict, actionable_insights, priority_suggestions)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (
                uid,
                req.jd_snippet or "",
                req.resume_snippet or "",
                float(req.tfidf_score or 0),
                float(req.llm_score or 0),
                json.dumps(req.matched_skills or []),
                json.dumps(req.missing_skills or []),
                req.summary or "",
                req.verdict or "",
                req.actionable_insights or "",
                json.dumps(req.priority_suggestions or []),
            ),
        )
        conn.commit()
        return {"message": "saved"}
    finally:
        conn.close()


@app.get("/api/match-scorer/history")
def match_history(uid: int = Depends(verify_token)):
    """Return past analyses, most recent first."""
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM match_history WHERE user_id=? ORDER BY created_at DESC LIMIT 100",
            (uid,),
        ).fetchall()
        result = []
        for r in rows:
            d = dict(r)
            try:
                d["matched_skills"] = json.loads(d.get("matched_skills") or "[]")
            except Exception:
                d["matched_skills"] = []
            try:
                d["missing_skills"] = json.loads(d.get("missing_skills") or "[]")
            except Exception:
                d["missing_skills"] = []
            try:
                d["priority_suggestions"] = json.loads(d.get("priority_suggestions") or "[]")
            except Exception:
                d["priority_suggestions"] = []
            d.setdefault("actionable_insights", "")
            d.setdefault("verdict", "Fair Match")
            result.append(d)
        return result
    finally:
        conn.close()


@app.delete("/api/match-scorer/history/{item_id}", status_code=204)
def delete_match_history(item_id: int, uid: int = Depends(verify_token)):
    """Delete a past match analysis entry."""
    conn = get_db()
    try:
        conn.execute("DELETE FROM match_history WHERE id=? AND user_id=?", (item_id, uid))
        conn.commit()
    finally:
        conn.close()


# ─── JOURNAL ─────────────────────────────────────────────────────────────────

class JournalBody(BaseModel):
    date: str
    mood: str = 'good'
    content: str = ''

class JournalUpdateBody(BaseModel):
    mood: str = 'good'
    content: str = ''

@app.get("/api/journal")
def get_journal(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM journal_entries WHERE user_id=? ORDER BY date DESC", (uid,)).fetchall()]
    conn.close(); return rows

@app.post("/api/journal")
def add_journal(body: JournalBody, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("INSERT INTO journal_entries (user_id,date,mood,content) VALUES (?,?,?,?)", (uid, body.date, body.mood, body.content))
        conn.commit()
    except: raise HTTPException(400, "Entry already exists for this date")
    finally: conn.close()
    return {"message": "ok"}

@app.put("/api/journal/{entry_id}")
def update_journal(entry_id: int, body: JournalUpdateBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("UPDATE journal_entries SET mood=?,content=? WHERE id=? AND user_id=?", (body.mood, body.content, entry_id, uid))
    conn.commit(); conn.close(); return {"message": "ok"}

# ─── FLASHCARDS ──────────────────────────────────────────────────────────────

class FlashcardBody(BaseModel):
    front: str
    back: str
    tags: str = ''

class FlashcardRateBody(BaseModel):
    ease: int = 1

@app.get("/api/flashcards")
def get_flashcards(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM flashcards WHERE user_id=? ORDER BY ease, created_at", (uid,)).fetchall()]
    conn.close(); return rows

@app.post("/api/flashcards")
def add_flashcard(body: FlashcardBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("INSERT INTO flashcards (user_id,front,back,tags) VALUES (?,?,?,?)", (uid, body.front, body.back, body.tags))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.put("/api/flashcards/{card_id}")
def rate_flashcard(card_id: int, body: FlashcardRateBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("UPDATE flashcards SET ease=? WHERE id=? AND user_id=?", (body.ease, card_id, uid))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.delete("/api/flashcards/{card_id}", status_code=204)
def delete_flashcard(card_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM flashcards WHERE id=? AND user_id=?", (card_id, uid))
    conn.commit(); conn.close()


# ── Coding Patterns ────────────────────────────────────────────────────────────

class CodingPatternBody(BaseModel):
    name: str
    category: str = ''
    folder_id: Optional[int] = None
    description: str = ''
    code: str = ''
    examples: str = ''
    difficulty: str = 'Medium'
    language: str = 'python'
    line_notes: Optional[dict] = None
    highlights: Optional[list] = None

class CodingPatternUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    folder_id: Optional[int] = None
    description: Optional[str] = None
    code: Optional[str] = None
    examples: Optional[str] = None
    difficulty: Optional[str] = None
    language: Optional[str] = None
    line_notes: Optional[dict] = None
    highlights: Optional[list] = None

class PatternFolderBody(BaseModel):
    name: str

class PatternFolderUpdate(BaseModel):
    name: Optional[str] = None


def _pattern_row_to_dict(row) -> dict:
    d = dict(row)
    raw_notes = d.get("line_notes") or "{}"
    try:
        d["line_notes"] = json.loads(raw_notes) if isinstance(raw_notes, str) else (raw_notes or {})
    except json.JSONDecodeError:
        d["line_notes"] = {}
    raw_hl = d.get("highlights") or "[]"
    try:
        d["highlights"] = json.loads(raw_hl) if isinstance(raw_hl, str) else (raw_hl or [])
    except json.JSONDecodeError:
        d["highlights"] = []
    return d

def _get_or_create_general_folder(conn, uid: int) -> int:
    row = conn.execute(
        "SELECT id FROM pattern_folders WHERE user_id=? AND name='General'", (uid,)
    ).fetchone()
    if row:
        return row[0]
    cur = conn.execute(
        "INSERT INTO pattern_folders (user_id, name) VALUES (?, 'General')", (uid,)
    )
    return cur.lastrowid

def _fetch_pattern(conn, pattern_id: int) -> dict:
    row = conn.execute("""
        SELECT p.*, f.name AS folder_name
        FROM coding_patterns p
        LEFT JOIN pattern_folders f ON f.id = p.folder_id
        WHERE p.id=?
    """, (pattern_id,)).fetchone()
    return _pattern_row_to_dict(row) if row else None

@app.get("/api/pattern-folders")
def get_pattern_folders(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("""
        SELECT f.id, f.name, f.sort_order, f.created_at,
               COUNT(p.id) AS pattern_count
        FROM pattern_folders f
        LEFT JOIN coding_patterns p ON p.folder_id = f.id AND p.user_id = f.user_id
        WHERE f.user_id=?
        GROUP BY f.id
        ORDER BY f.sort_order, f.name
    """, (uid,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/pattern-folders")
def create_pattern_folder(body: PatternFolderBody, uid: int = Depends(verify_token)):
    name = (body.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Folder name is required")
    conn = get_db()
    existing = conn.execute(
        "SELECT id FROM pattern_folders WHERE user_id=? AND name=?", (uid, name)
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=409, detail="Folder already exists")
    cur = conn.execute(
        "INSERT INTO pattern_folders (user_id, name) VALUES (?,?)", (uid, name)
    )
    conn.commit()
    row = conn.execute(
        "SELECT id, name, sort_order, created_at, 0 AS pattern_count FROM pattern_folders WHERE id=?",
        (cur.lastrowid,),
    ).fetchone()
    conn.close()
    return dict(row)

@app.patch("/api/pattern-folders/{folder_id}")
def update_pattern_folder(folder_id: int, body: PatternFolderUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    folder = conn.execute(
        "SELECT * FROM pattern_folders WHERE id=? AND user_id=?", (folder_id, uid)
    ).fetchone()
    if not folder:
        conn.close()
        raise HTTPException(status_code=404, detail="Folder not found")
    if body.name is not None:
        new_name = body.name.strip()
        if not new_name:
            conn.close()
            raise HTTPException(status_code=400, detail="Folder name is required")
        dup = conn.execute(
            "SELECT id FROM pattern_folders WHERE user_id=? AND name=? AND id!=?",
            (uid, new_name, folder_id),
        ).fetchone()
        if dup:
            conn.close()
            raise HTTPException(status_code=409, detail="Folder already exists")
        conn.execute("UPDATE pattern_folders SET name=? WHERE id=?", (new_name, folder_id))
        conn.execute(
            "UPDATE coding_patterns SET category=? WHERE folder_id=? AND user_id=?",
            (new_name, folder_id, uid),
        )
    conn.commit()
    row = conn.execute("""
        SELECT f.id, f.name, f.sort_order, f.created_at,
               COUNT(p.id) AS pattern_count
        FROM pattern_folders f
        LEFT JOIN coding_patterns p ON p.folder_id = f.id
        WHERE f.id=?
        GROUP BY f.id
    """, (folder_id,)).fetchone()
    conn.close()
    return dict(row)

@app.delete("/api/pattern-folders/{folder_id}", status_code=204)
def delete_pattern_folder(folder_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    folder = conn.execute(
        "SELECT * FROM pattern_folders WHERE id=? AND user_id=?", (folder_id, uid)
    ).fetchone()
    if not folder:
        conn.close()
        raise HTTPException(status_code=404, detail="Folder not found")
    general_id = _get_or_create_general_folder(conn, uid)
    if folder_id == general_id:
        conn.close()
        raise HTTPException(status_code=400, detail="Cannot delete the General folder")
    conn.execute(
        "UPDATE coding_patterns SET folder_id=?, category='General' WHERE folder_id=? AND user_id=?",
        (general_id, folder_id, uid),
    )
    conn.execute("DELETE FROM pattern_folders WHERE id=? AND user_id=?", (folder_id, uid))
    conn.commit()
    conn.close()

@app.get("/api/coding-patterns")
def get_coding_patterns(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [_pattern_row_to_dict(r) for r in conn.execute("""
        SELECT p.*, f.name AS folder_name
        FROM coding_patterns p
        LEFT JOIN pattern_folders f ON f.id = p.folder_id
        WHERE p.user_id=?
        ORDER BY COALESCE(f.name, p.category, ''), p.name
    """, (uid,)).fetchall()]
    conn.close()
    return rows

@app.post("/api/coding-patterns")
def create_coding_pattern(body: CodingPatternBody, uid: int = Depends(verify_token)):
    conn = get_db()
    folder_id = body.folder_id
    category = body.category or ""
    if folder_id:
        folder = conn.execute(
            "SELECT id, name FROM pattern_folders WHERE id=? AND user_id=?", (folder_id, uid)
        ).fetchone()
        if not folder:
            conn.close()
            raise HTTPException(status_code=404, detail="Folder not found")
        category = folder["name"]
    elif not category:
        folder_id = _get_or_create_general_folder(conn, uid)
        category = "General"
    notes_json = json.dumps(body.line_notes or {})
    hl_json = json.dumps(body.highlights or [])
    cur = conn.execute(
        "INSERT INTO coding_patterns (user_id, name, category, folder_id, description, code, examples, difficulty, language, line_notes, highlights) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        (uid, body.name, category, folder_id, body.description, body.code, body.examples, body.difficulty, body.language, notes_json, hl_json),
    )
    conn.commit()
    result = _fetch_pattern(conn, cur.lastrowid)
    conn.close()
    return result

@app.patch("/api/coding-patterns/{pattern_id}")
def update_coding_pattern(pattern_id: int, body: CodingPatternUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    existing = conn.execute("SELECT * FROM coding_patterns WHERE id=? AND user_id=?", (pattern_id, uid)).fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Pattern not found")
    fields = {k: v for k, v in body.dict().items() if v is not None}
    if "folder_id" in fields:
        if fields["folder_id"]:
            folder = conn.execute(
                "SELECT id, name FROM pattern_folders WHERE id=? AND user_id=?",
                (fields["folder_id"], uid),
            ).fetchone()
            if not folder:
                conn.close()
                raise HTTPException(status_code=404, detail="Folder not found")
            fields["category"] = folder["name"]
        else:
            fields["category"] = ""
    if "line_notes" in fields:
        fields["line_notes"] = json.dumps(fields["line_notes"])
    if "highlights" in fields:
        fields["highlights"] = json.dumps(fields["highlights"])
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE coding_patterns SET {sets} WHERE id=?", (*fields.values(), pattern_id))
    conn.commit()
    result = _fetch_pattern(conn, pattern_id)
    conn.close()
    return result

@app.delete("/api/coding-patterns/{pattern_id}", status_code=204)
def delete_coding_pattern(pattern_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM coding_patterns WHERE id=? AND user_id=?", (pattern_id, uid))
    conn.commit()
    conn.close()

class FlashcardSummaryRequest(BaseModel):
    cards: list  # list of {front, back, tags}

@app.post("/api/flashcards/summarize")
async def summarize_flashcards(body: FlashcardSummaryRequest, uid: int = Depends(verify_token)):
    """Generate an AI summary of key points from the given flashcards."""
    if not body.cards:
        raise HTTPException(status_code=400, detail="No cards provided")

    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(None, None)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    card_text = "\n".join([
        f"Q: {c.get('front','')}\nA: {c.get('back','')}" + (f"\nTags: {c.get('tags','')}" if c.get('tags') else "")
        for c in body.cards[:50]  # cap at 50
    ])

    messages = [
        {"role": "system", "content": "You are a study assistant. Summarize the key points, patterns, and insights from these flashcards in a clear, concise, structured way using bullet points and sections. Highlight the most important concepts and any patterns you notice."},
        {"role": "user", "content": f"Here are my flashcards:\n\n{card_text}\n\nPlease provide a structured summary of key points and insights."}
    ]

    payload = {"model": ai_model, "messages": messages, "max_tokens": 1024, "temperature": 0.5}

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload, timeout=60.0
        )

    if resp.status_code != 200:
        detail = resp.json().get("error", {}).get("message", "AI API error")
        raise HTTPException(status_code=502, detail=detail)

    return {"summary": resp.json()["choices"][0]["message"]["content"]}

# ─── PREP CHECKLIST ──────────────────────────────────────────────────────────

class PrepBody(BaseModel):
    category: str
    text: str
    done: bool = False

class PrepUpdateBody(BaseModel):
    done: bool

@app.get("/api/prep")
def get_prep(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM prep_checklist WHERE user_id=? ORDER BY category, id", (uid,)).fetchall()]
    conn.close()
    for r in rows: r['done'] = bool(r['done'])
    return rows

@app.post("/api/prep")
def add_prep(body: PrepBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("INSERT INTO prep_checklist (user_id,category,text,done) VALUES (?,?,?,?)", (uid, body.category, body.text, int(body.done)))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.put("/api/prep/{item_id}")
def update_prep(item_id: int, body: PrepUpdateBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("UPDATE prep_checklist SET done=? WHERE id=? AND user_id=?", (int(body.done), item_id, uid))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.delete("/api/prep/{item_id}", status_code=204)
def delete_prep(item_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM prep_checklist WHERE id=? AND user_id=?", (item_id, uid))
    conn.commit(); conn.close()

@app.get("/api/prep/overview")
def prep_overview(uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        return build_prep_overview(conn, uid)
    finally:
        conn.close()


# ─── DSA TOPIC SELECTOR ────────────────────────────────────────────────────────

class DSAActionBody(BaseModel):
    action: str  # complete | revise | reset

class DSACustomBody(BaseModel):
    name: str
    description: str = ""
    category: str = "General"

class DSAImportBody(BaseModel):
    text: str
    replace: bool = False

def _dsa_custom_rows(conn, uid: int) -> list:
    return [dict(r) for r in conn.execute(
        "SELECT id, name, description, category FROM dsa_custom_topics WHERE user_id=? ORDER BY created_at",
        (uid,),
    ).fetchall()]

def _dsa_build_catalog(conn, uid: int) -> list:
    return rows_to_categories(_dsa_custom_rows(conn, uid))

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

@app.get("/api/dsa-topics")
def get_dsa_topics(uid: int = Depends(verify_token)):
    conn = get_db()
    categories = _dsa_build_catalog(conn, uid)
    progress = _dsa_progress_map(conn, uid)
    conn.close()
    return {
        "categories": categories,
        "progress": progress,
        "stats": _dsa_stats(categories, progress),
    }

@app.get("/api/dsa-topics/import-help")
def dsa_import_help():
    return {"format": IMPORT_FORMAT_HELP}

@app.post("/api/dsa-topics/import")
def import_dsa_topics(body: DSAImportBody, uid: int = Depends(verify_token)):
    parsed = parse_topics_text(body.text)
    if not parsed:
        raise HTTPException(status_code=400, detail="No topics found. Check format — use one topic per line.")

    conn = get_db()
    if body.replace:
        conn.execute("DELETE FROM dsa_topic_progress WHERE user_id=?", (uid,))
        conn.execute("DELETE FROM dsa_custom_topics WHERE user_id=?", (uid,))

    existing = {
        (r["category"].lower(), r["name"].lower())
        for r in conn.execute(
            "SELECT name, category FROM dsa_custom_topics WHERE user_id=?", (uid,),
        ).fetchall()
    }
    created = 0
    for item in parsed:
        key = (item["category"].lower(), item["name"].lower())
        if key in existing:
            continue
        conn.execute(
            "INSERT INTO dsa_custom_topics (user_id, name, description, category) VALUES (?,?,?,?)",
            (uid, item["name"], item.get("description", ""), item["category"]),
        )
        existing.add(key)
        created += 1
    conn.commit()
    categories = _dsa_build_catalog(conn, uid)
    conn.close()
    return {"ok": True, "created": created, "skipped": len(parsed) - created, "total": len(all_topic_keys(categories))}

@app.delete("/api/dsa-topics/all", status_code=204)
def clear_dsa_topics(uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM dsa_topic_progress WHERE user_id=?", (uid,))
    conn.execute("DELETE FROM dsa_custom_topics WHERE user_id=?", (uid,))
    conn.commit()
    conn.close()

@app.post("/api/dsa-topics/custom")
def add_dsa_custom_topic(body: DSACustomBody, uid: int = Depends(verify_token)):
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Topic name is required")
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO dsa_custom_topics (user_id, name, description, category) VALUES (?,?,?,?)",
        (uid, name, body.description.strip(), (body.category.strip() or "General")),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM dsa_custom_topics WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    topic_key = f"custom-{row['id']}"
    return {
        "ok": True,
        "topic": {
            "key": topic_key,
            "name": row["name"],
            "description": row["description"],
            "custom": True,
            "custom_id": row["id"],
        },
    }

@app.delete("/api/dsa-topics/custom/{custom_id}", status_code=204)
def delete_dsa_custom_topic(custom_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT id FROM dsa_custom_topics WHERE id=? AND user_id=?", (custom_id, uid),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Custom topic not found")
    topic_key = f"custom-{custom_id}"
    conn.execute("DELETE FROM dsa_topic_progress WHERE user_id=? AND topic_key=?", (uid, topic_key))
    conn.execute("DELETE FROM dsa_custom_topics WHERE id=? AND user_id=?", (custom_id, uid))
    conn.commit()
    conn.close()

@app.get("/api/dsa-topics/random")
def random_dsa_topic(uid: int = Depends(verify_token)):
    conn = get_db()
    categories = _dsa_build_catalog(conn, uid)
    progress = _dsa_progress_map(conn, uid)
    conn.close()
    pool = [k for k in all_topic_keys(categories) if progress.get(k, {}).get("status", "pending") == "pending"]
    if not pool:
        return {"topic": None, "message": "All topics studied — check your Revise queue!"}
    key = random.choice(pool)
    cat, topic = find_topic(key, categories)
    return {
        "topic": {**topic, "status": "pending"},
        "category": {"id": cat["id"], "name": cat["name"], "color": cat["color"]},
    }

@app.put("/api/dsa-topics/{topic_key}")
def update_dsa_topic(topic_key: str, body: DSAActionBody, uid: int = Depends(verify_token)):
    conn = get_db()
    categories = _dsa_build_catalog(conn, uid)
    cat, topic = find_topic(topic_key, categories)
    if not topic:
        conn.close()
        raise HTTPException(status_code=404, detail="Unknown DSA topic")
    action = body.action
    if action not in ("complete", "revise", "reset"):
        raise HTTPException(status_code=400, detail="action must be complete, revise, or reset")

    row = conn.execute(
        "SELECT status FROM dsa_topic_progress WHERE user_id=? AND topic_key=?",
        (uid, topic_key),
    ).fetchone()
    current = row["status"] if row else "pending"
    now = datetime.now().isoformat()

    if action == "complete":
        if current != "pending":
            conn.close()
            raise HTTPException(status_code=400, detail="Only pending topics can be marked done")
        conn.execute(
            "INSERT INTO dsa_topic_progress (user_id, topic_key, status, completed_at) VALUES (?,?,?,?) "
            "ON CONFLICT(user_id, topic_key) DO UPDATE SET status='revise', completed_at=?",
            (uid, topic_key, "revise", now, now),
        )
        new_status = "revise"
    elif action == "revise":
        if current != "revise":
            conn.close()
            raise HTTPException(status_code=400, detail="Only revise-queue topics can be marked revised")
        conn.execute(
            "UPDATE dsa_topic_progress SET status='mastered', revised_at=? WHERE user_id=? AND topic_key=?",
            (now, uid, topic_key),
        )
        new_status = "mastered"
    else:  # reset
        conn.execute("DELETE FROM dsa_topic_progress WHERE user_id=? AND topic_key=?", (uid, topic_key))
        conn.commit()
        conn.close()
        return {"ok": True, "topic_key": topic_key, "status": "pending", "topic": topic, "category": cat}

    conn.commit()
    conn.close()
    return {
        "ok": True,
        "topic_key": topic_key,
        "status": new_status,
        "topic": topic,
        "category": {"id": cat["id"], "name": cat["name"], "color": cat["color"]},
    }


# ─── FULL-TEXT SEARCH ─────────────────────────────────────────────────────────

@app.get("/api/search")
def search_all(q: str, uid: int = Depends(verify_token)):
    if not q or len(q.strip()) < 2:
        return {"results": []}

    words = [w for w in q.strip().split() if w]
    fts_query = " AND ".join([f"{w}*" for w in words])

    conn = get_db()
    results = []
    try:
        rows = conn.execute(
            "SELECT item_id as id, type, title, content as snippet FROM global_search_index "
            "WHERE user_id = ? AND global_search_index MATCH ? "
            "ORDER BY rank LIMIT 30",
            (uid, fts_query)
        ).fetchall()
        results = [dict(r) for r in rows]
    except Exception:
        # Fallback to LIKE query on FTS table columns if MATCH query fails or FTS5 syntax fails
        like = f"%{q}%"
        rows = conn.execute(
            "SELECT item_id as id, type, title, content as snippet FROM global_search_index "
            "WHERE user_id = ? AND (title LIKE ? OR content LIKE ?) "
            "LIMIT 30",
            (uid, like, like)
        ).fetchall()
        results = [dict(r) for r in rows]
    finally:
        conn.close()

    # Trim snippet to 120 chars
    for r in results:
        if r.get("snippet") and len(r["snippet"]) > 120:
            r["snippet"] = r["snippet"][:120] + "…"
    return {"results": results}


@app.post("/api/search/reindex")
def rebuild_search_index(uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM global_search_index WHERE user_id = ?", (uid,))
        
        counts = {}
        
        # todos
        counts["tasks"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'todo', title, description FROM todos WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # notes
        counts["notes"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, "
            "CASE "
            "  WHEN UPPER(folder) IN ('HLD', 'LLD', 'SYSTEM DESIGN') "
            "       OR tags LIKE '%\"hld\"%' "
            "       OR tags LIKE '%\"lld\"%' "
            "       OR tags LIKE '%\"system design\"%' "
            "  THEN 'hld' "
            "  ELSE 'note' "
            "END, "
            "title, content FROM notes WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # flashcards
        counts["flashcards"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'flashcard', front, back FROM flashcards WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # journal
        counts["journal"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'journal', date, content FROM journal_entries WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # leetcode
        counts["leetcode"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'leetcode', title, "
            "COALESCE(notes,'') || ' ' || COALESCE(description,'') || ' ' || COALESCE(tags,'') || ' ' || COALESCE(difficulty,'') "
            "FROM leetcode WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # habits
        counts["habits"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'habit', name, '' FROM habits WHERE user_id = ?",
            (uid,)
        ).rowcount
        
        # goals
        counts["goals"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'goal', title, unit FROM goals WHERE user_id = ?",
            (uid,)
        ).rowcount

        # code files
        counts["code_files"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'editor', name, COALESCE(content,'') || ' ' || COALESCE(language,'') "
            "FROM code_files WHERE user_id = ?",
            (uid,)
        ).rowcount

        # bookmarks
        counts["bookmarks"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'bookmark', title, url || ' ' || COALESCE(category,'') "
            "FROM bookmarks WHERE user_id = ?",
            (uid,)
        ).rowcount

        # jobs
        counts["jobs"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'job', company_name, COALESCE(progress,'') || ' ' || COALESCE(date_applied,'') "
            "FROM job_applications WHERE user_id = ?",
            (uid,)
        ).rowcount

        # resumes
        counts["resumes"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'resume', COALESCE(label, original_name), original_name || ' ' || COALESCE(tags,'') "
            "FROM user_resumes WHERE user_id = ?",
            (uid,)
        ).rowcount

        # drawings
        counts["drawings"] = conn.execute(
            "INSERT INTO global_search_index(item_id, user_id, type, title, content) "
            "SELECT id, user_id, 'draw', title, COALESCE(category,'') FROM drawings WHERE user_id = ?",
            (uid,)
        ).rowcount

        conn.commit()
        return {"status": "success", "counts": counts}
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        conn.close()



# ─── DOCUMENT VAULT ───────────────────────────────────────────────────────────

ALLOWED_MIME_PREFIXES = ("image/", "application/pdf", "text/", "application/msword",
                         "application/vnd.", "application/zip")

@app.get("/api/documents/vault-status")
def vault_status(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT pin_hash FROM vault_pins WHERE user_id=?", (uid,)).fetchone()
    conn.close()
    return {"has_pin": row is not None}

@app.post("/api/documents/set-vault-pin")
def set_vault_pin(body: dict, uid: int = Depends(verify_token)):
    pin = body.get("pin", "")
    if not pin or len(pin) != 4 or not pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must be 4 digits")
    pin_hash = hashlib.sha256(pin.encode()).hexdigest()
    conn = get_db()
    conn.execute("INSERT OR REPLACE INTO vault_pins (user_id, pin_hash) VALUES (?,?)", (uid, pin_hash))
    conn.commit()
    conn.close()
    return {"ok": True}

@app.post("/api/documents/verify-vault-pin")
def verify_vault_pin(body: dict, uid: int = Depends(verify_token)):
    pin = body.get("pin", "")
    if not pin or len(pin) != 4 or not pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must be 4 digits")
    pin_hash = hashlib.sha256(pin.encode()).hexdigest()
    conn = get_db()
    row = conn.execute("SELECT pin_hash FROM vault_pins WHERE user_id=?", (uid,)).fetchone()
    conn.close()
    if not row or row["pin_hash"] != pin_hash:
        raise HTTPException(status_code=401, detail="Incorrect PIN")
    return {"ok": True}

@app.get("/api/documents")
def list_documents(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute(
        "SELECT * FROM documents WHERE user_id=? ORDER BY uploaded_at DESC", (uid,)
    ).fetchall()]
    conn.close()
    return rows


@app.get("/api/documents/{doc_id}/text")
def get_document_text(doc_id: int, uid: int = Depends(verify_token)):
    """Extract and return the text content of a document (used by JD Match Scorer etc)."""
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT * FROM documents WHERE id=? AND user_id=?", (doc_id, uid)
        ).fetchone()
        if not row:
            raise HTTPException(404, "Document not found")
        path = DOCS_DIR / row["filename"]
        if not path.exists():
            raise HTTPException(404, "File missing on disk")

        ftype = (row["file_type"] or "").lower()
        text_content = ""
        try:
            if ftype.startswith("text/") or ftype in ("application/json", "application/javascript", "application/xml"):
                text_content = path.read_text(errors="ignore")[:8000]
            elif "pdf" in ftype:
                import pdfplumber
                with pdfplumber.open(str(path)) as pdf:
                    pages_text = []
                    for page in pdf.pages[:10]:
                        t = page.extract_text()
                        if t:
                            pages_text.append(t)
                    text_content = "\n".join(pages_text)[:8000]
            else:
                # fallback for other files (docx etc not supported here)
                raw = path.read_bytes()
                text_content = raw.decode("latin-1", errors="ignore")[:4000]
                lines = [l.strip() for l in text_content.splitlines() if len(l.strip()) > 3]
                text_content = "\n".join(lines[:150])[:4000]
        except Exception:
            pass

        if not text_content.strip():
            raise HTTPException(422, "Could not extract usable text from this document")

        return {"id": doc_id, "text": text_content}
    finally:
        conn.close()

@app.post("/api/documents/auto-organize")
async def auto_organize_documents(uid: int = Depends(verify_token)):
    """Run AI classification on every document and update category, description, and tags."""
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(None, None)
    if not api_key:
        raise HTTPException(503, f"AI not configured — set {env_name}")

    conn = get_db()
    try:
        docs = conn.execute(
            "SELECT * FROM documents WHERE user_id=? ORDER BY uploaded_at DESC", (uid,)
        ).fetchall()
    finally:
        conn.close()

    if not docs:
        return {"message": "No documents to organize", "documents": []}

    CATEGORIES = ["Resume", "Certificate", "ID", "Academic", "Finance", "Medical", "Other"]
    system_prompt = (
        "You are a document classification assistant. "
        "For the given document filenames and any available text, respond ONLY with a JSON array. "
        "Each element must have exactly these keys:\n"
        '  "id" – the document id (integer)\n'
        '  "category" – one of: ' + ", ".join(CATEGORIES) + "\n"
        '  "description" – 1-2 sentences summarising the document\n'
        '  "tags" – array of up to 6 short keyword strings\n'
        "Respond ONLY with a raw JSON array, no markdown, no explanation."
    )

    # Build list of docs with any extractable text snippet
    doc_entries = []
    for d in docs:
        entry = {"id": d["id"], "filename": d["original_name"], "current_category": d["category"] or "Other"}
        path = DOCS_DIR / d["filename"]
        if path.exists():
            ftype = d["file_type"] or ""
            snippet = ""
            try:
                if ftype.startswith("text/") or "json" in ftype or "javascript" in ftype:
                    snippet = path.read_text(errors="ignore")[:800]
                elif ftype == "application/pdf":
                    try:
                        import pdfplumber
                        with pdfplumber.open(str(path)) as pdf:
                            pages = [p.extract_text() or "" for p in pdf.pages[:3]]
                            snippet = "\n".join(pages)[:800]
                    except Exception:
                        raw = path.read_bytes().decode("latin-1", errors="ignore")
                        lines = [l.strip() for l in raw.splitlines() if len(l.strip()) > 4]
                        snippet = "\n".join(lines[:60])[:800]
            except Exception:
                pass
            if snippet:
                entry["text_snippet"] = snippet
        doc_entries.append(entry)

    user_content = json.dumps(doc_entries, ensure_ascii=False)

    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "max_tokens": 2000,
        "temperature": 0.2,
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=60.0,
        )

    if resp.status_code != 200:
        raise HTTPException(502, f"AI API error: {resp.text[:200]}")

    raw = resp.json()["choices"][0]["message"]["content"].strip()
    # Strip markdown fences if present
    if raw.startswith("```"):
        raw = "\n".join(raw.split("\n")[1:])
        raw = raw.rsplit("```", 1)[0]

    try:
        results = json.loads(raw)
        if not isinstance(results, list):
            raise ValueError("expected list")
    except Exception:
        raise HTTPException(502, f"AI returned invalid JSON: {raw[:200]}")

    conn = get_db()
    try:
        for item in results:
            doc_id   = item.get("id")
            category = item.get("category", "Other")
            desc     = item.get("description", "")
            tags     = item.get("tags", [])
            if not doc_id:
                continue
            tags_json = json.dumps(tags) if isinstance(tags, list) else json.dumps([tags])
            conn.execute(
                "UPDATE documents SET category=?, description=?, tags=? WHERE id=? AND user_id=?",
                (category, desc, tags_json, doc_id, uid)
            )
        conn.commit()
        updated = [dict(r) for r in conn.execute(
            "SELECT * FROM documents WHERE user_id=? ORDER BY uploaded_at DESC", (uid,)
        ).fetchall()]
    finally:
        conn.close()

    return {"message": f"AI organized {len(results)} document(s)", "documents": updated}

@app.post("/api/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    category: str = Form("Other"),
    description: str = Form(""),
    uid: int = Depends(verify_token),
):
    ext = Path(file.filename).suffix.lower()
    safe_name = f"{uid}_{int(time.time())}{ext}"
    dest = DOCS_DIR / safe_name
    content = await file.read()
    async with aiofiles.open(dest, "wb") as f:
        await f.write(content)
    conn = get_db()
    conn.execute(
        "INSERT INTO documents (user_id,filename,original_name,file_type,file_size,category,description) VALUES (?,?,?,?,?,?,?)",
        (uid, safe_name, file.filename, file.content_type or ext, len(content), category, description)
    )
    conn.commit()
    row = dict(conn.execute("SELECT * FROM documents WHERE rowid=last_insert_rowid()").fetchone())
    conn.close()
    return row

@app.get("/api/documents/{doc_id}/download")
def download_document(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM documents WHERE id=? AND user_id=?", (doc_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Document not found")
    path = DOCS_DIR / row["filename"]
    if not path.exists():
        raise HTTPException(404, "File missing on disk")
    return FileResponse(str(path), filename=row["original_name"], media_type=row["file_type"])

# ─── HLD IMAGE UPLOADS ────────────────────────────────────────────────────────

_HLD_ALLOWED_IMAGES = {"image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"}

@app.post("/api/hld/upload-image")
async def upload_hld_image(
    file: UploadFile = File(...),
    uid: int = Depends(verify_token),
):
    if file.content_type not in _HLD_ALLOWED_IMAGES:
        raise HTTPException(400, "Only image files (jpg, png, gif, webp, svg) are allowed")
    ext = Path(file.filename or "image").suffix.lower() or ".png"
    safe_name = f"hld_{uid}_{int(time.time() * 1000)}{ext}"
    dest = HLD_IMAGES_DIR / safe_name
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(413, "Image too large — max 10 MB")
    async with aiofiles.open(dest, "wb") as f:
        await f.write(content)
    return {"url": f"/api/hld/images/{safe_name}"}

@app.get("/api/hld/images/{filename}")
def get_hld_image(filename: str):
    """Serve HLD images — no auth required so <img> tags work in preview."""
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(400, "Invalid filename")
    path = HLD_IMAGES_DIR / filename
    if not path.exists():
        raise HTTPException(404, "Image not found")
    import mimetypes
    mime = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    return FileResponse(str(path), media_type=mime)

@app.delete("/api/documents/{doc_id}", status_code=204)
def delete_document(doc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute(
        "SELECT filename FROM documents WHERE id=? AND user_id=?", (doc_id, uid)
    ).fetchone()
    if row:
        (DOCS_DIR / row["filename"]).unlink(missing_ok=True)
        conn.execute("DELETE FROM documents WHERE id=? AND user_id=?", (doc_id, uid))
        conn.commit()
    conn.close()


@app.post("/api/documents/{doc_id}/analyze")
async def analyze_document(doc_id: int, uid: int = Depends(verify_token)):
    """Read a document's content, send to AI, get back category + description + tags."""
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM documents WHERE id=? AND user_id=?", (doc_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Document not found")

    path = DOCS_DIR / row["filename"]
    if not path.exists():
        raise HTTPException(404, "File missing on disk")

    file_type = row["file_type"] or ""

    # ── Extract text content ─────────────────────────────────────────────────
    text_content = ""
    if file_type.startswith("text/") or file_type in ("application/json", "application/javascript"):
        try:
            text_content = path.read_text(errors="ignore")[:6000]
        except Exception:
            pass
    elif file_type == "application/pdf":
        # Try pdfplumber if available, else fall back to raw byte extraction
        try:
            import pdfplumber
            with pdfplumber.open(str(path)) as pdf:
                pages_text = []
                for page in pdf.pages[:8]:   # first 8 pages max
                    t = page.extract_text()
                    if t:
                        pages_text.append(t)
                text_content = "\n".join(pages_text)[:6000]
        except ImportError:
            # pdfplumber not installed — extract printable ASCII bytes as fallback
            raw = path.read_bytes()
            text_content = raw.decode("latin-1", errors="ignore")
            # Keep only printable lines (crude PDF text extraction)
            lines = [l.strip() for l in text_content.splitlines() if len(l.strip()) > 3 and l.strip().isprintable()]
            text_content = "\n".join(lines[:300])[:4000]
        except Exception:
            pass

    if not text_content.strip():
        raise HTTPException(422, "Could not extract text from this file type")

    # ── Call AI ──────────────────────────────────────────────────────────────
    ai_url, api_key, ai_model, env_name = _ai_cfg()
    if not api_key:
        raise HTTPException(503, f"AI not configured — set {env_name}")

    CATEGORIES = ["Resume", "Certificate", "ID", "Academic", "Finance", "Medical", "Other"]
    system_prompt = (
        "You are a document classification assistant. "
        "Analyse the provided document text and respond ONLY with a JSON object (no markdown, no explanation) "
        "with exactly these keys:\n"
        "  category  – one of: " + ", ".join(CATEGORIES) + "\n"
        "  description – 1-2 sentences summarising what the document is, "
        "including key technologies/skills/topics mentioned (e.g. 'Python, FastAPI, React resume targeting SWE roles')\n"
        "  tags – JSON array of up to 8 short keyword strings\n"
        "Respond ONLY with the raw JSON object."
    )

    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Document filename: {row['original_name']}\n\n{text_content}"},
        ],
        "max_tokens": 300,
        "temperature": 0.2,
    }

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=30.0,
        )

    if resp.status_code != 200:
        raise HTTPException(502, "AI API error")

    raw = resp.json()["choices"][0]["message"]["content"].strip()
    # Strip markdown code fences if present
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        result = json.loads(raw)
    except Exception:
        raise HTTPException(502, f"AI returned invalid JSON: {raw[:200]}")

    category    = result.get("category", "Other")
    description = result.get("description", "")
    tags        = result.get("tags", [])
    tags_json = json.dumps(tags) if isinstance(tags, list) else json.dumps([tags])

    # ── Persist back to DB ───────────────────────────────────────────────────
    conn = get_db()
    conn.execute(
        "UPDATE documents SET category=?, description=?, tags=? WHERE id=? AND user_id=?",
        (category, description, tags_json, doc_id, uid)
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone())
    conn.close()

    return {"category": category, "description": description, "tags": tags, "document": updated}

class TimetableBody(BaseModel):
    title: str
    category: str = "Study"
    color: str = "#8b5cf6"
    day_of_week: int          # 0=Mon … 6=Sun; -1 for specific date
    start_time: str           # "HH:MM"
    end_time: str             # "HH:MM"
    notes: str = ""
    is_recurring: bool = True
    specific_date: str = ""   # "YYYY-MM-DD" when is_recurring=False

class TimetableUpdateBody(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    color: Optional[str] = None
    day_of_week: Optional[int] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    notes: Optional[str] = None
    is_recurring: Optional[bool] = None
    specific_date: Optional[str] = None

@app.get("/api/timetable")
def get_timetable(day_of_week: Optional[int] = None, date: Optional[str] = None,
                  uid: int = Depends(verify_token)):
    conn = get_db()
    if date:
        # Parse day_of_week from date (Mon=0)
        from datetime import date as ddate
        dow = ddate.fromisoformat(date).weekday()
        rows = [dict(r) for r in conn.execute(
            "SELECT * FROM timetable_events WHERE user_id=? AND (day_of_week=? OR specific_date=?) ORDER BY start_time",
            (uid, dow, date)
        ).fetchall()]
    elif day_of_week is not None:
        rows = [dict(r) for r in conn.execute(
            "SELECT * FROM timetable_events WHERE user_id=? AND day_of_week=? ORDER BY start_time",
            (uid, day_of_week)
        ).fetchall()]
    else:
        rows = [dict(r) for r in conn.execute(
            "SELECT * FROM timetable_events WHERE user_id=? ORDER BY day_of_week, start_time",
            (uid,)
        ).fetchall()]
    conn.close()
    for r in rows:
        r["is_recurring"] = bool(r["is_recurring"])
    return rows

@app.post("/api/timetable")
def add_timetable_event(body: TimetableBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute(
        """INSERT INTO timetable_events
           (user_id,title,category,color,day_of_week,start_time,end_time,notes,is_recurring,specific_date)
           VALUES (?,?,?,?,?,?,?,?,?,?)""",
        (uid, body.title, body.category, body.color, body.day_of_week,
         body.start_time, body.end_time, body.notes,
         int(body.is_recurring), body.specific_date)
    )
    conn.commit()
    row = dict(conn.execute("SELECT * FROM timetable_events WHERE rowid=last_insert_rowid()").fetchone())
    conn.close()
    row["is_recurring"] = bool(row["is_recurring"])
    return row

@app.put("/api/timetable/{event_id}")
def update_timetable_event(event_id: int, body: TimetableUpdateBody, uid: int = Depends(verify_token)):
    conn = get_db()
    fields = {k: v for k, v in body.model_dump().items() if v is not None}
    if "is_recurring" in fields:
        fields["is_recurring"] = int(fields["is_recurring"])
    if not fields:
        conn.close(); return {"message": "nothing to update"}
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE timetable_events SET {sets} WHERE id=? AND user_id=?",
                 (*fields.values(), event_id, uid))
    conn.commit(); conn.close()
    return {"message": "ok"}

@app.delete("/api/timetable/{event_id}", status_code=204)
def delete_timetable_event(event_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM timetable_events WHERE id=? AND user_id=?", (event_id, uid))
    conn.commit(); conn.close()

class TimetableBulkBody(BaseModel):
    events: List[TimetableBody]

@app.post("/api/timetable/bulk")
def add_timetable_bulk(body: TimetableBulkBody, uid: int = Depends(verify_token)):
    conn = get_db()
    inserted = []
    for ev in body.events:
        cur = conn.execute(
            """INSERT INTO timetable_events
               (user_id,title,category,color,day_of_week,start_time,end_time,notes,is_recurring,specific_date)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (uid, ev.title, ev.category, ev.color, ev.day_of_week,
             ev.start_time, ev.end_time, ev.notes,
             int(ev.is_recurring), ev.specific_date)
        )
        row = dict(conn.execute("SELECT * FROM timetable_events WHERE rowid=?", (cur.lastrowid,)).fetchone())
        row["is_recurring"] = bool(row["is_recurring"])
        inserted.append(row)
    conn.commit()
    conn.close()
    return {"added": len(inserted), "items": inserted}


# ─── BACKUP MANAGEMENT ────────────────────────────────────────────────────────

@app.post("/api/backup/trigger")
def trigger_backup(uid: int = Depends(verify_token)):
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = BACKUP_DIR / f"dashboard_{ts}.db"
    shutil.copy2(DB_PATH, dest)
    backups = sorted(BACKUP_DIR.glob("dashboard_*.db"))
    for old in backups[:-7]:
        old.unlink(missing_ok=True)
    return {"message": "Backup created", "filename": dest.name}

@app.get("/api/backup/list")
def list_backups(uid: int = Depends(verify_token)):
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    files = sorted(BACKUP_DIR.glob("dashboard_*.db"), reverse=True)
    return [{"filename": f.name, "size_bytes": f.stat().st_size,
             "created_at": datetime.fromtimestamp(f.stat().st_mtime).isoformat()} for f in files]


# ─── COOK TRACKER ─────────────────────────────────────────────────────────────

# WebSocket connection manager for real-time household sync
_cook_ws_connections: dict[int, set] = defaultdict(set)

class HouseholdCreateReq(BaseModel):
    member_name: str
    device_token: str

class HouseholdJoinReq(BaseModel):
    household_code: str
    member_name: str
    device_token: str

class CookProfileReq(BaseModel):
    name: str
    monthly_salary: float
    join_date: str

class PaymentReq(BaseModel):
    amount: float
    date: str
    status: str
    added_by: str

class LoanReq(BaseModel):
    amount_taken: float = 0
    amount_repaid: float = 0
    date: str
    added_by: str

class AttendanceReq(BaseModel):
    date: str
    status: str
    added_by: str

class InventoryReq(BaseModel):
    item_name: str
    qty_bought: float
    unit: str
    date_added: str
    added_by: str
    category: str = "Other"

class UsageLogReq(BaseModel):
    inventory_id: int
    qty_used: float
    date: str
    added_by: str
    log_type: str = "COUNT"
    opening_wt: Optional[float] = None
    closing_wt: Optional[float] = None

class LogUsageReq(BaseModel):
    qty_used: float
    date: str
    added_by: str

class ShoppingItemReq(BaseModel):
    item_name: str
    qty_needed: float
    unit: str
    tag: str
    recipe_name: Optional[str] = None
    added_by: str

class WeightLogReq(BaseModel):
    item_name: str
    date: str
    opening_wt: float
    closing_wt: float
    unit: str
    added_by: str

class CookQueryReq(BaseModel):
    household_id: int
    question: str
    member_name: str = ""
    history: Optional[List[dict]] = None

class RecipeSuggestReq(BaseModel):
    household_id: int
    ingredients: List[dict]

class MealPlanReq(BaseModel):
    household_id: int
    ingredients: List[dict]


def _broadcast_cook(household_id: int, event: dict):
    """Fire-and-forget broadcast to all WS clients in a household."""
    import asyncio
    payload = json.dumps(event)
    dead = set()
    for ws in list(_cook_ws_connections.get(household_id, set())):
        try:
            asyncio.ensure_future(ws.send_text(payload))
        except Exception:
            dead.add(ws)
    _cook_ws_connections[household_id] -= dead


def _inventory_with_remaining(conn, household_id: int):
    rows = conn.execute(
        "SELECT * FROM inventory WHERE household_id=? ORDER BY date_added DESC", (household_id,)
    ).fetchall()
    result = []
    for r in rows:
        used = conn.execute(
            "SELECT COALESCE(SUM(qty_used),0) FROM usage_log WHERE inventory_id=?", (r["id"],)
        ).fetchone()[0]
        remaining = max(0.0, r["qty_bought"] - used)
        pct = (remaining / r["qty_bought"] * 100) if r["qty_bought"] > 0 else 0
        history = conn.execute(
            "SELECT date, qty_used, added_by, suspicious FROM usage_log WHERE inventory_id=? ORDER BY date ASC, id ASC",
            (r["id"],)
        ).fetchall()
        result.append({
            **dict(r),
            "remaining": round(remaining, 3),
            "remaining_pct": round(pct, 1),
            "usage_history": [dict(h) for h in history]
        })
    return result


@app.post("/api/household/create")
def create_household(req: HouseholdCreateReq, uid: int = Depends(verify_token)):
    code = secrets.token_hex(3).upper()
    conn = get_db()
    try:
        conn.execute("INSERT INTO households (household_code) VALUES (?)", (code,))
        conn.commit()
        hid = conn.execute("SELECT id FROM households WHERE household_code=?", (code,)).fetchone()["id"]
        conn.execute(
            "INSERT INTO household_members (household_id, member_name, device_token) VALUES (?,?,?)",
            (hid, req.member_name, req.device_token)
        )
        conn.commit()
        return {"household_id": hid, "household_code": code}
    finally:
        conn.close()


@app.post("/api/household/join")
def join_household(req: HouseholdJoinReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        h = conn.execute("SELECT * FROM households WHERE household_code=?", (req.household_code,)).fetchone()
        if not h:
            raise HTTPException(status_code=404, detail="Household not found")
        # Remove stale entries for the same name (different device_token = new session)
        conn.execute(
            "DELETE FROM household_members WHERE household_id=? AND member_name=? AND device_token != ?",
            (h["id"], req.member_name, req.device_token)
        )
        conn.execute(
            """INSERT INTO household_members (household_id, member_name, device_token)
               VALUES (?,?,?) ON CONFLICT(household_id, device_token)
               DO UPDATE SET member_name=excluded.member_name, last_seen=datetime('now')""",
            (h["id"], req.member_name, req.device_token)
        )
        conn.commit()
        return {"household_id": h["id"], "household_code": h["household_code"]}
    finally:
        conn.close()


@app.get("/api/household/{household_id}/members")
def get_members(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute(
            """SELECT id, member_name, MAX(last_seen) as last_seen
               FROM household_members WHERE household_id=?
               GROUP BY member_name""",
            (household_id,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.get("/api/cook/profile/{household_id}")
def get_cook_profile(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        r = conn.execute("SELECT * FROM cook_profile WHERE household_id=?", (household_id,)).fetchone()
        return dict(r) if r else {}
    finally:
        conn.close()


@app.post("/api/cook/profile/{household_id}")
def update_cook_profile(household_id: int, req: CookProfileReq, member_name: str = "", uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            """INSERT INTO cook_profile (household_id, name, monthly_salary, join_date)
               VALUES (?,?,?,?) ON CONFLICT(household_id)
               DO UPDATE SET name=excluded.name, monthly_salary=excluded.monthly_salary, join_date=excluded.join_date""",
            (household_id, req.name, req.monthly_salary, req.join_date)
        )
        conn.commit()
        return {"ok": True}
    finally:
        conn.close()


@app.get("/api/cook/payments/{household_id}")
def get_payments(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM payments WHERE household_id=? ORDER BY date DESC", (household_id,)).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/cook/payments/{household_id}")
def add_payment(household_id: int, req: PaymentReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO payments (household_id, amount, date, status, added_by) VALUES (?,?,?,?,?)",
            (household_id, req.amount, req.date, req.status, req.added_by)
        )
        conn.commit()
        pid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": pid}
    finally:
        conn.close()


@app.delete("/api/cook/payments/{payment_id}", status_code=204)
def delete_payment(payment_id: int, household_id: int, member_name: str = "", uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM payments WHERE id=? AND household_id=?", (payment_id, household_id))
        conn.commit()
    finally:
        conn.close()


@app.get("/api/cook/loans/{household_id}")
def get_loans(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM loans WHERE household_id=? ORDER BY date DESC", (household_id,)).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/cook/loans/{household_id}")
def add_loan(household_id: int, req: LoanReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO loans (household_id, amount_taken, amount_repaid, date, added_by) VALUES (?,?,?,?,?)",
            (household_id, req.amount_taken, req.amount_repaid, req.date, req.added_by)
        )
        conn.commit()
        lid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": lid}
    finally:
        conn.close()


@app.delete("/api/cook/loans/{loan_id}", status_code=204)
def delete_loan(loan_id: int, household_id: int, member_name: str = "", uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM loans WHERE id=? AND household_id=?", (loan_id, household_id))
        conn.commit()
    finally:
        conn.close()


@app.get("/api/cook/attendance/{household_id}")
def get_attendance(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute("SELECT * FROM attendance WHERE household_id=? ORDER BY date DESC", (household_id,)).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/cook/attendance/{household_id}")
def add_attendance(household_id: int, req: AttendanceReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            """INSERT INTO attendance (household_id, date, status, added_by)
               VALUES (?,?,?,?) ON CONFLICT(household_id, date)
               DO UPDATE SET status=excluded.status, added_by=excluded.added_by""",
            (household_id, req.date, req.status, req.added_by)
        )
        conn.commit()
        aid = conn.execute(
            "SELECT id FROM attendance WHERE household_id=? AND date=?", (household_id, req.date)
        ).fetchone()["id"]
        return {"id": aid}
    finally:
        conn.close()


@app.get("/api/cook/inventory/{household_id}")
def get_inventory(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        return _inventory_with_remaining(conn, household_id)
    finally:
        conn.close()


@app.post("/api/cook/inventory/{household_id}")
def add_inventory(household_id: int, req: InventoryReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO inventory (household_id, item_name, qty_bought, unit, date_added, added_by, category) VALUES (?,?,?,?,?,?,?)",
            (household_id, req.item_name, req.qty_bought, req.unit, req.date_added, req.added_by, req.category)
        )
        conn.commit()
        iid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": iid}
    finally:
        conn.close()


@app.delete("/api/cook/inventory/{item_id}", status_code=204)
def delete_inventory(item_id: int, household_id: int, member_name: str = "", uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM usage_log WHERE inventory_id=?", (item_id,))
        conn.execute("DELETE FROM inventory WHERE id=? AND household_id=?", (item_id, household_id))
        conn.commit()
    finally:
        conn.close()


@app.get("/api/cook/inventory/{household_id}/last-closing/{item_id}")
def get_last_closing(household_id: int, item_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT closing_wt FROM usage_log WHERE inventory_id=? ORDER BY date DESC, id DESC LIMIT 1", (item_id,)
        ).fetchone()
        if row and row["closing_wt"] is not None:
            return {"closing_wt": row["closing_wt"]}
        item = conn.execute("SELECT qty_bought FROM inventory WHERE id=?", (item_id,)).fetchone()
        return {"closing_wt": item["qty_bought"] if item else 0}
    finally:
        conn.close()


@app.post("/api/cook/inventory/log-usage/{item_id}")
def log_usage(item_id: int, req: LogUsageReq, household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO usage_log (inventory_id, date, qty_used, added_by) VALUES (?,?,?,?)",
            (item_id, req.date, req.qty_used, req.added_by)
        )
        conn.commit()
        lid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": lid}
    finally:
        conn.close()


@app.post("/api/cook/usage-log/{household_id}")
def add_usage_log(household_id: int, req: UsageLogReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        suspicious = 0
        if req.opening_wt and req.opening_wt > 0 and req.closing_wt is not None:
            used_ratio = (req.opening_wt - req.closing_wt) / req.opening_wt
            suspicious = 1 if used_ratio > 0.5 else 0
        conn.execute(
            """INSERT INTO usage_log (inventory_id, date, qty_used, added_by, log_type, opening_wt, closing_wt, suspicious)
               VALUES (?,?,?,?,?,?,?,?)""",
            (req.inventory_id, req.date, req.qty_used, req.added_by,
             req.log_type, req.opening_wt, req.closing_wt, suspicious)
        )
        conn.commit()
        lid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        _broadcast_cook(household_id, {"type": "usage_log", "inventory_id": req.inventory_id})
        return {"id": lid}
    finally:
        conn.close()


@app.get("/api/cook/shopping-list/{household_id}")
def get_shopping_list(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM shopping_list WHERE household_id=? ORDER BY created_at DESC", (household_id,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/cook/shopping-list/{household_id}")
def add_shopping_item(household_id: int, req: ShoppingItemReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO shopping_list (household_id, item_name, qty_needed, unit, tag, recipe_name, added_by) VALUES (?,?,?,?,?,?,?)",
            (household_id, req.item_name, req.qty_needed, req.unit, req.tag, req.recipe_name, req.added_by)
        )
        conn.commit()
        sid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": sid}
    finally:
        conn.close()


@app.patch("/api/cook/shopping-list/{item_id}/bought")
def toggle_shopping_bought(item_id: int, household_id: int, body: dict, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute(
            "UPDATE shopping_list SET is_bought=? WHERE id=? AND household_id=?",
            (1 if body.get("is_bought") else 0, item_id, household_id)
        )
        conn.commit()
        return {"ok": True}
    finally:
        conn.close()


@app.delete("/api/cook/shopping-list/{item_id}", status_code=204)
def delete_shopping_item(item_id: int, household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM shopping_list WHERE id=? AND household_id=?", (item_id, household_id))
        conn.commit()
    finally:
        conn.close()


@app.get("/api/cook/weight-log/{household_id}")
def get_weight_log(household_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM weight_log WHERE household_id=? ORDER BY date DESC", (household_id,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.post("/api/cook/weight-log/{household_id}")
def add_weight_log(household_id: int, req: WeightLogReq, uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        flag = 1 if req.opening_wt > 0 and (req.opening_wt - req.closing_wt) / req.opening_wt > 0.5 else 0
        conn.execute(
            "INSERT INTO weight_log (household_id, item_name, date, opening_wt, closing_wt, unit, added_by, flag) VALUES (?,?,?,?,?,?,?,?)",
            (household_id, req.item_name, req.date, req.opening_wt, req.closing_wt, req.unit, req.added_by, flag)
        )
        conn.commit()
        wid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        return {"id": wid, "flag": bool(flag)}
    finally:
        conn.close()


@app.delete("/api/cook/weight-log/{log_id}", status_code=204)
def delete_weight_log(log_id: int, household_id: int, member_name: str = "", uid: int = Depends(verify_token)):
    conn = get_db()
    try:
        conn.execute("DELETE FROM weight_log WHERE id=? AND household_id=?", (log_id, household_id))
        conn.commit()
    finally:
        conn.close()


@app.post("/api/ai/cook-query")
async def cook_ai_query(req: CookQueryReq, uid: int = Depends(verify_token)):
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(None, None)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    conn = get_db()
    try:
        profile = conn.execute("SELECT * FROM cook_profile WHERE household_id=?", (req.household_id,)).fetchone()
        inv = _inventory_with_remaining(conn, req.household_id)
    finally:
        conn.close()

    inv_summary = ", ".join([f"{i['item_name']} ({i['remaining']} {i['unit']} remaining)" for i in inv[:15]])
    system_prompt = (
        f"You are an expert household kitchen assistant and chef. "
        f"Cook name: {profile['name'] if profile else 'Unknown'}. "
        f"Current kitchen inventory: {inv_summary or 'No inventory tracked yet.'}. "
        f"Answer questions about grocery management, cooking, recipes, and household finances.\n\n"
        f"FORMATTING RULES — always follow these:\n"
        f"- Use **bold** for ingredient names, recipe names, and important tips\n"
        f"- Use bullet lists (- item) for ingredients and steps\n"
        f"- Use numbered lists (1. step) for cooking instructions\n"
        f"- Use ## headings for recipe names or major sections\n"
        f"- Use ### for sub-sections like Ingredients, Steps, Tips\n"
        f"- Add a 💡 Tip line at the end with a useful cooking insight\n"
        f"- For recipes: always include estimated ⏱️ time and 🍽️ servings\n"
        f"- Use emojis sparingly but effectively for visual appeal\n"
        f"- Keep responses friendly, warm, and encouraging\n"
    )

    history = req.history or []
    messages = [{"role": "system", "content": system_prompt}] + history

    payload = {"model": ai_model, "messages": messages, "max_tokens": 800, "temperature": 0.7, "stream": True}

    async def event_gen():
        async with httpx.AsyncClient() as client:
            try:
                async with client.stream(
                    "POST", ai_url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload, timeout=60.0,
                ) as resp:
                    async for line in resp.aiter_lines():
                        if not line.startswith("data: "): continue
                        chunk = line[6:]
                        if chunk.strip() == "[DONE]":
                            yield "data: [DONE]\n\n"
                            return
                        try:
                            data = json.loads(chunk)
                            delta = data["choices"][0]["delta"].get("content", "")
                            if delta:
                                yield f"data: {json.dumps({'delta': delta})}\n\n"
                        except Exception:
                            continue
            except Exception as e:
                yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/cook/suggest-recipes")
async def suggest_recipes(req: RecipeSuggestReq, uid: int = Depends(verify_token)):
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(None, None)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    ing_str = ", ".join([f"{i['item_name']} ({i['remaining_qty']} {i['unit']})" for i in req.ingredients])
    prompt = (
        f"Based on these available ingredients: {ing_str}\n\n"
        "Suggest 3-4 simple Indian recipes that can be made. For each recipe output as JSON:\n"
        '[{"name":"Recipe","ingredients":[{"item_name":"x","qty":1,"unit":"kg"}],"steps":["step1"],"time_mins":30}]\n'
        "Return only valid JSON array, no markdown."
    )

    payload = {
        "model": ai_model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 1200, "temperature": 0.7, "stream": True
    }

    async def event_gen():
        async with httpx.AsyncClient() as client:
            try:
                async with client.stream(
                    "POST", ai_url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload, timeout=60.0,
                ) as resp:
                    async for line in resp.aiter_lines():
                        if not line.startswith("data: "): continue
                        chunk = line[6:]
                        if chunk.strip() == "[DONE]":
                            yield "data: [DONE]\n\n"
                            return
                        try:
                            data = json.loads(chunk)
                            delta = data["choices"][0]["delta"].get("content", "")
                            if delta:
                                yield f"data: {json.dumps({'delta': delta})}\n\n"
                        except Exception:
                            continue
            except Exception as e:
                yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/cook/meal-plan")
async def generate_meal_plan(req: MealPlanReq, uid: int = Depends(verify_token)):
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(None, None)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    inv_text = ", ".join([f"{i['item_name']} ({i['remaining_qty']} {i['unit']})" for i in req.ingredients]) or "basic pantry staples"

    prompt = (
        f"You are a practical Indian home cook. Create a 7-day meal plan using primarily these ingredients: {inv_text}\n\n"
        "Output EXACTLY 7 day blocks — Monday through Sunday — using this format with no deviation:\n\n"
        "===DAY===\n"
        "Day:Monday\n"
        "Breakfast:Poha\n"
        "B_Ingredients:poha|100|g,onion|30|g,peanuts|15|g\n"
        "Lunch:Dal Chawal\n"
        "L_Ingredients:toor dal|80|g,rice|150|g,onion|40|g\n"
        "Dinner:Aloo Gobi\n"
        "D_Ingredients:potato|150|g,cauliflower|200|g,oil|10|ml\n"
        "===END_DAY===\n\n"
        "Rules: use ingredient names matching the available list. Quantities for 2 people. "
        "Units: g, ml, pcs, tbsp, tsp. Simple home dishes only. Output all 7 days consecutively, no extra text."
    )

    payload = {
        "model": ai_model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 2500, "temperature": 0.7, "stream": True
    }

    async def event_gen():
        async with httpx.AsyncClient() as client:
            try:
                async with client.stream(
                    "POST", ai_url,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json=payload, timeout=90.0,
                ) as resp:
                    async for line in resp.aiter_lines():
                        if not line.startswith("data: "): continue
                        chunk = line[6:]
                        if chunk.strip() == "[DONE]":
                            yield "data: [DONE]\n\n"
                            return
                        try:
                            data = json.loads(chunk)
                            delta = data["choices"][0]["delta"].get("content", "")
                            if delta:
                                yield f"data: {json.dumps({'delta': delta})}\n\n"
                        except Exception:
                            continue
            except Exception as e:
                yield f"data: {json.dumps({'error': str(e)})}\n\n"
                yield "data: [DONE]\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.websocket("/ws/cook-tracker/{household_id}")
async def cook_tracker_ws(websocket: WebSocket, household_id: int):
    await websocket.accept()
    _cook_ws_connections[household_id].add(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except Exception:
                continue
            # Broadcast presence/update events to all other clients in household
            if msg.get("type") in ("presence", "update"):
                payload = json.dumps({**msg, "household_id": household_id})
                dead = set()
                for ws in list(_cook_ws_connections[household_id]):
                    if ws is not websocket:
                        try:
                            await ws.send_text(payload)
                        except Exception:
                            dead.add(ws)
                _cook_ws_connections[household_id] -= dead
    except WebSocketDisconnect:
        _cook_ws_connections[household_id].discard(websocket)
    except Exception:
        _cook_ws_connections[household_id].discard(websocket)


# ═══════════════════════════════════════════════════════════════════════════
# NL QUICK ENTRY · REVISION QUEUE · LEETCODE COACH · MOCK INTERVIEWER
# ═══════════════════════════════════════════════════════════════════════════

CANONICAL_PATTERNS = ["graphs", "dp", "two-pointer", "binary search", "heap", "monotonic deque", "sliding window"]

_PATTERN_ALIASES = {
    "graph": "graphs", "graphs": "graphs", "bfs": "graphs", "dfs": "graphs",
    "dp": "dp", "dynamic programming": "dp", "dynamic-programming": "dp", "memoization": "dp",
    "two pointer": "two-pointer", "two-pointer": "two-pointer", "two pointers": "two-pointer", "two-pointers": "two-pointer",
    "binary search": "binary search", "binary-search": "binary search",
    "heap": "heap", "priority queue": "heap", "priority-queue": "heap",
    "monotonic deque": "monotonic deque", "monotonic-deque": "monotonic deque", "monotonic stack": "monotonic deque", "deque": "monotonic deque",
    "sliding window": "sliding window", "sliding-window": "sliding window",
}

def _canonical_patterns_from_tags(tags) -> list:
    out = set()
    for t in tags or []:
        p = _PATTERN_ALIASES.get(str(t).strip().lower())
        if p:
            out.add(p)
    return list(out)

def _touch_patterns(uid: int, patterns: list):
    if not patterns:
        return
    conn = get_db()
    now = datetime.now().strftime("%Y-%m-%d")
    for p in patterns:
        conn.execute(
            "INSERT INTO pattern_log (user_id, pattern, last_solved) VALUES (?,?,?) "
            "ON CONFLICT(user_id, pattern) DO UPDATE SET last_solved=excluded.last_solved",
            (uid, p, now))
    conn.commit()
    conn.close()

async def _ai_complete(messages: list, provider=None, model=None, max_tokens=1500, temperature=0.3, tools=None) -> dict:
    """One-shot call to the configured AI provider. Returns the raw assistant message dict."""
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(provider, model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")
    payload = {"model": ai_model, "messages": messages, "max_tokens": max_tokens, "temperature": temperature}
    if tools:
        payload["tools"] = tools
        payload["tool_choice"] = "auto"
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            ai_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload, timeout=60.0)
    if resp.status_code != 200:
        try:
            detail = resp.json().get("error", {}).get("message", "AI API error")
        except Exception:
            detail = resp.text[:300] or "AI API error"
        raise HTTPException(status_code=502, detail=detail)
    return resp.json()["choices"][0]["message"]


# ─── HOME — DAILY AI RECAP ───────────────────────────────────────────────────

def _today_date() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def _collect_daily_activity(uid: int, conn, today: str) -> dict:
    def rows(sql, *args):
        return [dict(r) for r in conn.execute(sql, args).fetchall()]

    leetcode_done = rows(
        "SELECT title FROM leetcode WHERE user_id=? AND status='done' AND date(updated_at)=?",
        uid, today,
    )
    leetcode_added = rows(
        "SELECT title FROM leetcode WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    leetcode_progress = rows(
        "SELECT title FROM leetcode WHERE user_id=? AND status='in_progress' AND date(updated_at)=? AND date(created_at)!=?",
        uid, today, today,
    )
    notes_new = rows(
        "SELECT title, folder FROM notes WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    notes_edited = rows(
        "SELECT title, folder FROM notes WHERE user_id=? AND date(updated_at)=? AND date(created_at)!=?",
        uid, today, today,
    )
    bookmarks = rows(
        "SELECT title, category FROM bookmarks WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    jobs_new = rows(
        "SELECT company_name, progress FROM job_applications WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    jobs_updated = rows(
        "SELECT company_name, progress FROM job_applications WHERE user_id=? AND date(updated_at)=? AND date(created_at)!=?",
        uid, today, today,
    )
    code_new = rows(
        "SELECT name, language FROM code_files WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    code_edited = rows(
        "SELECT name, language FROM code_files WHERE user_id=? AND date(updated_at)=? AND date(created_at)!=?",
        uid, today, today,
    )
    drawings_new = rows(
        "SELECT title, category FROM drawings WHERE user_id=? AND date(created_at)=?",
        uid, today,
    )
    drawings_edited = rows(
        "SELECT title, category FROM drawings WHERE user_id=? AND date(updated_at)=? AND date(created_at)!=?",
        uid, today, today,
    )
    resumes = rows(
        "SELECT COALESCE(NULLIF(label,''), original_name) AS name FROM user_resumes WHERE user_id=? AND date(uploaded_at)=?",
        uid, today,
    )

    activity = {
        "date": today,
        "leetcode_done": leetcode_done,
        "leetcode_added": leetcode_added,
        "leetcode_progress": leetcode_progress,
        "notes_new": notes_new,
        "notes_edited": notes_edited,
        "bookmarks": bookmarks,
        "jobs_new": jobs_new,
        "jobs_updated": jobs_updated,
        "code_new": code_new,
        "code_edited": code_edited,
        "drawings_new": drawings_new,
        "drawings_edited": drawings_edited,
        "resumes": resumes,
    }
    activity["counts"] = {
        "leetcode_done": len(leetcode_done),
        "leetcode_added": len(leetcode_added),
        "leetcode_progress": len(leetcode_progress),
        "notes_new": len(notes_new),
        "notes_edited": len(notes_edited),
        "bookmarks": len(bookmarks),
        "jobs_new": len(jobs_new),
        "jobs_updated": len(jobs_updated),
        "code_new": len(code_new),
        "code_edited": len(code_edited),
        "drawings_new": len(drawings_new),
        "drawings_edited": len(drawings_edited),
        "resumes": len(resumes),
    }
    activity["has_activity"] = any(v > 0 for v in activity["counts"].values())
    return activity


def _activity_hash(activity: dict) -> str:
    payload = json.dumps(activity["counts"], sort_keys=True)
    return hashlib.sha256(payload.encode()).hexdigest()[:16]


def _fallback_daily_recap(activity: dict, username: str) -> dict:
    c = activity["counts"]
    parts = []
    highlights = []

    if c["leetcode_done"]:
        n = c["leetcode_done"]
        parts.append(f"solved {n} LeetCode problem{'s' if n != 1 else ''}")
        titles = [p["title"] for p in activity["leetcode_done"][:3]]
        highlights.append(f"Completed {n} LeetCode problem{'s' if n != 1 else ''}" + (f" including {', '.join(titles)}" if titles else ""))
    if c["leetcode_added"] and c["leetcode_added"] != c["leetcode_done"]:
        n = c["leetcode_added"]
        parts.append(f"added {n} new problem{'s' if n != 1 else ''} to your tracker")
    if c["notes_new"]:
        n = c["notes_new"]
        parts.append(f"created {n} new note{'s' if n != 1 else ''}")
        highlights.append(f"New notes: {', '.join(n['title'] for n in activity['notes_new'][:3])}")
    if c["notes_edited"]:
        n = c["notes_edited"]
        parts.append(f"updated {n} note{'s' if n != 1 else ''}")
    if c["bookmarks"]:
        n = c["bookmarks"]
        parts.append(f"saved {n} bookmark{'s' if n != 1 else ''}")
        highlights.append(f"Saved {n} bookmark{'s' if n != 1 else ''}")
    if c["jobs_new"]:
        n = c["jobs_new"]
        parts.append(f"logged {n} job application{'s' if n != 1 else ''}")
        highlights.append(f"Job tracker: {', '.join(j['company_name'] for j in activity['jobs_new'][:3])}")
    if c["jobs_updated"]:
        highlights.append(f"Updated {c['jobs_updated']} job application{'s' if c['jobs_updated'] != 1 else ''}")
    if c["code_new"] or c["code_edited"]:
        parts.append("worked in the code editor")
        highlights.append(f"Code editor: {c['code_new']} new, {c['code_edited']} updated")
    if c["drawings_new"] or c["drawings_edited"]:
        parts.append("sketched on the drawing board")
    if c["resumes"]:
        parts.append(f"uploaded {c['resumes']} resume{'s' if c['resumes'] != 1 else ''}")

    name = username.split("@")[0].split(".")[0].capitalize() if username else "You"
    if not parts:
        return {
            "quote": "Show up today — your recap will write itself.",
            "summary": f"Nothing logged yet today, {name}. Open a module from the dock and start building momentum.",
            "highlights": [],
            "has_activity": False,
            "ai_generated": False,
        }

    summary = f"Today {name}, you {' and '.join(parts)}."
    quote = "Consistency beats intensity — and you showed up today."
    return {
        "quote": quote,
        "summary": summary,
        "highlights": highlights[:5],
        "has_activity": True,
        "ai_generated": False,
    }


def _parse_recap_json(text: str) -> Optional[dict]:
    raw = (text or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\n?", "", raw)
        raw = re.sub(r"\n?```$", "", raw)
    try:
        data = json.loads(raw)
        if isinstance(data, dict) and data.get("quote"):
            return data
    except json.JSONDecodeError:
        pass
    return None


async def _generate_daily_recap(activity: dict, username: str) -> dict:
    if not activity["has_activity"]:
        return _fallback_daily_recap(activity, username)

    activity_json = json.dumps({
        "counts": activity["counts"],
        "leetcode_done_titles": [p["title"] for p in activity["leetcode_done"][:12]],
        "leetcode_added_titles": [p["title"] for p in activity["leetcode_added"][:8]],
        "notes_new": activity["notes_new"][:8],
        "notes_edited": activity["notes_edited"][:8],
        "bookmarks": activity["bookmarks"][:6],
        "jobs_new": activity["jobs_new"][:6],
        "jobs_updated": activity["jobs_updated"][:6],
        "code_new": activity["code_new"][:6],
        "code_edited": activity["code_edited"][:6],
        "drawings_new": activity["drawings_new"][:4],
        "drawings_edited": activity["drawings_edited"][:4],
        "resumes": activity["resumes"][:4],
    }, indent=2)

    name = username.split("@")[0].split(".")[0] if username else "there"
    prompt = f"""You are a warm, witty coach for someone preparing for tech interviews (Green Room app).
Given their activity log for today, write a personalized daily recap for {name}.

Activity JSON:
{activity_json}

Respond ONLY with valid JSON (no markdown fences):
{{
  "quote": "One punchy motivational sentence — witty and specific to what they actually did today. No author name.",
  "summary": "2-3 sentences celebrating their specific accomplishments. Use real numbers and names from the data.",
  "highlights": ["short bullet 1", "short bullet 2"]
}}

Rules:
- Be specific (e.g. '10 LeetCode problems' not 'some problems')
- Mention note titles, company names, file names when provided
- Max 4 highlights, each under 12 words
- Encouraging peer tone, not cheesy"""

    try:
        msg = await _ai_complete([
            {"role": "system", "content": "You write concise, personalized daily recaps. Output JSON only."},
            {"role": "user", "content": prompt},
        ], max_tokens=500, temperature=0.7)
        parsed = _parse_recap_json(msg.get("content", ""))
        if parsed:
            highlights = parsed.get("highlights") or []
            if not isinstance(highlights, list):
                highlights = []
            return {
                "quote": str(parsed.get("quote", "")).strip(),
                "summary": str(parsed.get("summary", "")).strip(),
                "highlights": [str(h).strip() for h in highlights[:5] if str(h).strip()],
                "has_activity": True,
                "ai_generated": True,
            }
    except HTTPException:
        raise
    except Exception as e:
        print(f"[daily-recap] AI error: {e}")

    fallback = _fallback_daily_recap(activity, username)
    fallback["ai_generated"] = False
    return fallback


@app.get("/api/home/daily-recap")
async def get_daily_recap(uid: int = Depends(verify_token)):
    today = _today_date()
    conn = get_db()
    try:
        user = conn.execute("SELECT username FROM users WHERE id=?", (uid,)).fetchone()
        username = user["username"] if user else ""
        activity = _collect_daily_activity(uid, conn, today)
        ahash = _activity_hash(activity)

        cached = conn.execute(
            "SELECT quote, summary, highlights_json, activity_hash, ai_generated FROM daily_recaps WHERE user_id=? AND recap_date=?",
            (uid, today),
        ).fetchone()

        if cached and cached["activity_hash"] == ahash:
            highlights = json.loads(cached["highlights_json"] or "[]")
            return {
                "date": today,
                "quote": cached["quote"],
                "summary": cached["summary"],
                "highlights": highlights,
                "has_activity": activity["has_activity"],
                "counts": activity["counts"],
                "ai_generated": bool(cached["ai_generated"]),
                "cached": True,
            }

        recap = await _generate_daily_recap(activity, username)
        highlights_json = json.dumps(recap.get("highlights", []))
        ai_flag = 1 if recap.get("ai_generated") else 0
        conn.execute(
            "INSERT INTO daily_recaps (user_id, recap_date, activity_hash, quote, summary, highlights_json, ai_generated, updated_at) "
            "VALUES (?,?,?,?,?,?,?,?) "
            "ON CONFLICT(user_id, recap_date) DO UPDATE SET "
            "activity_hash=excluded.activity_hash, quote=excluded.quote, summary=excluded.summary, "
            "highlights_json=excluded.highlights_json, ai_generated=excluded.ai_generated, updated_at=excluded.updated_at",
            (uid, today, ahash, recap["quote"], recap["summary"], highlights_json, ai_flag, datetime.now().isoformat()),
        )
        conn.commit()

        return {
            "date": today,
            "quote": recap["quote"],
            "summary": recap["summary"],
            "highlights": recap.get("highlights", []),
            "has_activity": recap.get("has_activity", activity["has_activity"]),
            "counts": activity["counts"],
            "ai_generated": recap.get("ai_generated", False),
            "cached": False,
        }
    finally:
        conn.close()


# ─── REVISION QUEUE ──────────────────────────────────────────────────────────

class RevisionBody(BaseModel):
    topic: str
    reason: str = ""

@app.get("/api/revision")
def get_revision_queue(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM revision_queue WHERE user_id=? AND done=0 ORDER BY created_at DESC", (uid,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/revision")
def add_revision_item(body: RevisionBody, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute("INSERT INTO revision_queue (user_id, topic, reason) VALUES (?,?,?)",
                       (uid, body.topic, body.reason))
    conn.commit()
    row = conn.execute("SELECT * FROM revision_queue WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.delete("/api/revision/{item_id}", status_code=204)
def delete_revision_item(item_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM revision_queue WHERE id=? AND user_id=?", (item_id, uid))
    conn.commit()
    conn.close()

@app.get("/api/revision/suggestions")
def revision_suggestions(uid: int = Depends(verify_token)):
    """Patterns untouched for 14+ days (or never solved) → spaced-repetition suggestions."""
    conn = get_db()
    rows = conn.execute("SELECT pattern, last_solved FROM pattern_log WHERE user_id=?", (uid,)).fetchall()
    conn.close()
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
        if days is None or days >= 14:
            suggestions.append({
                "pattern": p,
                "last_solved": ls,
                "days_since": days,
                "reason": f"Not practiced in {days} days" if days is not None else "Never practiced",
            })
    return suggestions


# ─── AI LEETCODE COACH ───────────────────────────────────────────────────────

class LCReviewBody(BaseModel):
    problem_id: int
    code: str
    provider: Optional[str] = None
    model: Optional[str] = None

_LC_REVIEW_SYSTEM = """You are a rigorous C++ LeetCode code reviewer for an interview candidate.

The candidate has KNOWN RECURRING BUGS. You MUST explicitly check for each of these and report a verdict for every one (even if clean):
1. MISSING RETURNS IN RECURSIVE CALLS — recursive functions where a branch falls through without returning, or where the recursive call's result is computed but not returned/propagated.
2. WRONG DP TABLE SIZING — dp arrays sized n instead of n+1 (or vice versa), wrong dimensions, or index ranges that don't match the table size.
3. OFF-BY-ONE LOOP BOUNDS — loops using < vs <=, starting at 0 vs 1, or boundary handling at array ends.

Output format (markdown):
## Verdict
One line: ✅ looks correct / ⚠️ has issues / ❌ has bugs

## Recurring-Bug Checklist
- **Missing recursive returns:** <verdict + line refs if any>
- **DP table sizing:** <verdict, or N/A if no DP>
- **Off-by-one bounds:** <verdict + line refs>

## Other Issues
Anything else (edge cases, overflow, logic).

## Complexity
- Time: O(...) with one-line justification
- Space: O(...) with one-line justification

## Suggested Fix
Minimal diff or corrected snippet if there are bugs."""

@app.post("/api/leetcode/review")
async def leetcode_review(body: LCReviewBody, uid: int = Depends(verify_token)):
    conn = get_db()
    prob = conn.execute("SELECT * FROM leetcode WHERE id=? AND user_id=?", (body.problem_id, uid)).fetchone()
    conn.close()
    if not prob:
        raise HTTPException(status_code=404, detail="Problem not found")
    tags = json.loads(prob["tags"] or "[]")
    msg = await _ai_complete([
        {"role": "system", "content": _LC_REVIEW_SYSTEM},
        {"role": "user", "content": f"Problem: {prob['title']} ({prob['difficulty']})\nTags: {', '.join(tags)}\nURL: {prob['url']}\n\nMy C++ solution:\n```cpp\n{body.code}\n```"},
    ], provider=body.provider, model=body.model, max_tokens=2000)

    # spaced repetition: reviewing a problem counts as practicing its patterns
    _touch_patterns(uid, _canonical_patterns_from_tags(tags))
    return {"review": msg.get("content", ""), "patterns_touched": _canonical_patterns_from_tags(tags)}


_DRY_RUN_START = "<!-- dry-run:auto -->"
_DRY_RUN_END = "<!-- /dry-run:auto -->"

def _merge_dry_run_into_notes(existing_notes: str, dry_run_md: str) -> str:
    """Insert or replace the auto-generated dry-run block inside leetcode notes."""
    block = f"{_DRY_RUN_START}\n## Dry Run\n\n{dry_run_md.strip()}\n{_DRY_RUN_END}"
    if _DRY_RUN_START in (existing_notes or ""):
        pattern = re.compile(re.escape(_DRY_RUN_START) + r"[\s\S]*?" + re.escape(_DRY_RUN_END))
        return pattern.sub(block, existing_notes)
    if (existing_notes or "").strip():
        return existing_notes.rstrip() + "\n\n" + block
    return block


class LCDryRunBody(BaseModel):
    problem_id: int
    code: str
    language: str = "cpp"
    sample_input: str = ""
    save_to_notes: bool = True
    provider: Optional[str] = None
    model: Optional[str] = None

_LC_DRY_RUN_SYSTEM = """You are an expert DSA tutor producing a LeetCode-style explanatory dry run IN TABLE FORMAT.

Trace the candidate's code step-by-step on the given sample input. The entire trace must use markdown tables — no bullet lists for steps.

Required structure (use exactly these headings and tables):

**Input**
One line showing the sample input used.

### Execution Trace
A single markdown table with these columns:
| Step | Line / Action | Explanation | All Variables |

- Step: integer 1, 2, 3…
- Line / Action: what code runs (e.g. `i = 0`, `map[2] = 0`, `return [0,1]`)
- Explanation: 1-2 plain-English sentences for WHY this happens
- All Variables: comma-separated list of EVERY variable's current value at this step (locals, params, indices, arrays, maps, sets, queues, stacks, return accumulators). Use backticks for values.

Include one row per meaningful operation (loop iterations, condition checks, pointer moves, pushes/pops, recursive calls).

### Final Output
| Output |
|--------|
| exact return value or printed result |

### Final Variable State
| Variable | Value |
|----------|-------|
| name | final value |

List EVERY variable that exists at end of execution — one row per variable.

Rules:
- Use the provided sample input; if empty, infer the smallest meaningful example from the problem
- ALL step data goes in the Execution Trace table — never use numbered bullet lists
- Output markdown only. No outer code fences."""

@app.post("/api/leetcode/dry-run")
async def leetcode_dry_run(body: LCDryRunBody, uid: int = Depends(verify_token)):
    conn = get_db()
    prob = conn.execute(
        "SELECT * FROM leetcode WHERE id=? AND user_id=?", (body.problem_id, uid)
    ).fetchone()
    if not prob:
        conn.close()
        raise HTTPException(status_code=404, detail="Problem not found")

    tags = json.loads(prob["tags"] or "[]")
    desc_plain = re.sub(r"<[^>]+>", " ", prob["description"] or "")
    desc_plain = re.sub(r"\s+", " ", desc_plain).strip()[:2500]

    user_msg = (
        f"Problem: {prob['title']} ({prob['difficulty']})\n"
        f"Tags: {', '.join(tags)}\n"
        f"Description excerpt: {desc_plain or 'N/A'}\n\n"
        f"Language: {body.language}\n"
        f"Sample input:\n{body.sample_input.strip() or '(none provided — pick a minimal example from the problem)'}\n\n"
        f"Code:\n```{body.language}\n{body.code}\n```"
    )

    msg = await _ai_complete(
        [
            {"role": "system", "content": _LC_DRY_RUN_SYSTEM},
            {"role": "user", "content": user_msg},
        ],
        provider=body.provider,
        model=body.model,
        max_tokens=3500,
        temperature=0.2,
    )
    dry_run = (msg.get("content") or "").strip()
    dry_run = re.sub(r"^```(?:markdown|md)?\s*|\s*```$", "", dry_run, flags=re.MULTILINE).strip()

    notes = prob["notes"] or ""
    updated_notes = notes
    if body.save_to_notes and dry_run:
        updated_notes = _merge_dry_run_into_notes(notes, dry_run)
        conn.execute(
            "UPDATE leetcode SET notes=? WHERE id=? AND user_id=?",
            (updated_notes, body.problem_id, uid),
        )
        conn.commit()

    conn.close()
    _touch_patterns(uid, _canonical_patterns_from_tags(tags))
    return {
        "dry_run": dry_run,
        "notes": updated_notes,
        "problem_id": body.problem_id,
        "patterns_touched": _canonical_patterns_from_tags(tags),
    }


# ─── NL QUICK ENTRY ──────────────────────────────────────────────────────────

QUICK_ENTRY_TOOLS = [
    {"type": "function", "function": {"name": "create_kanban_card", "description": "Create a kanban/todo card.", "parameters": {"type": "object", "properties": {"title": {"type": "string"}, "description": {"type": "string"}, "priority": {"type": "string", "enum": ["low", "medium", "high"]}, "status": {"type": "string", "enum": ["todo", "in_progress", "done"]}, "due_date": {"type": "string", "description": "YYYY-MM-DD"}}, "required": ["title"]}}},
    {"type": "function", "function": {"name": "add_habit", "description": "Create a new daily habit to track.", "parameters": {"type": "object", "properties": {"name": {"type": "string"}, "emoji": {"type": "string"}, "color": {"type": "string", "description": "hex color"}}, "required": ["name"]}}},
    {"type": "function", "function": {"name": "add_revision_item", "description": "Add a topic to the revision queue.", "parameters": {"type": "object", "properties": {"topic": {"type": "string"}, "reason": {"type": "string"}}, "required": ["topic"]}}},
    {"type": "function", "function": {"name": "add_timetable_slot", "description": "Add a timetable/schedule block.", "parameters": {"type": "object", "properties": {"title": {"type": "string"}, "day_of_week": {"type": "integer", "description": "0=Mon..6=Sun"}, "start_time": {"type": "string", "description": "HH:MM"}, "end_time": {"type": "string", "description": "HH:MM"}, "category": {"type": "string"}}, "required": ["title", "day_of_week", "start_time", "end_time"]}}},
    {"type": "function", "function": {"name": "add_note", "description": "Create a note.", "parameters": {"type": "object", "properties": {"title": {"type": "string"}, "content": {"type": "string"}, "folder": {"type": "string"}}, "required": ["title"]}}},
    {"type": "function", "function": {"name": "start_pomodoro", "description": "Start a pomodoro focus timer.", "parameters": {"type": "object", "properties": {"minutes": {"type": "integer", "description": "Focus length, default 25"}}, "required": []}}},
]

class QuickEntryBody(BaseModel):
    text: str
    provider: Optional[str] = None
    model: Optional[str] = None

def _exec_quick_action(uid: int, name: str, args: dict) -> dict:
    """Execute one parsed quick-entry tool call. Returns {label, undo:{method,path}, navigate?}."""
    conn = get_db()
    try:
        if name == "create_kanban_card":
            cur = conn.execute(
                "INSERT INTO todos (user_id,title,description,priority,status,due_date) VALUES (?,?,?,?,?,?)",
                (uid, args["title"], args.get("description", ""), args.get("priority", "medium"),
                 args.get("status", "todo"), args.get("due_date", "")))
            conn.commit()
            return {"label": f"Kanban card created: “{args['title']}”",
                    "undo": {"method": "DELETE", "path": f"/api/todos/{cur.lastrowid}"}}
        if name == "add_habit":
            cur = conn.execute("INSERT INTO habits (user_id,name,emoji,color) VALUES (?,?,?,?)",
                               (uid, args["name"], args.get("emoji", "✅"), args.get("color", "#10b981")))
            conn.commit()
            return {"label": f"Habit added: {args.get('emoji','✅')} {args['name']}",
                    "undo": {"method": "DELETE", "path": f"/api/habits/{cur.lastrowid}"}}
        if name == "add_revision_item":
            cur = conn.execute("INSERT INTO revision_queue (user_id,topic,reason) VALUES (?,?,?)",
                               (uid, args["topic"], args.get("reason", "added via quick entry")))
            conn.commit()
            return {"label": f"Revision item added: {args['topic']}",
                    "undo": {"method": "DELETE", "path": f"/api/revision/{cur.lastrowid}"}}
        if name == "add_timetable_slot":
            cur = conn.execute(
                "INSERT INTO timetable_events (user_id,title,category,color,day_of_week,start_time,end_time,notes) VALUES (?,?,?,?,?,?,?,?)",
                (uid, args["title"], args.get("category", "Study"), "#8b5cf6",
                 args["day_of_week"], args["start_time"], args["end_time"], ""))
            conn.commit()
            return {"label": f"Timetable slot: {args['title']} ({args['start_time']}–{args['end_time']})",
                    "undo": {"method": "DELETE", "path": f"/api/timetable/{cur.lastrowid}"}}
        if name == "add_note":
            cur = conn.execute("INSERT INTO notes (user_id,title,content,folder,tags) VALUES (?,?,?,?,?)",
                               (uid, args["title"], args.get("content", ""), args.get("folder", "General"), "[]"))
            conn.commit()
            nid = cur.lastrowid
            rag.index_item_async(uid, "note", nid, args["title"], args.get("content", ""))
            return {"label": f"Note created: “{args['title']}”",
                    "undo": {"method": "DELETE", "path": f"/api/notes/{nid}"}}
        if name == "start_pomodoro":
            return {"label": f"Starting {args.get('minutes', 25)}-minute pomodoro",
                    "navigate": "pomodoro", "minutes": args.get("minutes", 25)}
        return {"label": f"Unknown action: {name}", "error": True}
    finally:
        conn.close()

@app.post("/api/ai/quick-entry")
async def quick_entry(body: QuickEntryBody, uid: int = Depends(verify_token)):
    today = datetime.now().strftime("%A, %Y-%m-%d")
    msg = await _ai_complete([
        {"role": "system", "content": f"You parse natural-language quick-entry commands for a personal dashboard into tool calls. Today is {today}. Always call exactly the right tool(s); never answer in prose unless nothing matches."},
        {"role": "user", "content": body.text},
    ], provider=body.provider, model=body.model, max_tokens=600, temperature=0.1, tools=QUICK_ENTRY_TOOLS)

    tool_calls = msg.get("tool_calls") or []
    if not tool_calls:
        return {"results": [], "message": msg.get("content", "Couldn't parse that into an action.")}
    results = []
    for tc in tool_calls:
        fn = tc.get("function", {})
        try:
            args = json.loads(fn.get("arguments") or "{}")
        except Exception:
            args = {}
        results.append({"action": fn.get("name"), **_exec_quick_action(uid, fn.get("name", ""), args)})
    return {"results": results}


# ─── AI MOCK INTERVIEWER ─────────────────────────────────────────────────────

_PATTERN_CHEATSHEET = [
    "Graph traversal (BFS/DFS) and topological sort",
    "Dynamic programming: 1D and 2D table design",
    "Two-pointer techniques on sorted arrays",
    "Binary search on answer space",
    "Heaps and priority queues for top-k problems",
    "Monotonic deque / stack patterns",
    "Sliding window: fixed and variable size",
]

class InterviewEvalBody(BaseModel):
    topic: str
    question: str
    answer: str
    provider: Optional[str] = None
    model: Optional[str] = None

@app.get("/api/interview/question")
async def interview_question(uid: int = Depends(verify_token)):
    """Pick a random topic from HLD notes or the pattern cheatsheet, generate one question."""
    conn = get_db()
    hld_rows = conn.execute(
        "SELECT title FROM notes WHERE user_id=? AND folder='HLD' ORDER BY RANDOM() LIMIT 5", (uid,)).fetchall()
    conn.close()
    pool = [r["title"] for r in hld_rows] + _PATTERN_CHEATSHEET
    topic = random.choice(pool)
    msg = await _ai_complete([
        {"role": "system", "content": "You are a senior interviewer. Generate exactly ONE focused interview question on the given topic. For system-design topics ask about architecture/trade-offs; for algorithm patterns ask a conceptual or design question (not a full coding exercise). Output only the question text."},
        {"role": "user", "content": f"Topic: {topic}"},
    ], max_tokens=300, temperature=0.8)
    return {"topic": topic, "question": (msg.get("content") or "").strip()}

@app.post("/api/interview/evaluate")
async def interview_evaluate(body: InterviewEvalBody, uid: int = Depends(verify_token)):
    msg = await _ai_complete([
        {"role": "system", "content": "You are a strict but fair senior interviewer evaluating a candidate's written answer. Respond with ONLY a JSON object: {\"score\": <1-5 integer>, \"correctness\": \"...\", \"depth\": \"...\", \"missing_points\": [\"...\"], \"feedback\": \"2-4 sentence overall feedback\"}. Score guide: 5=excellent, 4=good, 3=adequate, 2=weak, 1=poor."},
        {"role": "user", "content": f"Topic: {body.topic}\nQuestion: {body.question}\n\nCandidate answer:\n{body.answer}"},
    ], provider=body.provider, model=body.model, max_tokens=800, temperature=0.2)

    raw = (msg.get("content") or "").strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw)
    try:
        evaluation = json.loads(raw)
    except Exception:
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        evaluation = json.loads(m.group(0)) if m else {"score": 3, "feedback": raw, "correctness": "", "depth": "", "missing_points": []}
    score = int(evaluation.get("score", 3))

    conn = get_db()
    conn.execute(
        "INSERT INTO interview_sessions (user_id, topic, question, answer, score, feedback) VALUES (?,?,?,?,?,?)",
        (uid, body.topic, body.question, body.answer, score, json.dumps(evaluation)))
    added_to_revision = False
    if score <= 2:
        conn.execute("INSERT INTO revision_queue (user_id, topic, reason) VALUES (?,?,?)",
                     (uid, body.topic, f"Mock interview score {score}/5"))
        added_to_revision = True
    conn.commit()
    conn.close()
    return {"evaluation": evaluation, "score": score, "added_to_revision": added_to_revision}

# ─── JARVIS ──────────────────────────────────────────────────────────────────

# Intent → model mapping (returned to frontend for badges)
_JARVIS_MODEL_MAP = {
    "CODE_REVIEW":       "deepseek/deepseek-r1",
    "DSA_QUESTION":      "deepseek/deepseek-r1",
    "MORNING_BRIEFING":  "qwen/qwen3-235b-a22b",
    "ANALYSIS":          "qwen/qwen3-235b-a22b",
    "SUMMARIZE_GMAIL":   "qwen/qwen3-235b-a22b",
    "CHECK_SCHEDULE":    "google/gemini-2.0-flash-exp",
    "CREATE_KANBAN":     "google/gemini-2.0-flash-exp",
    "MOVE_KANBAN":       "google/gemini-2.0-flash-exp",
    "CREATE_HABIT_LOG":  "google/gemini-2.0-flash-exp",
    "CREATE_LEETCODE":   "google/gemini-2.0-flash-exp",
    "ADD_COOK_ITEM":     "google/gemini-2.0-flash-exp",
    "READ_GMAIL":        "google/gemini-2.0-flash-exp",
    "SMART_HOME_LIGHTS": "google/gemini-2.0-flash-exp",
    "SMART_HOME_MUSIC":  "google/gemini-2.0-flash-exp",
    "GENERAL_CHAT":      "meta-llama/llama-3.3-70b-instruct",
}

@app.get("/api/jarvis/models")
async def jarvis_models(uid: int = Depends(verify_token)):
    return _JARVIS_MODEL_MAP


class JarvisReviewBody(BaseModel):
    code: str
    language: str = "python"
    cursorLine: int = 0
    selectedText: str = ""
    problemTitle: str = ""
    recentErrors: List[str] = []
    userQuery: str = ""

@app.post("/api/jarvis/review-code")
async def jarvis_review_code(body: JarvisReviewBody, uid: int = Depends(verify_token)):
    t0 = time.time()
    focus = f"\n\nFocus on the selected block (lines around {body.cursorLine}):\n```\n{body.selectedText}\n```" if body.selectedText else ""
    errors_block = "\n\nRecent errors reported:\n" + "\n".join(body.recentErrors) if body.recentErrors else ""
    problem_block = f"\n\nThis is for LeetCode problem: {body.problemTitle}" if body.problemTitle else ""

    system = (
        "You are a senior C++/Python engineer doing a live code review. "
        "The user is currently coding and needs EXACT, SURGICAL feedback.\n\n"
        "Rules:\n"
        "- ALWAYS cite the exact line number(s) where the bug is.\n"
        "- Start with the most critical issue first.\n"
        "- If there's a logic error, explain WHY it's wrong, not just WHAT.\n"
        "- If they have a compile error in recentErrors, address that first.\n"
        "- If selectedText is non-empty, focus your review on that selection.\n"
        "- For C++: watch for missing return on recursive calls, wrong DP table size (n vs n+1), "
        "pass-by-value instead of reference, uninitialized variables, off-by-one in loops.\n"
        "- For Python: watch for mutable default args, wrong indent scope, missing base cases.\n"
        "- Keep the reply concise — 3-5 lines max unless the bug needs more explanation.\n"
        "- If the code looks correct, say so directly and suggest one optimization if any.\n"
        "- Speak in second person: \"Line 14: you're returning the wrong variable — change `res` to `ans`.\"\n\n"
        "Respond with ONLY a JSON object: "
        "{\"reply\": \"...\", \"flagged_lines\": [14, 22], \"severity\": \"error|warning|suggestion\"}"
    )

    user_msg = (
        f"Language: {body.language}{problem_block}\n\n"
        f"User query: {body.userQuery or 'Review my code'}{errors_block}{focus}\n\n"
        f"Full code:\n```{body.language}\n{body.code}\n```"
    )

    msg = await _ai_complete(
        [{"role": "system", "content": system}, {"role": "user", "content": user_msg}],
        provider="openrouter",
        model=_JARVIS_MODEL_MAP["CODE_REVIEW"],
        max_tokens=600, temperature=0.1,
    )
    latency = int((time.time() - t0) * 1000)
    raw = (msg.get("content") or "{}").strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.MULTILINE).strip()
    # Strip DeepSeek <think>...</think> blocks
    raw = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL).strip()
    try:
        result = json.loads(raw)
    except Exception:
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        result = json.loads(m.group(0)) if m else {"reply": raw, "flagged_lines": [], "severity": "suggestion"}
    result["latency_ms"] = latency
    result["model"] = _JARVIS_MODEL_MAP["CODE_REVIEW"]
    return result


class JarvisProcessBody(BaseModel):
    transcript: str
    context: dict = {}

_INTENT_CLASSIFY_PROMPT = """You are an intent classifier for a personal AI assistant called Jarvis.
Classify the user's message into exactly one intent from this list:
CREATE_KANBAN, MOVE_KANBAN, CREATE_HABIT_LOG, CHECK_SCHEDULE, READ_GMAIL,
SUMMARIZE_GMAIL, CREATE_LEETCODE, ADD_COOK_ITEM, SMART_HOME_LIGHTS,
SMART_HOME_MUSIC, MORNING_BRIEFING, CODE_REVIEW, DSA_QUESTION, GENERAL_CHAT

Respond with ONLY a JSON object: {"intent": "INTENT_NAME", "entities": {}}
Extract relevant entities (e.g. task title, habit name, brightness level)."""

@app.post("/api/jarvis/process")
async def jarvis_process(body: JarvisProcessBody, uid: int = Depends(verify_token)):
    t0 = time.time()

    # Step 1: classify intent — use auto provider (Groq/Cerebras, fast + free)
    clf = await _ai_complete(
        [{"role": "system", "content": _INTENT_CLASSIFY_PROMPT},
         {"role": "user", "content": body.transcript}],
        provider=None, model=None,
        max_tokens=200, temperature=0.0,
    )
    raw = (clf.get("content") or "{}").strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.MULTILINE).strip()
    raw = re.sub(r"<think>.*?</think>", "", raw, flags=re.DOTALL).strip()
    try:
        clf_data = json.loads(raw)
    except Exception:
        clf_data = {"intent": "GENERAL_CHAT", "entities": {}}

    intent = clf_data.get("intent", "GENERAL_CHAT")
    entities = clf_data.get("entities", {})
    model_used = _JARVIS_MODEL_MAP.get(intent, _JARVIS_MODEL_MAP["GENERAL_CHAT"])

    # Step 2: route to action
    reply = ""
    action_result = None

    conn = get_db()
    try:
        if intent == "MORNING_BRIEFING":
            # Aggregate data for briefing
            today_str = datetime.now().strftime("%Y-%m-%d")
            today_dow = datetime.now().weekday()  # 0=Mon
            timetable = conn.execute(
                "SELECT title, start_time, end_time FROM timetable_events "
                "WHERE user_id=? AND (specific_date=? OR (is_recurring=1 AND day_of_week=?)) "
                "ORDER BY start_time",
                (uid, today_str, today_dow)).fetchall()
            kanban_wip = conn.execute(
                "SELECT title FROM todos WHERE user_id=? AND (status='in_progress' OR due_date=?)",
                (uid, today_str)).fetchall()
            habits = conn.execute(
                "SELECT h.name, COUNT(l.id) as logs FROM habits h "
                "LEFT JOIN habit_logs l ON l.habit_id=h.id AND l.date >= date('now','-7 days') "
                "WHERE h.user_id=? GROUP BY h.id", (uid,)).fetchall()
            lc_unsolved = conn.execute(
                "SELECT title, difficulty FROM leetcode WHERE user_id=? AND status!='done' LIMIT 5",
                (uid,)).fetchall()
            gmail_rows = conn.execute(
                "SELECT subject FROM email_cache WHERE user_id=? ORDER BY cached_at DESC LIMIT 5",
                (uid,)).fetchall()

            briefing_ctx = {
                "timetable": [dict(r) for r in timetable],
                "kanban_wip": [dict(r) for r in kanban_wip],
                "habits": [dict(r) for r in habits],
                "lc_unsolved": [dict(r) for r in lc_unsolved],
                "gmail_subjects": [r["subject"] for r in gmail_rows],
                "date": datetime.now().strftime("%A, %B %d"),
            }
            briefing_prompt = (
                "You are Jarvis, a helpful AI assistant. Generate a friendly, concise morning briefing "
                "based on this data. Be warm, specific, and end with 'What do you want to tackle first?'. "
                "Max 4 sentences.\n\nData: " + json.dumps(briefing_ctx)
            )
            msg = await _ai_complete(
                [{"role": "user", "content": briefing_prompt}],
                provider=None, model=None, max_tokens=300, temperature=0.7,
            )
            reply = re.sub(r"<think>.*?</think>", "", msg.get("content", ""), flags=re.DOTALL).strip()

        elif intent == "CHECK_SCHEDULE":
            today_str = datetime.now().strftime("%Y-%m-%d")
            today_dow = datetime.now().weekday()
            rows = conn.execute(
                "SELECT title, start_time, end_time FROM timetable_events "
                "WHERE user_id=? AND (specific_date=? OR (is_recurring=1 AND day_of_week=?)) "
                "ORDER BY start_time",
                (uid, today_str, today_dow)).fetchall()
            if rows:
                slots = ", ".join(f"{r['title']} at {r['start_time']}" for r in rows)
                reply = f"Today you have: {slots}."
            else:
                reply = "Your schedule is clear today — no timetable entries found."

        elif intent == "CREATE_KANBAN":
            title = entities.get("title") or body.transcript
            conn.execute(
                "INSERT INTO todos (user_id, title, status, priority) VALUES (?,?,?,?)",
                (uid, title, "todo", "medium"))
            conn.commit()
            reply = f"Created Kanban card: \"{title}\"."
            action_result = {"action": "CREATE_KANBAN", "title": title}

        elif intent == "CREATE_HABIT_LOG":
            name = entities.get("habit") or entities.get("name") or ""
            row = conn.execute(
                "SELECT id FROM habits WHERE user_id=? AND LOWER(name) LIKE ?",
                (uid, f"%{name.lower()}%")).fetchone()
            if row:
                today_str = datetime.now().strftime("%Y-%m-%d")
                conn.execute(
                    "INSERT OR IGNORE INTO habit_logs (habit_id, user_id, date) VALUES (?,?,?)",
                    (row["id"], uid, today_str))
                conn.commit()
                reply = f"Logged habit \"{name}\" for today."
                action_result = {"action": "CREATE_HABIT_LOG"}
            else:
                reply = f"I couldn't find a habit matching \"{name}\". Check your Habits page."

        elif intent in ("READ_GMAIL", "SUMMARIZE_GMAIL"):
            rows = conn.execute(
                "SELECT subject, sender FROM email_cache WHERE user_id=? ORDER BY cached_at DESC LIMIT 5",
                (uid,)).fetchall()
            if rows:
                subjects = "\n".join(f"- {r['subject']} (from {r['sender']})" for r in rows)
                if intent == "SUMMARIZE_GMAIL":
                    msg = await _ai_complete(
                        [{"role": "user", "content": f"Summarize these emails in 2 sentences:\n{subjects}"}],
                        provider=None, model=None, max_tokens=200, temperature=0.5,
                    )
                    reply = re.sub(r"<think>.*?</think>", "", msg.get("content", ""), flags=re.DOTALL).strip()
                else:
                    reply = f"Your 5 latest emails:\n{subjects}"
            else:
                reply = "No emails found. Make sure Gmail is connected."

        elif intent == "CODE_REVIEW":
            ctx = body.context
            af = ctx.get("activeFile") or {}
            lc = ctx.get("activeLeetCodeProblem") or {}
            review_body = JarvisReviewBody(
                code=af.get("content") or lc.get("userSolution") or "",
                language=af.get("language") or lc.get("language") or "python",
                cursorLine=af.get("cursorLine") or 0,
                selectedText=af.get("selectedText") or "",
                problemTitle=lc.get("title") or "",
                recentErrors=ctx.get("recentErrors") or [],
                userQuery=body.transcript,
            )
            conn.close()
            return await jarvis_review_code(review_body, uid)

        elif intent == "DSA_QUESTION":
            lc = body.context.get("activeLeetCodeProblem") or {}
            system_dsa = (
                "You are a DSA expert mentor. Answer the user's question about their coding problem. "
                "Be precise, give examples, and suggest the optimal approach. "
                "If you can see their code, reference it directly."
            )
            ctx_block = f"\nProblem: {lc.get('title', '')} ({lc.get('difficulty', '')})" if lc.get("title") else ""
            code_block = f"\nUser's code:\n```\n{lc.get('userSolution', '')[:2000]}\n```" if lc.get("userSolution") else ""
            msg = await _ai_complete(
                [{"role": "system", "content": system_dsa},
                 {"role": "user", "content": body.transcript + ctx_block + code_block}],
                provider=None, model=None, max_tokens=600, temperature=0.3,
            )
            reply = re.sub(r"<think>.*?</think>", "", msg.get("content", ""), flags=re.DOTALL).strip()

        else:  # GENERAL_CHAT + unhandled intents
            ctx_summary = f"\n\nUser context: active module={body.context.get('activeModule', 'unknown')}."
            msg = await _ai_complete(
                [{"role": "system", "content": "You are Jarvis, a helpful AI co-pilot for a personal productivity dashboard. Be concise, warm, and helpful."},
                 {"role": "user", "content": body.transcript + ctx_summary}],
                provider=None, model=None, max_tokens=400, temperature=0.7,
            )
            reply = (msg.get("content") or "").strip()

    finally:
        conn.close()

    latency = int((time.time() - t0) * 1000)
    return {"reply": reply, "intent": intent, "model": model_used, "latency_ms": latency, "action_result": action_result}


class JarvisShortcutBody(BaseModel):
    shortcut_name: str
    params: dict = {}

_SHORTCUT_MAP = {
    "Jarvis Lights On":   "jarvis-lights-on",
    "Jarvis Lights Off":  "jarvis-lights-off",
    "Jarvis Lights Dim":  "jarvis-lights-dim",
    "Jarvis Play Lofi":   "jarvis-play-lofi",
    "Jarvis Play Jazz":   "jarvis-play-jazz",
    "Jarvis Stop Music":  "jarvis-stop-music",
}

@app.post("/api/jarvis/shortcut")
async def jarvis_shortcut(body: JarvisShortcutBody, uid: int = Depends(verify_token)):
    slug = _SHORTCUT_MAP.get(body.shortcut_name, body.shortcut_name.lower().replace(" ", "-"))
    # Encode params as query string
    params_qs = "&".join(f"{k}={v}" for k, v in body.params.items())
    trigger_url = f"shortcuts://run-shortcut?name={slug}" + (f"&input={params_qs}" if params_qs else "")
    return {"trigger_url": trigger_url, "shortcut_name": body.shortcut_name}


@app.get("/api/interview/sessions")
def interview_sessions(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, topic, question, score, feedback, created_at FROM interview_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50",
        (uid,)).fetchall()
    conn.close()
    out = []
    for r in rows:
        d = dict(r)
        try:
            d["feedback"] = json.loads(d["feedback"])
        except Exception:
            pass
        out.append(d)
    return out
