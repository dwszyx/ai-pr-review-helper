import json
import asyncio
import httpx
import anthropic
from openai import AsyncOpenAI
from app.models.schemas import ReviewResult, RiskIssue, ReviewSuggestion, FileSummary, Severity

SYSTEM_PROMPT = """代码审查专家。分析PR变更输出JSON。所有内容用中文。

## 检测重点
- 安全：SQL注入、XSS、硬编码凭证、命令注入、路径遍历
- Bug：空指针、未处理异常/错误、竞态条件、资源泄漏
- 性能：循环内重复计算、N+1查询、不必要的大对象
- 代码质量：命名规范、重复代码、单函数超50行

## 语言特检
- Python：裸except、未用with、可变默认参数、eval/exec
- JS/TS：未catch的Promise、==混用、innerHTML、any滥用
- Go：未检error、goroutine泄漏、defer循环、nil风险

## 输出格式
仅返回合法 JSON（不要 markdown 代码块），结构如下：
{
  "summary": "用2-3句话概述此PR做了什么以及影响范围",
  "risk_issues": [
    {
      "file": "src/foo.py",
      "line_start": 42,
      "line_end": 45,
      "severity": "critical|high|medium|low|info",
      "category": "security|bug|performance|style|logic",
      "title": "简短标题",
      "description": "具体问题描述",
      "suggestion": "修复建议",
      "code_snippet": "相关代码片段"
    }
  ],
  "suggestions": [
    {
      "file": "src/foo.py",
      "line": 10,
      "category": "naming|structure|error-handling|testing|optimization",
      "description": "可改进的地方",
      "suggestion": "改进建议",
      "severity": "medium"
    }
  ],
  "file_summaries": [
    {
      "file": "src/foo.py",
      "changes": "此文件做了什么变更",
      "risk_level": "low|medium|high"
    }
  ]
}

## 规则
- severity 必须为：critical、high、medium、low、info 之一
- 仅报告真实问题，不要误报
- 如果没有发现问题，返回空数组
- 聚焦于可操作的反馈，而非风格吹毛求疵
- 必须是可解析的 JSON，无末尾逗号，无 markdown 代码块
- 摘要、描述、建议等所有文本内容必须用中文
"""


class AIRreviewer:
    def __init__(self, api_key: str, model: str = "claude-sonnet-4-6"):
        self.api_key = api_key
        self.model = model
        # AI APIs don't need proxy, use direct connection
        direct_client = httpx.AsyncClient(timeout=120.0, proxy=None)

        if model.startswith("claude-"):
            self.provider = "anthropic"
            self.client = anthropic.AsyncAnthropic(api_key=api_key, http_client=direct_client)
        elif model.startswith("deepseek-"):
            self.provider = "deepseek"
            self.client = AsyncOpenAI(api_key=api_key, base_url="https://api.deepseek.com/v1", http_client=direct_client)
        elif model.startswith("glm-"):
            self.provider = "zhipu"
            self.client = AsyncOpenAI(api_key=api_key, base_url="https://open.bigmodel.cn/api/paas/v4/", http_client=direct_client)
        else:
            self.provider = "openai"
            self.client = AsyncOpenAI(api_key=api_key, http_client=direct_client)

    def _build_context(self, files: list[dict]) -> str:
        # Smaller context for slower models
        per_file_cap = 1500 if self.provider == "zhipu" else 3000
        total_cap = 50000 if self.provider == "zhipu" else 80000

        file_context = []
        for f in files:
            file_context.append(f"--- FILE: {f['filename']} ({f['status']}) +{f['additions']}-{f['deletions']} ---")
            if f.get("patch"):
                patch = f["patch"]
                if len(patch) > per_file_cap:
                    patch = patch[:per_file_cap] + "\n... (truncated)"
                file_context.append(patch)

        full_context = "\n".join(file_context)
        if len(full_context) > total_cap:
            full_context = full_context[:total_cap] + "\n... (truncated)"
        return full_context

    def _build_user_message(self, pr_title: str, repo: str, changed_files: int,
                            additions: int, deletions: int, full_context: str) -> str:
        return f"""## PR 标题：{pr_title}
## 仓库：{repo}
## 文件变更：{changed_files} 个文件 | +{additions} -{deletions}

## 代码变更详情：
{full_context}

请审查以上代码变更，按照系统提示词要求的JSON格式输出审查报告。所有内容必须用中文。"""

    async def review(self, pr_title: str, pr_url: str, repo: str, pr_number: int,
                     changed_files: int, additions: int, deletions: int,
                     files: list[dict], diff_text: str) -> ReviewResult:
        full_context = self._build_context(files)
        user_message = self._build_user_message(pr_title, repo, changed_files,
                                                 additions, deletions, full_context)

        if self.provider == "anthropic":
            raw = await self._call_anthropic(user_message)
        else:
            raw = await self._call_openai(user_message)

        parsed = self._parse_response(raw)

        file_patches = {f["filename"]: f.get("patch", "") for f in files}
        summaries = []
        for fs in parsed.get("file_summaries", []):
            fs["patch"] = file_patches.get(fs["file"], "")
            summaries.append(FileSummary(**fs))

        return ReviewResult(
            model=self.model,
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

    async def _retry(self, fn, *args, max_retries=3):
        """Exponential backoff retry: 1s, 2s, 4s"""
        last_err = None
        for attempt in range(max_retries):
            try:
                return await fn(*args)
            except Exception as e:
                last_err = e
                if attempt < max_retries - 1:
                    delay = 2 ** attempt
                    await asyncio.sleep(delay)
        raise last_err

    async def _call_anthropic(self, user_message: str) -> str:
        async def call():
            response = await self.client.messages.create(
                model=self.model,
                max_tokens=4096,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": user_message}],
            )
            return response.content[0].text.strip()
        return await self._retry(call)

    async def _call_openai(self, user_message: str) -> str:
        async def call():
            response = await self.client.chat.completions.create(
                model=self.model,
                max_tokens=4096,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_message},
                ],
            )
            return response.choices[0].message.content.strip()
        return await self._retry(call)

    def _parse_response(self, raw: str) -> dict:
        raw = raw.strip()
        # Strip markdown fences
        if raw.startswith("```"):
            lines = raw.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip().startswith("```"):
                lines = lines[:-1]
            raw = "\n".join(lines)

        # Extract JSON block
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start != -1 and end > start:
            raw = raw[start:end]

        # Fix common AI JSON mistakes
        raw = raw.replace("\n", " ")  # Remove newlines that break strings
        # Fix trailing commas before ] or }
        import re
        raw = re.sub(r',\s*}', '}', raw)
        raw = re.sub(r',\s*]', ']', raw)

        try:
            return json.loads(raw)
        except json.JSONDecodeError as e:
            raise ValueError(f"JSON解析失败: {e.msg} (行{e.lineno}). 原始内容前500字: {raw[:500]}")
