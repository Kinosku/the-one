"use client";
import { useState, useEffect, useRef } from "react";
import {
  Bot, Zap, GitBranch, MessageSquare, LayoutGrid,
  Users, Settings, ChevronRight, Send, Loader2,
  CheckCircle2, AlertCircle, XCircle, RefreshCw,
  ExternalLink, Plus, Slack, Github, Boxes
} from "lucide-react";

const API = "";  // proxied via next.config.js rewrites

// ─── Types ───────────────────────────────────────────────────
type Tab = "chat" | "sprint" | "standup" | "integrations";
type Mode = "pm_boss" | "sprint" | "standup" | "roast";
interface Message { role: "user" | "ai"; text: string; ts: number; }
interface ConnStatus { connected: boolean; label: string; detail?: string; }

// ─── Helpers ─────────────────────────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function StatusDot({ on }: { on: boolean }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${on ? "bg-green-400 animate-blink" : "bg-border2"}`} />
  );
}

function Tag({ label, color = "border" }: { label: string; color?: string }) {
  const colors: Record<string, string> = {
    P0: "bg-red-500/20 text-red-400 border-red-500/30",
    P1: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    P2: "bg-green-500/20 text-green-400 border-green-500/30",
    high: "bg-red-500/20 text-red-400 border-red-500/30",
    medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    low: "bg-green-500/20 text-green-400 border-green-500/30",
  };
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono font-bold uppercase tracking-wide ${colors[label] || "bg-border/40 text-muted border-border2"}`}>
      {label}
    </span>
  );
}

// ─── Integration Card ─────────────────────────────────────────
function IntegrationCard({
  name, icon, color, status, fields, onConnect, onTest, loading
}: {
  name: string; icon: React.ReactNode; color: string;
  status: ConnStatus; fields: { key: string; label: string; placeholder: string; type?: string }[];
  onConnect: (vals: Record<string, string>) => void;
  onTest: () => void;
  loading: boolean;
}) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);

  return (
    <div className={`rounded-xl border transition-all duration-200 overflow-hidden
      ${status.connected ? "border-green-500/30 bg-green-500/5" : "border-border bg-card"}`}>

      {/* Header */}
      <div className="flex items-center justify-between p-5">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white text-lg ${color}`}>
            {icon}
          </div>
          <div>
            <div className="font-display font-700 text-sm flex items-center gap-2">
              {name}
              <StatusDot on={status.connected} />
            </div>
            <div className="text-[11px] text-muted mt-0.5">
              {status.connected ? status.detail || "Connected" : "Not connected"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status.connected && (
            <button onClick={onTest} disabled={loading}
              className="text-[11px] px-3 py-1.5 rounded-lg border border-border2 text-muted hover:text-white hover:border-accent transition-all font-mono">
              {loading ? <Loader2 size={12} className="animate-spin" /> : "Test"}
            </button>
          )}
          <button onClick={() => setOpen(!open)}
            className={`text-[11px] px-3 py-1.5 rounded-lg font-mono font-bold transition-all
              ${status.connected ? "border border-border2 text-muted hover:text-white" : "bg-accent text-white hover:bg-red-500"}`}>
            {status.connected ? "Edit" : "Connect"}
          </button>
        </div>
      </div>

      {/* Config form */}
      {open && (
        <div className="px-5 pb-5 border-t border-border pt-4 space-y-3 animate-slide-up">
          {fields.map(f => (
            <div key={f.key}>
              <label className="text-[10px] text-muted uppercase tracking-widest mb-1.5 block font-mono">{f.label}</label>
              <input
                type={f.type || "text"}
                placeholder={f.placeholder}
                value={vals[f.key] || ""}
                onChange={e => setVals({ ...vals, [f.key]: e.target.value })}
                className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm font-mono
                  text-white placeholder-dim outline-none focus:border-accent transition-colors"
              />
            </div>
          ))}
          <button
            onClick={() => { onConnect(vals); setOpen(false); }}
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-accent text-white text-[11px] font-mono font-bold
              uppercase tracking-widest hover:bg-red-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? <><Loader2 size={12} className="animate-spin" /> Connecting...</> : `Connect ${name}`}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────
export default function Home() {
  const [tab, setTab] = useState<Tab>("chat");
  const [mode, setMode] = useState<Mode>("pm_boss");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ai",
      text: "👋 I'm your AI PM Boss. I'm blunt, I'm fast, and I don't tolerate excuses.\n\nTell me your project or ask me anything — sprint planning, standups, code reviews, or just a good roasting.\n\nWhat are we building?",
      ts: Date.now()
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sprintInput, setSprintInput] = useState("");
  const [sprintPlan, setSprintPlan] = useState<any>(null);
  const [sprintLoading, setSprintLoading] = useState(false);
  const [standupQs, setStandupQs] = useState<string[]>([]);
  const [standupLoading, setStandupLoading] = useState(false);
  const [health, setHealth] = useState<Record<string, boolean>>({});
  const [intStatus, setIntStatus] = useState<Record<string, ConnStatus>>({
    jira: { connected: false, label: "Jira" },
    slack: { connected: false, label: "Slack" },
    github: { connected: false, label: "GitHub" },
  });
  const [intLoading, setIntLoading] = useState<Record<string, boolean>>({});
  const [jiraIssues, setJiraIssues] = useState<any[]>([]);
  const [ghPRs, setGhPRs] = useState<any[]>([]);
  const [ghCommits, setGhCommits] = useState<any[]>([]);
  const chatEnd = useRef<HTMLDivElement>(null);

  // ── on mount ──
  useEffect(() => {
    fetch("/api/health").then(r => r.json()).then(setHealth).catch(() => {});
    fetch("/api/integrations/status").then(r => r.json()).then(data => {
      setIntStatus({
        jira: { connected: data.jira.connected, label: "Jira", detail: data.jira.url || "" },
        slack: { connected: data.slack.connected, label: "Slack", detail: data.slack.channel || "" },
        github: { connected: data.github.connected, label: "GitHub", detail: data.github.repo || "" },
      });
    }).catch(() => {});
  }, []);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // ── chat ──
  const sendChat = async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput("");
    setMessages(m => [...m, { role: "user", text: msg, ts: Date.now() }]);
    setLoading(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, mode }),
      });
      const data = await r.json();
      setMessages(m => [...m, { role: "ai", text: data.reply || data.detail || "Error", ts: Date.now() }]);
    } catch {
      setMessages(m => [...m, { role: "ai", text: "⚠️ Backend not reachable. Is FastAPI running on port 8000?", ts: Date.now() }]);
    } finally {
      setLoading(false);
    }
  };

  // ── sprint plan ──
  const generateSprint = async () => {
    if (!sprintInput.trim()) return;
    setSprintLoading(true);
    try {
      const r = await fetch("/api/sprint-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: sprintInput, context: { duration: "2 weeks", team_size: "5 engineers" } }),
      });
      const data = await r.json();
      setSprintPlan(data.plan);
    } catch { setSprintPlan({ error: "Backend offline" }); }
    finally { setSprintLoading(false); }
  };

  // ── standup ──
  const generateStandup = async () => {
    setStandupLoading(true);
    try {
      const r = await fetch("/api/standup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "", context: { team: "engineering", sprint: "Sprint 12" } }),
      });
      const data = await r.json();
      setStandupQs(data.questions || []);
    } catch { setStandupQs(["Backend offline — start FastAPI!"]); }
    finally { setStandupLoading(false); }
  };

  // ── integrations ──
  const connectJira = async (vals: Record<string, string>) => {
    setIntLoading(l => ({ ...l, jira: true }));
    try {
      const r = await fetch("/api/integrations/jira/connect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: vals.email, token: vals.token, base_url: vals.url }),
      });
      const d = await r.json();
      if (d.success) {
        setIntStatus(s => ({ ...s, jira: { connected: true, label: "Jira", detail: vals.url } }));
        const issues = await fetch("/api/integrations/jira/issues").then(r => r.json());
        setJiraIssues(issues.issues || []);
      }
    } catch {} finally { setIntLoading(l => ({ ...l, jira: false })); }
  };

  const connectSlack = async (vals: Record<string, string>) => {
    setIntLoading(l => ({ ...l, slack: true }));
    try {
      const r = await fetch("/api/integrations/slack/connect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bot_token: vals.token, channel_id: vals.channel }),
      });
      const d = await r.json();
      if (d.success) setIntStatus(s => ({ ...s, slack: { connected: true, label: "Slack", detail: d.workspace?.team || vals.channel } }));
    } catch {} finally { setIntLoading(l => ({ ...l, slack: false })); }
  };

  const connectGitHub = async (vals: Record<string, string>) => {
    setIntLoading(l => ({ ...l, github: true }));
    try {
      const r = await fetch("/api/integrations/github/connect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: vals.token, repo: vals.repo }),
      });
      const d = await r.json();
      if (d.success) {
        setIntStatus(s => ({ ...s, github: { connected: true, label: "GitHub", detail: vals.repo } }));
        const prs = await fetch("/api/integrations/github/prs").then(r => r.json());
        setGhPRs(prs.prs || []);
        const commits = await fetch("/api/integrations/github/commits").then(r => r.json());
        setGhCommits(commits.commits || []);
      }
    } catch {} finally { setIntLoading(l => ({ ...l, github: false })); }
  };

  const testIntegration = async (key: string) => {
    setIntLoading(l => ({ ...l, [key]: true }));
    await sleep(600);
    setIntLoading(l => ({ ...l, [key]: false }));
  };

  // ─── RENDER ──────────────────────────────────────────────
  const connectedCount = Object.values(intStatus).filter(s => s.connected).length;

  return (
    <div className="flex flex-col h-screen bg-bg overflow-hidden">

      {/* ── TOPBAR ── */}
      <header className="flex items-center justify-between px-6 h-14 bg-surface border-b border-border flex-shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent to-yellow-400 flex items-center justify-center text-base">🤖</div>
          <span className="font-display font-black text-lg tracking-tight">AI <span className="text-accent">PM Boss</span></span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[11px] text-muted font-mono">
            <span className={`w-2 h-2 rounded-full ${health.ai ? "bg-green-400 animate-blink" : "bg-red-400"}`} />
            {health.ai ? "AI LIVE" : "AI OFFLINE"}
          </div>
          <div className="text-[11px] text-muted font-mono px-3 py-1 rounded-full border border-border bg-card">
            {connectedCount}/3 integrations
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">

        {/* ── SIDEBAR ── */}
        <aside className="w-52 bg-surface border-r border-border flex flex-col py-4 flex-shrink-0">
          <nav className="flex flex-col gap-1 px-3">
            {[
              { id: "chat", label: "AI Boss Chat", icon: <Bot size={15} /> },
              { id: "sprint", label: "Sprint Planner", icon: <LayoutGrid size={15} /> },
              { id: "standup", label: "Standup", icon: <Users size={15} /> },
              { id: "integrations", label: "Integrations", icon: <Zap size={15} />, badge: connectedCount > 0 ? `${connectedCount}` : undefined },
            ].map(item => (
              <button key={item.id} onClick={() => setTab(item.id as Tab)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[12px] font-mono w-full text-left relative transition-all
                  ${tab === item.id ? "bg-card text-white border border-border2" : "text-muted hover:bg-card hover:text-white"}`}>
                {tab === item.id && <span className="absolute left-0 top-1/4 bottom-1/4 w-0.5 bg-accent rounded-r" />}
                {item.icon} {item.label}
                {item.badge && <span className="ml-auto bg-accent text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">{item.badge}</span>}
              </button>
            ))}
          </nav>

          <div className="mt-auto px-3 space-y-1">
            <div className="text-[9px] text-dim uppercase tracking-widest px-3 mb-2 font-mono">Status</div>
            {[
              { key: "jira", label: "Jira" },
              { key: "slack", label: "Slack" },
              { key: "github", label: "GitHub" },
            ].map(s => (
              <div key={s.key} className="flex items-center gap-2 px-3 py-1.5 text-[11px] font-mono text-muted">
                <StatusDot on={intStatus[s.key]?.connected} />
                {s.label}
              </div>
            ))}
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main className="flex-1 overflow-y-auto">

          {/* ═══ CHAT TAB ═══ */}
          {tab === "chat" && (
            <div className="flex flex-col h-full">
              {/* Mode selector */}
              <div className="flex items-center gap-2 px-6 py-3 border-b border-border bg-surface flex-shrink-0">
                <span className="text-[10px] text-dim font-mono uppercase tracking-widest mr-2">Mode:</span>
                {(["pm_boss","sprint","standup","roast"] as Mode[]).map(m => (
                  <button key={m} onClick={() => setMode(m)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wide transition-all
                      ${mode === m ? "bg-accent text-white" : "border border-border2 text-muted hover:text-white hover:border-accent"}`}>
                    {m === "pm_boss" ? "👔 Boss" : m === "sprint" ? "⚡ Sprint" : m === "standup" ? "🎯 Standup" : "🔥 Roast"}
                  </button>
                ))}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-3 animate-slide-up ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm
                      ${msg.role === "ai" ? "bg-gradient-to-br from-accent to-yellow-400" : "bg-blue/30 border border-blue/40"}`}>
                      {msg.role === "ai" ? "🤖" : "👤"}
                    </div>
                    <div className={`max-w-[75%] rounded-xl px-4 py-3 text-sm font-mono leading-relaxed whitespace-pre-wrap
                      ${msg.role === "ai" ? "bg-card border border-border text-text" : "bg-blue/15 border border-blue/30 text-blue"}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent to-yellow-400 flex items-center justify-center">🤖</div>
                    <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin text-accent" />
                      <span className="text-[12px] text-muted font-mono">Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEnd} />
              </div>

              {/* Input */}
              <div className="px-6 py-4 border-t border-border bg-surface flex-shrink-0">
                <div className="flex gap-3">
                  <textarea
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
                    placeholder="Ask your PM Boss anything... (Enter to send)"
                    rows={2}
                    className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm font-mono
                      text-white placeholder-dim outline-none focus:border-accent resize-none transition-colors"
                  />
                  <button onClick={sendChat} disabled={loading || !input.trim()}
                    className="px-5 bg-accent text-white rounded-xl hover:bg-red-500 transition-all disabled:opacity-40
                      flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wide glow-red">
                    <Send size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═══ SPRINT TAB ═══ */}
          {tab === "sprint" && (
            <div className="p-6 space-y-6">
              <div>
                <h2 className="font-display font-black text-2xl mb-1">Sprint <span className="text-accent">Planner</span></h2>
                <p className="text-[12px] text-muted font-mono">Describe your project and let AI generate the full sprint</p>
              </div>
              <div className="bg-card border border-border rounded-xl p-5 space-y-4">
                <textarea
                  value={sprintInput}
                  onChange={e => setSprintInput(e.target.value)}
                  placeholder="E.g. Build a user authentication system with email/password, OAuth, and 2FA for a SaaS app..."
                  rows={4}
                  className="w-full bg-surface border border-border rounded-lg px-4 py-3 text-sm font-mono
                    text-white placeholder-dim outline-none focus:border-accent resize-none transition-colors"
                />
                <button onClick={generateSprint} disabled={sprintLoading || !sprintInput.trim()}
                  className="px-6 py-3 bg-accent text-white rounded-lg font-mono text-[11px] font-bold uppercase
                    tracking-widest hover:bg-red-500 transition-all disabled:opacity-40 flex items-center gap-2">
                  {sprintLoading ? <><Loader2 size={13} className="animate-spin" /> Generating...</> : <><Zap size={13} /> Generate Sprint Plan</>}
                </button>
              </div>

              {sprintPlan && !sprintPlan.error && (
                <div className="space-y-4 animate-slide-up">
                  <div className="bg-card border border-accent/30 rounded-xl p-5">
                    <div className="text-[10px] text-accent font-mono uppercase tracking-widest mb-2">Sprint Goal</div>
                    <div className="text-white font-mono text-sm">{sprintPlan.sprint_goal}</div>
                    {sprintPlan.velocity && (
                      <div className="mt-3 text-[11px] text-muted font-mono">Target velocity: <span className="text-yellow-400">{sprintPlan.velocity} pts</span></div>
                    )}
                  </div>
                  <div className="space-y-3">
                    {(sprintPlan.stories || []).map((s: any, i: number) => (
                      <div key={i} className="bg-card border border-border rounded-xl p-4">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-dim bg-surface border border-border px-2 py-0.5 rounded">{s.id}</span>
                            <span className="text-sm font-mono text-white">{s.title}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Tag label={s.priority} />
                            <span className="text-[10px] text-muted font-mono bg-surface border border-border px-2 py-0.5 rounded">{s.points}pt</span>
                          </div>
                        </div>
                        {s.tasks && (
                          <ul className="space-y-1">
                            {s.tasks.map((t: string, j: number) => (
                              <li key={j} className="text-[11px] text-muted font-mono flex items-center gap-2">
                                <span className="text-dim">→</span> {t}
                              </li>
                            ))}
                          </ul>
                        )}
                        {s.risk && s.risk !== "low" && (
                          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-mono text-yellow-400">
                            <AlertCircle size={10} /> Risk: {s.risk}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {sprintPlan.risks?.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                      <div className="text-[10px] text-red-400 font-mono uppercase tracking-widest mb-2">⚠️ Risks</div>
                      {sprintPlan.risks.map((r: string, i: number) => (
                        <div key={i} className="text-[12px] text-red-300 font-mono">• {r}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══ STANDUP TAB ═══ */}
          {tab === "standup" && (
            <div className="p-6 space-y-6">
              <div>
                <h2 className="font-display font-black text-2xl mb-1">Daily <span className="text-accent">Standup</span></h2>
                <p className="text-[12px] text-muted font-mono">AI generates sharp standup questions for your team</p>
              </div>
              <button onClick={generateStandup} disabled={standupLoading}
                className="px-6 py-3 bg-accent text-white rounded-lg font-mono text-[11px] font-bold uppercase
                  tracking-widest hover:bg-red-500 transition-all disabled:opacity-40 flex items-center gap-2">
                {standupLoading ? <><Loader2 size={13} className="animate-spin" /> Generating...</> : <><Users size={13} /> Generate Standup Questions</>}
              </button>

              {standupQs.length > 0 && (
                <div className="space-y-3 animate-slide-up">
                  {standupQs.map((q, i) => (
                    <div key={i} className="flex items-start gap-4 bg-card border border-border rounded-xl p-4">
                      <div className="w-8 h-8 rounded-lg bg-accent/20 border border-accent/30 flex items-center justify-center text-accent font-display font-bold text-sm flex-shrink-0">
                        {i + 1}
                      </div>
                      <span className="text-sm font-mono text-white leading-relaxed">{q}</span>
                    </div>
                  ))}
                  {intStatus.slack.connected && (
                    <button
                      onClick={async () => {
                        await fetch("/api/integrations/slack/standup", {
                          method: "POST", headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ message: "", context: {} })
                        });
                        alert("Posted to Slack! ✅");
                      }}
                      className="px-5 py-2.5 border border-green-500/40 text-green-400 rounded-lg font-mono text-[11px] font-bold
                        uppercase tracking-widest hover:bg-green-500/10 transition-all flex items-center gap-2">
                      <MessageSquare size={13} /> Post to Slack
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══ INTEGRATIONS TAB ═══ */}
          {tab === "integrations" && (
            <div className="p-6 space-y-6">
              <div>
                <h2 className="font-display font-black text-2xl mb-1">Tool <span className="text-accent">Integrations</span></h2>
                <p className="text-[12px] text-muted font-mono">Connect Jira, Slack and GitHub to supercharge your AI PM</p>
              </div>

              <div className="grid grid-cols-1 gap-4">

                {/* JIRA */}
                <IntegrationCard
                  name="Jira" color="bg-[#0052CC]"
                  icon={<Boxes size={18} />}
                  status={intStatus.jira}
                  loading={!!intLoading.jira}
                  onTest={() => testIntegration("jira")}
                  onConnect={connectJira}
                  fields={[
                    { key: "email", label: "Atlassian Email", placeholder: "you@company.com" },
                    { key: "token", label: "API Token", placeholder: "Get from id.atlassian.com/manage-profile/security", type: "password" },
                    { key: "url", label: "Jira Base URL", placeholder: "https://yourorg.atlassian.net" },
                  ]}
                />

                {/* SLACK */}
                <IntegrationCard
                  name="Slack" color="bg-[#4A154B]"
                  icon={<MessageSquare size={18} />}
                  status={intStatus.slack}
                  loading={!!intLoading.slack}
                  onTest={() => testIntegration("slack")}
                  onConnect={connectSlack}
                  fields={[
                    { key: "token", label: "Bot Token", placeholder: "xoxb-...", type: "password" },
                    { key: "channel", label: "Default Channel ID", placeholder: "C0XXXXXXXXX" },
                  ]}
                />

                {/* GITHUB */}
                <IntegrationCard
                  name="GitHub" color="bg-[#24292f]"
                  icon={<GitBranch size={18} />}
                  status={intStatus.github}
                  loading={!!intLoading.github}
                  onTest={() => testIntegration("github")}
                  onConnect={connectGitHub}
                  fields={[
                    { key: "token", label: "Personal Access Token", placeholder: "ghp_...", type: "password" },
                    { key: "repo", label: "Repository", placeholder: "owner/repo-name" },
                  ]}
                />
              </div>

              {/* GitHub Data */}
              {ghPRs.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="text-[10px] text-dim font-mono uppercase tracking-widest mb-3">Open Pull Requests ({ghPRs.length})</div>
                  <div className="space-y-2">
                    {ghPRs.map(pr => (
                      <div key={pr.number} className="flex items-center justify-between text-[12px] font-mono py-2 border-b border-border last:border-0">
                        <div className="flex items-center gap-2 text-muted">
                          <GitBranch size={11} className="text-blue" />
                          <span className="text-dim">#{pr.number}</span>
                          <span className="text-white">{pr.title.slice(0, 50)}{pr.title.length > 50 ? "…" : ""}</span>
                          {pr.draft && <Tag label="draft" />}
                        </div>
                        <a href={pr.url} target="_blank" className="text-blue hover:underline flex items-center gap-1">
                          <ExternalLink size={10} />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {jiraIssues.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5">
                  <div className="text-[10px] text-dim font-mono uppercase tracking-widest mb-3">Recent Jira Issues ({jiraIssues.length})</div>
                  <div className="space-y-2">
                    {jiraIssues.slice(0, 8).map(issue => (
                      <div key={issue.key} className="flex items-center justify-between text-[12px] font-mono py-2 border-b border-border last:border-0">
                        <div className="flex items-center gap-2">
                          <span className="text-accent text-[10px]">{issue.key}</span>
                          <span className="text-white">{issue.summary.slice(0, 55)}{issue.summary.length > 55 ? "…" : ""}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Tag label={issue.priority?.toLowerCase()} />
                          <span className="text-dim text-[10px] border border-border px-2 py-0.5 rounded">{issue.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
