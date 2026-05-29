import { useState } from 'react'
import type { ReviewRequest } from '../types'

interface Props {
  onSubmit: (req: ReviewRequest) => void
  loading: boolean
}

const MODELS = [
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
  { value: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'deepseek-chat', label: 'DeepSeek Chat' },
]

export default function PRInput({ onSubmit, loading }: Props) {
  const [prUrl, setPrUrl] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('claude-sonnet-4-6')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!prUrl.trim() || !apiKey.trim()) return
    onSubmit({
      pr_url: prUrl.trim(),
      github_token: githubToken.trim() || undefined,
      api_key: apiKey.trim(),
      model,
    })
  }

  const isValid = prUrl.includes('github.com') && prUrl.includes('pull') && apiKey.trim()

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
      {/* PR URL */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          GitHub PR URL <span className="text-red-400">*</span>
        </label>
        <input
          type="url"
          value={prUrl}
          onChange={(e) => setPrUrl(e.target.value)}
          placeholder="https://github.com/owner/repo/pull/123"
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        />
      </div>

      {/* API Key */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          API Key <span className="text-red-400">*</span>
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-ant-... 或 sk-..."
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        />
      </div>

      {/* GitHub Token */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          GitHub Token <span className="text-gray-500">(可选，公开仓库无需填写)</span>
        </label>
        <input
          type="password"
          value={githubToken}
          onChange={(e) => setGithubToken(e.target.value)}
          placeholder="ghp_..."
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        />
      </div>

      {/* Model Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">模型</label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        >
          {MODELS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={!isValid || loading}
        className="w-full py-2.5 rounded-lg text-sm font-medium transition-all
          bg-purple-600 hover:bg-purple-500 text-white
          disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed"
      >
        {loading ? '分析中...' : '开始审查'}
      </button>
    </form>
  )
}
