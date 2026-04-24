/**
 * 应用根组件
 * 负责初始化数据和 IPC 事件监听
 * @AIGenerated
 */
import { useEffect } from 'react'
import { useAppStore } from './stores/app-store'
import Layout from './components/Layout'
import Home from './pages/Home'
import Servers from './pages/Servers'
import Logs from './pages/Logs'
import Settings from './pages/Settings'

/**
 * 应用根组件
 */
function App(): JSX.Element {
  const activePage = useAppStore((s) => s.activePage)
  const theme = useAppStore((s) => s.config?.theme)
  const setStatus = useAppStore((s) => s.setStatus)
  const setConfig = useAppStore((s) => s.setConfig)
  const setNodes = useAppStore((s) => s.setNodes)
  const setSubscriptions = useAppStore((s) => s.setSubscriptions)
  const setTraffic = useAppStore((s) => s.setTraffic)
  const addLog = useAppStore((s) => s.addLog)
  const updateNodeLatency = useAppStore((s) => s.updateNodeLatency)
  const setSingBoxVersion = useAppStore((s) => s.setSingBoxVersion)

  useEffect(() => {
    // 加载初始数据
    const init = async (): Promise<void> => {
      try {
        const [config, subs, nodes, status, version] = await Promise.all([
          window.api.getConfig(),
          window.api.getSubscriptions(),
          window.api.getNodes(),
          window.api.getStatus(),
          window.api.getSingBoxVersion()
        ])
        setConfig(config)
        setSubscriptions(subs)
        setNodes(nodes)
        setStatus(status)
        setSingBoxVersion(version)
      } catch (e) {
        console.error('Failed to initialize:', e)
      }
    }
    init()

    // 注册事件监听
    const unsubStatus = window.api.onStatusChanged(setStatus)
    const unsubTraffic = window.api.onTrafficUpdate(setTraffic)
    const unsubLog = window.api.onLogMessage(addLog)
    const unsubLatency = window.api.onLatencyResult(updateNodeLatency)

    return () => {
      unsubStatus()
      unsubTraffic()
      unsubLog()
      unsubLatency()
    }
  }, [])

  /**
   * 应用主题：
   * - 暗模式 / 跟随系统：html 加 `dark`，body 深色底
   * - 高亮模式：去掉 `dark`，body 与 #root 浅色底（见 index.css），不再使用 filter 反色
   * @AIGenerated
   */
  useEffect(() => {
    if (!theme) return
    const rootEl = document.documentElement
    const isDark = theme === 'dark' || theme === 'system'
    rootEl.classList.toggle('dark', isDark)
    rootEl.classList.toggle('theme-light', theme === 'light')
    if (theme === 'light') {
      document.body.className = 'bg-slate-100 text-slate-900 overflow-hidden theme-light'
    } else {
      document.body.className = 'bg-dark-950 text-white overflow-hidden'
    }
  }, [theme])

  /** 根据当前活跃页面渲染内容 */
  const renderPage = (): JSX.Element => {
    switch (activePage) {
      case 'home':
        return <Home />
      case 'servers':
        return <Servers />
      case 'logs':
        return <Logs />
      case 'settings':
        return <Settings />
      default:
        return <Home />
    }
  }

  return <Layout>{renderPage()}</Layout>
}

export default App
