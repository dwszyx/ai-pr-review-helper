import { useState, useMemo } from 'react'
import Editor from '@monaco-editor/react'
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

  // Collect all issues related to the active file
  const fileIssues = useMemo(() => {
    const fileRisks = risks.filter((r) => r.file === activeFile)
    const fileSuggestions = suggestions.filter((s) => s.file === activeFile)
    return { risks: fileRisks, suggestions: fileSuggestions }
  }, [activeFile, risks, suggestions])

  // Determine file language from extension
  const language = useMemo(() => {
    const ext = activeFile.split('.').pop() || ''
    const langMap: Record<string, string> = {
      ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
      py: 'python', rs: 'rust', go: 'go', java: 'java', rb: 'ruby',
      css: 'css', html: 'html', json: 'json', yaml: 'yaml', yml: 'yaml',
      md: 'markdown', sql: 'sql', sh: 'shell', bash: 'shell',
      dockerfile: 'dockerfile', toml: 'ini', cfg: 'ini', ini: 'ini',
    }
    return langMap[ext] || 'plaintext'
  }, [activeFile])

  return (
    <section>
      <h3 className="text-base font-semibold mb-3 text-gray-200">代码变更</h3>
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        {/* File Tabs */}
        <div className="border-b border-gray-800 overflow-x-auto">
          <div className="flex">
            {files.map((f) => (
              <button
                key={f.file}
                onClick={() => setActiveFile(f.file)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition-colors shrink-0
                  ${activeFile === f.file
                    ? 'border-purple-500 text-purple-400 bg-purple-900/20'
                    : 'border-transparent text-gray-400 hover:text-gray-300 hover:bg-gray-800/50'
                  }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${
                  f.risk_level === 'critical' || f.risk_level === 'high' ? 'bg-red-400' :
                  f.risk_level === 'medium' ? 'bg-yellow-400' : 'bg-green-400'
                }`} />
                <span className="truncate max-w-[200px]">{f.file.split('/').pop()}</span>
                <span className="text-xs text-gray-600 ml-1">{f.file}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Diff Content */}
        <div className="flex flex-col md:flex-row">
          {/* Main Editor */}
          <div className="flex-1 min-w-0">
            {patch ? (
              <Editor
                height="500px"
                language={language}
                value={patch}
                theme="vs-dark"
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  padding: { top: 12 },
                }}
              />
            ) : (
              <div className="h-[200px] flex items-center justify-center text-gray-500 text-sm">
                {activeFileData
                  ? '此文件无可显示的变更内容（可能为二进制文件或仅权限变更）'
                  : '选择文件以查看变更'}
              </div>
            )}
          </div>

          {/* Sidebar: AI Issues for this file */}
          <div className="w-full md:w-80 shrink-0 border-t md:border-t-0 md:border-l border-gray-800 p-4 overflow-y-auto max-h-[300px] md:max-h-[500px]">
            {(fileIssues.risks.length > 0 || fileIssues.suggestions.length > 0) ? (
              <div className="space-y-3">
                {fileIssues.risks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-400 mb-2">风险项</p>
                    {fileIssues.risks.map((risk, i) => (
                      <div key={i} className="mb-2 last:mb-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${
                            risk.severity === 'critical' ? 'bg-red-900/50 text-red-400' :
                            risk.severity === 'high' ? 'bg-orange-900/50 text-orange-400' :
                            'bg-yellow-900/50 text-yellow-400'
                          }`}>
                            {risk.severity}
                          </span>
                          {risk.line_start && (
                            <span className="text-[10px] text-gray-500">L{risk.line_start}-{risk.line_end}</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-300">{risk.title}</p>
                      </div>
                    ))}
                  </div>
                )}
                {fileIssues.suggestions.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-400 mb-2">建议</p>
                    {fileIssues.suggestions.map((s, i) => (
                      <div key={i} className="mb-2 last:mb-0">
                        <span className="text-[10px] text-gray-500 bg-gray-800 px-1.5 py-0.5 rounded">{s.category}</span>
                        <p className="text-xs text-gray-300 mt-1">{s.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-gray-500 text-center py-4">此文件无 AI 标注问题</p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
