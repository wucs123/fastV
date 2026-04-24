/**
 * sing-box 进程管理器
 * 负责 sing-box 核心的下载、启动、停止、监控
 * @AIGenerated
 */
import { ChildProcess, spawn, execFile } from 'child_process'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, chmodSync } from 'fs'
import { writeFile, appendFile } from 'fs/promises'
import { generateSingBoxConfig } from './config'
import { setSystemProxy, clearSystemProxy } from '../proxy/system-proxy'
import { getMainWindow } from '../index'
import { configStore } from '../index'
import { IPC_CHANNELS } from '@shared/types'
import type { ConnectionStatus, TrafficStats } from '@shared/types'
import { updateTrayTooltip, updateTrayMenu } from '../tray'
import { getRuleSetsStatus } from './rule-sets'
import https from 'https'
import http from 'http'
import { createWriteStream } from 'fs'
import { pipeline } from 'stream/promises'

/**
 * sing-box 进程管理器
 * 管理 sing-box 核心二进制的完整生命周期
 */
export class SingBoxManager {
  private process: ChildProcess | null = null
  private _status: ConnectionStatus = 'disconnected'
  private trafficTimer: ReturnType<typeof setInterval> | null = null
  private clearingProxy: boolean = false
  /** 限制 info/debug 日志通过 IPC 推送到渲染进程的频率，避免日志刷屏导致内存/CPU 波动 */
  private lastInfoIpcAt = 0
  private lastDebugIpcAt = 0

  /**
   * 是否存在 sing-box 核心进程（即使当前状态未连接）
   * @AIGenerated
   */
  hasCoreProcess(): boolean {
    return this.process !== null
  }

  /**
   * sing-box 进程环境变量
   * 兼容 1.11 的 geosite/geoip 迁移窗口期，避免直接 FATAL 退出
   */
  private getSingBoxEnv(): NodeJS.ProcessEnv {
    return {
      ...process.env,
      ENABLE_DEPRECATED_GEOSITE: 'true',
      ENABLE_DEPRECATED_GEOIP: 'true'
    }
  }

  /** sing-box 数据目录 */
  private get dataDir(): string {
    const dir = join(app.getPath('userData'), 'sing-box')
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    return dir
  }

  /** sing-box 二进制路径 */
  private get binaryPath(): string {
    return join(this.dataDir, 'sing-box')
  }

  /** sing-box 配置文件路径 */
  private get configPath(): string {
    return join(this.dataDir, 'config.json')
  }

  /** sing-box 缓存文件路径 */
  private get cacheFilePath(): string {
    return join(this.dataDir, 'cache.db')
  }

  /** rule-set 本地目录 */
  private get ruleSetDir(): string {
    return join(this.dataDir, 'rule-sets')
  }

  /** fastv 本地日志落盘路径（用于 UI 卡死时仍可排查） */
  private get logFilePath(): string {
    return join(this.dataDir, 'fastv.log')
  }

  /** 当前连接状态 */
  get status(): ConnectionStatus {
    return this._status
  }

  /** 是否正在运行 */
  isRunning(): boolean {
    return this._status === 'connected' || this._status === 'connecting'
  }

  /**
   * 更新连接状态并通知渲染进程
   */
  private setStatus(status: ConnectionStatus): void {
    this._status = status
    const win = getMainWindow()
    win?.webContents.send(IPC_CHANNELS.STATUS_CHANGED, status)
    updateTrayMenu()

    switch (status) {
      case 'connected':
        updateTrayTooltip('FastV - 已连接')
        break
      case 'disconnected':
        updateTrayTooltip('FastV - 未连接')
        break
      case 'connecting':
        updateTrayTooltip('FastV - 连接中...')
        break
      case 'disconnecting':
        updateTrayTooltip('FastV - 断开中...')
        break
    }
  }

  /**
   * 检查 sing-box 核心是否已安装
   */
  isInstalled(): boolean {
    return existsSync(this.binaryPath)
  }

  /**
   * 获取 sing-box 版本号
   */
  async getVersion(): Promise<string | null> {
    if (!this.isInstalled()) return null

    return new Promise((resolve) => {
      execFile(this.binaryPath, ['version'], (error, stdout) => {
        if (error) {
          resolve(null)
          return
        }
        const match = stdout.match(/sing-box version (\S+)/)
        resolve(match ? match[1] : null)
      })
    })
  }

