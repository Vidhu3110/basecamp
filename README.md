# 🏕️ Base Camp — Personal Dashboard

Your personal ops dashboard. Everything in one place, running on your local network.

---

## What's Inside

| Section | Description |
|---|---|
| **Overview** | Stats at a glance, active tasks, quick access |
| **Kanban** | Drag-and-drop task board (Todo / In Progress / Done) |
| **Notes** | Markdown notes with folders + tags |
| **System Design** | HLD/LLD notes with topic templates |
| **LeetCode** | Problem tracker with difficulty, status, notes. Paste URL to auto-fill |
| **Bookmarks** | Categorized quick-links with favicons |
| **Gmail** | Interview-filtered emails via Gmail API |

---

## Setup

### Requirements
- Python 3.9+
- Node.js 18+

### 1. Install & Run

```bash
cd dashboard
chmod +x start.sh
./start.sh
```

Or manually:

**Backend:**
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**Frontend (new terminal):**
```bash
cd frontend
npm install
npm run dev
```

### 2. Access
- **This machine:** http://localhost:5173
- **Phone/iPad/other devices:** http://YOUR_LOCAL_IP:5173
  - Find your IP: `hostname -I` (Linux/Mac) or `ipconfig` (Windows)

### 3. First Login
Go to the login page → Register with any username/password. This is local-only auth — no emails, no verification.

---

## Gmail Setup

The Gmail integration runs **fully client-side** — emails are fetched in your browser and cached locally in the SQLite DB.

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project → **Enable Gmail API**
3. Create an **OAuth Client ID** (Web application) under Credentials
4. Add `http://localhost:5173` to **Authorised JavaScript origins**
5. Google may reject private-IP origins (like `http://192.168.x.x:5173`) for OAuth web clients.
6. Use a LAN alias with a public TLD (example: `http://192-168-1-50.nip.io:5173`) and add that to **Authorised JavaScript origins**
7. In OAuth consent screen, add your Gmail account as a **Test user**
8. Open the dashboard using that same alias origin and complete sign-in
9. In the dashboard → Emails → **Setup** → paste your OAuth Client ID

> Your emails never leave your machine. The OAuth access token is only stored in your browser session.

---

## Data Storage

All data is stored in `backend/dashboard.db` (SQLite). Back this up to keep your notes/tasks safe:

```bash
cp backend/dashboard.db backend/dashboard.db.backup
```

---

## Run on Boot (optional)

**Linux/Mac (systemd or launchd)** or just add to your shell startup. Or use a simple PM2 setup:

```bash
npm install -g pm2
pm2 start "uvicorn main:app --host 0.0.0.0 --port 8000" --name dashboard-api --cwd backend
pm2 start "npm run dev" --name dashboard-ui --cwd frontend
pm2 save
pm2 startup
```

---

## Tech Stack

- **Backend:** Python + FastAPI + SQLite
- **Frontend:** React + Vite + Tailwind CSS
- **Auth:** Username/password with 30-day session tokens
- **Data:** SQLite (single file, zero config)
