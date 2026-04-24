/**
 * 应用布局组件
 * 左侧导航栏 + 右侧内容区域
 * @AIGenerated
 */
import Sidebar from './Sidebar'
import { useAppStore } from '../stores/app-store'

interface LayoutProps {
  children: React.ReactNode
}

/**
 * 主布局：侧边栏 + 内容区
 */
function Layout({ children }: LayoutProps): JSX.Element {
  const theme = useAppStore((s) => s.config?.theme)
  const isLight = theme === 'light'

  return (
    <div
      className={`flex h-screen w-screen overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-dark-950'}`}
    >
      <Sidebar />
      <main
        className={`flex-1 overflow-y-auto p-6 pt-12 ${isLight ? 'bg-slate-100' : 'bg-transparent'}`}
      >
        {children}
      </main>
    </div>
  )
}

export default Layout
