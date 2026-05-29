export interface ReviewRequest {
  pr_url: string
  github_token?: string
  api_key: string
  model?: string
}

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'

export interface RiskIssue {
  file: string
  line_start?: number
  line_end?: number
  severity: Severity
  category: string
  title: string
  description: string
  suggestion: string
  code_snippet?: string
}

export interface ReviewSuggestion {
  file: string
  line?: number
  category: string
  description: string
  suggestion: string
  severity: Severity
}

export interface FileSummary {
  file: string
  changes: string
  risk_level: Severity
  patch?: string
}

export interface RawFile {
  filename: string
  status: string
  additions: number
  deletions: number
  patch: string
}

export interface ReviewResult {
  pr_title: string
  pr_url: string
  repo: string
  pr_number: number
  changed_files: number
  additions: number
  deletions: number
  model: string
  summary: string
  risk_issues: RiskIssue[]
  suggestions: ReviewSuggestion[]
  file_summaries: FileSummary[]
  raw_files: RawFile[]
}

export interface ReviewState {
  loading: boolean
  error: string | null
  result: ReviewResult | null
}
