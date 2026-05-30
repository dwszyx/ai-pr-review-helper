import httpx
from typing import Optional
from app.config import config

GITHUB_API_BASE = "https://api.github.com"


class GitHubService:
    def __init__(self, token: Optional[str] = None):
        self.token = token
        headers = {"Accept": "application/vnd.github.v3+json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        proxy = config.HTTP_PROXY if config.HTTP_PROXY else None
        self.client = httpx.AsyncClient(headers=headers, timeout=30.0, follow_redirects=True, proxy=proxy)

    async def close(self):
        await self.client.aclose()

    @staticmethod
    def parse_pr_url(pr_url: str) -> tuple[str, str, int]:
        """Parse GitHub PR URL into (owner, repo, pr_number)."""
        parts = pr_url.rstrip("/").split("/")
        if "github.com" not in pr_url or "pull" not in parts:
            raise ValueError(f"Invalid GitHub PR URL: {pr_url}")
        pull_idx = parts.index("pull")
        owner = parts[pull_idx - 2]
        repo = parts[pull_idx - 1]
        pr_number = int(parts[pull_idx + 1])
        return owner, repo, pr_number

    async def get_pr_info(self, owner: str, repo: str, pr_number: int) -> dict:
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pr_number}"
        resp = await self.client.get(url)
        resp.raise_for_status()
        data = resp.json()
        return {
            "title": data["title"],
            "url": data["html_url"],
            "additions": data["additions"],
            "deletions": data["deletions"],
            "changed_files": data["changed_files"],
            "state": data["state"],
        }

    async def get_pr_files(self, owner: str, repo: str, pr_number: int) -> list[dict]:
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pr_number}/files"
        resp = await self.client.get(url, params={"per_page": 100})
        resp.raise_for_status()
        return [
            {
                "filename": f["filename"],
                "status": f["status"],
                "additions": f["additions"],
                "deletions": f["deletions"],
                "patch": f.get("patch", ""),
                "contents_url": f["contents_url"],
            }
            for f in resp.json()
        ]

    async def get_file_content(self, owner: str, repo: str, path: str, ref: str = "main") -> str:
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{path}"
        resp = await self.client.get(url, params={"ref": ref})
        if resp.status_code == 404:
            return ""
        resp.raise_for_status()
        import base64
        content = resp.json().get("content", "")
        return base64.b64decode(content).decode("utf-8", errors="replace") if content else ""

    async def get_pr_diff(self, owner: str, repo: str, pr_number: int) -> str:
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pr_number}"
        headers = {"Accept": "application/vnd.github.v3.diff"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        proxy = config.HTTP_PROXY if config.HTTP_PROXY else None
        async with httpx.AsyncClient(headers=headers, timeout=30.0, follow_redirects=True, proxy=proxy) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            return resp.text

    async def post_pr_comment(
        self, owner: str, repo: str, pr_number: int, body: str
    ) -> dict:
        url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/issues/{pr_number}/comments"
        resp = await self.client.post(url, json={"body": body})
        resp.raise_for_status()
        return resp.json()
