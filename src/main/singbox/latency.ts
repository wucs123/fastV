/**
 * 节点延迟测试
 * 通过 TCP 连接测试代理节点的延迟
 * @AIGenerated
 */
import * as net from 'net'
import type { ProxyNode } from '@shared/types'

const TIMEOUT = 5000

/**
 * 测试节点延迟
 * 通过 TCP 握手时间测量延迟
 * @returns 延迟毫秒数，-1 表示超时/失败
 */
export async function testNodeLatency(node: ProxyNode): Promise<number> {
  return new Promise((resolve) => {
    const startTime = Date.now()

    const socket = new net.Socket()
    socket.setTimeout(TIMEOUT)

    socket.connect(node.port, node.server, () => {
      const latency = Date.now() - startTime
      socket.destroy()
      resolve(latency)
    })

    socket.on('timeout', () => {
      socket.destroy()
      resolve(-1)
    })

    socket.on('error', () => {
      socket.destroy()
      resolve(-1)
    })
  })
}
