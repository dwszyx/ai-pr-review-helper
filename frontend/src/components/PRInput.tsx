import { useState, useEffect, useRef } from 'react'
import type { ReviewRequest } from '../types'

interface Props {
  onSubmit: (req: ReviewRequest) => void
  loading: boolean
}

const STORAGE_KEY = 'ai-pr-reviewer-keys'

function loadSavedKeys(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveKeys(keys: string[]) {
  const unique = [...new Set(keys.filter(Boolean))]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(unique))
}

const MODELS = [
  { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro' },
  { value: 'deepseek-v4-pro[1m]', label: 'DeepSeek V4 Pro (1M)' },
  { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
  { value: 'deepseek-v4-flash[1m]', label: 'DeepSeek V4 Flash (1M)' },
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
  { value: 'gpt-4o', label: 'GPT-4o' },
]

export default function PRInput({ onSubmit, loading }: Props) {
  const [prUrl, setPrUrl] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('deepseek-v4-pro')
  const [savedKeys, setSavedKeys] = useState<string[]>(loadSavedKeys)
  const [showKeyDropdown, setShowKeyDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowKeyDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!prUrl.trim()) return

    const key = apiKey.trim()
    if (key && !savedKeys.includes(key)) {
      const updated = [key, ...savedKeys]
      setSavedKeys(updated)
      saveKeys(updated)
    }

    onSubmit({
      pr_url: prUrl.trim(),
      github_token: githubToken.trim() || undefined,
      api_key: key || undefined,
      model,
    })
  }

  const selectSavedKey = (key: string) => {
    setApiKey(key)
    setShowKeyDropdown(false)
  }

  const removeSavedKey = (key: string) => {
    const updated = savedKeys.filter(k => k !== key)
    setSavedKeys(updated)
    saveKeys(updated)
  }

  const isValid = prUrl.includes('github.com') && prUrl.includes('pull')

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
      <div ref={dropdownRef} className="relative">
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          API Key <span className="text-gray-500">(可选，已配置默认Key)</span>
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            onFocus={() => savedKeys.length > 0 && setShowKeyDropdown(true)}
            placeholder="使用默认Key则留空"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
            disabled={loading}
          />
          {savedKeys.length > 0 && (
            <button
              type="button"
              onClick={() => setShowKeyDropdown(!showKeyDropdown)}
              className="px-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors"
            >
              ▼
            </button>
          )}
        </div>

        {/* Saved Keys Dropdown */}
        {showKeyDropdown && savedKeys.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden">
            {savedKeys.map((key) => (
              <div key={key} className="flex items-center hover:bg-gray-700/50 transition-colors">
                <button
                  type="button"
                  onClick={() => selectSavedKey(key)}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate"
                >
                  {key.slice(0, 12)}...{key.slice(-4)}
                </button>
                <button
                  type="button"
                  onClick={() => removeSavedKey(key)}
                  className="px-2 text-gray-500 hover:text-red-400 text-xs"
                  title="删除此Key"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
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
