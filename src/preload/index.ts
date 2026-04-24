/**
 * Electron 预加载脚本
 * 安全地暴露主进程 API 给渲染进程
 * @AIGenerated
 */
import { contextBridge, ipcRenderer } from 'electron'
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
} from '../shared/types'
import { IPC_CHANNELS } from '../shared/types'

/** 暴露给渲染进程的 API */
const api = {
  // 连接控制
  connect: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.CONNECT),
  disconnect: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.DISCONNECT),
  getStatus: (): Promise<ConnectionStatus> => ipcRenderer.invoke(IPC_CHANNELS.GET_STATUS),

  // 节点管理
  getNodes: (): Promise<ProxyNode[]> => ipcRenderer.invoke(IPC_CHANNELS.GET_NODES),
  addSubscription: (name: string, url: string): Promise<Subscription> =>
    ipcRenderer.invoke(IPC_CHANNELS.ADD_SUBSCRIPTION, name, url),
  updateSubscription: (id: string): Promise<Subscription> =>
    ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SUBSCRIPTION, id),
  deleteSubscription: (id: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.DELETE_SUBSCRIPTION, id),
  getSubscriptions: (): Promise<Subscription[]> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_SUBSCRIPTIONS),
  testLatency: (nodeId?: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.TEST_LATENCY, nodeId),
  selectNode: (nodeId: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.SELECT_NODE, nodeId),

  // 配置
  getConfig: (): Promise<AppConfig> => ipcRenderer.invoke(IPC_CHANNELS.GET_CONFIG),
  setConfig: (config: Partial<AppConfig>): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_CONFIG, config),

  // sing-box
  getSingBoxVersion: (): Promise<string | null> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_SINGBOX_VERSION),
  downloadSingBox: (): Promise<boolean> => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_SINGBOX),
  runDiagnostics: (): Promise<DiagnosticReport> => ipcRenderer.invoke(IPC_CHANNELS.RUN_DIAGNOSTICS),

  // rule-set
  getRuleSetsStatus: (): Promise<RuleSetsStatusReport> =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_RULESETS_STATUS),
  downloadRuleSets: (): Promise<RuleSetsDownloadReport> =>
    ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_RULESETS),

  // 系统
  getAppVersion: (): Promise<string> => ipcRenderer.invoke(IPC_CHANNELS.GET_APP_VERSION),
  openExternal: (url: string): Promise<void> =>
    ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL, url),
  quitApp: (): void => ipcRenderer.send(IPC_CHANNELS.QUIT_APP),

  // 事件监听
  onStatusChanged: (callback: (status: ConnectionStatus) => void) => {
    const handler = (_: Electron.IpcRendererEvent, status: ConnectionStatus): void =>
      callback(status)
    ipcRenderer.on(IPC_CHANNELS.STATUS_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.STATUS_CHANGED, handler)
  },
  onTrafficUpdate: (callback: (stats: TrafficStats) => void) => {
    const handler = (_: Electron.IpcRendererEvent, stats: TrafficStats): void => callback(stats)
    ipcRenderer.on(IPC_CHANNELS.TRAFFIC_UPDATE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TRAFFIC_UPDATE, handler)
  },
  onLogMessage: (callback: (entry: LogEntry) => void) => {
    const handler = (_: Electron.IpcRendererEvent, entry: LogEntry): void => callback(entry)
    ipcRenderer.on(IPC_CHANNELS.LOG_MESSAGE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.LOG_MESSAGE, handler)
  },
  onLatencyResult: (callback: (nodeId: string, latency: number) => void) => {
    const handler = (_: Electron.IpcRendererEvent, nodeId: string, latency: number): void =>
      callback(nodeId, latency)
    ipcRenderer.on(IPC_CHANNELS.LATENCY_RESULT, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.LATENCY_RESULT, handler)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose APIs:', error)
  }
} else {
  // @ts-ignore
  window.api = api
}
