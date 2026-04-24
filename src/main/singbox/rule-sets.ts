/**
 * sing-box 规则集（rule-set）预下载到本地
 * 避免在连接时触发 remote 下载导致 DNS/网络不稳定出现连锁失败
 * @AIGenerated
 */
import { existsSync, mkdirSync, createWriteStream } from 'fs'
import { join } from 'path'
import https from 'https'
import http from 'http'
import { pipeline } from 'stream/promises'
import { stat } from 'fs/promises'

export interface RuleSetSpec {
  tag: string
  url: string
  filename: string
}

/** 规则集列表（与 config.ts 中引用的 tag 一致） */
export const RULESET_SPECS: RuleSetSpec[] = [
  {
    tag: 'geosite-cn',
    url: 'https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-cn.srs',
    filename: 'geosite-cn.srs'
  },
  {
    tag: 'geosite-category-ads-all',
    url: 'https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-category-ads-all.srs',
    filename: 'geosite-category-ads-all.srs'
  },
  {
    tag: 'geoip-cn',
    url: 'https://raw.githubusercontent.com/SagerNet/sing-geoip/rule-set/geoip-cn.srs',
    filename: 'geoip-cn.srs'
  }
]

/**
 * 获取本地 rule-set 状态（不下载）
 * @AIGenerated
 */
export async function getRuleSetsStatus(ruleSetDir: string): Promise<{
  timestamp: number
  items: { tag: string; filename: string; size: number; ready: boolean; error?: string }[]
  allReady: boolean
}> {
  if (!existsSync(ruleSetDir)) {
    mkdirSync(ruleSetDir, { recursive: true })
  }

  const items: { tag: string; filename: string; size: number; ready: boolean; error?: string }[] = []
  for (const spec of RULESET_SPECS) {
    const dest = join(ruleSetDir, spec.filename)
    try {
      const s = await stat(dest)
      const ready = s.size > 0
      items.push({ tag: spec.tag, filename: spec.filename, size: s.size, ready })
    } catch (e) {
      items.push({
        tag: spec.tag,
        filename: spec.filename,
        size: 0,
        ready: false,
        error: e instanceof Error ? e.message : String(e)
      })
    }
  }

  const allReady = items.every((i) => i.ready)
  return {
    timestamp: Date.now(),
    items,
    allReady
  }
}

/**
 * 确保 rule-set 已经下载到本地目录
 * @AIGenerated
 */
export async function ensureRuleSetsDownloaded(ruleSetDir: string): Promise<void> {
  if (!existsSync(ruleSetDir)) {
    mkdirSync(ruleSetDir, { recursive: true })
  }

  for (const spec of RULESET_SPECS) {
    const dest = join(ruleSetDir, spec.filename)
    if (existsSync(dest) && (await fileSizeSafe(dest)) > 0) continue
    await downloadFileTo(spec.url, dest)
  }
}

/**
 * 下载 rule-set，并返回每个条目的结果（供 UI 展示）
 * @AIGenerated
 */
export async function downloadRuleSetsDetailed(
  ruleSetDir: string
): Promise<{
  timestamp: number
  items: { tag: string; filename: string; size: number; ready: boolean; error?: string }[]
  successCount: number
  failedCount: number
}> {
  if (!existsSync(ruleSetDir)) {
    mkdirSync(ruleSetDir, { recursive: true })
  }

  const items: { tag: string; filename: string; size: number; ready: boolean; error?: string }[] = []
  let successCount = 0
  let failedCount = 0

  for (const spec of RULESET_SPECS) {
    const dest = join(ruleSetDir, spec.filename)
    try {
      if (existsSync(dest) && (await fileSizeSafe(dest)) > 0) {
        const s = await stat(dest)
        items.push({ tag: spec.tag, filename: spec.filename, size: s.size, ready: true })
        successCount++
        continue
      }
      await downloadFileTo(spec.url, dest)
      const s = await stat(dest)
      const ready = s.size > 0
      if (!ready) throw new Error('Downloaded file is empty')
      items.push({ tag: spec.tag, filename: spec.filename, size: s.size, ready: true })
      successCount++
    } catch (e) {
      failedCount++
      items.push({
        tag: spec.tag,
        filename: spec.filename,
        size: 0,
        ready: false,
        error: e instanceof Error ? e.message : String(e)
      })
    }
  }

  return {
    timestamp: Date.now(),
    items,
    successCount,
    failedCount
  }
}

async function fileSizeSafe(path: string): Promise<number> {
  try {
    const stat = await import('fs/promises').then((m) => m.stat(path))
    return stat.size
  } catch {
    return 0
  }
}

/**
 * 下载文件到 dest（支持 301/302 重定向）
 * @AIGenerated
 */
async function downloadFileTo(url: string, dest: string): Promise<void> {
  const client = url.startsWith('https') ? https : http
  await new Promise<void>((resolve, reject) => {
    const req = client.get(url, { timeout: 30000 }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        const location = res.headers.location
        if (location) {
          downloadFileTo(location, dest).then(resolve).catch(reject)
          return
        }
      }

      if (res.statusCode !== 200) {
        reject(new Error(`download ${url} failed: status ${res.statusCode}`))
        return
      }

      const file = createWriteStream(dest)
      pipeline(res, file).then(resolve).catch(reject)
    })

    req.on('error', reject)
    req.on('timeout', () => {
      req.destroy(new Error('download timeout'))
    })
  })
}

