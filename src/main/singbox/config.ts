/**
 * sing-box 配置生成器
 * 根据应用配置和选中节点生成 sing-box JSON 配置
 * @AIGenerated
 */
import type { AppConfig, ProxyNode } from '@shared/types'
import { join } from 'path'
import { RULESET_SPECS } from './rule-sets'

/** 常见内网/局域网域名后缀（直连 DNS + 路由） */
const INTRANET_DOMAIN_SUFFIXES = [
  '.local',
  '.lan',
  '.corp',
  '.internal',
  '.intra',
  '.private',
  '.home',
  '.box',
  '.localdomain'
]

/**
 * sing-box 运行时路径参数
 * @AIGenerated
 */
export interface SingBoxRuntimeOptions {
  cacheFilePath?: string
  ruleSetDir?: string
}

/**
 * 生成 sing-box 完整配置
 * @param appConfig - 应用配置
 * @param selectedNode - 选中的代理节点
 */
export function generateSingBoxConfig(
  appConfig: AppConfig,
  selectedNode: ProxyNode,
  runtime: SingBoxRuntimeOptions = {}
): Record<string, unknown> {
  const listenAddr = appConfig.allowLan ? '0.0.0.0' : '127.0.0.1'
  const apiPort = appConfig.mixedPort + 10

  const config: Record<string, unknown> = {
    log: {
      level: 'info',
      timestamp: true
    },
    experimental: {
      clash_api: {
        external_controller: `127.0.0.1:${apiPort}`,
        // 不要显式传入空 secret：部分 sing-box 版本在 secret 为空时会在请求阶段强制断开连接
        // （表现为 /traffic 请求 socket hang up），因此这里直接省略 secret 字段。
      },
      ...(runtime.cacheFilePath
        ? {
            cache_file: {
              enabled: true,
              path: runtime.cacheFilePath
            }
          }
        : {})
    },
    dns: buildDnsConfig(appConfig),
    inbounds: buildInbounds(appConfig, listenAddr),
    outbounds: buildOutbounds(selectedNode),
    route: buildRoute(appConfig, runtime.ruleSetDir)
  }

  return config
}

/**
 * 构建 DNS 配置
 * 规则模式下：内网走系统 DNS、国内域名走国内 DNS，其余走加密 DNS（经代理）
 * @AIGenerated
 */
function buildDnsConfig(_appConfig: AppConfig): Record<string, unknown> {
  // 连接卡死的根因之一：优先使用 tls://8.8.8.8:853 会在部分网络下超时
  // 因此把 alidns 作为默认 DNS（final）并放在第一位
  const servers: Record<string, unknown>[] = [
    {
      tag: 'alidns',
      address: 'https://223.5.5.5/dns-query',
      detour: 'direct'
    },
    {
      tag: 'google',
      address: 'tls://8.8.8.8',
      detour: 'direct'
    },
    { tag: 'block', address: 'rcode://success' }
  ]

  return {
    servers,
    strategy: 'prefer_ipv4',
    final: 'alidns'
  }
}

/**
 * 构建入站配置
 */
function buildInbounds(appConfig: AppConfig, listenAddr: string): Record<string, unknown>[] {
  const inbounds: Record<string, unknown>[] = []

  // 为了让规则模式能按域名/目的地址进行匹配，保持 sniff_override_destination = true
  const sniffOverride = true

  // 混合代理端口 (HTTP + SOCKS5)
  inbounds.push({
    type: 'mixed',
    tag: 'mixed-in',
    listen: listenAddr,
    listen_port: appConfig.mixedPort,
    sniff: true,
    sniff_override_destination: sniffOverride
  })

  // HTTP 代理
  inbounds.push({
    type: 'http',
    tag: 'http-in',
    listen: listenAddr,
    listen_port: appConfig.httpPort,
    sniff: true,
    sniff_override_destination: sniffOverride
  })

  // SOCKS5 代理
  inbounds.push({
    type: 'socks',
    tag: 'socks-in',
    listen: listenAddr,
    listen_port: appConfig.socksPort,
    sniff: true,
    sniff_override_destination: sniffOverride
  })

  // TUN 模式
  if (appConfig.proxyMode === 'tun') {
    inbounds.push({
      type: 'tun',
      tag: 'tun-in',
      inet4_address: '172.19.0.1/30',
      inet6_address: 'fdfe:dcba:9876::1/126',
      mtu: 9000,
      auto_route: true,
      strict_route: true,
      stack: 'system',
      sniff: true,
      sniff_override_destination: sniffOverride
    })
  }

  return inbounds
}

/**
 * 构建出站配置
 */
function buildOutbounds(selectedNode: ProxyNode): Record<string, unknown>[] {
  const proxyOutbound = buildProxyOutbound(selectedNode)

  const outbounds: Record<string, unknown>[] = [
    proxyOutbound,
    {
      type: 'direct',
      tag: 'direct'
    }
  ]

  return outbounds
}

/**
 * 根据节点信息构建代理出站
 */
