import type { ReviewResult } from '../types'

const PREFIX = 'ai-pr-reviewer'
const MAX_HISTORY = 20

function key(username: string) {
  return `${PREFIX}:${username}:history`
}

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

export function loadHistory(username: string): HistoryEntry[] {
  try {
    const k = key(username)
    let raw = localStorage.getItem(k)
    // Fallback: migrate from old non-namespaced key
    if (!raw) {
      raw = localStorage.getItem('ai-pr-reviewer-history')
      if (raw) {
        localStorage.setItem(k, raw)
        localStorage.removeItem('ai-pr-reviewer-history')
      }
    }
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveToHistory(username: string, result: ReviewResult): HistoryEntry[] {
  const history = loadHistory(username)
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
  localStorage.setItem(key(username), JSON.stringify(updated))
  return updated
}

export function deleteFromHistory(username: string, id: string): HistoryEntry[] {
  const updated = loadHistory(username).filter((h) => h.id !== id)
  localStorage.setItem(key(username), JSON.stringify(updated))
  return updated
}

export function clearHistory(username: string) {
  localStorage.removeItem(key(username))
}
