import type { ReviewState } from '../types'

interface Props {
  state: ReviewState
}

export default function Dashboard({ state }: Props) {
  const { loading, error, result } = state

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold mb-3 bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
          AI Pull Request Reviewer
        </h1>
        <p className="text-gray-400 max-w-lg mx-auto">
          粘贴 GitHub PR 链接，AI 自动分析代码变更，识别风险，生成 Review 建议。
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center gap-4 py-16">
          <div className="w-10 h-10 border-4 border-purple-500/30 border-t-purple-400 rounded-full animate-spin" />
          <p className="text-gray-400">正在分析 PR，请稍候...</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="max-w-2xl mx-auto bg-red-900/20 border border-red-800 rounded-lg p-4 text-red-300">
          <p className="font-medium mb-1">分析失败</p>
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && !result && (
        <div className="max-w-2xl mx-auto bg-gray-900 border border-gray-800 rounded-xl p-8 text-center">
          <svg className="w-12 h-12 mx-auto mb-4 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-gray-400">在上方输入 PR URL 开始审查</p>
        </div>
      )}

      {/* Result placeholder — will be implemented in next PR */}
      {result && (
        <div className="space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold mb-2">{result.pr_title}</h2>
            <p className="text-gray-400 text-sm mb-4">{result.summary}</p>
            <div className="flex gap-4 text-sm text-gray-500">
              <span>+{result.additions}</span>
              <span>-{result.deletions}</span>
              <span>{result.changed_files} files</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
