/**
 * 订阅链接解析器
 * 支持解析常见的代理订阅格式（Base64 编码的 URI 列表）
 * @AIGenerated
 */
import https from 'https'
import http from 'http'
import type { ProxyNode } from '@shared/types'

/**
 * 解析订阅 URL，获取节点列表
 */
export async function parseSubscriptionUrl(url: string): Promise<ProxyNode[]> {
  if (!isHttpSubscriptionUrl(url)) {
    throw new Error('订阅地址必须以 http:// 或 https:// 开头')
  }
  const content = await fetchUrl(url)
  return parseSubscriptionContent(content)
}

/**
 * 解析订阅输入：支持 http(s) 订阅链接和单条代理 URI
 */
export async function parseSubscriptionInput(input: string): Promise<ProxyNode[]> {
  const raw = input.trim()
  if (!raw) return []
  if (isProxyUri(raw)) {
    return parseSubscriptionContent(raw)
  }
  return parseSubscriptionUrl(raw)
}

/**
 * 请求订阅 URL 内容
 */
function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http

    const handleResponse = (res: http.IncomingMessage): void => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        const location = res.headers.location
        if (location) {
          fetchUrl(location).then(resolve).catch(reject)
          return
        }
      }

      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => resolve(data))
    }

    const req = client.get(url, { timeout: 15000 }, handleResponse)
    req.on('error', reject)
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('Request timeout'))
    })
  })
}

/**
 * 解析订阅内容（支持 Base64 和纯文本）
 */
export function parseSubscriptionContent(content: string): ProxyNode[] {
  let decoded: string
  try {
    decoded = decodeBase64Flexible(content.trim())
    // 验证解码结果是否为有效的 URI 列表
    if (!decoded.includes('://')) {
      decoded = content.trim()
    }
  } catch {
    decoded = content.trim()
  }

  const lines = decoded.split(/\r?\n/).filter(Boolean)
  const nodes: ProxyNode[] = []

  for (const line of lines) {
    try {
      const node = parseProxyUri(line.trim())
      if (node) nodes.push(node)
    } catch (e) {
      console.warn(`Failed to parse proxy URI: ${line}`, e)
    }
  }

  return nodes
}

/**
 * 生成节点 ID
 */
function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

/**
 * 灵活解码 Base64（兼容 URL Safe 和缺失 padding 的情况）
 * @AIGenerated
 */
function decodeBase64Flexible(raw: string): string {
  const normalized = raw.replace(/-/g, '+').replace(/_/g, '/')
  const padLength = normalized.length % 4 === 0 ? 0 : 4 - (normalized.length % 4)
  const padded = `${normalized}${'='.repeat(padLength)}`
  return Buffer.from(padded, 'base64').toString('utf-8')
}

/**
 * 安全解码 URI 片段
 * @AIGenerated
 */
function safeDecode(input: string): string {
  try {
    return decodeURIComponent(input)
  } catch {
    return input
  }
}

/**
 * 判断是否为 HTTP(S) 订阅链接
 * @AIGenerated
 */
function isHttpSubscriptionUrl(input: string): boolean {
  return input.startsWith('https://') || input.startsWith('http://')
}

/**
 * 判断是否是单条代理 URI
 * @AIGenerated
 */
function isProxyUri(input: string): boolean {
  return /^(vmess|vless|trojan|ss|hysteria2|hy2|hysteria|hy|tuic):\/\//i.test(input)
}

/**
 * 解析单个代理 URI
 */
function parseProxyUri(uri: string): ProxyNode | null {
  if (uri.startsWith('vmess://')) return parseVmess(uri)
  if (uri.startsWith('vless://')) return parseVless(uri)
  if (uri.startsWith('trojan://')) return parseTrojan(uri)
  if (uri.startsWith('ss://')) return parseShadowsocks(uri)
  if (uri.startsWith('hysteria2://') || uri.startsWith('hy2://')) return parseHysteria2(uri)
  if (uri.startsWith('hysteria://') || uri.startsWith('hy://')) return parseHysteria(uri)
  if (uri.startsWith('tuic://')) return parseTuic(uri)
  return null
}