  /**
   * 下载 sing-box 核心
   * 从 GitHub Releases 下载对应平台的二进制文件
   */
  async downloadCore(): Promise<boolean> {
    const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
    const version = '1.11.0'
    const filename = `sing-box-${version}-darwin-${arch}`
    const url = `https://github.com/SagerNet/sing-box/releases/download/v${version}/${filename}.tar.gz`

    try {
      this.sendLog('info', `正在下载 sing-box v${version} (${arch})...`)

      const tarPath = join(this.dataDir, `${filename}.tar.gz`)

      await this.downloadFile(url, tarPath)

      // 解压
      const { execSync } = require('child_process')
      execSync(`tar -xzf "${tarPath}" -C "${this.dataDir}"`)

      // 移动二进制文件到目标路径
      const extractedBinary = join(this.dataDir, filename, 'sing-box')
      if (existsSync(extractedBinary)) {
        execSync(`mv "${extractedBinary}" "${this.binaryPath}"`)
        chmodSync(this.binaryPath, 0o755)
      }

      // 清理临时文件
      execSync(`rm -rf "${tarPath}" "${join(this.dataDir, filename)}"`)

      this.sendLog('info', `sing-box v${version} 下载完成`)
      return true
    } catch (error) {
      this.sendLog('error', `下载 sing-box 失败: ${error}`)
      return false
    }
  }

