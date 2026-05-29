import type { ReviewRequest, ReviewResult } from '../types'

const API_BASE = '/api'

export async function submitReview(req: ReviewRequest): Promise<ReviewResult> {
  const res = await fetch(`${API_BASE}/review`, {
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
  const res = await fetch(`${API_BASE}/pr/info`, {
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
