const ACCOUNTS_KEY = 'ai-pr-reviewer-accounts'

export interface Account {
  id: string
  name: string
  provider: string
  key: string
}

export const PROVIDERS: Record<string, { label: string; models: { value: string; label: string }[] }> = {
  deepseek: {
    label: 'DeepSeek',
    models: [
      { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro' },
      { value: 'deepseek-v4-pro[1m]', label: 'DeepSeek V4 Pro (1M)' },
      { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash' },
      { value: 'deepseek-v4-flash[1m]', label: 'DeepSeek V4 Flash (1M)' },
    ],
  },
  zhipu: {
    label: '智谱 GLM',
    models: [
      { value: 'glm-4-plus', label: 'GLM-4 Plus' },
      { value: 'glm-4-flash', label: 'GLM-4 Flash' },
      { value: 'glm-4-air', label: 'GLM-4 Air' },
    ],
  },
  anthropic: {
    label: 'Claude',
    models: [
      { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
      { value: 'claude-opus-4-7', label: 'Claude Opus 4.7' },
    ],
  },
  openai: {
    label: 'OpenAI',
    models: [
      { value: 'gpt-4o', label: 'GPT-4o' },
    ],
  },
}

export const ALL_MODELS = Object.values(PROVIDERS).flatMap((p) => p.models)

export function loadAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveAccount(account: Account): Account[] {
  const accounts = loadAccounts()
  const idx = accounts.findIndex((a) => a.id === account.id)
  if (idx >= 0) {
    accounts[idx] = account
  } else {
    accounts.unshift(account)
  }
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
  return accounts
}

export function deleteAccount(id: string): Account[] {
  const updated = loadAccounts().filter((a) => a.id !== id)
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(updated))
  return updated
}
