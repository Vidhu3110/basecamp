from dotenv import load_dotenv
from pathlib import Path
# Load .env from backend/ first, then fall back to project root
load_dotenv(Path(__file__).parent / ".env")
load_dotenv(Path(__file__).parent.parent / ".env")
from fastapi import FastAPI, HTTPException, Depends, status, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse, FileResponse
from pydantic import BaseModel
from typing import Optional, List
import sqlite3, hashlib, secrets, json, time, os, re, shutil, asyncio
import httpx, aiofiles
from datetime import datetime
import platform, subprocess

# ─── AI Provider config ────────────────────────────────────────────────────────
# Set AI_PROVIDER in .env to pin a provider. If unset, auto-selects by platform:
#   Windows  → ollama → gemini → groq → cerebras → openrouter
#   macOS    → cerebras → gemini → groq → openrouter
#   Linux    → gemini → groq → cerebras → openrouter
# Options: groq | gemini | cerebras | openrouter | ollama | deepseek | deepseek-native

def _auto_provider() -> str:
    """Pick best available provider based on OS + which API keys are set."""
    _sys_platform = platform.system()
    if _sys_platform == "Windows":
        ordered = ["ollama", "gemini", "groq", "cerebras", "openrouter"]
    elif _sys_platform == "Darwin":
        ordered = ["cerebras", "gemini", "groq", "openrouter"]
    else:  # Linux / other
        ordered = ["gemini", "groq", "cerebras", "openrouter"]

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
            return p          # ollama — no key required
        if os.getenv(required_key, "").strip():
            return p          # first provider with a key set
    return "gemini"           # last-resort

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
DOCS_DIR   = Path(__file__).parent / "user_documents"
BACKUP_DIR = Path(__file__).parent / "backups"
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
            vault_pin TEXT DEFAULT '',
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
        CREATE INDEX IF NOT EXISTS idx_bookmarks_user    ON bookmarks(user_id);
        CREATE INDEX IF NOT EXISTS idx_habits_user       ON habits(user_id);
        CREATE INDEX IF NOT EXISTS idx_habit_logs        ON habit_logs(habit_id, user_id, date);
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
            uploaded_at   TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
        -- ── Drawings ───────────────────────────────────────────────────────
        CREATE TABLE IF NOT EXISTS drawings (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            title         TEXT NOT NULL,
            content       TEXT DEFAULT '',
            category      TEXT DEFAULT 'General',
            created_at    TEXT DEFAULT (datetime('now')),
            updated_at    TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_drawings_user ON drawings(user_id);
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
        ("vault_pin",    "TEXT DEFAULT ''"),
    ]
    for col, typedef in migrations:
        if col not in existing:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col} {typedef}")
            
    # Migrate code_files to add category if not present
    existing_code = {row[1] for row in conn.execute("PRAGMA table_info(code_files)").fetchall()}
    if "category" not in existing_code:
        conn.execute("ALTER TABLE code_files ADD COLUMN category TEXT DEFAULT 'General'")
        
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

class TodoUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[str] = None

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
        "INSERT INTO todos (user_id,title,description,status,priority,due_date) VALUES (?,?,?,?,?,?)",
        (uid, todo.title, todo.description, todo.status, todo.priority, todo.due_date)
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
    return d

