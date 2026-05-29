import { useState } from 'react'
import { useAuth } from '../services/authContext'

interface Props {
  onSwitch: () => void
}

export default function RegisterPage({ onSwitch }: Props) {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    if (password.length < 4) {
      setError('密码至少4位')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || '注册失败')
      login(data.token, data.username)
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950">
      <div className="w-full max-w-sm bg-gray-900 border border-gray-800 rounded-xl p-8">
        <h1 className="text-2xl font-bold text-center mb-2 bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
          AI PR Reviewer
        </h1>
        <p className="text-sm text-gray-400 text-center mb-6">创建新账号</p>

        {error && (
          <div className="bg-red-900/20 border border-red-800 rounded-lg p-3 mb-4 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onFocus={(e) => e.target.removeAttribute('readOnly')}
            placeholder="用户名"
            readOnly
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onFocus={(e) => e.target.removeAttribute('readOnly')}
            placeholder="密码（至少4位）"
            readOnly
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-500 text-white disabled:bg-gray-700 disabled:text-gray-500 transition-all"
          >
            {loading ? '注册中...' : '注册'}
          </button>
        </form>

        <p className="text-xs text-gray-500 text-center mt-6">
          已有账号？{' '}
          <button onClick={onSwitch} className="text-purple-400 hover:text-purple-300">
            去登录
          </button>
        </p>
      </div>
    </div>
  )
}
