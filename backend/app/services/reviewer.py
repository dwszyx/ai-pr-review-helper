import json
import anthropic
from app.models.schemas import ReviewResult, RiskIssue, ReviewSuggestion, FileSummary, Severity

SYSTEM_PROMPT = """You are an expert code reviewer. Analyze pull request diffs and produce a structured JSON review.

## Review Process
1. First, understand the overall purpose of the PR changes
2. Identify risks: security vulnerabilities, null pointer issues, race conditions, SQL injection, XSS, hardcoded credentials, missing error handling, performance issues
3. Evaluate code quality: naming, duplication, complexity, test coverage gaps
4. Generate actionable improvement suggestions

## Output Format
Return ONLY valid JSON (no markdown, no code fences) with this exact structure:
{
  "summary": "2-3 sentence overview of what this PR does and its impact",
  "risk_issues": [
    {
      "file": "src/foo.py",
      "line_start": 42,
      "line_end": 45,
      "severity": "critical|high|medium|low|info",
      "category": "security|bug|performance|style|logic",
      "title": "Short title",
      "description": "What the issue is",
      "suggestion": "How to fix it",
      "code_snippet": "relevant code"
    }
  ],
  "suggestions": [
    {
      "file": "src/foo.py",
      "line": 10,
      "category": "naming|structure|error-handling|testing|optimization",
      "description": "What could be improved",
      "suggestion": "How to improve",
      "severity": "medium"
    }
  ],
  "file_summaries": [
    {
      "file": "src/foo.py",
      "changes": "What changed in this file",
      "risk_level": "low|medium|high"
    }
  ]
}

## Rules
- severity must be one of: critical, high, medium, low, info
- Only report real issues, not false positives
- If no issues found, return empty arrays
- Focus on actionable feedback, not style nitpicks
- Response must be parseable JSON, no trailing commas, no markdown fences
"""


class AIRreviewer:
    def __init__(self, api_key: str, model: str = "claude-sonnet-4-6"):
        self.client = anthropic.AsyncAnthropic(api_key=api_key)
        self.model = model

    async def review(self, pr_title: str, pr_url: str, repo: str, pr_number: int,
                     changed_files: int, additions: int, deletions: int,
                     files: list[dict], diff_text: str) -> ReviewResult:
        # Build context: full diff + file-level info
        file_context = []
        for f in files:
            file_context.append(f"--- FILE: {f['filename']} ({f['status']}) +{f['additions']}-{f['deletions']} ---")
            if f.get("patch"):
                # Truncate very large files to avoid token limit
                patch = f["patch"]
                if len(patch) > 8000:
                    patch = patch[:8000] + "\n... (truncated, file too large)"
                file_context.append(patch)

        full_context = "\n".join(file_context)

        # Limit total context to ~180k chars (roughly 45k tokens for Claude)
        if len(full_context) > 180000:
            full_context = full_context[:180000] + "\n... (truncated for token limits)"

        user_message = f"""## PR Title: {pr_title}
## Repository: {repo}
## Files Changed: {changed_files} | +{additions} -{deletions}

## Full Diff / File Changes:
{full_context}

Analyze this PR and return your review as JSON following the system prompt format."""

        response = await self.client.messages.create(
            model=self.model,
            max_tokens=8192,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_message}],
        )

        raw = response.content[0].text.strip()
        parsed = self._parse_response(raw)

        # Attach patches to file summaries for frontend diff display
        file_patches = {f["filename"]: f.get("patch", "") for f in files}
        summaries = []
        for fs in parsed.get("file_summaries", []):
            fs["patch"] = file_patches.get(fs["file"], "")
            summaries.append(FileSummary(**fs))

        return ReviewResult(
            pr_title=pr_title,
            pr_url=pr_url,
            repo=repo,
            pr_number=pr_number,
            changed_files=changed_files,
            additions=additions,
            deletions=deletions,
            summary=parsed.get("summary", ""),
            risk_issues=[RiskIssue(**r) for r in parsed.get("risk_issues", [])],
            suggestions=[ReviewSuggestion(**s) for s in parsed.get("suggestions", [])],
            file_summaries=summaries,
            raw_files=[{
                "filename": f["filename"],
                "status": f["status"],
                "additions": f["additions"],
                "deletions": f["deletions"],
                "patch": f.get("patch", ""),
            } for f in files],
        )

    def _parse_response(self, raw: str) -> dict:
        # Strip markdown fences if present
        raw = raw.strip()
        if raw.startswith("```"):
            lines = raw.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].startswith("```"):
                lines = lines[:-1]
            raw = "\n".join(lines)

        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            # Try to extract JSON block
            start = raw.find("{")
            end = raw.rfind("}") + 1
            if start != -1 and end > start:
                return json.loads(raw[start:end])
            raise ValueError(f"Failed to parse AI response as JSON: {raw[:500]}")
