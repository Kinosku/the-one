# 🤖 AI PM Boss — QUICKSTART (60 mins)

## 1️⃣ Setup (10 mins)

```bash
# Terminal 1 — Backend
cd ai-pm-boss/backend
pip install -r requirements.txt
cp .env.example .env
# ➜ Edit .env and add your ANTHROPIC_API_KEY

# Terminal 2 — Frontend
cd ai-pm-boss/frontend
npm install
```

## 2️⃣ Run (30 seconds)

```bash
# Terminal 1
cd backend && uvicorn main:app --reload --port 8000

# Terminal 2
cd frontend && npm run dev
```

## 3️⃣ Open

→ **http://localhost:3000**

---

## 🔑 Keys You Need

| Service | Where to get |
|---------|-------------|
| Anthropic (required) | console.anthropic.com |
| Jira | id.atlassian.com → Security → API tokens |
| Slack | api.slack.com → Your Apps → OAuth Tokens |
| GitHub | github.com → Settings → Developer Settings → PAT |

---

## ✨ Features

- **AI Boss Chat** — 4 modes: Boss, Sprint, Standup, Roast
- **Sprint Planner** — AI generates epics → stories → tasks with story points
- **Standup Generator** — Post directly to Slack
- **Jira** — View issues, create from UI
- **Slack** — Send messages, post standups
- **GitHub** — View open PRs, recent commits, create issues

---

## 🏗️ Tech Stack (as per your slide)

| Layer | Tech |
|-------|------|
| Frontend | Next.js 14 + Tailwind |
| Backend | Python FastAPI |
| AI Engine | LangChain + Claude (Anthropic) |
| Database | SQLite (demo) → PostgreSQL (prod) |
| Auth | .env tokens (demo) → JWT + OAuth2 (prod) |
