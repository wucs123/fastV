/**
 * 日志页面
 * 展示 sing-box 运行日志，支持筛选和清空
 * @AIGenerated
 */
import { useRef, useEffect, useState } from 'react'
import { Trash2, ArrowDownToLine } from 'lucide-react'
import { useAppStore } from '../stores/app-store'
import type { LogEntry } from '@shared/types'

/** 日志级别颜色映射 */
const LEVEL_COLORS: Record<string, string> = {
  debug: 'text-slate-400 dark:text-white',
  info: 'text-blue-400',
  warn: 'text-yellow-400',
  error: 'text-red-400'
}

/**
 * 日志页面组件
 */
function Logs(): JSX.Element {
  const logs = useAppStore((s) => s.logs)
  const clearLogs = useAppStore((s) => s.clearLogs)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const [filter, setFilter] = useState<string>('all')

  // 自动滚动到底部
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs, autoScroll])

  const filteredLogs = filter === 'all' ? logs : logs.filter((l) => l.level === filter)

  /** 格式化时间戳 */
  const formatTime = (ts: number): string => {
    const d = new Date(ts)
    return d.toLocaleTimeString('zh-CN', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0')
  }

  return (
    <div className="h-full flex flex-col">
      {/* 页头 */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">运行日志</h1>
        <div className="flex items-center gap-2">
          {/* 级别筛选 */}
          <div className="flex items-center gap-1 bg-slate-200/90 dark:bg-dark-900/60 rounded-lg p-0.5">
            {['all', 'info', 'warn', 'error'].map((level) => (
              <button
                key={level}
                onClick={() => setFilter(level)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  filter === level
                    ? 'bg-white/80 text-slate-800 dark:bg-white/10 dark:text-white'
                    : 'text-slate-500 hover:text-slate-700 dark:text-white dark:hover:text-white'
                }`}
              >
                {level === 'all' ? '全部' : level.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`p-2 rounded-lg transition-colors ${
              autoScroll
                ? 'bg-accent/10 text-accent-light'
                : 'text-slate-500 hover:text-slate-700 dark:text-white dark:hover:text-white'
            }`}
            title={autoScroll ? '自动滚动：开' : '自动滚动：关'}
          >
            <ArrowDownToLine size={14} />
          </button>

          <button
            onClick={clearLogs}
            className="p-2 rounded-lg text-slate-500 hover:text-red-500 dark:text-white dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="清空日志"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* 日志列表 */}
      <div
        ref={scrollRef}
        className="flex-1 card overflow-y-auto p-3 font-mono text-xs leading-relaxed select-text"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-400 dark:text-white">
            暂无日志
          </div>
        ) : (
          filteredLogs.map((entry, i) => (
            <LogLine key={`${entry.timestamp}-${i}`} entry={entry} formatTime={formatTime} />
          ))
        )}
      </div>
    </div>
  )
}

/** 日志行 Props */
interface LogLineProps {
  entry: LogEntry
  formatTime: (ts: number) => string
}

/**
 * 单条日志行
 */
function LogLine({ entry, formatTime }: LogLineProps): JSX.Element {
  return (
    <div className="flex gap-2 py-0.5 hover:bg-slate-200/60 dark:hover:bg-white/3 px-1 rounded select-text">
      <span className="text-slate-400 dark:text-white shrink-0 select-text">{formatTime(entry.timestamp)}</span>
      <span
        className={`shrink-0 w-12 select-text ${LEVEL_COLORS[entry.level] || 'text-slate-500 dark:text-white'}`}
      >
        [{entry.level.toUpperCase().padEnd(5)}]
      </span>
      <span className="text-slate-700 dark:text-white break-all select-text">{entry.message}</span>
    </div>
  )
}

export default Logs
