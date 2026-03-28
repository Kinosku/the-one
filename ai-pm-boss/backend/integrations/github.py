import httpx


class GitHubIntegration:
    def __init__(self, token: str, repo: str):
        self.token = token
        self.repo = repo  # "owner/repo"
        self.headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        self.base = "https://api.github.com"

    async def test_connection(self) -> dict:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base}/repos/{self.repo}",
                headers=self.headers, timeout=10
            )
            r.raise_for_status()
            data = r.json()
            return {
                "name": data["full_name"],
                "description": data.get("description", ""),
                "stars": data["stargazers_count"],
                "open_issues": data["open_issues_count"],
                "default_branch": data["default_branch"],
            }

    async def get_open_prs(self) -> list:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base}/repos/{self.repo}/pulls",
                headers=self.headers,
                params={"state": "open", "per_page": 10},
                timeout=10
            )
            r.raise_for_status()
            return [
                {
                    "number": pr["number"],
                    "title": pr["title"],
                    "author": pr["user"]["login"],
                    "url": pr["html_url"],
                    "created_at": pr["created_at"],
                    "draft": pr.get("draft", False),
                    "labels": [l["name"] for l in pr.get("labels", [])],
                }
                for pr in r.json()
            ]

    async def get_recent_commits(self, count: int = 10) -> list:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base}/repos/{self.repo}/commits",
                headers=self.headers,
                params={"per_page": count},
                timeout=10
            )
            r.raise_for_status()
            return [
                {
                    "sha": c["sha"][:7],
                    "message": c["commit"]["message"].split("\n")[0],
                    "author": c["commit"]["author"]["name"],
                    "date": c["commit"]["author"]["date"],
                    "url": c["html_url"],
                }
                for c in r.json()
            ]

    async def get_open_issues(self) -> list:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                f"{self.base}/repos/{self.repo}/issues",
                headers=self.headers,
                params={"state": "open", "per_page": 10},
                timeout=10
            )
            r.raise_for_status()
            return [
                {
                    "number": i["number"],
                    "title": i["title"],
                    "labels": [l["name"] for l in i.get("labels", [])],
                    "url": i["html_url"],
                    "created_at": i["created_at"],
                }
                for i in r.json()
                if "pull_request" not in i  # exclude PRs
            ]

    async def create_issue(self, title: str, body: str, labels: list = []) -> dict:
        payload = {"title": title, "body": body, "labels": labels}
        async with httpx.AsyncClient() as client:
            r = await client.post(
                f"{self.base}/repos/{self.repo}/issues",
                headers=self.headers, json=payload, timeout=10
            )
            r.raise_for_status()
            data = r.json()
            return {
                "number": data["number"],
                "url": data["html_url"],
                "title": data["title"],
            }
