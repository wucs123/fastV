/**
 * FastV 共享类型定义
 * 主进程和渲染进程之间共享的类型
 * @AIGenerated
 */

/** 代理协议类型 */
export type ProxyProtocol =
  | 'vmess'
  | 'vless'
  | 'trojan'
  | 'shadowsocks'
  | 'hysteria'
  | 'hysteria2'
  | 'tuic'
  | 'wireguard'

/** 代理服务器节点 */
export interface ProxyNode {
  id: string
  name: string
  protocol: ProxyProtocol
  server: string
  port: number
  /** 协议特定的配置参数 */
  settings: Record<string, unknown>
  /** 延迟 (ms)，-1 表示超时 */
  latency?: number
  /** 是否可用 */
  alive?: boolean
}

/** 订阅信息 */
export interface Subscription {
  id: string
  name: string
  url: string
  nodes: ProxyNode[]
  updatedAt: number
  /** 流量信息 */
  traffic?: {
    upload: number
    download: number
    total: number
    expire?: number
  }
}

/** 路由模式 */
export type RouteMode = 'rule' | 'global' | 'direct'

/** VPN 连接状态 */
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'disconnecting'

/** 代理模式 */
export type ProxyMode = 'system' | 'tun'

/** 应用配置 */
export interface AppConfig {
  proxyMode: ProxyMode
  routeMode: RouteMode
  httpPort: number
  socksPort: number
  mixedPort: number
  allowLan: boolean
  selectedNodeId: string | null
  autoStart: boolean
  autoConnect: boolean
  theme: 'dark' | 'light' | 'system'
  language: 'zh-CN' | 'en-US'
}

/** 默认应用配置 */
export const DEFAULT_CONFIG: AppConfig = {
  proxyMode: 'system',
  routeMode: 'rule',
  httpPort: 7890,
  socksPort: 7891,
  mixedPort: 7893,
  allowLan: false,
  selectedNodeId: null,
  autoStart: false,
  autoConnect: false,
  theme: 'dark',
  language: 'zh-CN'
}

/** 流量统计 */
export interface TrafficStats {
  upload: number
  download: number
  uploadSpeed: number
  downloadSpeed: number
  connections: number
}

/** sing-box 运行状态 */
export interface SingBoxStatus {
  running: boolean
  version?: string
  pid?: number
}

/** 日志条目 */
export interface LogEntry {
  timestamp: number
  level: 'debug' | 'info' | 'warn' | 'error'
  message: string
}

/** 诊断项 */
export interface DiagnosticItem {
  key: string
  label: string
  status: 'ok' | 'warn' | 'error'
  detail: string
}

/** 诊断报告 */
export interface DiagnosticReport {
  timestamp: number
  items: DiagnosticItem[]
}

/** 规则集下载条目 */
export interface RuleSetItem {
  tag: string
  filename: string
  size: number
  ready: boolean
  error?: string
}

/** 规则集状态报告 */
export interface RuleSetsStatusReport {
  timestamp: number
  items: RuleSetItem[]
  allReady: boolean
}

/** 规则集下载报告 */
export interface RuleSetsDownloadReport {
  timestamp: number
  items: RuleSetItem[]
  successCount: number
  failedCount: number
}

/** IPC 事件通道 */
export const IPC_CHANNELS = {
  // 连接控制
  CONNECT: 'vpn:connect',
  DISCONNECT: 'vpn:disconnect',
  GET_STATUS: 'vpn:get-status',

  // 节点管理
  GET_NODES: 'nodes:get-all',
  ADD_SUBSCRIPTION: 'nodes:add-subscription',
  UPDATE_SUBSCRIPTION: 'nodes:update-subscription',
  DELETE_SUBSCRIPTION: 'nodes:delete-subscription',
  GET_SUBSCRIPTIONS: 'nodes:get-subscriptions',
  TEST_LATENCY: 'nodes:test-latency',
  SELECT_NODE: 'nodes:select',

  // 配置
  GET_CONFIG: 'config:get',
  SET_CONFIG: 'config:set',
  RESET_CONFIG: 'config:reset',

  // 状态更新（主进程 -> 渲染进程）
  STATUS_CHANGED: 'status:changed',
  TRAFFIC_UPDATE: 'traffic:update',
  LOG_MESSAGE: 'log:message',
  LATENCY_RESULT: 'latency:result',

  // sing-box
  GET_SINGBOX_VERSION: 'singbox:version',
  DOWNLOAD_SINGBOX: 'singbox:download',
  RUN_DIAGNOSTICS: 'diagnostics:run',

  // rule-set
  GET_RULESETS_STATUS: 'rulesets:status',
  DOWNLOAD_RULESETS: 'rulesets:download',

  // 系统
  GET_APP_VERSION: 'app:version',
  OPEN_EXTERNAL: 'app:open-external',
  QUIT_APP: 'app:quit'
} as const
