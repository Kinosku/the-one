import httpx


class SlackIntegration:
    def __init__(self, bot_token: str, default_channel: str = ""):
        self.token = bot_token
        self.default_channel = default_channel
        self.headers = {
            "Authorization": f"Bearer {bot_token}",
            "Content-Type": "application/json",
        }

    async def test_connection(self) -> dict:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                "https://slack.com/api/auth.test",
                headers=self.headers, timeout=10
            )
            data = r.json()
            if not data.get("ok"):
                raise Exception(data.get("error", "Slack auth failed"))
            return {
                "team": data.get("team"),
                "user": data.get("user"),
                "team_id": data.get("team_id"),
            }

    async def send_message(self, channel: str, text: str) -> str:
        payload = {"channel": channel, "text": text, "unfurl_links": False}
        async with httpx.AsyncClient() as client:
            r = await client.post(
                "https://slack.com/api/chat.postMessage",
                headers=self.headers, json=payload, timeout=10
            )
            data = r.json()
            if not data.get("ok"):
                raise Exception(data.get("error", "Slack send failed"))
            return data.get("ts", "")

    async def get_channels(self) -> list:
        async with httpx.AsyncClient() as client:
            r = await client.get(
                "https://slack.com/api/conversations.list",
                headers=self.headers,
                params={"types": "public_channel,private_channel", "limit": 50},
                timeout=10
            )
            data = r.json()
            if not data.get("ok"):
                raise Exception(data.get("error"))
            return [
                {"id": c["id"], "name": c["name"]}
                for c in data.get("channels", [])
            ]
