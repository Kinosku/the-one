import httpx
import base64
from typing import Optional


class JiraIntegration:
    def __init__(self, email: str, token: str, base_url: str):
        self.base_url = base_url.rstrip("/")
        credentials = base64.b64encode(f"{email}:{token}".encode()).decode()
        self.headers = {
            "Authorization": f"Basic {credentials}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def get_projects(self) -> list:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base_url}/rest/api/3/project",
                headers=self.headers, timeout=10
            )
            r.raise_for_status()
            data = r.json()
            return [{"key": p["key"], "name": p["name"]} for p in data]

    async def get_recent_issues(self, max_results: int = 20) -> list:
        jql = "ORDER BY updated DESC"
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base_url}/rest/api/3/search",
                headers=self.headers,
                params={"jql": jql, "maxResults": max_results,
                        "fields": "summary,status,assignee,priority,issuetype"},
                timeout=10
            )
            r.raise_for_status()
            issues = r.json().get("issues", [])
            return [
                {
                    "key": i["key"],
                    "summary": i["fields"]["summary"],
                    "status": i["fields"]["status"]["name"],
                    "priority": i["fields"].get("priority", {}).get("name", "Medium"),
                    "type": i["fields"]["issuetype"]["name"],
                    "assignee": (i["fields"].get("assignee") or {}).get("displayName", "Unassigned"),
                    "url": f"{self.base_url}/browse/{i['key']}",
                }
                for i in issues
            ]

    async def create_issue(
        self, project_key: str, summary: str, description: str,
        issue_type: str = "Task", priority: str = "Medium"
    ) -> dict:
        payload = {
            "fields": {
                "project": {"key": project_key},
                "summary": summary,
                "description": {
                    "type": "doc", "version": 1,
                    "content": [{"type": "paragraph", "content": [{"type": "text", "text": description}]}]
                },
                "issuetype": {"name": issue_type},
                "priority": {"name": priority},
            }
        }
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{self.base_url}/rest/api/3/issue",
                headers=self.headers, json=payload, timeout=10
            )
            r.raise_for_status()
            data = r.json()
            return {
                "key": data["key"],
                "url": f"{self.base_url}/browse/{data['key']}",
                "id": data["id"],
            }