/**
 * 解析 VMess URI (v2rayN 格式)
 */
function parseVmess(uri: string): ProxyNode | null {
  try {
    const encoded = uri.replace('vmess://', '')
    const json = JSON.parse(decodeBase64Flexible(encoded))

    const transport: Record<string, unknown> = {}
    if (json.net && json.net !== 'tcp') {
      transport.type = json.net
      if (json.net === 'ws') {
        transport.path = json.path || '/'
        if (json.host) transport.headers = { Host: json.host }
      } else if (json.net === 'grpc') {
        transport.service_name = json.path || json.serviceName || ''
      } else if (json.net === 'httpupgrade') {
        transport.type = 'httpupgrade'
        transport.host = json.host || ''
        transport.path = json.path || '/'
      } else if (json.net === 'h2') {
        transport.type = 'http'
        transport.path = json.path || '/'
        if (json.host) transport.host = [json.host]
      }
    }

    return {
      id: genId(),
      name: json.ps || `${json.add}:${json.port}`,
      protocol: 'vmess',
      server: json.add,
      port: parseInt(json.port) || 443,
      settings: {
        uuid: json.id,
        alterId: parseInt(json.aid) || 0,
        security: json.scy || 'auto',
        tls: json.tls === 'tls' || json.tls === true || json.tls === '1',
        sni: json.sni || json.host || '',
        transport: Object.keys(transport).length > 0 ? transport : undefined
      }
    }
  } catch {
    return null
  }
}

/**
 * 解析 VLESS URI
 */
function parseVless(uri: string): ProxyNode | null {
  try {
    const url = new URL(uri)
    const params = url.searchParams

    const transport = parseTransportFromQuery(params)
    const security = params.get('security') || params.get('tls') || 'none'

    const isReality = security === 'reality'

    return {
      id: genId(),
      name: safeDecode(url.hash.slice(1)) || `${url.hostname}:${url.port}`,
      protocol: 'vless',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: {
        uuid: url.username,
        flow: params.get('flow') || '',
        tls: security === 'tls' || security === 'reality' || security === 'xtls',
        security,
        sni: params.get('sni') || params.get('host') || url.hostname,
        alpn: params.get('alpn') || '',
        reality: isReality,
        publicKey: params.get('pbk') || '',
        shortId: params.get('sid') || '',
        fingerprint: params.get('fp') || '',
        spiderX: params.get('spx') || '',
        transport: Object.keys(transport).length > 0 ? transport : undefined
      }
    }
  } catch {
    return null
  }
}

/**
 * 解析 Trojan URI
 */
function parseTrojan(uri: string): ProxyNode | null {
  try {
    const url = new URL(uri)
    const params = url.searchParams

    const transport = parseTransportFromQuery(params)
    const security = params.get('security') || 'tls'

    return {
      id: genId(),
      name: safeDecode(url.hash.slice(1)) || `${url.hostname}:${url.port}`,
      protocol: 'trojan',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: {
        password: url.username,
        security,
        sni: params.get('sni') || params.get('host') || url.hostname,
        alpn: params.get('alpn') || '',
        fingerprint: params.get('fp') || '',
        transport: Object.keys(transport).length > 0 ? transport : undefined
      }
    }
  } catch {
    return null
  }
}

/**
 * 解析 Shadowsocks URI
 * 支持 SIP002 格式: ss://base64(method:password)@server:port#name
 */
