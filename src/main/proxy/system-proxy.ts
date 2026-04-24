/**
 * macOS 系统代理管理
 * 通过 networksetup 命令设置/清除系统 HTTP 和 SOCKS5 代理
 * @AIGenerated
 */
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)
const EXEC_TIMEOUT_MS = 4000

/**
 * 带超时的 networksetup 执行，避免连接/退出时卡死
 * @AIGenerated
 */
function execWithTimeout(command: string, timeoutMs: number = EXEC_TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    exec(command, { timeout: timeoutMs }, (err, stdout, _stderr) => {
      if (err) {
        reject(err)
        return
      }
      resolve(stdout.toString())
    })
  })
}

/**
 * 获取当前活跃的网络服务名称
 * macOS 上通常为 "Wi-Fi" 或 "Ethernet"
 */
async function getActiveNetworkService(): Promise<string[]> {
  try {
    const { stdout } = await execAsync('networksetup -listallnetworkservices')
    const services = stdout
      .split('\n')
      .filter((line) => line.trim() && !line.startsWith('An asterisk'))
      .map((line) => line.trim())

    // 优先返回 Wi-Fi 和 Ethernet
    const priority = ['Wi-Fi', 'Ethernet', 'USB 10/100/1000 LAN']
    const result: string[] = []
    for (const p of priority) {
      if (services.includes(p)) result.push(p)
    }

    return result.length > 0 ? result : services.slice(0, 1)
  } catch {
    return ['Wi-Fi']
  }
}

/**
 * 设置系统代理
 * @param httpPort - HTTP 代理端口
 * @param socksPort - SOCKS5 代理端口
 */
export async function setSystemProxy(httpPort: number, socksPort: number): Promise<void> {
  const services = await getActiveNetworkService()

  for (const service of services) {
    const cmds = [
      `networksetup -setwebproxy "${service}" 127.0.0.1 ${httpPort}`,
      `networksetup -setsecurewebproxy "${service}" 127.0.0.1 ${httpPort}`,
      `networksetup -setsocksfirewallproxy "${service}" 127.0.0.1 ${socksPort}`,
      `networksetup -setwebproxystate "${service}" on`,
      `networksetup -setsecurewebproxystate "${service}" on`,
      `networksetup -setsocksfirewallproxystate "${service}" on`
    ]

    for (const cmd of cmds) {
      try {
        await execWithTimeout(cmd)
      } catch (e) {
        console.error(`Failed to execute: ${cmd}`, e)
      }
    }
  }

  console.log(`System proxy set: HTTP=${httpPort}, SOCKS5=${socksPort}`)
}

/**
 * 清除系统代理
 */
export async function clearSystemProxy(): Promise<void> {
  const services = await getActiveNetworkService()

  for (const service of services) {
    const cmds = [
      `networksetup -setwebproxystate "${service}" off`,
      `networksetup -setsecurewebproxystate "${service}" off`,
      `networksetup -setsocksfirewallproxystate "${service}" off`
    ]

    for (const cmd of cmds) {
      try {
        await execWithTimeout(cmd)
      } catch (e) {
        console.error(`Failed to execute: ${cmd}`, e)
      }
    }
  }

  console.log('System proxy cleared')
}
