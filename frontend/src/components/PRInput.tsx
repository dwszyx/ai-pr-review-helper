import { useState, useEffect, useRef } from 'react'
import type { ReviewRequest } from '../types'

interface Props {
  onSubmit: (req: ReviewRequest) => void
  loading: boolean
  username: string
}

const PREFIX = 'ai-pr-reviewer'

interface KeyEntry {
  key: string
  provider: string
}

function loadJson(key: string, oldKey?: string): KeyEntry[] {
  try {
    // Try new namespaced key first
    let raw = localStorage.getItem(key)
    // Fallback: migrate from old non-namespaced key
    if (!raw && oldKey) {
      raw = localStorage.getItem(oldKey)
      if (raw) {
        localStorage.setItem(key, raw)
        localStorage.removeItem(oldKey)
      }
    }
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (parsed.length === 0) return []
    if (typeof parsed[0] === 'string') {
      const converted = parsed.map((k: string) => ({ key: k, provider: '未知' }))
      localStorage.setItem(key, JSON.stringify(converted))
      return converted
    }
    return parsed
  } catch { return [] }
}

function saveKeys(items: KeyEntry[], storageKey: string) {
  const seen = new Set<string>()
  const unique = items.filter((item) => {
    if (seen.has(item.key)) return false
    seen.add(item.key)
    return item.key.trim() !== ''
  })
  localStorage.setItem(storageKey, JSON.stringify(unique))
}

function getProviderLabel(model: string): string {
  if (model.startsWith('deepseek-')) return 'DeepSeek'
  if (model.startsWith('glm-')) return '智谱'
  if (model.startsWith('claude-')) return 'Claude'
  if (model.startsWith('gpt-')) return 'OpenAI'
  return '其他'
}

const MODELS = [
  { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro' },
  { value: 'deepseek-v4-pro[1m]', label: 'DeepSeek V4 Pro (1M)' },
  { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
  { value: 'deepseek-v4-flash[1m]', label: 'DeepSeek V4 Flash (1M)' },
  { value: 'glm-4.6v', label: '智谱 GLM-4.6V' },
  { value: 'glm-4.5-air', label: '智谱 GLM-4.5 Air' },
  { value: 'glm-4-plus', label: '智谱 GLM-4 Plus' },
  { value: 'glm-4-flash', label: '智谱 GLM-4 Flash' },
  { value: 'glm-4-air', label: '智谱 GLM-4 Air' },
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
  { value: 'gpt-4o', label: 'GPT-4o' },
]

export default function PRInput({ onSubmit, loading, username }: Props) {
  const KEYS_STORAGE = `${PREFIX}:${username}:keys`
  const URLS_STORAGE = `${PREFIX}:${username}:urls`
  const [prUrl, setPrUrl] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('deepseek-v4-pro')
  const [savedKeys, setSavedKeys] = useState<KeyEntry[]>(() => loadJson(KEYS_STORAGE, 'ai-pr-reviewer-keys') as KeyEntry[])
  const [savedUrls, setSavedUrls] = useState<string[]>(() => {
    try {
      let raw = localStorage.getItem(URLS_STORAGE)
      if (!raw) {
        raw = localStorage.getItem('ai-pr-reviewer-urls')
        if (raw) {
          localStorage.setItem(URLS_STORAGE, raw)
          localStorage.removeItem('ai-pr-reviewer-urls')
        }
      }
      return raw ? JSON.parse(raw) : []
    } catch { return [] }
  })
  const [showKeyDropdown, setShowKeyDropdown] = useState(false)
  const [showUrlDropdown, setShowUrlDropdown] = useState(false)
  const keyDropdownRef = useRef<HTMLDivElement>(null)
  const urlDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (keyDropdownRef.current && !keyDropdownRef.current.contains(e.target as Node)) {
        setShowKeyDropdown(false)
      }
      if (urlDropdownRef.current && !urlDropdownRef.current.contains(e.target as Node)) {
        setShowUrlDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!prUrl.trim()) return

    const key = apiKey.trim()
    if (key && !savedKeys.some((k) => k.key === key)) {
      const updated = [{ key, provider: getProviderLabel(model) }, ...savedKeys]
      setSavedKeys(updated)
      saveKeys(updated, KEYS_STORAGE)
    }

    const url = prUrl.trim()
    if (!savedUrls.includes(url)) {
      const updated = [url, ...savedUrls].slice(0, 20)
      setSavedUrls(updated)
      const unique = [...new Set(updated.filter(Boolean))]
      localStorage.setItem(URLS_STORAGE, JSON.stringify(unique))
    }

    onSubmit({
      pr_url: url,
      github_token: githubToken.trim() || undefined,
      api_key: key || undefined,
      model,
    })
  }

  const isValid = prUrl.includes('github.com') && prUrl.includes('pull')

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">

      {/* PR URL */}
      <div ref={urlDropdownRef} className="relative">
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          GitHub PR URL <span className="text-red-400">*</span>
        </label>
        <div className="flex gap-2">
          <input
            type="url"
            value={prUrl}
            onChange={(e) => setPrUrl(e.target.value)}
            onFocus={() => savedUrls.length > 0 && setShowUrlDropdown(true)}
            placeholder="https://github.com/owner/repo/pull/123"
            name="pr-url"
            readOnly
            onFocus={(e) => e.target.removeAttribute('readOnly')}
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
            disabled={loading}
          />
          {savedUrls.length > 0 && (
            <button
              type="button"
              onClick={() => setShowUrlDropdown(!showUrlDropdown)}
              className="px-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors"
            >
              ▼
            </button>
          )}
        </div>

        {showUrlDropdown && savedUrls.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
            {savedUrls.map((url) => (
              <div key={url} className="flex items-center hover:bg-gray-700/50 transition-colors">
                <button
                  type="button"
                  onClick={() => { setPrUrl(url); setShowUrlDropdown(false) }}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate"
                >
                  {url.replace('https://github.com/', '')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const updated = savedUrls.filter(u => u !== url)
                    setSavedUrls(updated)
                    saveJson(URLS_STORAGE, updated)
                  }}
                  className="px-2 text-gray-500 hover:text-red-400 text-xs shrink-0"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* API Key */}
      <div ref={keyDropdownRef} className="relative">
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          API Key <span className="text-gray-500">(可选，已配置默认Key)</span>
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            onFocus={(e) => { e.target.removeAttribute('readOnly'); setShowKeyDropdown(savedKeys.length > 0) }}
            placeholder="使用默认Key则留空"
            name="api-key"
            readOnly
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

        {showKeyDropdown && savedKeys.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden">
            {savedKeys.map((entry) => (
              <div key={entry.key} className="flex items-center hover:bg-gray-700/50 transition-colors">
                <button
                  type="button"
                  onClick={() => { setApiKey(entry.key); setShowKeyDropdown(false) }}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate"
                >
                  <span className="text-purple-400 text-xs mr-1.5">[{entry.provider}]</span>
                  {entry.key.slice(0, 10)}...{entry.key.slice(-4)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const updated = savedKeys.filter(k => k.key !== entry.key)
                    setSavedKeys(updated)
                    saveKeys(updated, KEYS_STORAGE)
                  }}
                  className="px-2 text-gray-500 hover:text-red-400 text-xs"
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
          GitHub Token <span className="text-gray-500">(可选，已配置默认Token)</span>
        </label>
        <input
          type="password"
          value={githubToken}
          onChange={(e) => setGithubToken(e.target.value)}
          onFocus={(e) => e.target.removeAttribute('readOnly')}
          placeholder="使用默认Token则留空"
          name="github-token"
          readOnly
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
