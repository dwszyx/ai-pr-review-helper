import { type ReactNode } from 'react'
import { useAuth } from '../services/authContext'

interface Props {
  children: ReactNode
}

export default function Layout({ children }: Props) {
  const { username, logout } = useAuth()

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-3">
          <svg className="w-6 h-6 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-semibold text-base flex-1">AI PR Reviewer</span>
          <span className="text-sm text-gray-400">{username}</span>
          <button
            onClick={logout}
            className="text-xs text-gray-500 hover:text-red-400 transition-colors"
          >
            退出
          </button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
