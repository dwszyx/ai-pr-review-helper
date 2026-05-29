import { useState, useMemo } from 'react'
import Editor from '@monaco-editor/react'
import type { FileSummary, RiskIssue, ReviewSuggestion } from '../types'

interface Props {
  files: FileSummary[]
  risks: RiskIssue[]
  suggestions: ReviewSuggestion[]
}

function parsePatch(patch: string): { original: string; modified: string } {
  if (!patch) return { original: '', modified: '' }
  const orig: string[] = []
  const mod: string[] = []
  for (const line of patch.split('\n')) {
    if (line.startsWith('-')) { orig.push(line.slice(1)) }
    else if (line.startsWith('+')) { mod.push(line.slice(1)) }
    else if (line.startsWith('@@')) { /* skip */ }
    else { const c = line.startsWith(' ') ? line.slice(1) : line; orig.push(c); mod.push(c) }
  }
  return { original: orig.join('\n'), modified: mod.join('\n') }
}

export default function DiffViewer({ files, risks, suggestions }: Props) {
  const [activeFile, setActiveFile] = useState(files[0]?.file || '')
  const [viewMode, setViewMode] = useState<'side-by-side' | 'inline'>('side-by-side')

  const activeFileData = files.find((f) => f.file === activeFile)
  const patch = activeFileData?.patch || ''
  const { original, modified } = useMemo(() => parsePatch(patch), [patch])

  const fileIssues = useMemo(() => ({
    risks: risks.filter((r) => r.file === activeFile),
    suggestions: suggestions.filter((s) => s.file === activeFile),
  }), [activeFile, risks, suggestions])

  const language = useMemo(() => {
    const ext = activeFile.split('.').pop() || ''
    const m: Record<string, string> = { ts:'typescript',tsx:'typescript',js:'javascript',jsx:'javascript',py:'python',rs:'rust',go:'go',java:'java',css:'css',html:'html',json:'json',yaml:'yaml',yml:'yaml',md:'markdown',sql:'sql',sh:'shell' }
    return m[ext] || 'plaintext'
  }, [activeFile])

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-gray-200">代码变更</h3>
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          <button onClick={() => setViewMode('side-by-side')}
            className={`px-3 py-1 text-xs rounded transition-colors ${viewMode === 'side-by-side' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
            对比
          </button>
          <button onClick={() => setViewMode('inline')}
            className={`px-3 py-1 text-xs rounded transition-colors ${viewMode === 'inline' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
            内联
          </button>
        </div>
      </div>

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

        {!patch ? (
          <div className="h-[200px] flex items-center justify-center text-gray-500 text-sm">无变更内容</div>
        ) : viewMode === 'side-by-side' ? (
          /* Two independent editors - no sync scroll */
          <div>
            <div className="grid grid-cols-2 text-center text-xs text-gray-400 bg-gray-800/50 border-b border-gray-700 py-1.5">
              <span>原始代码</span>
              <span>修改后代码</span>
            </div>
            <div className="grid grid-cols-2 divide-x divide-gray-700">
              <Editor key={`orig-${activeFile}`} height="500px" language={language} value={original}
                theme="vs-dark" options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, lineNumbers: 'on', wordWrap: 'on' }} />
              <Editor key={`mod-${activeFile}`} height="500px" language={language} value={modified}
                theme="vs-dark" options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, lineNumbers: 'on', wordWrap: 'on' }} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row">
            <div className="flex-1 min-w-0">
              <Editor key={`inline-${activeFile}`} height="500px" language={language} value={patch}
                theme="vs-dark" options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, lineNumbers: 'on', wordWrap: 'on' }} />
            </div>
            <div className="w-full md:w-80 shrink-0 border-t md:border-t-0 md:border-l border-gray-800 p-4 overflow-y-auto max-h-[300px] md:max-h-[500px]">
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
        )}
      </div>
    </section>
  )
}