function buildProxyOutbound(node: ProxyNode): Record<string, unknown> {
  const base = {
    tag: 'proxy',
    server: node.server,
    server_port: node.port
  }

  switch (node.protocol) {
    case 'vmess':
      return {
        ...base,
        type: 'vmess',
        uuid: node.settings.uuid as string,
        alter_id: (node.settings.alterId as number) || 0,
        security: (node.settings.security as string) || 'auto',
        ...(node.settings.tls ? { tls: { enabled: true, server_name: node.settings.sni as string } } : {}),
        ...(node.settings.transport ? { transport: node.settings.transport } : {})
      }

    case 'vless':
      return {
        ...base,
        type: 'vless',
        uuid: node.settings.uuid as string,
        flow: (node.settings.flow as string) || '',
        tls: {
          enabled: true,
          server_name: (node.settings.sni as string) || node.server,
          ...(node.settings.reality
            ? {
                reality: {
                  enabled: true,
                  public_key: node.settings.publicKey as string,
                  short_id: (node.settings.shortId as string) || ''
                }
              }
            : {})
        },
        ...(node.settings.transport ? { transport: node.settings.transport } : {})
      }

    case 'trojan':
      return {
        ...base,
        type: 'trojan',
        password: node.settings.password as string,
        tls: {
          enabled: true,
          server_name: (node.settings.sni as string) || node.server
        },
        ...(node.settings.transport ? { transport: node.settings.transport } : {})
      }

    case 'shadowsocks':
      return {
        ...base,
        type: 'shadowsocks',
        method: node.settings.method as string,
        password: node.settings.password as string
      }

    case 'hysteria2':
      return {
        ...base,
        type: 'hysteria2',
        password: node.settings.password as string,
        tls: {
          enabled: true,
          server_name: (node.settings.sni as string) || node.server,
          insecure: Boolean(node.settings.insecure),
          ...(node.settings.alpn ? { alpn: [node.settings.alpn as string] } : {})
        },
        ...(node.settings.obfs
          ? {
              obfs: {
                type: node.settings.obfsType || 'salamander',
                password: node.settings.obfs as string
              }
            }
          : {})
      }

    case 'hysteria':
      return {
        ...base,
        type: 'hysteria',
        auth_str: node.settings.auth as string,
        up_mbps: (node.settings.upMbps as number) || 100,
        down_mbps: (node.settings.downMbps as number) || 100,
        tls: {
          enabled: true,
          server_name: (node.settings.sni as string) || node.server
        }
      }

    case 'tuic':
      return {
        ...base,
        type: 'tuic',
        uuid: node.settings.uuid as string,
        password: (node.settings.password as string) || '',
        congestion_control: (node.settings.congestionControl as string) || 'bbr',
        tls: {
          enabled: true,
          server_name: (node.settings.sni as string) || node.server
        }
      }

    case 'wireguard':
      return {
        ...base,
        type: 'wireguard',
        private_key: node.settings.privateKey as string,
        peer_public_key: node.settings.publicKey as string,
        pre_shared_key: (node.settings.preSharedKey as string) || '',
        reserved: (node.settings.reserved as number[]) || [],
        mtu: (node.settings.mtu as number) || 1280
      }

    default:
      throw new Error(`Unsupported protocol: ${node.protocol}`)
  }
}

/**
 * 构建路由规则
 */
function buildRoute(appConfig: AppConfig, ruleSetDir?: string): Record<string, unknown> {
  if (!ruleSetDir) {
    throw new Error('ruleSetDir is required for local rule-set')
  }
  // 全局模式：所有流量走代理
  if (appConfig.routeMode === 'global') {
    return {
      auto_detect_interface: true,
      final: 'proxy'
    }
  }

  // 直连模式：所有流量直连
  if (appConfig.routeMode === 'direct') {
    return {
      auto_detect_interface: true,
      final: 'direct'
    }
  }

  // 规则模式：分流（sing-box 1.11+ 需显式 action；顺序：内网/私有 -> 国内 -> 广告拦截 -> 默认代理）
  const localRuleSets = buildLocalRuleSets(ruleSetDir)

  return {
    auto_detect_interface: true,
    final: 'proxy',
    rules: [
      {
        ip_is_private: true,
        action: 'route',
        outbound: 'direct'
      },
      {
        domain_suffix: INTRANET_DOMAIN_SUFFIXES,
        action: 'route',
        outbound: 'direct'
      },
      {
        rule_set: ['geosite-cn'],
        action: 'route',
        outbound: 'direct'
      },
      {
        rule_set: ['geoip-cn'],
        action: 'route',
        outbound: 'direct'
      },
      {
        rule_set: ['geosite-category-ads-all'],
        action: 'reject'
      }
    ],
    rule_set: localRuleSets
  }
}

/**
 * 本地规则集（与 route.rules 中引用的 tag 一致）
 * @AIGenerated
 */
function buildLocalRuleSets(ruleSetDir: string): Record<string, unknown>[] {
  return RULESET_SPECS.map((spec) => ({
    tag: spec.tag,
    type: 'local',
    format: 'binary',
    path: join(ruleSetDir, spec.filename)
  }))
}
