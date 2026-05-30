import json
import asyncio
import anthropic
from openai import AsyncOpenAI
from app.models.schemas import ReviewResult, RiskIssue, ReviewSuggestion, FileSummary, Severity

SYSTEM_PROMPT = """你是一名资深代码审查专家。请分析 Pull Request 的代码变更并输出结构化的 JSON 审查报告。

**所有输出内容必须使用中文。**

## 审查流程
1. 理解 PR 整体目的和影响范围，检查 PR 描述与实际代码变更是否一致
2. 按语言定制检测规则识别风险（见下方语言规则）
3. 评估代码质量：命名规范、复杂度、重复代码、测试覆盖
4. 给出可操作的改进建议

## 按语言定制检测

### Python
- 异常处理：裸 except、过于宽泛的捕获、未处理异常
- 资源管理：文件未关闭、未使用 with 语句
- 可变默认参数、列表推导副作用
- 类型注解缺失（关键函数）
- f-string 中表达式复杂度、eval/exec 使用
- asyncio 协程混用、阻塞调用

### JavaScript/TypeScript
- 未处理的 Promise 拒绝、缺少 await
- == 与 === 混用、类型强制转换隐式 bug
- 闭包中的内存泄漏、事件监听未清理
- XSS：innerHTML、未转义的用户输入
- 异步竞态条件、setState 在卸载后调用（React）
- any 类型滥用（TS）

### Go
- 未检查 error 返回值
- defer 在循环中使用导致资源堆积
- goroutine 泄漏、channel 未关闭
- nil pointer dereference 风险
- 未正确使用 context 超时控制
- 未导出字段的 json tag

### 通用安全检测（所有语言）
- SQL 注入：字符串拼接 SQL、未参数化查询
- 硬编码凭证：API key、密码、token
- 路径遍历：用户输入用于文件路径
- 命令注入：用户输入传入 shell 命令
- 不安全的反序列化
- 敏感信息日志泄露

## 复杂度与风格分析
- 圈复杂度：单个函数超过 20 行且嵌套超过 3 层应提示
- 重复代码：同一 PR 内相似度 >80% 的代码块
- 函数长度：超过 50 行应建议拆分
- 文件变更量：单个文件超过 200 行变更应提示评审注意
- 命名：单字母变量（非循环变量）、含义不清缩写

## PR 描述一致性检查
- PR 描述提到的功能是否在代码中有对应实现
- 代码变更是否超出 PR 描述范围（scope creep）
- 是否有未在 PR 描述中提及的意外文件变更（调试代码、临时文件）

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

        if model.startswith("claude-"):
            self.provider = "anthropic"
            self.client = anthropic.AsyncAnthropic(api_key=api_key)
        elif model.startswith("deepseek-"):
            self.provider = "deepseek"
            self.client = AsyncOpenAI(api_key=api_key, base_url="https://api.deepseek.com/v1")
        elif model.startswith("glm-"):
            self.provider = "zhipu"
            self.client = AsyncOpenAI(api_key=api_key, base_url="https://open.bigmodel.cn/api/paas/v4/")
        else:
            self.provider = "openai"
            self.client = AsyncOpenAI(api_key=api_key)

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
            raise ValueError(f"JSON解析失败: {e.msg} at line {e.lineno}, col {e.col}. 原始内容前500字: {raw[:500]}")
