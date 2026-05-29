import { useState, useEffect } from 'react'
import type { ReviewRequest } from '../types'
import type { Account } from '../services/accounts'
import { loadAccounts, saveAccount, deleteAccount, PROVIDERS, ALL_MODELS } from '../services/accounts'
import AccountSelector from './AccountSelector'

interface Props {
  onSubmit: (req: ReviewRequest) => void
  loading: boolean
}

const URLS_STORAGE = 'ai-pr-reviewer-urls'

function loadUrls(): string[] {
  try {
    const raw = localStorage.getItem(URLS_STORAGE)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function saveUrls(urls: string[]) {
  localStorage.setItem(URLS_STORAGE, JSON.stringify([...new Set(urls.filter(Boolean))].slice(0, 20)))
}

export default function PRInput({ onSubmit, loading }: Props) {
  const [prUrl, setPrUrl] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [model, setModel] = useState('deepseek-v4-pro')
  const [accounts, setAccounts] = useState<Account[]>(loadAccounts)
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id || '')
  const [savedUrls, setSavedUrls] = useState<string[]>(loadUrls)
  const [showUrlDropdown, setShowUrlDropdown] = useState(false)

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId)
  const providerModels = selectedAccount ? PROVIDERS[selectedAccount.provider]?.models || ALL_MODELS : ALL_MODELS

  // Auto-select first model of current provider when account changes
  useEffect(() => {
    if (providerModels.length > 0 && !providerModels.find((m) => m.value === model)) {
      setModel(providerModels[0].value)
    }
  }, [selectedAccountId])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!prUrl.trim()) return

    const url = prUrl.trim()
    if (!savedUrls.includes(url)) {
      const updated = [url, ...savedUrls].slice(0, 20)
      setSavedUrls(updated)
      saveUrls(updated)
    }

    onSubmit({
      pr_url: url,
      github_token: githubToken.trim() || undefined,
      api_key: selectedAccount?.key || undefined,
      model,
    })
  }

  const handleAccountSelect = (account: Account) => {
    setSelectedAccountId(account.id)
  }

  const handleAccountSave = (account: Account): Account[] => {
    return saveAccount(account)
  }

  const handleAccountDelete = (id: string): Account[] => {
    const updated = deleteAccount(id)
    if (selectedAccountId === id) {
      setSelectedAccountId(updated[0]?.id || '')
    }
    return updated
  }

  const isValid = prUrl.includes('github.com') && prUrl.includes('pull')

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
      {/* PR URL */}
      <div className="relative">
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
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
            disabled={loading}
          />
          {savedUrls.length > 0 && (
            <button type="button" onClick={() => setShowUrlDropdown(!showUrlDropdown)}
              className="px-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-400 hover:text-gray-200 transition-colors">▼</button>
          )}
        </div>
        {showUrlDropdown && savedUrls.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-700 rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
            {savedUrls.map((url) => (
              <div key={url} className="flex items-center hover:bg-gray-700/50">
                <button type="button" onClick={() => { setPrUrl(url); setShowUrlDropdown(false) }}
                  className="flex-1 text-left px-4 py-2 text-sm text-gray-300 truncate">
                  {url.replace('https://github.com/', '')}
                </button>
                <button type="button" onClick={() => { setSavedUrls(savedUrls.filter(u => u !== url)); saveUrls(savedUrls.filter(u => u !== url)) }}
                  className="px-2 text-gray-500 hover:text-red-400 text-xs shrink-0">✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Account Selector (replaces API Key input) */}
      <AccountSelector
        accounts={accounts}
        selectedId={selectedAccountId}
        onSelect={handleAccountSelect}
        onSave={handleAccountSave}
        onDelete={handleAccountDelete}
        onAccountsChange={setAccounts}
      />

      {/* Model Selection (filtered by provider) */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">模型</label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        >
          {providerModels.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>

      {/* GitHub Token */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-1.5">
          GitHub Token <span className="text-gray-500">(可选)</span>
        </label>
        <input
          type="password"
          value={githubToken}
          onChange={(e) => setGithubToken(e.target.value)}
          placeholder="使用默认Token则留空"
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
          disabled={loading}
        />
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
