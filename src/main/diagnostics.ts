/**
 * 连接诊断服务
 * 提供端口占用、配置校验、系统代理状态等诊断信息
 * @AIGenerated
 */
import { app } from 'electron'
import { join } from 'path'
import { existsSync } from 'fs'
import { writeFile, unlink } from 'fs/promises'
import { execFile } from 'child_process'
import { promisify } from 'util'
import net from 'net'
import type { DiagnosticItem, DiagnosticReport } from '@shared/types'
import { generateSingBoxConfig } from './singbox/config'
import type { ConfigStore } from './store'
import { getRuleSetsStatus } from './singbox/rule-sets'

const execFileAsync = promisify(execFile)

/**
 * 执行完整连接诊断
 * @AIGenerated
 */
export async function runConnectionDiagnostics(store: ConfigStore): Promise<DiagnosticReport> {
  const items: DiagnosticItem[] = []
  const config = store.getConfig()
  const selectedNode = config.selectedNodeId ? store.findNode(config.selectedNodeId) : null
  const corePath = join(app.getPath('userData'), 'sing-box', 'sing-box')

  items.push({
    key: 'selected-node',
    label: '节点选择',
    status: selectedNode ? 'ok' : 'error',
    detail: selectedNode ? `已选择节点：${selectedNode.name}` : '未选择节点，无法建立连接'
  })

  items.push({
    key: 'core-installed',
    label: 'sing-box 内核',
    status: existsSync(corePath) ? 'ok' : 'error',
    detail: existsSync(corePath) ? `已安装：${corePath}` : '未安装 sing-box 内核，请先下载'
  })

  const portResults = await Promise.all([
    checkPortAvailable(config.httpPort),
    checkPortAvailable(config.socksPort),
    checkPortAvailable(config.mixedPort)
  ])

  items.push({
    key: 'port-http',
    label: `HTTP 端口 ${config.httpPort}`,
    status: portResults[0] ? 'ok' : 'error',
    detail: portResults[0] ? '端口可用' : '端口被占用'
  })
  items.push({
    key: 'port-socks',
    label: `SOCKS5 端口 ${config.socksPort}`,
    status: portResults[1] ? 'ok' : 'error',
    detail: portResults[1] ? '端口可用' : '端口被占用'
  })
  items.push({
    key: 'port-mixed',
    label: `混合端口 ${config.mixedPort}`,
    status: portResults[2] ? 'ok' : 'error',
    detail: portResults[2] ? '端口可用' : '端口被占用'
  })

  const configCheck = await checkSingBoxConfig(store, corePath)
  items.push(configCheck)

  const proxyState = await checkSystemProxy(config.httpPort, config.socksPort)
  items.push(proxyState)

  return {
    timestamp: Date.now(),
    items
  }
}

/**
 * 检查本地端口是否可绑定
 * @AIGenerated
 */
async function checkPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port, '127.0.0.1')
  })
}

/**
 * 校验 sing-box 配置是否可通过 check
 * @AIGenerated
 */
async function checkSingBoxConfig(store: ConfigStore, corePath: string): Promise<DiagnosticItem> {
  const config = store.getConfig()
  const selectedNode = config.selectedNodeId ? store.findNode(config.selectedNodeId) : null
  if (!existsSync(corePath)) {
    return {
      key: 'config-check',
      label: '配置校验',
      status: 'warn',
      detail: '内核未安装，跳过配置校验'
    }
  }
  if (!selectedNode) {
    return {
      key: 'config-check',
      label: '配置校验',
      status: 'warn',
      detail: '未选择节点，跳过配置校验'
    }
  }

  const tempPath = join(app.getPath('userData'), 'sing-box', 'diagnostics-config.json')
  const cacheFilePath = join(app.getPath('userData'), 'sing-box', 'cache.db')
  const ruleSetDir = join(app.getPath('userData'), 'sing-box', 'rule-sets')
  try {
    const ruleStatus = await getRuleSetsStatus(ruleSetDir)
    if (!ruleStatus.allReady) {
      return {
        key: 'config-check',
        label: '配置校验',
        status: 'warn',
        detail: '规则集未预下载完成，请先在「设置」里下载规则集'
      }
    }

    const generated = generateSingBoxConfig(config, selectedNode, { cacheFilePath, ruleSetDir })
    await writeFile(tempPath, JSON.stringify(generated, null, 2))
    await execFileAsync(corePath, ['check', '-c', tempPath])
    return {
      key: 'config-check',
      label: '配置校验',
      status: 'ok',
      detail: 'sing-box 配置校验通过'
    }
  } catch (error) {
    return {
      key: 'config-check',
      label: '配置校验',
      status: 'error',
      detail: `校验失败：${error instanceof Error ? error.message : String(error)}`
    }
  } finally {
    try {
      await unlink(tempPath)
    } catch {
      // 忽略临时文件清理失败
    }
  }
}

/**
 * 检查系统代理是否指向本机端口
 * @AIGenerated
 */
async function checkSystemProxy(httpPort: number, socksPort: number): Promise<DiagnosticItem> {
  try {
    const { stdout } = await execFileAsync('networksetup', ['-listallnetworkservices'])
    const services = stdout
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('An asterisk'))

    let matched = 0
    for (const service of services) {
      const web = await execFileAsync('networksetup', ['-getwebproxy', service])
      const socks = await execFileAsync('networksetup', ['-getsocksfirewallproxy', service])
      if (
        web.stdout.includes('Enabled: Yes') &&
        web.stdout.includes(`Server: 127.0.0.1`) &&
        web.stdout.includes(`Port: ${httpPort}`)
      ) {
        matched++
      }
      if (
        socks.stdout.includes('Enabled: Yes') &&
        socks.stdout.includes(`Server: 127.0.0.1`) &&
        socks.stdout.includes(`Port: ${socksPort}`)
      ) {
        matched++
      }
    }

    if (matched > 0) {
      return {
        key: 'system-proxy',
        label: '系统代理状态',
        status: 'ok',
        detail: '检测到系统代理已启用并指向本机'
      }
    }

    return {
      key: 'system-proxy',
      label: '系统代理状态',
      status: 'warn',
      detail: '未检测到活动系统代理（若当前未连接可忽略）'
    }
  } catch (error) {
    return {
      key: 'system-proxy',
      label: '系统代理状态',
      status: 'warn',
      detail: `读取失败：${error instanceof Error ? error.message : String(error)}`
    }
  }
}
