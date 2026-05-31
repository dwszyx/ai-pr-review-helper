from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


class Severity(str, Enum):
    critical = "critical"
    high = "high"
    medium = "medium"
    low = "low"
    info = "info"


class ReviewRequest(BaseModel):
    pr_url: str = Field(..., description="GitHub PR URL, e.g. https://github.com/owner/repo/pull/123")
    github_token: Optional[str] = Field(None, description="GitHub PAT, optional for public repos")
    api_key: Optional[str] = Field(None, description="API key, uses default if not provided")
    model: str = Field("deepseek-v4-pro", description="LLM model to use")


class RiskIssue(BaseModel):
    file: str
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    severity: Severity = "info"
    category: str = "logic"
    title: str = ""
    description: str = ""
    suggestion: str = ""
    code_snippet: Optional[str] = None


class ReviewSuggestion(BaseModel):
    file: str
    line: Optional[int] = None
    category: str = "optimization"
    description: str = ""
    suggestion: str = ""
    severity: Severity = "medium"


class FileSummary(BaseModel):
    file: str
    changes: str = ""
    risk_level: Severity = "low"
    patch: Optional[str] = None


class ReviewResult(BaseModel):
    pr_title: str
    pr_url: str
    repo: str
    pr_number: int
    changed_files: int
    additions: int
    deletions: int
    model: str = ""
    summary: str
    risk_issues: list[RiskIssue] = []
    suggestions: list[ReviewSuggestion] = []
    file_summaries: list[FileSummary] = []
    raw_files: list[dict] = []
