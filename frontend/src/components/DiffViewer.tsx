import { useState, useMemo } from 'react'
import type { FileSummary, RiskIssue, ReviewSuggestion } from '../types'

interface Props {
  files: FileSummary[]
  risks: RiskIssue[]
  suggestions: ReviewSuggestion[]
}

export default function DiffViewer({ files, risks, suggestions }: Props) {
  const [activeFile, setActiveFile] = useState(files[0]?.file || '')

  const activeFileData = files.find((f) => f.file === activeFile)
  const patch = activeFileData?.patch || ''

  const fileIssues = useMemo(() => ({
    risks: risks.filter((r) => r.file === activeFile),
    suggestions: suggestions.filter((s) => s.file === activeFile),
  }), [activeFile, risks, suggestions])

  const diffLines = useMemo(() => {
    if (!patch) return []
    const lines = patch.split('\n')
    // Skip trailing diff stats (e.g. "+1", "-1" at end of patch)
    let end = lines.length
    while (end > 0 && /^[+-]\d+$/.test(lines[end - 1].trim())) { end-- }
    return lines.slice(0, end).filter((line) => {
      if (line.startsWith('@@')) return false // skip hunk headers
      return true
    }).map((line) => {
      let type: 'add' | 'del' | 'ctx' = 'ctx'
      if (line.startsWith('+') && !line.startsWith('+++')) type = 'add'
      else if (line.startsWith('-') && !line.startsWith('---')) type = 'del'
      return { type, text: line }
    })
  }, [patch])

  return (
    <section>
      <h3 className="text-base font-semibold mb-3 text-gray-200">代码变更</h3>
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="border-b border-gray-800 overflow-x-auto">
          <div className="flex">
            {files.map((f) => (
              <button key={f.file} onClick={() => setActiveFile(f.file)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors shrink-0
                  ${activeFile === f.file ? 'border-purple-500 text-purple-400 bg-purple-900/20' : 'border-transparent text-gray-400 hover:text-gray-300 hover:bg-gray-800/50'}`}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${f.risk_level === 'critical' || f.risk_level === 'high' ? 'bg-red-400' : f.risk_level === 'medium' ? 'bg-yellow-400' : 'bg-green-400'}`} />
                <span className="truncate max-w-[200px]">{f.file.split('/').pop()}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col md:flex-row">
          {/* AI Issues - show first on mobile */}
          <div className="md:hidden w-full border-b border-gray-800 p-3 max-h-40 overflow-y-auto custom-scrollbar">
            {(fileIssues.risks.length > 0 || fileIssues.suggestions.length > 0) ? (
              <div className="space-y-2">
                {fileIssues.risks.map((risk, i) => (
                  <div key={i} className="bg-gray-800/50 rounded-lg p-2">
                    <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${risk.severity === 'critical' ? 'bg-red-900/50 text-red-400' : 'bg-orange-900/50 text-orange-400'}`}>{risk.severity}</span>
                    <span className="text-xs text-gray-300 ml-1">{risk.title}</span>
                  </div>
                ))}
              </div>
            ) : (<p className="text-xs text-gray-500">无 AI 标注</p>)}
          </div>

          <div className="flex-1 min-w-0 font-mono text-sm leading-6 overflow-auto max-h-96 sm:max-h-[500px] bg-gray-950 overscroll-contain custom-scrollbar">
            {diffLines.length === 0 ? (
              <div className="h-[200px] flex items-center justify-center text-gray-500 text-sm">无变更内容</div>
            ) : (
              <pre className="p-4 whitespace-pre-wrap break-all">
                {diffLines.map((line, i) => (
                  <div key={i} className="hover:bg-gray-800/30">
                    {line.type === 'add' ? (
                      <span className="border-b-2 border-green-500 text-green-300">{line.text}</span>
                    ) : line.type === 'del' ? (
                      <span className="line-through text-red-400/70">{line.text}</span>
                    ) : (
                      <span className="text-gray-400">{line.text}</span>
                    )}
                  </div>
                ))}
              </pre>
            )}
          </div>

          <div className="hidden md:block w-80 shrink-0 border-l border-gray-800 p-4 overflow-y-auto max-h-[500px] custom-scrollbar">
            {(fileIssues.risks.length > 0 || fileIssues.suggestions.length > 0) ? (
              <div className="space-y-3">
                {fileIssues.risks.map((risk, i) => (
                  <div key={i} className="bg-gray-800/50 rounded-lg p-2">
                    <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${risk.severity === 'critical' ? 'bg-red-900/50 text-red-400' : risk.severity === 'high' ? 'bg-orange-900/50 text-orange-400' : 'bg-yellow-900/50 text-yellow-400'}`}>{risk.severity}</span>
                    {risk.line_start && <span className="text-[10px] text-gray-500 ml-1">第{risk.line_start}-{risk.line_end}行</span>}
                    <p className="text-xs text-gray-300 font-medium mt-1">{risk.title}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{risk.suggestion}</p>
                  </div>
                ))}
                {fileIssues.suggestions.map((s, i) => (
                  <div key={`s-${i}`} className="bg-gray-800/50 rounded-lg p-2">
                    <span className="text-[10px] text-gray-500 bg-gray-700 px-1.5 py-0.5 rounded">{s.category}</span>
                    {s.line && <span className="text-[10px] text-gray-500 ml-1">第{s.line}行</span>}
                    <p className="text-xs text-gray-300 mt-1">{s.description}</p>
                  </div>
                ))}
              </div>
            ) : (<p className="text-xs text-gray-500 text-center py-4">无 AI 标注问题</p>)}
          </div>
        </div>
      </div>
    </section>
  )
}
