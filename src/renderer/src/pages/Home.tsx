/**
 * 首页
 * 展示连接状态、一键连接/断开、流量统计
 * @AIGenerated
 */
import { useState } from 'react'
import { Power, ArrowUp, ArrowDown, Globe, Wifi, Shield } from 'lucide-react'
import { useAppStore } from '../stores/app-store'

/**
 * 格式化字节大小为人类可读格式
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`
}

/**
 * 格式化速率
 */
function formatSpeed(bytesPerSec: number): string {
  return `${formatBytes(bytesPerSec)}/s`
}

/**
 * 首页组件
 */
function Home(): JSX.Element {
  const status = useAppStore((s) => s.status)
  const config = useAppStore((s) => s.config)
  const traffic = useAppStore((s) => s.traffic)
  const nodes = useAppStore((s) => s.nodes)
  const [isToggling, setIsToggling] = useState(false)

  const isConnected = status === 'connected'
  const isConnecting = status === 'connecting' || status === 'disconnecting'
  const selectedNode = nodes.find((n) => n.id === config?.selectedNodeId)

  /** 连接/断开 */
  const handleToggle = async (): Promise<void> => {
    if (isToggling) return
    setIsToggling(true)
    try {
      if (isConnected) {
        await window.api.disconnect()
      } else {
        await window.api.connect()
      }
    } catch (e) {
      console.error('Toggle connection failed:', e)
    } finally {
      setIsToggling(false)
    }
  }

  /** 路由模式中文名 */
  const routeModeName = (): string => {
    switch (config?.routeMode) {
      case 'rule':
        return '规则模式'
      case 'global':
        return '全局模式'
      case 'direct':
        return '直连模式'
      default:
        return '规则模式'
    }
  }

  return (
    <div className="h-full flex flex-col items-center justify-center -mt-8">
      {/* 连接按钮 */}
      <div className="relative mb-10">
        {/* 外圈光晕 */}
        <div
          className={`absolute inset-0 rounded-full transition-all duration-1000 ${
            isConnected
              ? 'bg-green-500/10 scale-150 animate-pulse-slow'
              : isConnecting
                ? 'bg-accent/10 scale-150 animate-pulse'
                : 'bg-transparent scale-100'
          }`}
        />
        <div
          className={`absolute inset-0 rounded-full transition-all duration-700 ${
            isConnected ? 'bg-green-500/5 scale-[1.8]' : 'bg-transparent scale-100'
          }`}
        />

        {/* 主按钮 */}
        <button
          onClick={handleToggle}
          disabled={isToggling}
          className={`relative w-36 h-36 rounded-full flex items-center justify-center transition-all duration-500 active:scale-95 ${
            isConnected
              ? 'bg-gradient-to-br from-green-400 to-emerald-600 glow-green'
              : isConnecting
                ? 'bg-gradient-to-br from-yellow-400 to-orange-500 animate-pulse'
                : 'bg-gradient-to-br from-dark-700 to-dark-800 hover:from-accent hover:to-purple-600 border border-white/10 hover:border-transparent'
          }`}
        >
          <Power
            size={48}
            className={`transition-all duration-300 text-white ${isConnecting ? 'animate-spin-slow' : ''}`}
          />
        </button>
      </div>

      {/* 状态文字 */}
      <div className="text-center mb-10">
        <p
          className={`text-lg font-semibold mb-1 transition-colors duration-500 ${
            isConnected ? 'text-green-400' : 'text-slate-800 dark:text-white'
          }`}
        >
          {status === 'connected' && '已连接'}
          {status === 'connecting' && '连接中...'}
          {status === 'disconnecting' && '断开中...'}
          {status === 'disconnected' && '未连接'}
        </p>
        {selectedNode ? (
          <p className="text-sm text-slate-600 dark:text-white">
            {selectedNode.name}{' '}
            {selectedNode.latency && selectedNode.latency > 0 && (
              <span className="text-accent-light">{selectedNode.latency}ms</span>
            )}
          </p>
        ) : (
          <p className="text-sm text-slate-700 dark:text-white">请先选择一个节点</p>
        )}
      </div>

      {/* 信息卡片 */}
      <div className="grid grid-cols-3 gap-4 w-full max-w-lg">
        {/* 上传 */}
        <div className="card p-4 text-center">
          <div className="flex items-center justify-center gap-1.5 mb-2 text-slate-700 dark:text-white">
            <ArrowUp size={14} />
            <span className="text-xs">上传</span>
          </div>
          <p className="text-sm font-mono font-medium text-slate-800 dark:text-white">
            {isConnected ? formatSpeed(traffic.uploadSpeed) : '--'}
          </p>
          <p className="text-[10px] text-slate-600 dark:text-white mt-1">
            {isConnected ? formatBytes(traffic.upload) : '0 B'}
          </p>
        </div>

        {/* 下载 */}
        <div className="card p-4 text-center">
          <div className="flex items-center justify-center gap-1.5 mb-2 text-slate-700 dark:text-white">
            <ArrowDown size={14} />
            <span className="text-xs">下载</span>
          </div>
          <p className="text-sm font-mono font-medium text-slate-800 dark:text-white">
            {isConnected ? formatSpeed(traffic.downloadSpeed) : '--'}
          </p>
          <p className="text-[10px] text-slate-600 dark:text-white mt-1">
            {isConnected ? formatBytes(traffic.download) : '0 B'}
          </p>
        </div>

        {/* 连接数 */}
        <div className="card p-4 text-center">
          <div className="flex items-center justify-center gap-1.5 mb-2 text-slate-700 dark:text-white">
            <Wifi size={14} />
            <span className="text-xs">连接数</span>
          </div>
          <p className="text-sm font-mono font-medium text-slate-800 dark:text-white">
            {isConnected ? traffic.connections : '--'}
          </p>
        </div>
      </div>

      {/* 底部信息条 */}
      <div className="flex items-center gap-6 mt-8 text-xs text-slate-600 dark:text-white">
        <div className="flex items-center gap-1.5">
          <Shield size={12} />
          <span>{config?.proxyMode === 'tun' ? 'TUN 模式' : '系统代理'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Globe size={12} />
          <span>{routeModeName()}</span>
        </div>
      </div>
    </div>
  )
}

export default Home
