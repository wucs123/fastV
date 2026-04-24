/**
 * 应用全局状态管理
 * 使用 Zustand 管理连接状态、节点列表、流量统计等
 * @AIGenerated
 */
import { create } from 'zustand'
import type {
  ConnectionStatus,
  AppConfig,
  ProxyNode,
  Subscription,
  TrafficStats,
  LogEntry
} from '@shared/types'

interface AppState {
  /** 连接状态 */
  status: ConnectionStatus
  /** 应用配置 */
  config: AppConfig | null
  /** 订阅列表 */
  subscriptions: Subscription[]
  /** 所有节点 */
  nodes: ProxyNode[]
  /** 流量统计 */
  traffic: TrafficStats
  /** 日志列表（最近 500 条） */
  logs: LogEntry[]
  /** 当前活跃页面 */
  activePage: 'home' | 'servers' | 'logs' | 'settings'
  /** sing-box 版本 */
  singBoxVersion: string | null
  /** 是否正在加载 */
  loading: boolean

  // Actions
  setStatus: (status: ConnectionStatus) => void
  setConfig: (config: AppConfig) => void
  updateConfig: (partial: Partial<AppConfig>) => void
  setSubscriptions: (subs: Subscription[]) => void
  setNodes: (nodes: ProxyNode[]) => void
  updateNodeLatency: (nodeId: string, latency: number) => void
  setTraffic: (traffic: TrafficStats) => void
  addLog: (entry: LogEntry) => void
  clearLogs: () => void
  setActivePage: (page: AppState['activePage']) => void
  setSingBoxVersion: (version: string | null) => void
  setLoading: (loading: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  status: 'disconnected',
  config: null,
  subscriptions: [],
  nodes: [],
  traffic: { upload: 0, download: 0, uploadSpeed: 0, downloadSpeed: 0, connections: 0 },
  logs: [],
  activePage: 'home',
  singBoxVersion: null,
  loading: false,

  setStatus: (status) => set({ status }),
  setConfig: (config) => set({ config }),
  updateConfig: (partial) =>
    set((state) => ({
      config: state.config ? { ...state.config, ...partial } : null
    })),
  setSubscriptions: (subscriptions) => set({ subscriptions }),
  setNodes: (nodes) => set({ nodes }),
  updateNodeLatency: (nodeId, latency) =>
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === nodeId ? { ...n, latency } : n))
    })),
  setTraffic: (traffic) => set({ traffic }),
  addLog: (entry) =>
    set((state) => ({
      logs: [...state.logs.slice(-499), entry]
    })),
  clearLogs: () => set({ logs: [] }),
  setActivePage: (activePage) => set({ activePage }),
  setSingBoxVersion: (singBoxVersion) => set({ singBoxVersion }),
  setLoading: (loading) => set({ loading })
}))