@app.delete("/api/notes/{note_id}")
def delete_note(note_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM notes WHERE id=? AND user_id=?", (note_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

@app.get("/api/notes/folders")
def get_folders(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT DISTINCT folder FROM notes WHERE user_id=?", (uid,)).fetchall()
    conn.close()
    return [r["folder"] for r in rows]

# ─── LEETCODE ─────────────────────────────────────────────────────────────────

class LCCreate(BaseModel):
    title: str
    url: str = ""
    difficulty: str = "Medium"
    status: str = "todo"
    tags: List[str] = []
    notes: str = ""

class LCUpdate(BaseModel):
    title: Optional[str] = None
    url: Optional[str] = None
    difficulty: Optional[str] = None
    status: Optional[str] = None
    tags: Optional[List[str]] = None
    notes: Optional[str] = None

@app.get("/api/leetcode")
def get_lc(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT * FROM leetcode WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
    conn.close()
    result = []
    for r in rows:
        d = dict(r)
        d["tags"] = json.loads(d["tags"])
        result.append(d)
    return result

@app.delete("/api/leetcode/{lc_id}", status_code=204)
def delete_lc(lc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM leetcode WHERE id=? AND user_id=?", (lc_id, uid))
    conn.commit()
    conn.close()

@app.post("/api/leetcode/auto-organize")
async def auto_organize_leetcode(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute("SELECT id, title FROM leetcode WHERE user_id=?", (uid,)).fetchall()
    if not rows:
        conn.close()
        return {"message": "No problems to organize"}

    problems = [{"id": str(r["id"]), "title": r["title"]} for r in rows]

    system_prompt = (
        "You are an expert algorithm classifier. You will receive a JSON list of LeetCode problems. "
        "Your task is to infer the core algorithmic topic or data structure for each problem (e.g., 'Dynamic Programming', 'Sliding Window', 'Two Pointers', 'Graph', 'Trees', 'Backtracking', etc.). "
        "Return ONLY a JSON dictionary where keys are the exact problem IDs (as strings) and values are a list containing up to 3 string tags. "
        "Do not include markdown blocks or any other text. Output strict JSON only."
    )

    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg()
    if not api_key and env_name:
        conn.close()
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(problems)}
        ],
        "temperature": 0.1,
    }

    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                ai_url,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json=payload,
                timeout=60.0
            )

        if resp.status_code != 200:
            detail = resp.json().get("error", {}).get("message", "AI API error")
            conn.close()
            raise HTTPException(status_code=502, detail=detail)

        data = resp.json()
        resp_text = data["choices"][0]["message"]["content"].strip()
        if resp_text.startswith("```json"):
            resp_text = resp_text[7:]
        elif resp_text.startswith("```"):
            resp_text = resp_text[3:]
        if resp_text.endswith("```"):
            resp_text = resp_text[:-3]

        mapping = json.loads(resp_text.strip())

        for p_id, tags in mapping.items():
            if isinstance(tags, list):
                tags = tags[:3]
                conn.execute(
                    "UPDATE leetcode SET tags=? WHERE id=? AND user_id=?",
                    (json.dumps(tags), int(p_id), uid)
                )
        conn.commit()
    except Exception as e:
        conn.close()
        print("Error auto-organizing leetcode:", e)
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail="Failed to organize with AI")

    conn.close()
    return {"message": "Auto-organized"}

