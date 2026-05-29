import { useState } from 'react'
import type { Account } from '../services/accounts'
import { PROVIDERS } from '../services/accounts'

interface Props {
  accounts: Account[]
  selectedId: string
  onSelect: (account: Account) => void
  onSave: (account: Account) => Account[]
  onDelete: (id: string) => Account[]
  onAccountsChange: (accounts: Account[]) => void
}

export default function AccountSelector({ accounts, selectedId, onSelect, onSave, onDelete, onAccountsChange }: Props) {
  const [showAdd, setShowAdd] = useState(false)
  const [name, setName] = useState('')
  const [provider, setProvider] = useState('deepseek')
  const [key, setKey] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const selected = accounts.find((a) => a.id === selectedId)

  const handleSave = () => {
    if (!name.trim() || !key.trim()) return
    const account: Account = {
      id: editingId || Date.now().toString(),
      name: name.trim(),
      provider,
      key: key.trim(),
    }
    const updated = onSave(account)
    onAccountsChange(updated)
    setName('')
    setKey('')
    setProvider('deepseek')
    setShowAdd(false)
    setEditingId(null)
    onSelect(account)
  }

  const handleEdit = (account: Account) => {
    setName(account.name)
    setProvider(account.provider)
    setKey(account.key)
    setEditingId(account.id)
    setShowAdd(true)
  }

  const handleCancel = () => {
    setName('')
    setKey('')
    setProvider('deepseek')
    setShowAdd(false)
    setEditingId(null)
  }

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-300 mb-1.5">账号</label>

      {!showAdd ? (
        <div className="space-y-2">
          {/* Account list */}
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className={`flex items-center rounded-lg border px-3 py-2 cursor-pointer transition-colors
                ${selectedId === acc.id
                  ? 'border-purple-500 bg-purple-900/20'
                  : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                }`}
            >
              <button
                type="button"
                onClick={() => onSelect(acc)}
                className="flex-1 text-left"
              >
                <span className="text-sm text-gray-200">{acc.name}</span>
                <span className="text-xs text-gray-500 ml-2">
                  {PROVIDERS[acc.provider]?.label || acc.provider}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleEdit(acc)}
                className="text-xs text-gray-500 hover:text-gray-300 mr-2"
              >
                编辑
              </button>
              <button
                type="button"
                onClick={() => {
                  const updated = onDelete(acc.id)
                  onAccountsChange(updated)
                }}
                className="text-xs text-gray-500 hover:text-red-400"
              >
                ✕
              </button>
            </div>
          ))}

          {/* Add button */}
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="w-full rounded-lg border border-dashed border-gray-600 px-3 py-2 text-sm text-gray-400 hover:border-purple-500 hover:text-purple-400 transition-colors"
          >
            + 添加账号
          </button>
        </div>
      ) : (
        /* Add/Edit form */
        <div className="bg-gray-800 border border-gray-700 rounded-lg p-3 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="账号名称，如：我的DeepSeek"
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100 focus:outline-none"
          >
            {Object.entries(PROVIDERS).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="API Key"
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 py-1.5 rounded bg-purple-600 text-white text-sm hover:bg-purple-500 transition-colors"
            >
              保存
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 py-1.5 rounded bg-gray-700 text-gray-300 text-sm hover:bg-gray-600 transition-colors"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Current account info */}
      {selected && !showAdd && (
        <p className="text-xs text-gray-500 mt-1">
          Key: {selected.key.slice(0, 8)}...{selected.key.slice(-4)}
        </p>
      )}
    </div>
  )
}
