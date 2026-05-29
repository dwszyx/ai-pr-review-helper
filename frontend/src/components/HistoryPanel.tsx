import type { HistoryEntry } from '../services/history'

interface Props {
  history: HistoryEntry[]
  onSelect: (entry: HistoryEntry) => void
  onDelete: (id: string) => void
  onClear: () => void
  selectedId?: string
}

export default function HistoryPanel({ history, onSelect, onDelete, onClear, selectedId }: Props) {
  if (history.length === 0) return null

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">审查历史 ({history.length})</h3>
        <button
          onClick={onClear}
          className="text-xs text-gray-500 hover:text-red-400 transition-colors"
        >
          清空全部
        </button>
      </div>
      <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar">
        {history.map((entry) => (
          <div
            key={entry.id}
            onClick={() => onSelect(entry)}
            className={`rounded-lg p-3 cursor-pointer transition-colors border
              ${selectedId === entry.id
                ? 'border-purple-500/50 bg-purple-900/20'
                : 'border-gray-800 hover:border-gray-700 hover:bg-gray-800/50'
              }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium text-gray-200 truncate flex-1">{entry.prTitle}</span>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(entry.id) }}
                className="text-gray-600 hover:text-red-400 text-xs ml-2 shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="text-purple-400">{entry.model}</span>
              <span>+{entry.additions}/-{entry.deletions}</span>
              <span className="text-gray-600">{entry.date}</span>
            </div>
            <p className="text-xs text-gray-400 mt-1.5 truncate">{entry.summary}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
