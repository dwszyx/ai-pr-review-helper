import type { ReviewRequest, ReviewResult } from '../types'

const API_BASE = '/api'
const TOKEN_KEY = 'ai-pr-reviewer-token'

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken()
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  return fetch(url, { ...options, headers })
}

export async function submitReview(req: ReviewRequest): Promise<ReviewResult> {
  const res = await authFetch(`${API_BASE}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function getPrInfo(prUrl: string, githubToken?: string): Promise<{
  title: string
  url: string
  additions: number
  deletions: number
  changed_files: number
  state: string
}> {
  const res = await authFetch(`${API_BASE}/pr/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pr_url: prUrl, github_token: githubToken }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

// ─── API Keys (MySQL backed) ───

export interface KeyRecord {
  id: number
  key_value: string
  provider: string
  created_at: string
}

export async function fetchKeys(): Promise<KeyRecord[]> {
  const res = await authFetch('/api/data/keys')
  if (!res.ok) return []
  return res.json()
}

export async function saveKeyToDB(keyValue: string, provider: string): Promise<void> {
  await authFetch('/api/data/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key_value: keyValue, provider }),
  })
}

export async function deleteKeyFromDB(keyId: number): Promise<void> {
  await authFetch(`/api/data/keys/${keyId}`, { method: 'DELETE' })
}

// ─── Review History (MySQL backed) ───

export interface HistoryRecord {
  id: number
  user_id: number
  pr_url: string
  pr_title: string
  repo: string
  model: string
  summary: string
  additions: number
  deletions: number
  changed_files: number
  result_json: string
  created_at: string
}

export async function fetchHistory(): Promise<HistoryRecord[]> {
  const res = await authFetch('/api/data/history')
  if (!res.ok) return []
  return res.json()
}

export async function saveHistoryToDB(entry: {
  pr_url: string; pr_title: string; repo: string; model: string
  summary: string; additions: number; deletions: number; changed_files: number
  result_json: string
}): Promise<void> {
  await authFetch('/api/data/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  })
}

export async function deleteHistoryFromDB(entryId: number): Promise<void> {
  const res = await authFetch(`/api/data/history/${entryId}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('删除失败')
}

export async function clearHistoryFromDB(): Promise<void> {
  await authFetch('/api/data/history', { method: 'DELETE' })
}

// ─── URL History (MySQL backed) ───

export async function fetchUrls(): Promise<{ id: number; url: string }[]> {
  const res = await authFetch('/api/data/urls')
  if (!res.ok) return []
  return res.json()
}

export async function saveUrlToDB(url: string): Promise<void> {
  await authFetch('/api/data/urls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
}

export async function deleteUrlFromDB(urlId: number): Promise<void> {
  await authFetch(`/api/data/urls/${urlId}`, { method: 'DELETE' })
}
