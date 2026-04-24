/**
 * IPC 通信处理器
 * 处理渲染进程发来的所有请求
 * @AIGenerated
 */
import { ipcMain, app, shell } from 'electron'
import { IPC_CHANNELS } from '@shared/types'
import { singBoxManager, configStore, getMainWindow } from './index'
import { parseSubscriptionInput } from './subscription/parser'
import { testNodeLatency } from './singbox/latency'
import { runConnectionDiagnostics } from './diagnostics'
import { getRuleSetsStatus, downloadRuleSetsDetailed } from './singbox/rule-sets'
import { join } from 'path'

/**
 * 生成简易 UUID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

/**
 * 注册所有 IPC 处理器
 */
export function registerIpcHandlers(): void {
  // ========== 连接控制 ==========

  ipcMain.handle(IPC_CHANNELS.CONNECT, async () => {
    await singBoxManager.start()
  })

  ipcMain.handle(IPC_CHANNELS.DISCONNECT, async () => {
    await singBoxManager.stop()
  })

  ipcMain.handle(IPC_CHANNELS.GET_STATUS, () => {
    return singBoxManager.isRunning() ? 'connected' : 'disconnected'
  })

  // ========== 节点管理 ==========

  ipcMain.handle(IPC_CHANNELS.GET_NODES, () => {
    return configStore.getAllNodes()
  })

  ipcMain.handle(IPC_CHANNELS.ADD_SUBSCRIPTION, async (_event, name: string, url: string) => {
    const nodes = await parseSubscriptionInput(url)
    if (nodes.length === 0) {
      throw new Error('未解析到任何节点，请检查订阅地址或链接格式')
    }
    const subscription = {
      id: generateId(),
      name,
      url,
      nodes,
      updatedAt: Date.now()
    }
    configStore.addSubscription(subscription)
    return subscription
  })

  ipcMain.handle(IPC_CHANNELS.UPDATE_SUBSCRIPTION, async (_event, id: string) => {
    const subs = configStore.getSubscriptions()
    const sub = subs.find((s) => s.id === id)
    if (!sub) throw new Error(`Subscription ${id} not found`)

    const nodes = await parseSubscriptionInput(sub.url)
    if (nodes.length === 0) {
      throw new Error('更新后未解析到节点，请检查订阅内容')
    }
    const updated = { ...sub, nodes, updatedAt: Date.now() }
    configStore.updateSubscription(updated)
    return updated
  })

  ipcMain.handle(IPC_CHANNELS.DELETE_SUBSCRIPTION, (_event, id: string) => {
    configStore.deleteSubscription(id)
  })

  ipcMain.handle(IPC_CHANNELS.GET_SUBSCRIPTIONS, () => {
    return configStore.getSubscriptions()
  })

  ipcMain.handle(IPC_CHANNELS.TEST_LATENCY, async (_event, nodeId?: string) => {
    const nodes = nodeId
      ? [configStore.findNode(nodeId)].filter(Boolean)
      : configStore.getAllNodes()

    for (const node of nodes) {
      if (!node) continue
      const latency = await testNodeLatency(node)
      const win = getMainWindow()
      win?.webContents.send(IPC_CHANNELS.LATENCY_RESULT, node.id, latency)
    }
  })

  ipcMain.handle(IPC_CHANNELS.SELECT_NODE, (_event, nodeId: string) => {
    configStore.setConfig({ selectedNodeId: nodeId })
  })

  // ========== 配置 ==========

  ipcMain.handle(IPC_CHANNELS.GET_CONFIG, () => {
    return configStore.getConfig()
  })

  ipcMain.handle(IPC_CHANNELS.SET_CONFIG, async (_event, partial) => {
    const config = configStore.setConfig(partial)
    if (partial.theme !== undefined) {
      const win = getMainWindow()
      if (win) {
        const isLight = config.theme === 'light'
        win.setBackgroundColor(isLight ? '#f1f5f9' : '#0f0f1a')
      }
    }
    // 如果更改了端口或代理模式且正在运行，需要重启
    if (singBoxManager.isRunning()) {
      if (
        partial.httpPort !== undefined ||
        partial.socksPort !== undefined ||
        partial.mixedPort !== undefined ||
        partial.proxyMode !== undefined ||
        partial.routeMode !== undefined ||
        partial.allowLan !== undefined
      ) {
        await singBoxManager.restart()
      }
    }
    return config
  })

  // ========== sing-box ==========

  ipcMain.handle(IPC_CHANNELS.GET_SINGBOX_VERSION, async () => {
    return singBoxManager.getVersion()
  })

  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_SINGBOX, async () => {
    return singBoxManager.downloadCore()
  })

  ipcMain.handle(IPC_CHANNELS.RUN_DIAGNOSTICS, async () => {
    return runConnectionDiagnostics(configStore)
  })

  // ========== rule-set ==========

  ipcMain.handle(IPC_CHANNELS.GET_RULESETS_STATUS, async () => {
    const ruleSetDir = join(app.getPath('userData'), 'sing-box', 'rule-sets')
    return getRuleSetsStatus(ruleSetDir)
  })

  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_RULESETS, async () => {
    const ruleSetDir = join(app.getPath('userData'), 'sing-box', 'rule-sets')
    return downloadRuleSetsDetailed(ruleSetDir)
  })

  // ========== 系统 ==========

  ipcMain.handle(IPC_CHANNELS.GET_APP_VERSION, () => {
    return app.getVersion()
  })

  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL, (_event, url: string) => {
    return shell.openExternal(url)
  })

  ipcMain.on(IPC_CHANNELS.QUIT_APP, () => {
    ;(app as Electron.App & { isQuitting: boolean }).isQuitting = true
    app.quit()
  })
}
