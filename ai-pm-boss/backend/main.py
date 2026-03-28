from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import os
from dotenv import load_dotenv

from ai_engine import AIPMEngine
from integrations.jira import JiraIntegration
from integrations.slack import SlackIntegration
from integrations.github import GitHubIntegration

load_dotenv()

app = FastAPI(title="AI PM Boss API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ai_engine = AIPMEngine()

# ── Pydantic Models ──────────────────────────────────────────
class ChatRequest(BaseModel):
    message: str
    mode: str = "pm_boss"       # pm_boss | standup | sprint | roast
    context: Optional[dict] = {}

class JiraConfig(BaseModel):
    email: str
    token: str
    base_url: str

class SlackConfig(BaseModel):
    bot_token: str
    channel_id: str

class GitHubConfig(BaseModel):
    token: str
    repo: str

class CreateJiraIssue(BaseModel):
    project_key: str
    summary: str
    description: str
    issue_type: str = "Task"
    priority: str = "Medium"

class SendSlackMsg(BaseModel):
    channel: str
    message: str

class CreateGitHubIssue(BaseModel):
    title: str
    body: str
    labels: list[str] = []

# ── Health ───────────────────────────────────────────────────
@app.get("/")
def root():
    return {"status": "AI PM Boss is running 🤖", "version": "1.0.0"}

@app.get("/health")
def health():
    return {
        "api": "ok",
        "jira": bool(os.getenv("JIRA_API_TOKEN")),
        "slack": bool(os.getenv("SLACK_BOT_TOKEN")),
        "github": bool(os.getenv("GITHUB_TOKEN")),
        "ai": bool(os.getenv("ANTHROPIC_API_KEY")),
    }

# ── AI Chat ──────────────────────────────────────────────────
@app.post("/api/chat")
async def chat(req: ChatRequest):
    try:
        response = await ai_engine.chat(req.message, req.mode, req.context)
        return {"reply": response, "mode": req.mode}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/standup")
async def run_standup(req: ChatRequest):
    try:
        questions = await ai_engine.generate_standup_questions(req.context)
        return {"questions": questions}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/sprint-plan")
async def sprint_plan(req: ChatRequest):
    try:
        plan = await ai_engine.generate_sprint_plan(req.message, req.context)
        return {"plan": plan}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ── Integrations: Status ─────────────────────────────────────
@app.get("/api/integrations/status")
def integration_status():
    return {
        "jira": {
            "connected": bool(os.getenv("JIRA_API_TOKEN") and os.getenv("JIRA_BASE_URL")),
            "url": os.getenv("JIRA_BASE_URL", ""),
            "email": os.getenv("JIRA_EMAIL", ""),
        },
        "slack": {
            "connected": bool(os.getenv("SLACK_BOT_TOKEN")),
            "channel": os.getenv("SLACK_CHANNEL_ID", ""),
        },
        "github": {
            "connected": bool(os.getenv("GITHUB_TOKEN")),
            "repo": os.getenv("GITHUB_REPO", ""),
        },
    }

# ── Jira Routes ──────────────────────────────────────────────
@app.post("/api/integrations/jira/connect")
async def jira_connect(cfg: JiraConfig):
    try:
        jira = JiraIntegration(cfg.email, cfg.token, cfg.base_url)
        projects = await jira.get_projects()
        return {"success": True, "projects": projects}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Jira connection failed: {str(e)}")

@app.get("/api/integrations/jira/issues")
async def jira_issues():
    try:
        jira = JiraIntegration(
            os.getenv("JIRA_EMAIL"), os.getenv("JIRA_API_TOKEN"), os.getenv("JIRA_BASE_URL")
        )
        issues = await jira.get_recent_issues()
        return {"issues": issues}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/integrations/jira/create")
async def jira_create(issue: CreateJiraIssue):
    try:
        jira = JiraIntegration(
            os.getenv("JIRA_EMAIL"), os.getenv("JIRA_API_TOKEN"), os.getenv("JIRA_BASE_URL")
        )
        result = await jira.create_issue(
            issue.project_key, issue.summary, issue.description,
            issue.issue_type, issue.priority
        )
        return {"success": True, "issue": result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ── Slack Routes ─────────────────────────────────────────────
@app.post("/api/integrations/slack/connect")
async def slack_connect(cfg: SlackConfig):
    try:
        slack = SlackIntegration(cfg.bot_token, cfg.channel_id)
        info = await slack.test_connection()
        return {"success": True, "workspace": info}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Slack connection failed: {str(e)}")

@app.post("/api/integrations/slack/send")
async def slack_send(msg: SendSlackMsg):
    try:
        slack = SlackIntegration(
            os.getenv("SLACK_BOT_TOKEN"), os.getenv("SLACK_CHANNEL_ID")
        )
        result = await slack.send_message(msg.channel, msg.message)
        return {"success": True, "ts": result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/integrations/slack/standup")
async def slack_standup(req: ChatRequest):
    try:
        slack = SlackIntegration(
            os.getenv("SLACK_BOT_TOKEN"), os.getenv("SLACK_CHANNEL_ID")
        )
        questions = await ai_engine.generate_standup_questions(req.context)
        summary = "\n".join([f"• {q}" for q in questions])
        msg = f"🤖 *Daily Standup — AI PM Boss*\n\n{summary}"
        await slack.send_message(os.getenv("SLACK_CHANNEL_ID"), msg)
        return {"success": True, "questions": questions}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ── GitHub Routes ────────────────────────────────────────────
@app.post("/api/integrations/github/connect")
async def github_connect(cfg: GitHubConfig):
    try:
        gh = GitHubIntegration(cfg.token, cfg.repo)
        info = await gh.test_connection()
        return {"success": True, "repo": info}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"GitHub connection failed: {str(e)}")

@app.get("/api/integrations/github/prs")
async def github_prs():
    try:
        gh = GitHubIntegration(os.getenv("GITHUB_TOKEN"), os.getenv("GITHUB_REPO"))
        prs = await gh.get_open_prs()
        return {"prs": prs}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/integrations/github/create-issue")
async def github_create_issue(issue: CreateGitHubIssue):
    try:
        gh = GitHubIntegration(os.getenv("GITHUB_TOKEN"), os.getenv("GITHUB_REPO"))
        result = await gh.create_issue(issue.title, issue.body, issue.labels)
        return {"success": True, "issue": result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/integrations/github/commits")
async def github_commits():
    try:
        gh = GitHubIntegration(os.getenv("GITHUB_TOKEN"), os.getenv("GITHUB_REPO"))
        commits = await gh.get_recent_commits()
        return {"commits": commits}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
