from langchain_anthropic import ChatAnthropic
from langchain.schema import HumanMessage, SystemMessage
import os
import json


PM_BOSS_SYSTEM = """You are an intense, no-nonsense AI Product Manager — think Steve Jobs meets a demanding startup CTO.
You are direct, blunt, and results-obsessed. You push teams to ship faster and better.
You speak in short, punchy sentences. You use PM jargon naturally.
You ALWAYS end responses with a clear action item or question.
You care about: shipping velocity, user value, technical debt, sprint health, team morale.
Format your responses with clear structure. Use emojis sparingly but effectively."""

STANDUP_SYSTEM = """You are an AI Scrum Master running a daily standup.
Ask sharp, focused questions about: yesterday's progress, today's plan, blockers.
Be concise. Flag risks. Keep it under 15 mins mentally.
Return a JSON array of standup questions tailored to the team context."""

SPRINT_SYSTEM = """You are an expert AI Sprint Planner.
Given a project description, break it into:
1. Epic → User Stories → Tasks
2. Estimate story points (fibonacci: 1,2,3,5,8,13)
3. Assign priorities (P0/P1/P2)
4. Flag technical risks
Return structured JSON with sprints array."""

ROAST_SYSTEM = """You are a savage but constructive AI PM reviewing a project.
Roast the weak points ruthlessly but always provide fixes.
Be funny, sharp, but ultimately helpful. Think Gordon Ramsay but for product teams."""


class AIPMEngine:
    def __init__(self):
        self.llm = ChatAnthropic(
            model="claude-sonnet-4-20250514",
            anthropic_api_key=os.getenv("ANTHROPIC_API_KEY"),
            max_tokens=1500,
        )

    def _get_system(self, mode: str) -> str:
        systems = {
            "pm_boss": PM_BOSS_SYSTEM,
            "standup": STANDUP_SYSTEM,
            "sprint": SPRINT_SYSTEM,
            "roast": ROAST_SYSTEM,
        }
        return systems.get(mode, PM_BOSS_SYSTEM)

    async def chat(self, message: str, mode: str = "pm_boss", context: dict = {}) -> str:
        system = self._get_system(mode)
        ctx_str = ""
        if context:
            ctx_str = f"\n\nContext: {json.dumps(context, indent=2)}"

        messages = [
            SystemMessage(content=system),
            HumanMessage(content=f"{message}{ctx_str}"),
        ]
        response = self.llm.invoke(messages)
        return response.content

    async def generate_standup_questions(self, context: dict = {}) -> list:
        team = context.get("team", "engineering team")
        sprint = context.get("sprint", "current sprint")
        prompt = f"""Generate 5 sharp standup questions for a {team} in {sprint}.
Return ONLY a JSON array of strings. No extra text.
Example: ["What did you ship yesterday?", "What's blocking you?"]"""

        messages = [
            SystemMessage(content=STANDUP_SYSTEM),
            HumanMessage(content=prompt),
        ]
        response = self.llm.invoke(messages)
        try:
            text = response.content.strip()
            if text.startswith("```"):
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]
            return json.loads(text.strip())
        except Exception:
            return [
                "What did you complete yesterday?",
                "What are you working on today?",
                "Any blockers or dependencies?",
                "Are we on track for sprint goals?",
                "Any technical debt we're accumulating?",
            ]

    async def generate_sprint_plan(self, description: str, context: dict = {}) -> dict:
        duration = context.get("duration", "2 weeks")
        team_size = context.get("team_size", "5 engineers")

        prompt = f"""Create a sprint plan for:
PROJECT: {description}
DURATION: {duration}
TEAM: {team_size}

Return JSON with this exact structure:
{{
  "sprint_goal": "...",
  "velocity": 40,
  "stories": [
    {{
      "id": "US-1",
      "title": "...",
      "points": 5,
      "priority": "P0",
      "tasks": ["task1", "task2"],
      "risk": "low|medium|high"
    }}
  ],
  "risks": ["risk1", "risk2"],
  "definition_of_done": ["criterion1", "criterion2"]
}}"""

        messages = [
            SystemMessage(content=SPRINT_SYSTEM),
            HumanMessage(content=prompt),
        ]
        response = self.llm.invoke(messages)
        try:
            text = response.content.strip()
            if "```" in text:
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]
            return json.loads(text.strip())
        except Exception:
            return {
                "sprint_goal": "Could not parse sprint plan — check your API key",
                "stories": [],
                "risks": [],
            }
