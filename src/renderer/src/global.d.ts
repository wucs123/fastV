/**
 * 渲染进程全局类型补充
 * 统一声明 window.api，避免页面文件类型报错
 * @AIGenerated
 */
import type {
  AppConfig,
  ConnectionStatus,
  ProxyNode,
  Subscription,
  TrafficStats,
  LogEntry,
  DiagnosticReport,
  RuleSetsStatusReport,
  RuleSetsDownloadReport
} from '@shared/types'

declare global {
  interface Window {
    api: {
      connect: () => Promise<void>
      disconnect: () => Promise<void>
      getStatus: () => Promise<ConnectionStatus>
      getNodes: () => Promise<ProxyNode[]>
      addSubscription: (name: string, url: string) => Promise<Subscription>
      updateSubscription: (id: string) => Promise<Subscription>
      deleteSubscription: (id: string) => Promise<void>
      getSubscriptions: () => Promise<Subscription[]>
      testLatency: (nodeId?: string) => Promise<void>
      selectNode: (nodeId: string) => Promise<void>
      getConfig: () => Promise<AppConfig>
      setConfig: (config: Partial<AppConfig>) => Promise<void>
      getSingBoxVersion: () => Promise<string | null>
      downloadSingBox: () => Promise<boolean>
      runDiagnostics: () => Promise<DiagnosticReport>
      getRuleSetsStatus: () => Promise<RuleSetsStatusReport>
      downloadRuleSets: () => Promise<RuleSetsDownloadReport>
      getAppVersion: () => Promise<string>
      openExternal: (url: string) => Promise<void>
      quitApp: () => void
      onStatusChanged: (callback: (status: ConnectionStatus) => void) => () => void
      onTrafficUpdate: (callback: (stats: TrafficStats) => void) => () => void
      onLogMessage: (callback: (entry: LogEntry) => void) => () => void
      onLatencyResult: (callback: (nodeId: string, latency: number) => void) => () => void
    }
  }
}

export {}
