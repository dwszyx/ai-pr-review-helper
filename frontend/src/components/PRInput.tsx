import { useState, useEffect, useRef } from 'react'
import type { ReviewRequest } from '../types'
import { fetchKeys, saveKeyToDB, deleteKeyFromDB, fetchUrls, saveUrlToDB, deleteUrlFromDB, type KeyRecord } from '../services/api'

interface Props {
  onSubmit: (req: ReviewRequest) => void
  onBatchSubmit: (reqs: ReviewRequest[]) => void
  loading: boolean
  username: string
}

const PREFIX = 'ai-pr-reviewer'

function getProviderLabel(model: string): string {
  if (model.startsWith('deepseek-')) return 'DeepSeek'
  if (model.startsWith('glm-')) return '智谱'
  if (model.startsWith('claude-')) return 'Claude'
  if (model.startsWith('gpt-')) return 'OpenAI'
  return '其他'
}

const MODELS = [
  { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro' },
  { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
  { value: 'glm-4.6v', label: '智谱 GLM-4.6V' },
  { value: 'glm-4.5-air', label: '智谱 GLM-4.5 Air' },
  { value: 'glm-4-plus', label: '智谱 GLM-4 Plus' },
  { value: 'glm-4-flash', label: '智谱 GLM-4 Flash' },
  { value: 'glm-4-air', label: '智谱 GLM-4 Air' },
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
  { value: 'gpt-4o', label: 'GPT-4o' },
]

export default function PRInput({ onSubmit, onBatchSubmit, loading, username }: Props) {
  const [prUrl, setPrUrl] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('deepseek-v4-pro')
  const [savedKeys, setSavedKeys] = useState<KeyRecord[]>([])
  const [savedUrls, setSavedUrls] = useState<{ id: number; url: string }[]>([])
  const [showKeyDropdown, setShowKeyDropdown] = useState(false)
  const [showUrlDropdown, setShowUrlDropdown] = useState(false)
  const [batchMode, setBatchMode] = useState(false)
  const [batchUrls, setBatchUrls] = useState('')
  const keyDropdownRef = useRef<HTMLDivElement>(null)
  const urlDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchKeys().then(setSavedKeys).catch(() => {})
    fetchUrls().then(setSavedUrls).catch(() => {})
  }, [])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (keyDropdownRef.current && !keyDropdownRef.current.contains(e.target as Node)) setShowKeyDropdown(false)
      if (urlDropdownRef.current && !urlDropdownRef.current.contains(e.target as Node)) setShowUrlDropdown(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const key = apiKey.trim()
    if (key && !savedKeys.some((k) => k.key_value === key)) {
      saveKeyToDB(key, getProviderLabel(model))
      setSavedKeys((prev) => [{ id: 0, key_value: key, provider: getProviderLabel(model), created_at: '' }, ...prev])
    }

    if (batchMode) {
      const urls = batchUrls.split('\n').map((u) => u.trim()).filter((u) => u.includes('github.com') && u.includes('pull'))
      if (urls.length === 0) return
      // Save batch URLs to history
      urls.forEach((u) => { saveUrlToDB(u) })
      const newUrls = urls.filter((u) => !savedUrls.some((s) => s.url === u))
      if (newUrls.length > 0) {
        const updated = [...newUrls.map((u) => ({ id: 0, url: u })), ...savedUrls].slice(0, 20)
        setSavedUrls(updated)
      }
      onBatchSubmit(urls.map((url) => ({ pr_url: url, github_token: githubToken.trim() || undefined, api_key: key || undefined, model })))
    } else {
      if (!prUrl.trim() || !prUrl.includes('github.com') || !prUrl.includes('pull')) return
      const url = prUrl.trim()
      saveUrlToDB(url)
      if (!savedUrls.some((s) => s.url === url)) {
        const updated = [{ id: 0, url }, ...savedUrls].slice(0, 20)
        setSavedUrls(updated)
      }
      onSubmit({ pr_url: url, github_token: githubToken.trim() || undefined, api_key: key || undefined, model })
    }
  }

  const isValid = batchMode
    ? batchUrls.split('\n').some((u) => u.includes('github.com') && u.includes('pull'))
    : prUrl.includes('github.com') && prUrl.includes('pull')

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
      {/* PR URL */}
      <div ref={urlDropdownRef} className="relative">
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-sm font-medium text-gray-300">GitHub PR URL <span className="text-red-400">*</span></label>
          <button type="button" onClick={() => setBatchMode(!batchMode)}
            className={`text-xs px-2 py-0.5 rounded transition-colors ${batchMode ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'}`}>
            批量
          </button>
        </div>
        {batchMode ? (
          <>
          <textarea value={batchUrls} onChange={(e) => setBatchUrls(e.target.value)}
            placeholder="每行一个 PR URL：&#10;https://github.com/owner/repo/pull/123&#10;https://github.com/owner/repo/pull/456"
            rows={4} name="batch-urls"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors resize-none custom-scrollbar"
            disabled={loading} />
          {savedUrls.length > 0 && (
            <div className="relative mt-2">
              <button type="button" onClick={() => setShowUrlDropdown(!showUrlDropdown)}
                className="text-xs text-gray-400 hover:text-gray-200">▼ 历史记录 ({savedUrls.length})</button>
              {showUrlDropdown && (
                <div className="absolute z-20 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-xl overflow-hidden max-h-40 overflow-y-auto custom-scrollbar">
                  {savedUrls.map((item) => (
                    <div key={item.url} className="flex items-center hover:bg-gray-700/50">
                      <button type="button"
                        onClick={() => { setBatchUrls((prev) => prev ? prev + '\n' + item.url : item.url); setShowUrlDropdown(false) }}
                        className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate">
                        {item.url.replace('https://github.com/', '')}
                      </button>
                      <button type="button" onClick={() => {
                        if (item.id) deleteUrlFromDB(item.id)
                        setSavedUrls((prev) => prev.filter((u) => u.url !== item.url))
                      }} className="px-2 text-gray-500 hover:text-red-400 text-xs shrink-0">✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </>
        ) : (
        <div className="flex gap-2">
          <input type="url" value={prUrl} onChange={(e) => setPrUrl(e.target.value)}
            onFocus={() => savedUrls.length > 0 && setShowUrlDropdown(true)}
            placeholder="https://github.com/owner/repo/pull/123" name="pr-url" autoComplete="off"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
            disabled={loading} />
          {savedUrls.length > 0 && (
            <button type="button" onClick={() => setShowUrlDropdown(!showUrlDropdown)}
              className="px-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors">▼</button>
          )}
        </div>
        )}
        {!batchMode && showUrlDropdown && savedUrls.length > 0 && (
          <div className="absolute z-20 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-xl overflow-hidden max-h-48 overflow-y-auto custom-scrollbar" style={{ position: 'absolute', top: '100%' }}>
            {savedUrls.map((item) => (
              <div key={item.url} className="flex items-center hover:bg-gray-700/50">
                <button type="button" onClick={() => { setPrUrl(item.url); setShowUrlDropdown(false) }}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate">{item.url.replace('https://github.com/', '')}</button>
                <button type="button" onClick={() => {
                  if (item.id) deleteUrlFromDB(item.id)
                  const updated = savedUrls.filter(u => u.url !== item.url); setSavedUrls(updated)
                }} className="px-2 text-gray-500 hover:text-red-400 text-xs shrink-0">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* API Key */}
      <div ref={keyDropdownRef} className="relative">
        <label className="block text-sm font-medium text-gray-300 mb-1.5">API Key <span className="text-gray-500">(可选)</span></label>
        <div className="flex gap-2">
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
            onFocus={(e) => { e.target.removeAttribute('readOnly'); setShowKeyDropdown(savedKeys.length > 0) }}
            placeholder="输入API Key" name="api-key" readOnly
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
            disabled={loading} />
          {savedKeys.length > 0 && (
            <button type="button" onClick={() => setShowKeyDropdown(!showKeyDropdown)}
              className="px-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors">▼</button>
          )}
        </div>
        {showKeyDropdown && savedKeys.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden">
            {savedKeys.map((entry) => (
              <div key={entry.key_value} className="flex items-center hover:bg-gray-700/50 transition-colors">
                <button type="button" onClick={() => { setApiKey(entry.key_value); setShowKeyDropdown(false) }}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate">
                  <span className="text-purple-400 text-xs mr-1.5">[{entry.provider}]</span>
                  {entry.key_value.slice(0, 10)}...{entry.key_value.slice(-4)}
                </button>
                <button type="button" onClick={async () => {
                  if (entry.id) await deleteKeyFromDB(entry.id)
                  setSavedKeys((prev) => prev.filter((k) => k.key_value !== entry.key_value))
                }} className="px-2 text-gray-500 hover:text-red-400 text-xs">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GitHub Token */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">GitHub Token <span className="text-gray-500">(可选)</span></label>
        <input type="password" value={githubToken} onChange={(e) => setGithubToken(e.target.value)}
          onFocus={(e) => e.target.removeAttribute('readOnly')} placeholder="输入GitHub Token" name="github-token" readOnly
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading} />
      </div>

      {/* Model */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">模型</label>
        <select value={model} onChange={(e) => setModel(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}>
          {MODELS.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}
        </select>
      </div>

      <button type="submit" disabled={!isValid || loading}
        className="w-full py-2.5 rounded-lg text-sm font-medium transition-all bg-purple-600 hover:bg-purple-500 text-white disabled:bg-gray-700 disabled:text-gray-500 disabled:cursor-not-allowed">
        {loading ? '分析中...' : '开始审查'}
      </button>
    </form>
  )
}