function parseShadowsocks(uri: string): ProxyNode | null {
  try {
    const hashIndex = uri.indexOf('#')
    const name = hashIndex >= 0 ? decodeURIComponent(uri.slice(hashIndex + 1)) : ''
    const mainPart = hashIndex >= 0 ? uri.slice(0, hashIndex) : uri

    // SIP002 格式
    const url = new URL(mainPart)
    let method: string, password: string

    if (url.username && url.password) {
      method = decodeURIComponent(url.username)
      password = decodeURIComponent(url.password)
    } else {
      // 旧格式：base64(method:password)@server:port
      const decoded = decodeBase64Flexible(url.username)
      const colonIndex = decoded.indexOf(':')
      method = decoded.slice(0, colonIndex)
      password = decoded.slice(colonIndex + 1)
    }

    return {
      id: genId(),
      name: safeDecode(name) || `${url.hostname}:${url.port}`,
      protocol: 'shadowsocks',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: { method, password }
    }
  } catch {
    return null
  }
}

/**
 * 解析 Hysteria2 URI
 */
function parseHysteria2(uri: string): ProxyNode | null {
  try {
    const normalizedUri = uri.replace('hy2://', 'hysteria2://')
    const url = new URL(normalizedUri)
    const params = url.searchParams

    return {
      id: genId(),
      name: safeDecode(url.hash.slice(1)) || `${url.hostname}:${url.port}`,
      protocol: 'hysteria2',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: {
        password: url.username,
        sni: params.get('sni') || url.hostname,
        alpn: params.get('alpn') || '',
        insecure: params.get('insecure') === '1' || params.get('allowInsecure') === '1',
        obfs: params.get('obfs-password') || '',
        obfsType: params.get('obfs') || ''
      }
    }
  } catch {
    return null
  }
}

/**
 * 解析 Hysteria URI
 */
function parseHysteria(uri: string): ProxyNode | null {
  try {
    const normalizedUri = uri.replace('hy://', 'hysteria://')
    const url = new URL(normalizedUri)
    const params = url.searchParams

    return {
      id: genId(),
      name: safeDecode(url.hash.slice(1)) || `${url.hostname}:${url.port}`,
      protocol: 'hysteria',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: {
        auth: params.get('auth') || url.username,
        sni: params.get('peer') || params.get('sni') || url.hostname,
        upMbps: parseInt(params.get('upmbps') || '100'),
        downMbps: parseInt(params.get('downmbps') || '100')
      }
    }
  } catch {
    return null
  }
}

/**
 * 解析 TUIC URI
 */
function parseTuic(uri: string): ProxyNode | null {
  try {
    const url = new URL(uri)
    const params = url.searchParams

    return {
      id: genId(),
      name: safeDecode(url.hash.slice(1)) || `${url.hostname}:${url.port}`,
      protocol: 'tuic',
      server: url.hostname,
      port: parseInt(url.port) || 443,
      settings: {
        uuid: url.username,
        password: safeDecode(url.password),
        sni: params.get('sni') || url.hostname,
        congestionControl: params.get('congestion_control') || 'bbr'
      }
    }
  } catch {
    return null
  }
}

/**
 * 从 VLESS/Trojan URI 查询参数解析 transport 配置
 * @AIGenerated
 */
function parseTransportFromQuery(params: URLSearchParams): Record<string, unknown> {
  const transport: Record<string, unknown> = {}
  const type = params.get('type') || 'tcp'
  if (type === 'tcp') return transport

  transport.type = type

  if (type === 'ws') {
    transport.path = params.get('path') || '/'
    const host = params.get('host')
    if (host) transport.headers = { Host: host }
    const earlyDataHeaderName = params.get('edh')
    if (earlyDataHeaderName) transport.early_data_header_name = earlyDataHeaderName
  } else if (type === 'grpc') {
    transport.service_name = params.get('serviceName') || params.get('service_name') || ''
  } else if (type === 'httpupgrade') {
    transport.host = params.get('host') || ''
    transport.path = params.get('path') || '/'
  } else if (type === 'h2' || type === 'http') {
    transport.type = 'http'
    transport.path = params.get('path') || '/'
    const host = params.get('host')
    if (host) transport.host = [host]
  }

  return transport
}