  /**
   * 从 URL 下载文件
   */
  private downloadFile(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const handleResponse = (response: http.IncomingMessage): void => {
        // 处理重定向
        if (response.statusCode === 301 || response.statusCode === 302) {
          const redirectUrl = response.headers.location
          if (redirectUrl) {
            this.downloadFile(redirectUrl, dest).then(resolve).catch(reject)
            return
          }
        }

        if (response.statusCode !== 200) {
          reject(new Error(`Download failed with status ${response.statusCode}`))
          return
        }

        const file = createWriteStream(dest)
        pipeline(response, file).then(resolve).catch(reject)
      }

      const client = url.startsWith('https') ? https : http
      client.get(url, handleResponse).on('error', reject)
    })
  }

  /**
   * 启动 sing-box
   */
  async start(): Promise<void> {
    if (this.isRunning()) {
      this.sendLog('warn', 'sing-box 已在运行中')
      return
    }

    if (!this.isInstalled()) {
      this.sendLog('error', 'sing-box 核心未安装，请先下载')
      throw new Error('sing-box not installed')
    }

    try {
      this.setStatus('connecting')

      // 生成配置文件
      const config = configStore.getConfig()
      const selectedNode = config.selectedNodeId
        ? configStore.findNode(config.selectedNodeId)
        : null

      if (!selectedNode) {
        this.setStatus('disconnected')
        throw new Error('请先选择一个代理节点')
      }

      // 规则集在连接前只做就绪检查：避免在连接时触发下载导致卡死
      const ruleStatus = await getRuleSetsStatus(this.ruleSetDir)
      if (!ruleStatus.allReady) {
        this.setStatus('disconnected')
        throw new Error('规则集未预下载完成，请先在「设置」里下载规则集')
      }

      const singBoxConfig = generateSingBoxConfig(config, selectedNode, {
        cacheFilePath: this.cacheFilePath,
        ruleSetDir: this.ruleSetDir
      })
      await writeFile(this.configPath, JSON.stringify(singBoxConfig, null, 2))

      // 校验配置
      await this.checkConfig()

      // 启动进程
      this.process = spawn(this.binaryPath, ['run', '-c', this.configPath], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: this.getSingBoxEnv(),
        cwd: this.dataDir
      })

      this.process.stdout?.on('data', (data: Buffer) => {
        const lines = data.toString().split('\n').filter(Boolean)
        for (const line of lines) {
          this.sendLog('info', line)
        }
      })

      this.process.stderr?.on('data', (data: Buffer) => {
        const lines = data.toString().split('\n').filter(Boolean)
        for (const line of lines) {
          this.sendLog(this.inferLogLevel(line), this.stripAnsi(line))
        }
      })

      this.process.on('exit', (code) => {
        this.sendLog('info', `sing-box 进程退出，代码: ${code}`)
        this.cleanup()
      })

      this.process.on('error', (err) => {
        this.sendLog('error', `sing-box 进程错误: ${err.message}`)
        this.cleanup()
      })

      // 等待进程启动
      await this.waitForReady()

      // 设置系统代理
      if (config.proxyMode === 'system') {
        this.sendLog('info', `设置系统代理：HTTP=${config.httpPort}, SOCKS5=${config.socksPort}`)
        await setSystemProxy(config.httpPort, config.socksPort)
        this.sendLog('info', '系统代理设置完成')
      }

      this.setStatus('connected')
      this.startTrafficMonitor()
      this.sendLog('info', '连接成功')
    } catch (error) {
      this.sendLog(
        'error',
        `连接启动失败: ${error instanceof Error ? error.message : String(error)}`
      )
      this.cleanup()
      throw error
    }
  }

  /**
   * 校验 sing-box 配置
   */
  private async checkConfig(): Promise<void> {
    return new Promise((resolve, reject) => {
      execFile(
        this.binaryPath,
        ['check', '-c', this.configPath],
        { env: this.getSingBoxEnv(), cwd: this.dataDir },
        (error, _stdout, stderr) => {
          if (error) {
            reject(new Error(`配置校验失败: ${this.stripAnsi(stderr)}`))
            return
          }
          resolve()
        }
      )
    })
  }

  /**
   * 去除 ANSI 控制字符，避免日志出现 \u001b[31m 等乱码
   */
  private stripAnsi(input: string): string {
    return input.replace(/\u001b\[[0-9;]*m/g, '').trim()
  }

  /**
   * 从 sing-box 日志行推断级别，避免所有 stderr 都显示成 ERROR
   */
  private inferLogLevel(line: string): 'debug' | 'info' | 'warn' | 'error' {
    const normalized = this.stripAnsi(line).toUpperCase()
    if (normalized.includes(' FATAL') || normalized.includes(' ERROR')) return 'error'
    if (normalized.includes(' WARN')) return 'warn'
    if (normalized.includes(' INFO')) return 'info'
    if (normalized.includes(' DEBUG')) return 'debug'
    return 'error'
  }

  /**
   * 等待 sing-box 就绪
   * 通过检查代理端口是否可用来判断
   */
  private waitForReady(): Promise<void> {
    return new Promise((resolve, reject) => {
      const config = configStore.getConfig()
      const port = config.mixedPort
      let attempts = 0
      const maxAttempts = 30

      const check = (): void => {
        attempts++
        const req = http.get(`http://127.0.0.1:${port}`, () => {
          resolve()
        })
        req.on('error', () => {
          if (attempts >= maxAttempts) {
            reject(new Error('sing-box 启动超时'))
            return
          }
          setTimeout(check, 200)
        })
        req.setTimeout(500, () => {
          req.destroy()
          if (attempts >= maxAttempts) {
            reject(new Error('sing-box 启动超时'))
            return
          }
          setTimeout(check, 200)
        })
      }

      // 首次延迟 500ms 再检查
      setTimeout(check, 500)
    })
  }

  /**
   * 停止 sing-box
   */
  async stop(): Promise<void> {
    if (!this.process) return
    console.log('[FastV] sing-box stop start', { pid: this.process?.pid })

    this.setStatus('disconnecting')
    this.sendLog('info', '正在断开连接...')

    // 清除系统代理（退出场景下避免长时间阻塞）
    try {
      const clearTimeoutMs = 3000
      await Promise.race([
        clearSystemProxy(),
        new Promise<void>((resolve) => setTimeout(resolve, clearTimeoutMs))
      ])
    } catch (e) {
      console.error('Failed to clear system proxy:', e)
    }

    // 终止进程
    const proc = this.process
    if (!proc) {
      this.cleanup()
      return
    }

    return new Promise((resolve) => {
      let finished = false
      const finish = (): void => {
        if (finished) return
        finished = true
        this.cleanup({ skipProxyClear: true })
        resolve()
      }

      // 最大等待：避免退出时一直卡住
      const maxWaitMs = 8000
      const hardTimeout = setTimeout(() => {
        try {
          proc.kill('SIGKILL')
        } catch {
          // ignore
        }
        finish()
      }, maxWaitMs)

      proc.once('exit', () => {
        clearTimeout(hardTimeout)
        finish()
      })

      try {
        proc.kill('SIGTERM')
      } catch {
        clearTimeout(hardTimeout)
        finish()
      }
    })
  }

  /**
   * 重启 sing-box
   */
  async restart(): Promise<void> {
    await this.stop()
    await this.start()
  }

  /**
   * 清理资源
   */
  private cleanup(options: { skipProxyClear?: boolean } = {}): void {
    this.process = null
    this.stopTrafficMonitor()
    // sing-box 意外退出或应用退出时，确保系统代理被清理
    // （否则用户浏览器仍会走代理端口但 sing-box 已停止）
    try {
      const cfg = configStore.getConfig()
      if (!options.skipProxyClear && cfg.proxyMode === 'system') {
        if (!this.clearingProxy) {
          this.clearingProxy = true
          clearSystemProxy()
            .catch((e) => {
              console.error('Failed to clear system proxy on cleanup:', e)
            })
            .finally(() => {
              this.clearingProxy = false
            })
        }
      }
    } catch {
      // 忽略 cleanup 阶段的异常
    }
    this.setStatus('disconnected')
  }

  /**
   * 启动流量监控
   * 定期获取连接统计信息并发送给渲染进程
   */
  private startTrafficMonitor(): void {
    this.stopTrafficMonitor()
    let lastUpload = 0
    let lastDownload = 0
    // /connections 是快照端点（一次性 JSON），避免 /traffic 流式握手导致 socket hang up
    // 定时拉取后计算差分速度并推送给渲染进程

    this.trafficTimer = setInterval(async () => {
      try {
        const config = configStore.getConfig()
        const apiPort = config.mixedPort + 10 // API 端口 = 混合端口 + 10
        // /traffic 是流式端点（WebSocket/SSE/chunked），用 http.get 直接一次性读会导致 socket hang up；
        // 因此这里改用 /connections 快照，便于一次性读取并用差分计算速度。
        const url = `http://127.0.0.1:${apiPort}/connections`

        const res = await this.fetchJson(url)
        if (!res) return

        /**
         * sing-box `/connections` 快照：字段名在不同实现中可能是 number/string，且可能存在大小写差异。
         */
        const toNumber = (v: unknown): number => {
          if (typeof v === 'number') return Number.isFinite(v) ? v : 0
          if (typeof v === 'bigint') return Number(v)
          if (typeof v === 'string') {
            const n = Number(v)
            return Number.isFinite(n) ? n : 0
          }
          return 0
        }

        const r = res as Record<string, unknown>
        // 兼容一些实现把字段包在 data/result 里
        const payload = (r.data && typeof r.data === 'object'
          ? r.data
          : r.result && typeof r.result === 'object'
            ? r.result
            : r) as Record<string, unknown>

        // upload/download 常见字段：Upload/Download 或 upload/download，部分实现还会带 total/tx/rx 等别名
        const up = toNumber(
          payload.upload ??
            payload.UPLOAD ??
            payload.Upload ??
            payload.up ??
            payload.uploadTotal ??
            payload.UploadTotal ??
            payload.tx ??
            payload.total_upload ??
            payload.totalUp ??
            payload.sent
        )
        const down = toNumber(
          payload.download ??
            payload.DOWNLOAD ??
            payload.Download ??
            payload.down ??
            payload.downloadTotal ??
            payload.DownloadTotal ??
            payload.rx ??
            payload.total_download ??
            payload.totalDown ??
            payload.received
        )

        // connections 可能是数字，也可能是数组（数组长度就是连接数）
        const c = payload.connections ?? payload.Connections ?? payload.connection ?? payload.conn
        const connections =
          Array.isArray(c)
            ? c.length
            : typeof c === 'number' || typeof c === 'bigint' || typeof c === 'string'
              ? toNumber(c)
              : c && typeof c === 'object' && typeof (c as { length?: unknown }).length === 'number'
                ? Number((c as { length: number }).length)
                : 0

        const stats: TrafficStats = {
          upload: up,
          download: down,
          uploadSpeed: up - lastUpload,
          downloadSpeed: down - lastDownload,
          connections
        }

        lastUpload = up
        lastDownload = down

        const win = getMainWindow()
        win?.webContents.send(IPC_CHANNELS.TRAFFIC_UPDATE, stats)
      } catch (e) {
        // 忽略流量获取失败：避免 UI/日志噪音
      }
    }, 1000)
  }

  /**
   * 停止流量监控
   */
  private stopTrafficMonitor(): void {
    if (this.trafficTimer) {
      clearInterval(this.trafficTimer)
      this.trafficTimer = null
    }
  }

  /**
   * 发送 HTTP GET 请求获取 JSON
   */
  private fetchJson(url: string): Promise<Record<string, unknown> | null> {
    return new Promise((resolve) => {
      const req = http.get(url, (res) => {
        let data = ''
        const statusCode = res.statusCode
        res.on('data', (chunk) => (data += chunk))
        res.on('end', () => {
          try {
            resolve(JSON.parse(data))
          } catch {
            resolve(null)
          }
        })
      })

      req.setTimeout(1500, () => {
        req.destroy(new Error('timeout'))
        resolve(null)
      })
      req.on('error', (err) => {
        resolve(null)
      })
    })
  }

  /**
   * 发送日志到渲染进程
   */
  private sendLog(level: 'debug' | 'info' | 'warn' | 'error', message: string): void {
    console.log(`[sing-box] [${level}] ${message}`)

    // 落盘：避免 UI/IPC 卡死导致日志看不到
    try {
      const safe = message.replace(/\r?\n/g, ' ')
      const line = `${new Date().toISOString()} [${level}] ${safe}\n`
      void appendFile(this.logFilePath, line)
    } catch {
      // 忽略落盘失败
    }

    // info/debug 日志刷屏会触发渲染侧频繁状态更新与重渲染，
    // 因此对 IPC 推送做节流；warn/error 不做节流，确保关键日志可见。
    const now = Date.now()
    if (level === 'info') {
      if (now - this.lastInfoIpcAt < 2000) return
      this.lastInfoIpcAt = now
    } else if (level === 'debug') {
      if (now - this.lastDebugIpcAt < 5000) return
      this.lastDebugIpcAt = now
    }

    const win = getMainWindow()
    win?.webContents.send(IPC_CHANNELS.LOG_MESSAGE, {
      timestamp: now,
      level,
      message
    })
  }
}
