import type { ReviewResult } from '../types'

const HISTORY_KEY = 'ai-pr-reviewer-history'
const MAX_HISTORY = 20

export interface HistoryEntry {
  id: string
  date: string
  prTitle: string
  prUrl: string
  repo: string
  model: string
  summary: string
  additions: number
  deletions: number
  changedFiles: number
  result: ReviewResult
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveToHistory(result: ReviewResult): HistoryEntry[] {
  const history = loadHistory()
  const entry: HistoryEntry = {
    id: `${result.pr_url}-${Date.now()}`,
    date: new Date().toLocaleString('zh-CN'),
    prTitle: result.pr_title,
    prUrl: result.pr_url,
    repo: result.repo,
    model: result.model,
    summary: result.summary,
    additions: result.additions,
    deletions: result.deletions,
    changedFiles: result.changed_files,
    result,
  }
  const updated = [entry, ...history].slice(0, MAX_HISTORY)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
  return updated
}

export function deleteFromHistory(id: string): HistoryEntry[] {
  const updated = loadHistory().filter((h) => h.id !== id)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
  return updated
}

export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY)
}
