/**
 * 侧边导航栏
 * 提供页面切换和连接状态指示
 * @AIGenerated
 */
import { Home, Server, ScrollText, Settings, Zap } from 'lucide-react'
import { useAppStore } from '../stores/app-store'

/** 导航项定义 */
const NAV_ITEMS = [
  { id: 'home' as const, label: '首页', icon: Home },
  { id: 'servers' as const, label: '节点', icon: Server },
  { id: 'logs' as const, label: '日志', icon: ScrollText },
  { id: 'settings' as const, label: '设置', icon: Settings }
]

/**
 * 侧边导航栏组件
 */
function Sidebar(): JSX.Element {
  const activePage = useAppStore((s) => s.activePage)
  const setActivePage = useAppStore((s) => s.setActivePage)
  const status = useAppStore((s) => s.status)
  const theme = useAppStore((s) => s.config?.theme)
  const isLight = theme === 'light'

  const isConnected = status === 'connected'

  return (
    <div
      className={`app-sidebar w-[72px] h-full border-r flex flex-col items-center py-4 drag-region ${
        isLight
          ? 'bg-white/95 border-slate-200 shadow-sm'
          : 'bg-dark-950/80 border-white/5'
      }`}
    >
      {/* 应用 Logo */}
      <div className="no-drag mt-6 mb-8 relative">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 ${
            isConnected
              ? 'bg-gradient-to-br from-green-500 to-emerald-600 glow-green'
              : 'bg-gradient-to-br from-accent to-purple-600 glow-accent'
          }`}
        >
          <Zap size={20} className="text-white" />
        </div>
        {isConnected && (
          <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-dark-950 animate-pulse" />
        )}
      </div>

      {/* 导航项 */}
      <nav className="flex flex-col gap-2 no-drag">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id
          return (
            <button
              key={id}
              onClick={() => setActivePage(id)}
              className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-200 ${
                isActive
                  ? 'bg-accent/15 text-accent-light'
                  : isLight
                    ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/80'
                    : 'text-white hover:bg-white/10'
              }`}
              title={label}
            >
              <Icon size={20} />
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-accent rounded-r-full" />
              )}
              {/* Tooltip */}
              <div
                className={`absolute left-14 px-2 py-1 text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 border ${
                  isLight
                    ? 'bg-white text-slate-800 border-slate-200 shadow-md'
                    : 'bg-dark-800 text-white border-white/10'
                }`}
              >
                {label}
              </div>
            </button>
          )
        })}
      </nav>

      {/* 底部状态指示 */}
      <div className="mt-auto mb-4 no-drag">
        <div
          className={`w-2 h-2 rounded-full transition-colors duration-500 ${
            isConnected ? 'bg-green-400' : isLight ? 'bg-slate-300' : 'bg-white/20'
          }`}
        />
      </div>
    </div>
  )
}

export default Sidebar
