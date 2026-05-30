import { useState, useCallback, useEffect, useMemo } from 'react'
import type { ReviewRequest, ReviewResult, ReviewState } from '../types'
import { submitReview, fetchHistory, saveHistoryToDB, deleteHistoryFromDB, clearHistoryFromDB, type HistoryRecord } from '../services/api'
import PRInput from '../components/PRInput'
import DiffViewer from '../components/DiffViewer'
import HistoryPanel from '../components/HistoryPanel'

function toEntry(r: HistoryRecord) {
  return {
    id: String(r.id),
    date: new Date(r.created_at).toLocaleString('zh-CN'),
    prTitle: r.pr_title,
    prUrl: r.pr_url,
    repo: r.repo,
    model: r.model,
    summary: r.summary || '',
    additions: r.additions,
    deletions: r.deletions,
    changedFiles: r.changed_files,
    result: JSON.parse(r.result_json || '{}'),
  }
}

export default function Dashboard({ username }: { username: string }) {
  const [state, setState] = useState<ReviewState>({ loading: false, error: null, result: null })
  const [history, setHistory] = useState<ReturnType<typeof toEntry>[]>([])
  const [selectedId, setSelectedId] = useState<string>()

  useEffect(() => { fetchHistory().then((rows) => setHistory(rows.map(toEntry))).catch(() => {}) }, [])

  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [stage, setStage] = useState(0)
  const stages = ['正在获取 PR 信息...', '正在读取代码变更...', 'AI 正在分析代码变更...', '正在生成报告...']

  const [batchDone, setBatchDone] = useState<string[]>([])

  const handleBatchSubmit = useCallback(async (reqs: ReviewRequest[]) => {
    setState({ loading: true, error: null, result: null })
    setStage(0)
    const done: string[] = []
    for (let i = 0; i < reqs.length; i++) {
      const timer = setInterval(() => { setStage((s) => Math.min(s + 1, 2)) }, 2500)
      try {
        const result: ReviewResult = await submitReview(reqs[i])
        clearInterval(timer)
        setStage(3)
        await new Promise((r) => setTimeout(r, 400))
        await saveHistoryToDB({
          pr_url: result.pr_url, pr_title: result.pr_title, repo: result.repo,
          model: result.model, summary: result.summary, additions: result.additions,
          deletions: result.deletions, changed_files: result.changed_files,
          result_json: JSON.stringify(result),
        })
        done.push(result.pr_title)
        setBatchDone([...done])
        const rows = await fetchHistory()
        setHistory(rows.map(toEntry))
        setState({ loading: i < reqs.length - 1, error: null, result })
      } catch (err) {
        setState({ loading: false, error: (err instanceof Error ? err.message : '未知错误'), result: null })
        break
      }
    }
    setBatchDone([])
  }, [])

  const handleSubmit = useCallback(async (req: ReviewRequest) => {
    setState({ loading: true, error: null, result: null })
    setStage(0)
    const timer = setInterval(() => { setStage((s) => Math.min(s + 1, 2)) }, 2500)
    try {
      const result: ReviewResult = await submitReview(req)
      clearInterval(timer)
      setStage(3)
      await new Promise((r) => setTimeout(r, 400))
      setState({ loading: false, error: null, result })
      await saveHistoryToDB({
        pr_url: result.pr_url, pr_title: result.pr_title, repo: result.repo,
        model: result.model, summary: result.summary, additions: result.additions,
        deletions: result.deletions, changed_files: result.changed_files,
        result_json: JSON.stringify(result),
      })
      const rows = await fetchHistory()
      setHistory(rows.map(toEntry))
      setSelectedId(undefined)
    } catch (err) {
      setState({ loading: false, error: (err instanceof Error ? err.message : '未知错误'), result: null })
    }
  }, [])

  const handleSelect = useCallback((entry: ReturnType<typeof toEntry>) => {
    setState({ loading: false, error: null, result: entry.result })
    setSelectedId(entry.id)
  }, [])

  const handleDelete = useCallback(async (id: string) => {
    await deleteHistoryFromDB(Number(id))
    setHistory((prev) => prev.filter((h) => h.id !== id))
    if (selectedId === id) { setSelectedId(undefined); setState({ loading: false, error: null, result: null }) }
  }, [selectedId])

  const handleClear = useCallback(async () => {
    await clearHistoryFromDB()
    setHistory([]); setSelectedId(undefined); setState({ loading: false, error: null, result: null })
  }, [])

  const { loading, error, result } = state

  const exportMarkdown = useCallback(() => {
    if (!result) return
    const md = [
      `PR Review 报告`,
      ``,
      `PR: ${result.pr_title}`,
      `仓库: ${result.repo}  编号: #${result.pr_number}`,
      `模型: ${result.model}  文件: ${result.changed_files}  +${result.additions}/-${result.deletions}`,
      ``,
      `--- 摘要 ---`,
      result.summary,
      ``,
      `--- 风险项 (${result.risk_issues.length}) ---`,
      ...result.risk_issues.map((r) => `  [${r.severity}] ${r.title} (${r.file}${r.line_start ? `:${r.line_start}` : ''})\n  ${r.description}\n  建议: ${r.suggestion}`),
      ``,
      `--- 改进建议 (${result.suggestions.length}) ---`,
      ...result.suggestions.map((s) => `  [${s.category}] ${s.file}${s.line ? `:${s.line}` : ''}\n  ${s.description}\n  建议: ${s.suggestion}`),
      ``,
      `--- 文件变更 ---`,
      ...result.file_summaries.map((f) => `  ${f.risk_level}  ${f.file} - ${f.changes}`),
    ].join('\n')
    const blob = new Blob([md], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `PR-Review-${result.pr_number}.md`
    a.click()
    URL.revokeObjectURL(url)
  }, [result])

  const filteredRisks = useMemo(() => {
    if (!result) return []
    return severityFilter === 'all' ? result.risk_issues : result.risk_issues.filter((r) => r.severity === severityFilter)
  }, [result, severityFilter])

  return (
    <div className="max-w-6xl mx-auto px-2 sm:px-4 py-4 sm:py-8">
      <div className="text-center mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold mb-2 sm:mb-3 bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
          AI Pull Request Reviewer
        </h1>
        <p className="text-gray-400 max-w-xl mx-auto sm:whitespace-nowrap">粘贴 GitHub PR 链接，AI 自动分析代码变更，识别风险，生成 Review 建议。</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2"><PRInput onSubmit={handleSubmit} onBatchSubmit={handleBatchSubmit} loading={loading} username={username} /></div>
        <div><HistoryPanel history={history} onSelect={handleSelect} onDelete={handleDelete} onClear={handleClear} selectedId={selectedId} /></div>
      </div>

      {loading && (
        <div className="max-w-2xl mx-auto space-y-4">
          {batchDone.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-sm text-gray-400 mb-2">已完成 {batchDone.length} 个审查：</p>
              {batchDone.map((t, i) => (<p key={i} className="text-xs text-green-400">✓ {t}</p>))}
            </div>
          )}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-8">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-10 h-10 border-4 border-purple-500/30 border-t-purple-400 rounded-full animate-spin shrink-0" />
              <p className="text-gray-300 text-lg">{stages[stage]}</p>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mb-4">
              <div className="h-2 rounded-full bg-gradient-to-r from-purple-500 to-blue-400 transition-all duration-700" style={{ width: `${Math.min((stage + 1) * 25, 100)}%` }} />
            </div>
            <div className="flex justify-between text-xs text-gray-500">
              {stages.map((s, i) => (<span key={i} className={i <= stage ? 'text-purple-400' : ''}>{s}</span>))}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="max-w-2xl mx-auto bg-red-900/20 border border-red-800 rounded-lg p-4">
          <p className="font-medium text-red-300 mb-1">分析失败</p>
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 text-xs font-medium bg-green-900/50 text-green-400 rounded border border-green-800">{result.repo}</span>
                <span className="text-gray-500 text-sm">#{result.pr_number}</span>
              </div>
              <button id="export-btn" onClick={exportMarkdown}
                className="px-3 py-1 text-xs bg-gray-800 border border-gray-700 rounded text-gray-300 hover:bg-gray-700 transition-colors shrink-0">
                导出 MD
              </button>
            </div>
            <h2 className="text-xl font-semibold mb-3">{result.pr_title}</h2>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">{result.summary}</p>
            <span className="text-purple-400 bg-purple-900/30 px-2 py-0.5 rounded text-xs">{result.model}</span>
          </div>

          <section>
            <h3 className="text-base font-semibold mb-3 text-gray-200">文件变更概览</h3>
            <div className="grid gap-2">
              {result.file_summaries.map((fs) => (
                <div key={fs.file} className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-center gap-3">
                  <span className={`w-2 h-2 rounded-full ${fs.risk_level === 'critical' || fs.risk_level === 'high' ? 'bg-red-400' : fs.risk_level === 'medium' ? 'bg-yellow-400' : 'bg-green-400'}`} />
                  <code className="text-sm text-gray-300 flex-1 truncate">{fs.file}</code>
                  <span className="text-xs text-gray-500">{fs.changes}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-gray-200">风险项 ({filteredRisks.length}/{result.risk_issues.length})</h3>
              <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
                {['all', 'critical', 'high', 'medium', 'low'].map((s) => (
                  <button key={s} onClick={() => setSeverityFilter(s)}
                    className={`px-2 py-0.5 text-xs rounded transition-colors ${severityFilter === s ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                    {s === 'all' ? '全部' : s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              {filteredRisks.map((risk, i) => (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-2 py-0.5 text-xs font-medium rounded border ${risk.severity === 'critical' ? 'bg-red-900/50 text-red-400 border-red-800' : risk.severity === 'high' ? 'bg-orange-900/50 text-orange-400 border-orange-800' : risk.severity === 'medium' ? 'bg-yellow-900/50 text-yellow-400 border-yellow-800' : 'bg-blue-900/50 text-blue-400 border-blue-800'}`}>{risk.severity.toUpperCase()}</span>
                    <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">{risk.category}</span>
                    <code className="text-xs text-gray-400 ml-auto">{risk.file}{risk.line_start ? `:${risk.line_start}` : ''}</code>
                  </div>
                  <p className="font-medium text-gray-200 mb-1">{risk.title}</p>
                  <p className="text-sm text-gray-400 mb-2">{risk.description}</p>
                  <p className="text-sm text-purple-400 bg-purple-900/20 rounded-lg p-3">{risk.suggestion}</p>
                </div>
              ))}
              {filteredRisks.length === 0 && <p className="text-sm text-gray-500 bg-gray-900 border border-gray-800 rounded-lg p-4 text-center">{severityFilter === 'all' ? '未发现明显风险项' : '当前筛选无匹配'}</p>}
            </div>
          </section>

          <section>
            <h3 className="text-base font-semibold mb-3 text-gray-200">改进建议 ({result.suggestions.length})</h3>
            <div className="space-y-3">
              {result.suggestions.map((s, i) => (
                <div key={i} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">{s.category}</span>
                    <code className="text-xs text-gray-400 ml-auto">{s.file}{s.line ? `:${s.line}` : ''}</code>
                  </div>
                  <p className="text-sm text-gray-400 mb-2">{s.description}</p>
                  <p className="text-sm text-purple-400 bg-purple-900/20 rounded-lg p-3">{s.suggestion}</p>
                </div>
              ))}
              {result.suggestions.length === 0 && <p className="text-sm text-gray-500 bg-gray-900 border border-gray-800 rounded-lg p-4 text-center">暂无改进建议</p>}
            </div>
          </section>

          {result.file_summaries.length > 0 && (
            <DiffViewer files={result.file_summaries} risks={result.risk_issues} suggestions={result.suggestions} />
          )}
        </div>
      )}
    </div>
  )
}
