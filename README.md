<div align="center">

# Green Room

**Prep before the spotlight.**

A local-first workspace for technical interview prep: LeetCode tracking, coding patterns, flashcards,
system-design notes, a multi-language code runner, a job and resume tracker, and an AI coach that
answers from your own notes. It runs on your machine, and your data stays in one SQLite file.

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org)
[![SQLite](https://img.shields.io/badge/SQLite-FTS5-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org)
[![Ollama](https://img.shields.io/badge/AI-Ollama%20or%20OpenAI--compatible-000000?logo=ollama&logoColor=white)](https://ollama.com)

</div>

> The project's codename is **BaseCamp**. The launch scripts, service worker cache and some storage keys still use that name. The app itself is branded Green Room.

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Data and privacy](#data-and-privacy)
- [Project structure](#project-structure)

---

## Features

### Practice

<table>
<tr>
<td width="50%" valign="top">

**LeetCode tracker**
- Add a problem by URL, `#number` or title. Difficulty, tags and the description are fetched from leetcode.com.
- Progress ring, stats, and filters by difficulty, status and tag.
- A workspace for each problem: Monaco editor, notes and colour highlights on individual lines, and a Markdown "Approach & Notes" panel. Everything autosaves.
- **Code Solution (.cpp)** creates a C++ starter file in the code editor.

</td>
<td width="50%" valign="top">

**Daily LeetCode gate**
- Once a day the backend picks one unsolved problem from *your* list.
- The dashboard is blurred until you mark that problem solved. The AI assistant stays usable.
- Marking it solved also sets the problem's status to done.

</td>
</tr>
<tr>
<td valign="top">

**Coding patterns**
- Pattern snippets grouped in folders. Drag a pattern onto a folder to move it.
- Monaco editor with a language picker, line notes and highlights.
- A **Concepts** tab for quick "learned something new" entries, saved as flashcards.

</td>
<td valign="top">

**Flashcards**
- Decks: All, Concepts, Learning and Mastered.
- Flip cards in shuffled order and rate each one Again, Good or Easy.
- Keyboard shortcuts: arrow keys to move, Space to flip, `1`/`2`/`3` to rate.

</td>
</tr>
<tr>
<td valign="top">

**System design (HLD and LLD)**
- Separate HLD and LLD spaces with a Monaco Markdown editor and live **Mermaid** diagrams.
- Starter write-ups for a URL shortener, a web crawler, a ride-hailing service and a chat app, plus Mermaid diagram templates.
- Status per topic (todo, studying, mastered).
- A capacity estimator: from DAU, read/write ratio, payload size, retention and replication it works out QPS and storage.
- A comparison-table builder and image upload.

</td>
<td valign="top">

**Code editor and runner**
- A file library with categories, search and tabs. Monaco supports 15 languages.
- **Run** Python, JavaScript, C, C++, Java and Bash using the compilers and interpreters on your machine.
- Snippet completions, editor settings, autosave and <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>S</kbd>.
- **AI dry run** for files named after a tracked LeetCode problem. It produces a step-by-step trace in table form and can save it to the problem's notes.

</td>
</tr>
</table>

### Write and organise

<table>
<tr>
<td width="50%" valign="top">

**Notes**
- Folders, drag-and-drop between them, and autosave.
- Markdown with slash commands, tables, a table of contents and image upload.
- Mermaid rendering in preview, and `.mmd` file import.

</td>
<td width="50%" valign="top">

**Drawing board**
- **Excalidraw** boards grouped by category, with autosave.
- The canvas follows the dashboard's light or dark theme.
- Import and export `.excalidraw` files.

</td>
</tr>
<tr>
<td valign="top">

**Bookmarks**
- Preset categories, favicons, search and filters.
- Download a page snapshot. The fetch happens on the server, which refuses private and loopback addresses.
- Export all bookmarks as JSON.

</td>
<td valign="top">

**Global search**
- <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> searches your content using SQLite FTS5, with a `LIKE` fallback.
- Choosing a result jumps straight to the item for LeetCode problems, bookmarks and resumes.

</td>
</tr>
</table>

### Career

<table>
<tr>
<td width="50%" valign="top">

**Job tracker**
- A compact table of company, date applied and stage. Stages: Applied, Assessment, Interviewing, Offer, Rejected.
- Edit inline. Totals for all, active and offers.

</td>
<td width="50%" valign="top">

**Resumes**
- Upload several PDF, DOC or DOCX files (up to 10 MB each), including by drag-and-drop.
- Tags, suggested tags and a tag filter.
- In-app PDF preview and download.

</td>
</tr>
</table>

### Everywhere

- **AI assistant**: a floating chat panel on every page that streams answers. Each question is grounded with the five most relevant chunks from your notes, HLD/LLD notes and bookmarks (local retrieval-augmented generation).
- **Daily recap**: the home page shows an AI summary of today's activity. It is regenerated only when that activity changes.
- **Pomodoro timer**: presets of 25/5, 50/10 and 15/3 minutes, or custom. It plays a sound, can send desktop notifications, and keeps its state across reloads.
- **Themes**: Dark (the default) and Soft Light.
- **Accounts**: multi-user and local only. Every record belongs to a user.
- **Works offline (production builds)**: a service worker caches the app and API reads, and changes made offline are queued and replayed when you reconnect.

---

## Architecture

```mermaid
flowchart LR
  subgraph browser["Browser"]
    SPA["React SPA<br/>Vite + Tailwind"]
    SW["Service worker<br/>+ offline write queue"]
  end

  subgraph local["Your machine"]
    API["FastAPI backend<br/>:8000"]
    DB[("SQLite<br/>backend/dashboard.db")]
    FTS["FTS5 search index"]
    VEC["rag.py<br/>embeddings table"]
    FILES[/"Uploads and backups<br/>backend/*"/]
    RUN["Code runner<br/>python · node · gcc/g++ · javac · bash"]
    OLLAMA["Ollama<br/>:11434"]
  end

  CLOUD["Cloud LLM (optional)<br/>Groq · Gemini · Cerebras<br/>OpenRouter · DeepSeek"]
  LC["leetcode.com<br/>problem metadata"]

  SPA -->|"HTTPS :5174<br/>/api proxied by Vite"| API
  SPA <--> SW
  API --> DB
  DB --- FTS
  DB --- VEC
  API --> FILES
  API --> RUN
  API -->|"chat · recap · dry run"| OLLAMA
  API -.->|"when AI_PROVIDER is a cloud provider"| CLOUD
  API -.->|"add / sync problem"| LC
```

**AI assistant request path**

```mermaid
sequenceDiagram
  participant UI as FloatingAI (browser)
  participant API as FastAPI /api/ai/chat/stream
  participant RAG as rag.py
  participant LLM as LLM (Ollama or cloud)

  UI->>API: messages + system prompt (Bearer token)
  API->>RAG: search(user, latest message, k=5)
  RAG-->>API: top chunks from notes, HLD/LLD notes, bookmarks
  API->>LLM: OpenAI-compatible chat completion (stream)
  LLM-->>API: tokens
  API-->>UI: Server-Sent Events (delta)
```

- **Every provider goes through the same OpenAI-compatible `/chat/completions` call.** To switch provider you change environment variables, not code.
- **Embeddings come from `sentence-transformers` (`all-MiniLM-L6-v2`) when it is installed.** Otherwise a dependency-free hashed bag-of-words vector is used. Vectors are stored in the same SQLite file and searched by brute-force cosine similarity, which is plenty at personal scale.
- **Notes, HLD/LLD notes and bookmarks are re-indexed automatically** whenever they are created, updated or deleted. To rebuild the whole index, run `python scripts/backfill_embeddings.py`.

---

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite 5 (HTTPS dev server via `@vitejs/plugin-basic-ssl`), Tailwind CSS 3, Framer Motion, lucide-react |
| Editors and rendering | Monaco (`@monaco-editor/react`), Excalidraw, Mermaid, `react-markdown` + `remark-gfm` |
| Backend | FastAPI, Uvicorn, Pydantic v2, httpx, python-dotenv, aiofiles, pdfplumber |
| Data | SQLite in WAL mode with an FTS5 search index; optional Turso (libSQL) |
| AI | Ollama, or any OpenAI-compatible provider (Groq, Gemini, Cerebras, OpenRouter, DeepSeek); optional `sentence-transformers` + `numpy` for embeddings |

---

## Quick start

### Prerequisites

- **Python 3.10+** and **Node.js 18+**
- **[Ollama](https://ollama.com)** (recommended, for fully local AI), with a model pulled: `ollama pull llama3.2`
  - Alternatively, use an API key for one of the cloud providers (see [Configuration](#configuration)).
- To use the code runner: whichever of `python`, `node`, `gcc`/`g++`, `javac`/`java` and `bash` you want to run code with.

```bash
git clone https://github.com/Vidhu3110/basecamp.git
cd basecamp
```

### Windows (`start.bat` / `start.ps1`)

```powershell
copy .env.example backend\.env      # optional, edit to choose an AI provider
.\start.bat                         # same as: powershell -ExecutionPolicy Bypass -File .\start.ps1
```

`start.ps1` stops any earlier dashboard servers, then opens two PowerShell windows:
- the **backend** on port 8000;
- the **frontend** on port 5174.

Each window installs its dependencies first. Pass `-NoInstall` for faster restarts: `.\start.ps1 -NoInstall`.

If `backend\.env` sets `AI_PROVIDER=ollama`, the script also starts Ollama when it is not already running. It pulls `AI_MODEL` too, if that is set.

`Launch Dashboard.bat` is an alternative launcher you can double-click. It uses `cmd` windows, binds the backend to `127.0.0.1` and opens the browser for you.

### macOS / Linux (`start.sh`)

```bash
cp .env.example backend/.env        # optional, edit to choose an AI provider
bash start.sh
```

`start.sh` works as follows:
- **Before starting:** it installs the Python and Node dependencies and stops earlier `uvicorn main:app` and `vite` processes.
- **Running:** it starts both servers and opens the browser.
- **Stopping:** press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop both servers.

> `start.sh` installs into whichever `pip` it finds first. Activate a virtualenv first if you want an isolated install.

### Manual start

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

### Open the app

- **App:** **https://localhost:5174**. The dev server uses a self-signed certificate, so accept the browser warning once.
- **API docs (Swagger UI):** http://localhost:8000/docs
- **First login:** choose **Register** on the login screen. Accounts are local; there is no email and no verification.
- **Other devices on your LAN:** the launchers bind to `0.0.0.0`, so phones and tablets can use `https://<your-LAN-IP>:5174`.

### Optional extras

| Extra | Install | Enables |
|---|---|---|
| Semantic embeddings | `pip install sentence-transformers numpy` | MiniLM vectors for the assistant's retrieval instead of hashed keywords. The model downloads on first use. |
| Turso / libSQL | `pip install libsql-experimental` and set `TURSO_*` | A hosted libSQL database instead of the local file |

---

## Configuration

Copy [`.env.example`](.env.example) to `backend/.env`. The backend reads `backend/.env` first and then a root `.env`. Every variable is optional: with none set, the backend uses Ollama and the local SQLite file.

| Variable | Default | Purpose |
|---|---|---|
| `AI_PROVIDER` | `ollama` (auto) | One of `ollama`, `groq`, `gemini`, `cerebras`, `openrouter`, `deepseek` (DeepSeek via OpenRouter), `deepseek-native` |
| `AI_MODEL` | per provider | Overrides the model for the active provider. Defaults: `llama3.2` (Ollama), `llama-3.3-70b-versatile` (Groq), `gemini-2.0-flash`, `gpt-oss-120b` (Cerebras), `meta-llama/llama-3.1-8b-instruct:free` (OpenRouter), `deepseek/deepseek-r1:free`, `deepseek-chat` |
| `OLLAMA_URL` | `http://localhost:11434` | Base URL of your Ollama server |
| `GROQ_API_KEY` | empty | Key for `groq` |
| `GEMINI_API_KEY` | empty | Key for `gemini` |
| `CEREBRAS_API_KEY` | empty | Key for `cerebras` |
| `OPENROUTER_API_KEY` | empty | Key for `openrouter` and `deepseek` |
| `DEEPSEEK_API_KEY` | empty | Key for `deepseek-native` |
| `TURSO_DB_URL` | empty | Optional Turso database URL; needs `TURSO_AUTH_TOKEN` and `libsql-experimental` |
| `TURSO_AUTH_TOKEN` | empty | Auth token for `TURSO_DB_URL` |

The frontend dev server port can be changed with the shell variable `PORT`, for example `PORT=5180 npm run dev`. The default is `5174`.

---

## Data and privacy

Green Room is **local-first**. There is no telemetry and no hosted backend.

- **Where your data lives:**
  - everything you create is in **`backend/dashboard.db`** (SQLite, plus its `-wal`/`-shm` side files);
  - uploads go to `backend/user_resumes/`, `backend/user_documents/` and `backend/hld_images/`.
- **Backups:** the backend copies the database to `backend/backups/` every 24 hours while it runs, keeping the 7 most recent. To make a manual backup, copy `backend/dashboard.db` while the server is stopped.
- **Git:** `.gitignore` excludes the database, uploads, backups and `.env`, so your data and keys never end up in git.
- **What leaves your machine, and only when you use the feature:**
  - prompts sent to the AI provider you configured, including the retrieved note snippets (use Ollama to keep this local);
  - requests to leetcode.com for problem metadata;
  - the bookmark URL, when you download a page snapshot;
  - icon requests to Google's favicon service for bookmarks;
  - web fonts from Google Fonts, jsDelivr and excalidraw.com.

> **Security note:** this is a personal tool meant for your own machine or a trusted home network.
>
> - The start scripts bind the backend to `0.0.0.0`, and CORS is open.
> - Passwords are stored as unsalted SHA-256 hashes.
> - `/api/code/run` executes code as your OS user.
>
> Do not expose it to the internet.

---

## Project structure

```text
.
├── backend/
│   ├── main.py                 # FastAPI app: auth, SQLite schema, REST API, AI chat/agent, search, backups
│   ├── rag.py                  # Local embedding store + retrieval for the AI assistant
│   ├── tfidf_scorer.py         # TF-IDF resume ↔ job-description similarity (API only)
│   ├── dsa_topics.py           # DSA topic import/parse helpers (API only)
│   ├── services/               # Prep overview and match-scorer prompt/parse helpers
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── vite.config.js          # HTTPS dev server on :5174, proxies /api and /ws to :8000
│   ├── public/                 # PWA manifest + service worker
│   └── src/
│       ├── App.jsx             # Shell: nav dock, search, timer, AI assistant, daily gate
│       ├── pages/              # Home, LeetCode, Patterns, Flashcards, Notes, HLD/LLD,
│       │                       # Code Editor, Bookmarks, Job Tracker, Resumes, Drawing, Login
│       ├── components/         # FloatingAI, FloatingNav, GlobalSearch, PomodoroTimer,
│       │                       # DailyLeetCodeGate, editor modals, shared UI
│       ├── hooks/              # Auth, theme, search deep-links
│       ├── constants/          # Branding and navigation metadata
│       └── utils/api.js        # API client with caching and offline queue
├── scripts/
│   └── backfill_embeddings.py  # Rebuild the RAG index from existing notes and bookmarks
├── start.sh                    # macOS / Linux launcher
├── start.ps1, start.bat        # Windows launcher
├── Launch Dashboard.bat        # Alternative double-click Windows launcher
└── .env.example                # Configuration template
```

The backend creates `dashboard.db` and the upload, backup and build folders under `backend/` the first time it runs. All of them are git-ignored.

> The backend also exposes APIs that no page uses yet, for example todos, habits, goals, a journal, timetables, a resume/JD match scorer, a mock interviewer and an AI agent with tool calling. You can browse them at `/docs`.
