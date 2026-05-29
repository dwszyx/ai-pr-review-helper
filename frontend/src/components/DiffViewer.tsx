import { useState, useMemo, useRef } from 'react'
import { DiffEditor } from '@monaco-editor/react'
import type { Monaco } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'
import type { FileSummary, RiskIssue, ReviewSuggestion } from '../types'

interface Props {
  files: FileSummary[]
  risks: RiskIssue[]
  suggestions: ReviewSuggestion[]
}

function parsePatch(patch: string): { original: string; modified: string; oldLineMap: number[]; newLineMap: number[] } {
  const original: string[] = []
  const modified: string[] = []
  const oldLineMap: number[] = [] // maps oldContent line -> patch line number
  const newLineMap: number[] = []

  if (!patch) return { original: ['文件无变更内容'], modified: [''], oldLineMap: [], newLineMap: [] }

  const lines = patch.split('\n')
  for (const line of lines) {
    if (line.startsWith('-')) {
      original.push(line.slice(1))
      oldLineMap.push(original.length)
    } else if (line.startsWith('+')) {
      modified.push(line.slice(1))
      newLineMap.push(modified.length)
    } else if (line.startsWith('@@')) {
      // Skip hunk headers
    } else {
      // Context line (starts with space or is empty)
      const content = line.startsWith(' ') ? line.slice(1) : line
      original.push(content)
      modified.push(content)
      oldLineMap.push(original.length)
      newLineMap.push(modified.length)
    }
  }

  return {
    original: original.join('\n'),
    modified: modified.join('\n'),
    oldLineMap,
    newLineMap,
  }
}

export default function DiffViewer({ files, risks, suggestions }: Props) {
  const [activeFile, setActiveFile] = useState(files[0]?.file || '')
  const [viewMode, setViewMode] = useState<'side-by-side' | 'inline'>('side-by-side')
  const editorRef = useRef<editor.IStandaloneDiffEditor | null>(null)

  const activeFileData = files.find((f) => f.file === activeFile)
  const { original, modified } = useMemo(
    () => parsePatch(activeFileData?.patch || ''),
    [activeFileData?.patch]
  )

  const fileIssues = useMemo(() => {
    const fileRisks = risks.filter((r) => r.file === activeFile)
    const fileSuggestions = suggestions.filter((s) => s.file === activeFile)
    return { risks: fileRisks, suggestions: fileSuggestions }
  }, [activeFile, risks, suggestions])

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

  const handleMount = (editor: editor.IStandaloneDiffEditor, monaco: Monaco) => {
    editorRef.current = editor
    // Add decorations for risk lines
    const modifiedEditor = editor.getModifiedEditor()
    const decorations: editor.IModelDeltaDecoration[] = []

    fileIssues.risks.forEach((risk) => {
      if (risk.line_start && risk.line_end) {
        decorations.push({
          range: new monaco.Range(risk.line_start, 1, risk.line_end, 1),
          options: {
            isWholeLine: true,
            className: risk.severity === 'critical' || risk.severity === 'high'
              ? 'bg-red-900/30' : 'bg-yellow-900/20',
            glyphMarginClassName: risk.severity === 'critical' || risk.severity === 'high'
              ? 'glyph-red' : 'glyph-yellow',
            glyphMarginHoverMessage: { value: `[${risk.severity}] ${risk.title}\n\n${risk.suggestion}` },
          },
        })
      }
    })

    if (decorations.length > 0) {
      modifiedEditor.createDecorationsCollection(decorations)
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold text-gray-200">代码变更</h3>
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          <button
            onClick={() => setViewMode('side-by-side')}
            className={`px-3 py-1 text-xs rounded ${viewMode === 'side-by-side' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
          >
            对比
          </button>
          <button
            onClick={() => setViewMode('inline')}
            className={`px-3 py-1 text-xs rounded ${viewMode === 'inline' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
          >
            内联
          </button>
        </div>
      </div>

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
              </button>
            ))}
          </div>
        </div>

        {/* Diff Editor */}
        <div className="flex flex-col md:flex-row">
          <div className="flex-1 min-w-0">
            {activeFileData?.patch ? (
              <DiffEditor
                key={`${activeFile}-${viewMode}`}
                height="500px"
                language={language}
                original={original}
                modified={modified}
                theme="vs-dark"
                onMount={handleMount}
                renderSideBySide={viewMode === 'side-by-side'}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  scrollBeyondLastLine: false,
                  padding: { top: 12 },
                  glyphMargin: true,
                  lineNumbers: 'on',
                }}
              />
            ) : (
              <div className="h-[200px] flex items-center justify-center text-gray-500 text-sm">
                此文件无可显示的变更内容
              </div>
            )}
          </div>

          {/* AI Issues Sidebar */}
          <div className="w-full md:w-80 shrink-0 border-t md:border-t-0 md:border-l border-gray-800 p-4 overflow-y-auto max-h-[300px] md:max-h-[500px]">
            {(fileIssues.risks.length > 0 || fileIssues.suggestions.length > 0) ? (
              <div className="space-y-3">
                {fileIssues.risks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-400 mb-2">风险项</p>
                    {fileIssues.risks.map((risk, i) => (
                      <div key={i} className="mb-2 last:mb-0 bg-gray-800/50 rounded-lg p-2">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${
                            risk.severity === 'critical' ? 'bg-red-900/50 text-red-400' :
                            risk.severity === 'high' ? 'bg-orange-900/50 text-orange-400' :
                            'bg-yellow-900/50 text-yellow-400'
                          }`}>{risk.severity}</span>
                          {risk.line_start && (
                            <span className="text-[10px] text-gray-500">第{risk.line_start}-{risk.line_end}行</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-300 font-medium">{risk.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{risk.suggestion}</p>
                      </div>
                    ))}
                  </div>
                )}
                {fileIssues.suggestions.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-400 mb-2">建议</p>
                    {fileIssues.suggestions.map((s, i) => (
                      <div key={i} className="mb-2 last:mb-0 bg-gray-800/50 rounded-lg p-2">
                        <span className="text-[10px] text-gray-500 bg-gray-700 px-1.5 py-0.5 rounded">{s.category}</span>
                        {s.line && <span className="text-[10px] text-gray-500 ml-1">第{s.line}行</span>}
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
