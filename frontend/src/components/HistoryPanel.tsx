import { useState } from 'react'
import type { HistoryEntry } from '../services/history'

interface Props {
  history: HistoryEntry[]
  onSelect: (entry: HistoryEntry) => void
  onDelete: (id: string) => void
  onClear: () => void
  selectedId?: string
}

export default function HistoryPanel({ history, onSelect, onDelete, onClear, selectedId }: Props) {
  const [open, setOpen] = useState(true)
  if (history.length === 0) return null

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 sm:p-4">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => setOpen(!open)} className="text-sm font-semibold text-gray-300 flex items-center gap-1">
          <span className={`text-xs transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
          审查历史 ({history.length})
        </button>
        <button onClick={onClear} className="text-xs text-gray-500 hover:text-red-400 transition-colors">清空全部</button>
      </div>
      {open && (
        <div className="space-y-2 max-h-48 sm:max-h-80 overflow-y-auto custom-scrollbar">
          {history.map((entry) => (
            <div key={entry.id} onClick={() => onSelect(entry)}
              className={`rounded-lg p-2 sm:p-3 cursor-pointer transition-colors border
                ${selectedId === entry.id ? 'border-purple-500/50 bg-purple-900/20' : 'border-gray-800 hover:border-gray-700 hover:bg-gray-800/50'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs sm:text-sm font-medium text-gray-200 truncate flex-1">{entry.prTitle}</span>
                <button onClick={(e) => { e.stopPropagation(); onDelete(entry.id) }}
                  className="text-gray-600 hover:text-red-400 text-xs ml-2 shrink-0">✕</button>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-gray-500">
                <span className="text-purple-400">{entry.model}</span>
                <span className="hidden sm:inline">+{entry.additions}/-{entry.deletions}</span>
                <span className="text-gray-600">{entry.date}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-gray-400 mt-1 truncate">{entry.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