@app.post("/api/leetcode")
def create_lc(lc: LCCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO leetcode (user_id,title,url,difficulty,status,tags,notes) VALUES (?,?,?,?,?,?,?)",
        (uid, lc.title, lc.url, lc.difficulty, lc.status, json.dumps(lc.tags), lc.notes)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM leetcode WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    d = dict(row)
    d["tags"] = json.loads(d["tags"])
    return d

@app.patch("/api/leetcode/{lc_id}")
def update_lc(lc_id: int, update: LCUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    lc = conn.execute("SELECT * FROM leetcode WHERE id=? AND user_id=?", (lc_id, uid)).fetchone()
    if not lc:
        raise HTTPException(status_code=404, detail="Not found")
    fields = {k: v for k, v in update.dict().items() if v is not None}
    if "tags" in fields:
        fields["tags"] = json.dumps(fields["tags"])
    fields["updated_at"] = datetime.now().isoformat()
    sets = ", ".join(f"{k}=?" for k in fields)
    conn.execute(f"UPDATE leetcode SET {sets} WHERE id=?", (*fields.values(), lc_id))
    conn.commit()
    row = conn.execute("SELECT * FROM leetcode WHERE id=?", (lc_id,)).fetchone()
    conn.close()
    d = dict(row)
    d["tags"] = json.loads(d["tags"])
    return d

@app.delete("/api/leetcode/{lc_id}")
def delete_lc(lc_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM leetcode WHERE id=? AND user_id=?", (lc_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

@app.get("/api/leetcode/fetch-meta")
async def fetch_lc_meta(url: str, uid: int = Depends(verify_token)):
    """Fetch LeetCode problem metadata (title, difficulty, tags) from the public GraphQL API."""
    m = re.search(r'leetcode\.com/problems/([^/?#]+)', url)
    if not m:
        raise HTTPException(status_code=400, detail="Invalid LeetCode URL")
    slug = m.group(1).strip("/")

    graphql_query = """
    query getQuestion($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        title
        difficulty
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
        raise HTTPException(status_code=404, detail="Problem not found — check the URL")

    return {
        "title": data["title"],
        "difficulty": data["difficulty"],
        "tags": [t["name"] for t in data.get("topicTags", [])],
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
    return dict(row)

@app.delete("/api/bookmarks/{bm_id}")
def delete_bookmark(bm_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM bookmarks WHERE id=? AND user_id=?", (bm_id, uid))
    conn.commit()
    conn.close()
    return {"message": "Deleted"}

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
    notes_count = conn.execute("""
        SELECT COUNT(*) as cnt FROM notes 
        WHERE user_id=? 
          AND UPPER(folder) NOT IN ('HLD', 'LLD', 'SYSTEM DESIGN')
          AND NOT (
            tags LIKE '%"hld"%' 
            OR tags LIKE '%"lld"%' 
            OR tags LIKE '%"system design"%'
          )
    """, (uid,)).fetchone()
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
    category: Optional[str] = "General"

class CodeFileUpdate(BaseModel):
    name: Optional[str] = None
    language: Optional[str] = None
    content: Optional[str] = None
    category: Optional[str] = None

@app.get("/api/code/files")
def list_code_files(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC",
        (uid,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/code/files", status_code=201)
def create_code_file(body: CodeFileCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO code_files (user_id, name, language, content, category) VALUES (?,?,?,?,?)",
        (uid, body.name, body.language, body.content, body.category)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM code_files WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)

@app.get("/api/code/files/{file_id}")
def get_code_file(file_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM code_files WHERE id=? AND user_id=?", (file_id, uid)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "File not found")
    return dict(row)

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
    category = body.category if body.category is not None else row["category"]
    conn.execute(
        "UPDATE code_files SET name=?, language=?, content=?, category=?, updated_at=datetime('now') WHERE id=? AND user_id=?",
        (name, language, content, category, file_id, uid)
    )
    conn.commit()
    row = conn.execute("SELECT * FROM code_files WHERE id=?", (file_id,)).fetchone()
    conn.close()
    return dict(row)

@app.delete("/api/code/files/{file_id}", status_code=204)
def delete_code_file(file_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM code_files WHERE id=? AND user_id=?", (file_id, uid))
    conn.commit()
    conn.close()

@app.post("/api/code/auto-organize")
async def auto_organize_code_files(uid: int = Depends(verify_token)):
    conn = get_db()
    files = conn.execute(
        "SELECT id, name, language, content FROM code_files WHERE user_id=?",
        (uid,)
    ).fetchall()
    
    if not files:
        conn.close()
        return []
    
    # Resolve AI config
    provider, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg()
    if not api_key:
        conn.close()
        raise HTTPException(status_code=503, detail="AI Provider is not configured. Please set AI_PROVIDER and API keys in your .env file.")
    
    # Build prompt with first 800 chars of each file
    prompt_files = []
    for f in files:
        snippet = (f["content"] or "")[:800]
        prompt_files.append({
            "id": f["id"],
            "name": f["name"],
            "language": f["language"],
            "snippet": snippet
        })
    
    system_prompt = (
        "You are an AI code organizer. Categorize the user's code files into high-quality, relevant topic names "
        "(e.g., 'LeetCode Solutions', 'Concurrency & Multithreading', 'Algorithms', 'Data Structures', 'Backend Development', 'Frontend Development', 'General Scripts', etc.). "
        "Choose category names that are short (1-4 words) and descriptive. "
        "Return ONLY a flat JSON object where the keys are file IDs (as strings) and the values are their assigned category names. "
        "Do not include markdown code block formatting (like ```json). Respond with pure raw JSON text."
    )
    
    user_prompt = f"Categorize these files:\n{json.dumps(prompt_files)}"
    
    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        "max_tokens": 1024,
        "temperature": 0.3,
    }
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                ai_url,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json=payload,
                timeout=60.0
            )
        
        if resp.status_code != 200:
            detail = resp.json().get("error", {}).get("message", "AI API error")
            raise HTTPException(status_code=502, detail=f"AI API returned error: {detail}")
            
        data = resp.json()
        content = data["choices"][0]["message"]["content"].strip()
        
        if content.startswith("```"):
            content = content.replace("```json", "").replace("```", "").strip()
            
        mapping = json.loads(content)
        
        for fid_str, category in mapping.items():
            try:
                fid = int(fid_str)
                conn.execute(
                    "UPDATE code_files SET category=?, updated_at=datetime('now') WHERE id=? AND user_id=?",
                    (str(category).strip(), fid, uid)
                )
            except ValueError:
                continue
        conn.commit()
    except json.JSONDecodeError:
        conn.close()
        raise HTTPException(status_code=502, detail="AI returned invalid JSON mapping.")
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=500, detail=f"Failed to auto-organize: {str(e)}")
        
    rows = conn.execute(
        "SELECT id, name, language, category, updated_at, created_at FROM code_files WHERE user_id=? ORDER BY updated_at DESC",
        (uid,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]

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

@app.post("/api/ai/chat")
async def ai_chat(req: ChatRequest, uid: int = Depends(verify_token)):
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(req.provider, req.model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    messages = []
    if req.system:
        messages.append({"role": "system", "content": req.system})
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
    return {"content": content}


@app.post("/api/ai/chat/stream")
async def ai_chat_stream(req: ChatRequest, uid: int = Depends(verify_token)):
    """SSE endpoint — streams tokens from the configured AI provider."""
    _, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg(req.provider, req.model)
    if not api_key and env_name:
        raise HTTPException(status_code=503, detail=f"{env_name} not configured")

    messages = []
    if req.system:
        messages.append({"role": "system", "content": req.system})
    messages.extend(req.messages)

    payload = {
        "model": ai_model,
        "messages": messages,
        "max_tokens": 1024,
        "temperature": 0.7,
        "stream": True,
    }

    async def event_generator():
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
    # ── JOURNAL ───────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_journal","description":"Get recent journal entries with mood and content.","parameters":{"type":"object","properties":{"limit":{"type":"integer","description":"Number of recent entries to return, default 7"}},"required":[]}}},
    {"type":"function","function":{"name":"write_journal","description":"Write or update today's (or any date's) journal entry. If an entry exists for that date it will be updated.","parameters":{"type":"object","properties":{"date":{"type":"string","description":"YYYY-MM-DD, defaults to today"},"mood":{"type":"string","enum":["great","good","okay","tired","rough"]},"content":{"type":"string","description":"The journal entry text"}},"required":["content"]}}},
    # ── FLASHCARDS ────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_flashcards","description":"Get all flashcards. ease<3=Learning, ease>=3=Mastered. Use tag filter to get topic-specific cards.","parameters":{"type":"object","properties":{"tag":{"type":"string","description":"Optional tag to filter by"}},"required":[]}}},
    {"type":"function","function":{"name":"create_flashcard","description":"Create a single flashcard.","parameters":{"type":"object","properties":{"front":{"type":"string","description":"Question or prompt side"},"back":{"type":"string","description":"Answer side"},"tags":{"type":"string","description":"Comma-separated tags e.g. 'BGP,networking'"}},"required":["front","back"]}}},
    {"type":"function","function":{"name":"create_flashcards_bulk","description":"Create multiple flashcards at once. ALWAYS use this when generating study cards for a topic — do not call create_flashcard in a loop.","parameters":{"type":"object","properties":{"cards":{"type":"array","items":{"type":"object","properties":{"front":{"type":"string"},"back":{"type":"string"},"tags":{"type":"string"}},"required":["front","back"]},"description":"Array of flashcard objects"}},"required":["cards"]}}},
    # ── PREP CHECKLIST ────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_prep","description":"Get the full interview prep checklist with categories, items, and done status. Shows overall completion %.","parameters":{"type":"object","properties":{},"required":[]}}},
    {"type":"function","function":{"name":"toggle_prep_item","description":"Mark a prep checklist item as done or not done. Call get_prep first to find the item ID.","parameters":{"type":"object","properties":{"id":{"type":"integer"},"done":{"type":"boolean"}},"required":["id","done"]}}},
    # ── FULL CONTEXT ──────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"get_full_context","description":"Get a complete snapshot of ALL dashboard data: todos, habits, LeetCode, prep checklist %, recent journal mood, flashcard counts. Use this for daily briefings, 'how am I doing', or 'what should I focus on' questions.","parameters":{"type":"object","properties":{},"required":[]}}},
    # ── NAVIGATION ────────────────────────────────────────────────────────────
    {"type":"function","function":{"name":"open_dashboard_page","description":"Navigate the user's view to a specific page or view in the Base Camp dashboard. Pages include: 'home' (Overview), 'todos' (Kanban), 'notes', 'leetcode', 'hld' (System Design), 'bookmarks', 'gmail', 'notion', 'editor' (Code Editor), 'pomodoro', 'habits', 'prep' (Checklist), 'journal', 'flashcards', 'documents', 'timetable', 'profile', 'draw' (Drawing Board). You can also specify an optional search or item ID to select/open a specific note, task, design, or email (e.g. 'uber' or note ID).","parameters":{"type":"object","properties":{"page":{"type":"string","description":"The target page ID to open"},"item_id":{"type":"string","description":"Optional title or topic name to select/highlight on that page, e.g. 'uber' or 'Consistent Hashing'"}},"required":["page"]}}},
]


async def execute_tool(name: str, args: dict, uid: int) -> str:
    conn = get_db()
    try:
        # ── READ ──────────────────────────────────────────────────────────────
        if name == "open_dashboard_page":
            page = args.get("page")
            item_id = args.get("item_id", "")
            return json.dumps({
                "status": "success",
                "message": f"Successfully navigated user to {page} page" + (f" and highlighted item '{item_id}'" if item_id else "")
            })

        elif name == "get_todos":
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

    system = (req.system or "") + f"\n\nToday is {today}.\n\nIMPORTANT: When the user asks anything about interviews, recruiters, offers, job schedules, companies contacting them, or email — ALWAYS call get_emails first. Include the gmail_link from the results so the user can open the email directly." + memory_context

    messages: list = [{"role": "system", "content": system}]
    messages.extend(req.messages)

    async def event_stream():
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

            messages.append(msg)  # keep conversation going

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
                            item = parsed.get("item", {})
                            summary = item.get("title") or item.get("url") or "done"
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

class FlashcardUpdateBody(BaseModel):
    ease: Optional[int] = None
    front: Optional[str] = None
    back: Optional[str] = None
    tags: Optional[str] = None

@app.get("/api/flashcards")
def get_flashcards(uid: int = Depends(verify_token)):
    conn = get_db()
    count = conn.execute("SELECT COUNT(*) as c FROM flashcards WHERE user_id=?", (uid,)).fetchone()["c"]
    if count == 0:
        defaults = [
            (
                "How does `this` behave in JavaScript arrow functions compared to regular functions?",
                "Arrow functions do not have their own `this` context. Instead, they inherit `this` lexically from the enclosing scope at the time they are defined.\n\n```javascript\nconst obj = {\n  name: 'Alice',\n  regular: function() { console.log(this.name); }, // 'Alice'\n  arrow: () => { console.log(this.name); } // undefined (or window.name)\n};\n```",
                "javascript, syntax, scope"
            ),
            (
                "Write a Python list comprehension to filter even numbers and square them from a list `nums = [1, 2, 3, 4, 5]`.",
                "```python\nnums = [1, 2, 3, 4, 5]\nsquared_evens = [x**2 for x in nums if x % 2 == 0]\n# Output: [4, 16]\n```",
                "python, syntax, basics"
            ),
            (
                "How do you perform cleanup (e.g., unsubscribing from a socket) in a React `useEffect` hook?",
                "Return a cleanup function from the `useEffect` callback. React will execute this function when the component unmounts or before re-running the effect on dependency changes.\n\n```javascript\nuseEffect(() => {\n  const sub = api.subscribe();\n  return () => {\n    sub.unsubscribe(); // Cleanup function\n  };\n}, []);\n```",
                "react, hooks, javascript"
            ),
            (
                "What does a `LEFT JOIN` do in SQL?",
                "Returns all records from the left table, and the matched records from the right table. If there is no match, the result is `NULL` from the right side.\n\n```sql\nSELECT users.name, orders.amount\nFROM users\nLEFT JOIN orders ON users.id = orders.user_id;\n```",
                "sql, database, database-queries"
            ),
            (
                "What is the difference between `*args` and `**kwargs` in Python function signatures?",
                "• `*args` allows a function to accept any number of positional arguments (passed as a tuple).\n• `**kwargs` allows accepting any number of keyword/named arguments (passed as a dictionary).\n\n```python\ndef my_func(*args, **kwargs):\n    print(args)   # (1, 2)\n    print(kwargs) # {'a': 3, 'b': 4}\n\nmy_func(1, 2, a=3, b=4)\n```",
                "python, syntax, functions"
            )
        ]
        for front, back, tags in defaults:
            conn.execute("INSERT INTO flashcards (user_id, front, back, tags) VALUES (?,?,?,?)", (uid, front, back, tags))
        conn.commit()
    rows = [dict(r) for r in conn.execute("SELECT * FROM flashcards WHERE user_id=? ORDER BY ease, created_at", (uid,)).fetchall()]
    conn.close()
    return rows

@app.post("/api/flashcards")
def add_flashcard(body: FlashcardBody, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("INSERT INTO flashcards (user_id,front,back,tags) VALUES (?,?,?,?)", (uid, body.front, body.back, body.tags))
    conn.commit(); conn.close(); return {"message": "ok"}

@app.put("/api/flashcards/{card_id}")
def update_flashcard(card_id: int, body: FlashcardUpdateBody, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM flashcards WHERE id=? AND user_id=?", (card_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Flashcard not found")
    
    fields = {k: v for k, v in body.dict(exclude_unset=True).items() if v is not None}
    if fields:
        set_clause = ", ".join([f"{k}=?" for k in fields])
        conn.execute(f"UPDATE flashcards SET {set_clause} WHERE id=? AND user_id=?", (*fields.values(), card_id, uid))
        conn.commit()
    conn.close()
    return {"message": "ok"}

@app.delete("/api/flashcards/{card_id}", status_code=204)
def delete_flashcard(card_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM flashcards WHERE id=? AND user_id=?", (card_id, uid))
    conn.commit(); conn.close()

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


# ─── FULL-TEXT SEARCH ─────────────────────────────────────────────────────────

@app.get("/api/search")
def search_all(q: str, uid: int = Depends(verify_token)):
    if not q or len(q.strip()) < 2:
        return {"results": []}
    conn = get_db()
    like = f"%{q}%"
    results = []

    # Todos
    for r in conn.execute(
        "SELECT id,'todo' as type,title,description as snippet FROM todos WHERE user_id=? AND (title LIKE ? OR description LIKE ?) LIMIT 10",
        (uid, like, like)
    ).fetchall():
        results.append(dict(r))

    # Notes
    for r in conn.execute(
        "SELECT id,'note' as type,title,content as snippet FROM notes WHERE user_id=? AND (title LIKE ? OR content LIKE ?) LIMIT 10",
        (uid, like, like)
    ).fetchall():
        results.append(dict(r))

    # Flashcards
    for r in conn.execute(
        "SELECT id,'flashcard' as type,front as title,back as snippet FROM flashcards WHERE user_id=? AND (front LIKE ? OR back LIKE ?) LIMIT 10",
        (uid, like, like)
    ).fetchall():
        results.append(dict(r))

    # Journal
    for r in conn.execute(
        "SELECT id,'journal' as type,title,content as snippet FROM journal WHERE user_id=? AND (title LIKE ? OR content LIKE ?) LIMIT 10",
        (uid, like, like)
    ).fetchall():
        results.append(dict(r))

    # LeetCode
    for r in conn.execute(
        "SELECT id,'leetcode' as type,title,notes as snippet FROM leetcode WHERE user_id=? AND (title LIKE ? OR notes LIKE ?) LIMIT 10",
        (uid, like, like)
    ).fetchall():
        results.append(dict(r))

    # Habits
    for r in conn.execute(
        "SELECT id,'habit' as type,name as title,'' as snippet FROM habits WHERE user_id=? AND name LIKE ? LIMIT 5",
        (uid, like)
    ).fetchall():
        results.append(dict(r))

    conn.close()
    # Trim snippet to 120 chars
    for r in results:
        if r.get("snippet") and len(r["snippet"]) > 120:
            r["snippet"] = r["snippet"][:120] + "…"
    return {"results": results}


# ─── DOCUMENT VAULT ───────────────────────────────────────────────────────────

ALLOWED_MIME_PREFIXES = ("image/", "application/pdf", "text/", "application/msword",
                         "application/vnd.", "application/zip")

@app.get("/api/documents")
def list_documents(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = [dict(r) for r in conn.execute(
        "SELECT * FROM documents WHERE user_id=? ORDER BY uploaded_at DESC", (uid,)
    ).fetchall()]
    conn.close()
    return rows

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






async def _analyze_document_internal(doc_id: int, uid: int):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM documents WHERE id=? AND user_id=?", (doc_id, uid)
    ).fetchone()
    conn.close()
    if not row:
        raise Exception("Document not found")

    path = DOCS_DIR / row["filename"]
    if not path.exists():
        raise Exception("File missing on disk")

    file_type = row["file_type"] or ""

    # ── Extract text content ─────────────────────────────────────────────────
    text_content = ""
    if file_type.startswith("text/") or file_type in ("application/json", "application/javascript"):
        try:
            text_content = path.read_text(errors="ignore")[:6000]
        except Exception:
            pass
    elif file_type == "application/pdf":
        try:
            import pdfplumber
            with pdfplumber.open(str(path)) as pdf:
                pages_text = []
                for page in pdf.pages[:8]:
                    t = page.extract_text()
                    if t:
                        pages_text.append(t)
                text_content = "\n".join(pages_text)[:6000]
        except ImportError:
            raw = path.read_bytes()
            text_content = raw.decode("latin-1", errors="ignore")
            lines = [l.strip() for l in text_content.splitlines() if len(l.strip()) > 3 and l.strip().isprintable()]
            text_content = "\n".join(lines[:300])[:4000]
        except Exception:
            pass

    if not text_content.strip():
        # Fallback to filename classification if text content couldn't be extracted
        text_content = f"No text content could be extracted. Please categorize using filename."

    # ── Call AI ──────────────────────────────────────────────────────────────
    ai_url, api_key, ai_model, env_name = _ai_cfg()
    if not api_key:
        raise Exception("AI not configured")

    CATEGORIES = ["Resume", "Certificate", "ID", "Academic", "Finance", "Medical", "Other"]
    system_prompt = (
        "You are a document classification assistant. "
        "Analyse the provided document text and filename and respond ONLY with a JSON object (no markdown, no explanation) "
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
        raise Exception("AI API error")

    raw = resp.json()["choices"][0]["message"]["content"].strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        result = json.loads(raw)
    except Exception:
        raise Exception(f"AI returned invalid JSON: {raw[:200]}")

    category    = result.get("category", "Other")
    description = result.get("description", "")
    tags        = result.get("tags", [])
    if isinstance(tags, list):
        tags_str = ", ".join(str(t) for t in tags)
    else:
        tags_str = str(tags)

    conn = get_db()
    conn.execute(
        "UPDATE documents SET category=?, description=? WHERE id=? AND user_id=?",
        (category, f"{description}\nTags: {tags_str}" if tags_str else description, doc_id, uid)
    )
    conn.commit()
    updated = dict(conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone())
    conn.close()

    return {"category": category, "description": description, "tags": tags, "document": updated}


@app.post("/api/documents/{doc_id}/analyze")
async def analyze_document(doc_id: int, uid: int = Depends(verify_token)):
    try:
        res = await _analyze_document_internal(doc_id, uid)
        return res
    except Exception as e:
        raise HTTPException(500, str(e))


class VaultPinBody(BaseModel):
    pin: str


@app.get("/api/documents/vault-status")
def get_vault_status(uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT vault_pin FROM users WHERE id=?", (uid,)).fetchone()
    conn.close()
    has_pin = bool(row and row["vault_pin"])
    return {"has_pin": has_pin}


@app.post("/api/documents/set-vault-pin")
def set_vault_pin(body: VaultPinBody, uid: int = Depends(verify_token)):
    if not body.pin.isdigit() or len(body.pin) != 4:
        raise HTTPException(400, "PIN must be a 4-digit number")
    
    hashed = hashlib.sha256(body.pin.encode("utf-8")).hexdigest()
    
    conn = get_db()
    conn.execute("UPDATE users SET vault_pin=? WHERE id=?", (hashed, uid))
    conn.commit()
    conn.close()
    return {"ok": True, "message": "Vault PIN set successfully"}


@app.post("/api/documents/verify-vault-pin")
def verify_vault_pin(body: VaultPinBody, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT vault_pin FROM users WHERE id=?", (uid,)).fetchone()
    conn.close()
    
    if not row or not row["vault_pin"]:
        raise HTTPException(400, "No vault PIN set for this user")
        
    hashed = hashlib.sha256(body.pin.encode("utf-8")).hexdigest()
    if hashed == row["vault_pin"]:
        return {"ok": True}
    else:
        raise HTTPException(401, "Invalid PIN")


@app.post("/api/documents/auto-organize")
async def auto_organize_documents(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id FROM documents WHERE user_id=?", (uid,)
    ).fetchall()
    doc_ids = [r["id"] for r in rows]
    conn.close()
    
    success_count = 0
    for doc_id in doc_ids:
        try:
            await _analyze_document_internal(doc_id, uid)
            success_count += 1
        except Exception as e:
            print(f"Failed to auto-organize document {doc_id}: {e}")
            
    conn = get_db()
    updated_docs = [dict(r) for r in conn.execute(
        "SELECT * FROM documents WHERE user_id=? ORDER BY uploaded_at DESC", (uid,)
    ).fetchall()]
    conn.close()
    return {"message": f"Successfully organized {success_count} documents", "documents": updated_docs}


class DrawingCreate(BaseModel):
    title: str
    content: str = ""
    category: Optional[str] = "General"


class DrawingUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    category: Optional[str] = None


@app.get("/api/drawings")
def list_drawings(uid: int = Depends(verify_token)):
    conn = get_db()
    rows = conn.execute(
        "SELECT id, title, category, updated_at, created_at FROM drawings WHERE user_id=? ORDER BY updated_at DESC",
        (uid,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.post("/api/drawings", status_code=201)
def create_drawing(body: DrawingCreate, uid: int = Depends(verify_token)):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO drawings (user_id, title, content, category) VALUES (?,?,?,?)",
        (uid, body.title, body.content, body.category)
    )
    conn.commit()
    row = conn.execute("SELECT id, title, category, updated_at, created_at FROM drawings WHERE id=?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)


@app.get("/api/drawings/{drawing_id}")
def get_drawing(drawing_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Drawing not found")
    return dict(row)


@app.put("/api/drawings/{drawing_id}")
def update_drawing(drawing_id: int, body: DrawingUpdate, uid: int = Depends(verify_token)):
    conn = get_db()
    row = conn.execute("SELECT * FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Drawing not found")
    
    title    = body.title    if body.title    is not None else row["title"]
    content  = body.content  if body.content  is not None else row["content"]
    category = body.category if body.category is not None else row["category"]
    
    conn.execute(
        "UPDATE drawings SET title=?, content=?, category=?, updated_at=datetime('now') WHERE id=? AND user_id=?",
        (title, content, category, drawing_id, uid)
    )
    conn.commit()
    updated = conn.execute("SELECT id, title, category, updated_at, created_at FROM drawings WHERE id=?", (drawing_id,)).fetchone()
    conn.close()
    return dict(updated)


@app.delete("/api/drawings/{drawing_id}", status_code=204)
def delete_drawing(drawing_id: int, uid: int = Depends(verify_token)):
    conn = get_db()
    conn.execute("DELETE FROM drawings WHERE id=? AND user_id=?", (drawing_id, uid))
    conn.commit()
    conn.close()


@app.post("/api/drawings/auto-organize")
async def auto_organize_drawings(uid: int = Depends(verify_token)):
    conn = get_db()
    drawings = conn.execute(
        "SELECT id, title FROM drawings WHERE user_id=?", (uid,)
    ).fetchall()
    
    if not drawings:
        conn.close()
        return []
        
    provider, ai_url, api_key, ai_model, env_name = _resolve_ai_cfg()
    if not api_key:
        conn.close()
        raise HTTPException(status_code=503, detail="AI Provider is not configured. Please set AI_PROVIDER and API keys in your .env file.")
        
    prompt_items = [{"id": d["id"], "title": d["title"]} for d in drawings]
    
    system_prompt = (
        "You are an AI drawing board organizer. Group the user's drawings into logical, clean topic categories based "
        "ONLY on their titles (e.g. 'Sketches', 'System Architecture', 'Flowcharts', 'UI Wireframes', 'General Drawings', etc.). "
        "Choose category names that are short (1-4 words) and descriptive. "
        "You DO NOT have access to the drawing contents. "
        "Return ONLY a flat JSON object where keys are drawing IDs (as strings) and values are assigned category names. "
        "Do not include markdown or code block formatting (like ```json). Respond with pure raw JSON text."
    )
    
    payload = {
        "model": ai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Categorize these drawing titles:\n{json.dumps(prompt_items)}"}
        ],
        "max_tokens": 1024,
        "temperature": 0.3
    }
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                ai_url,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json=payload,
                timeout=60.0
            )
            
        if resp.status_code != 200:
            detail = resp.json().get("error", {}).get("message", "AI API error")
            raise HTTPException(status_code=502, detail=f"AI API returned error: {detail}")
            
        content = resp.json()["choices"][0]["message"]["content"].strip()
        if content.startswith("```"):
            content = content.replace("```json", "").replace("```", "").strip()
            
        mapping = json.loads(content)
        
        for fid_str, category in mapping.items():
            try:
                fid = int(fid_str)
                conn.execute(
                    "UPDATE drawings SET category=?, updated_at=datetime('now') WHERE id=? AND user_id=?",
                    (str(category).strip(), fid, uid)
                )
            except ValueError:
                continue
        conn.commit()
    except json.JSONDecodeError:
        conn.close()
        raise HTTPException(status_code=502, detail="AI returned invalid JSON mapping.")
    except Exception as e:
        conn.close()
        raise HTTPException(500, detail=f"Failed to auto-organize drawings: {str(e)}")
        
    rows = conn.execute(
        "SELECT id, title, category, updated_at, created_at FROM drawings WHERE user_id=? ORDER BY updated_at DESC",
        (uid,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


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
