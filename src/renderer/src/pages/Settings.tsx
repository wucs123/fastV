/**
 * 设置页面
 * 应用配置管理：代理模式、端口、路由、自启动等
 * @AIGenerated
 */
import { useState, useEffect } from 'react'
import { Download, Info, ExternalLink, Stethoscope, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { useAppStore } from '../stores/app-store'
import type {
  AppConfig,
  ProxyMode,
  RouteMode,
  DiagnosticReport,
  DiagnosticItem,
  RuleSetsStatusReport,
  RuleSetsDownloadReport
} from '@shared/types'

/**
 * 设置页面组件
 */
function Settings(): JSX.Element {
  const config = useAppStore((s) => s.config)
  const singBoxVersion = useAppStore((s) => s.singBoxVersion)
  const setConfig = useAppStore((s) => s.setConfig)
  const setSingBoxVersion = useAppStore((s) => s.setSingBoxVersion)
  const [downloading, setDownloading] = useState(false)
  const [appVersion, setAppVersion] = useState('')
  const [diagnosing, setDiagnosing] = useState(false)
  const [diagnosticReport, setDiagnosticReport] = useState<DiagnosticReport | null>(null)

  const [rulesDownloading, setRulesDownloading] = useState(false)
  const [ruleSetsStatus, setRuleSetsStatus] = useState<RuleSetsStatusReport | null>(null)
  const [ruleSetsDownloadReport, setRuleSetsDownloadReport] = useState<RuleSetsDownloadReport | null>(null)

  useEffect(() => {
    window.api.getAppVersion().then(setAppVersion)
    window.api.getRuleSetsStatus().then((s) => setRuleSetsStatus(s)).catch((e) => console.error('getRuleSetsStatus failed:', e))
  }, [])

  if (!config) return <div />

  /** 更新配置项 */
  const updateSetting = async (partial: Partial<AppConfig>): Promise<void> => {
    try {
      await window.api.setConfig(partial)
      setConfig({ ...config, ...partial })
    } catch (e) {
      console.error('Update config failed:', e)
    }
  }

  /** 下载 sing-box 核心 */
  const handleDownloadCore = async (): Promise<void> => {
    setDownloading(true)
    try {
      const success = await window.api.downloadSingBox()
      if (success) {
        const version = await window.api.getSingBoxVersion()
        setSingBoxVersion(version)
      }
    } catch (e) {
      console.error('Download sing-box failed:', e)
    } finally {
      setDownloading(false)
    }
  }

  /** 预下载规则集到本地 */
  const handleDownloadRuleSets = async (): Promise<void> => {
    setRulesDownloading(true)
    try {
      const report = await window.api.downloadRuleSets()
      setRuleSetsDownloadReport(report)
      const status = await window.api.getRuleSetsStatus()
      setRuleSetsStatus(status)
    } catch (e) {
      console.error('Download rule sets failed:', e)
    } finally {
      setRulesDownloading(false)
    }
  }

  /** 执行连接诊断 */
  const handleRunDiagnostics = async (): Promise<void> => {
    setDiagnosing(true)
    try {
      const report = await window.api.runDiagnostics()
      setDiagnosticReport(report)
    } catch (e) {
      console.error('Run diagnostics failed:', e)
    } finally {
      setDiagnosing(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <h1 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">设置</h1>

      <div className="space-y-6 max-w-xl">
        {/* sing-box 核心 */}
        <SettingSection title="内核管理">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600 dark:text-white">sing-box 版本</p>
              <p className="text-xs text-slate-700 dark:text-white mt-0.5">
                {singBoxVersion ? `v${singBoxVersion}` : '未安装'}
              </p>
            </div>
            <button
              onClick={handleDownloadCore}
              disabled={downloading}
              className="btn-primary flex items-center gap-1.5 text-sm"
            >
              <Download size={14} />
              {downloading ? '下载中...' : singBoxVersion ? '更新内核' : '下载内核'}
            </button>
          </div>
        </SettingSection>

        {/* 主题 */}
        <SettingSection title="主题">
          <div className="flex gap-2">
            {(
              [
                { value: 'dark', label: '暗模式' },
                { value: 'light', label: '高亮模式' }
              ] as const
            ).map(({ value, label }) => (
              <button
                key={value}
                onClick={() => updateSetting({ theme: value })}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                  config.theme === value
                    ? 'bg-accent/15 text-accent-light border border-accent/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200 hover:text-slate-700 dark:bg-white/5 dark:text-white dark:border-white/5 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-700 dark:text-white mt-3">
            高亮模式使用浅色背景与文字配色，适合日间阅读。
          </p>
        </SettingSection>

        {/* 规则集下载 */}
        <SettingSection title="规则集下载">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600 dark:text-white">将 rule-set 预下载到本地</p>
              <p className="text-xs text-slate-700 dark:text-white mt-0.5">
                连接时只做就绪检查，避免 remote 下载导致卡死/路由异常
              </p>
            </div>
            <button
              onClick={handleDownloadRuleSets}
              disabled={rulesDownloading || !!ruleSetsStatus?.allReady}
              className="btn-secondary flex items-center gap-1.5 text-sm"
            >
              <Download size={14} />
              {rulesDownloading
                ? '下载中...'
                : ruleSetsStatus?.allReady
                  ? '规则集已就绪'
                  : '预下载规则集'}
            </button>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-[11px] text-slate-700 dark:text-white">
              {ruleSetsStatus
                ? `最近更新时间：${new Date(ruleSetsStatus.timestamp).toLocaleString('zh-CN')}`
                : '获取规则集状态中...'}
            </p>

            {ruleSetsStatus?.items.map((item) => {
              const ok = item.ready
              const downloaded = ruleSetsDownloadReport?.items.find((i) => i.tag === item.tag)
              const errorText = item.error || (!ok ? downloaded?.error : undefined)
              return (
                <div
                  key={item.tag}
                  className="rounded-xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5 px-3 py-2.5"
                >
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5">
                      {ok && <CheckCircle2 size={14} className="text-green-400" />}
                      {!ok && <AlertTriangle size={14} className="text-yellow-400" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-slate-700 dark:text-white break-all">{item.tag}</p>
                      <p className="text-xs text-slate-700 dark:text-white mt-0.5">
                        {ok ? `${Math.max(1, Math.round(item.size / 1024))} KB` : '未就绪'}
                        {errorText ? ` · ${errorText}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}

            {ruleSetsDownloadReport && ruleSetsDownloadReport.failedCount > 0 && (
              <p className="text-xs text-red-300/80">
                本次下载失败：{ruleSetsDownloadReport.failedCount} 个条目
              </p>
            )}
          </div>
        </SettingSection>

        {/* 代理模式 */}
        <SettingSection title="代理模式">
          <div className="flex gap-2">
            {(['system', 'tun'] as ProxyMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => updateSetting({ proxyMode: mode })}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                  config.proxyMode === mode
                    ? 'bg-accent/15 text-accent-light border border-accent/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200 hover:text-slate-700 dark:bg-white/5 dark:text-white dark:border-white/5 dark:hover:text-white'
                }`}
              >
                {mode === 'system' ? '系统代理' : 'TUN 模式'}
              </button>
            ))}
          </div>
          {config.proxyMode === 'tun' && (
            <div className="text-xs text-yellow-400/70 mt-3 space-y-1.5 leading-relaxed">
              <p className="flex items-start gap-1">
                <Info size={12} className="shrink-0 mt-0.5" />
                <span>
                  <strong className="text-yellow-400/90">macOS 上 TUN 需要 root/特权</strong>
                  ：sing-box 创建虚拟网卡、改系统路由通常要以管理员身份运行核心进程。当前 FastV
                  未内置「提权 Helper」，选择 TUN 后若连接失败属预期。
                </span>
              </p>
              <p className="text-amber-950/80 dark:text-white pl-5">
                日常建议优先使用「<strong className="text-amber-950 dark:text-white">系统代理</strong>」模式（无需管理员）。
                若必须使用 TUN，需自行用 launchd/sudo 等方式以 root 启动 sing-box，或后续接入
                Network Extension / 特权 Helper（可单独做一版）。
              </p>
            </div>
          )}
        </SettingSection>

        {/* 路由模式 */}
        <SettingSection title="路由模式">
          <div className="flex gap-2">
            {[
              { value: 'rule' as RouteMode, label: '规则' },
              { value: 'global' as RouteMode, label: '全局' },
              { value: 'direct' as RouteMode, label: '直连' }
            ].map(({ value, label }) => (
              <button
                key={value}
                onClick={() => updateSetting({ routeMode: value })}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                  config.routeMode === value
                    ? 'bg-accent/15 text-accent-light border border-accent/30'
                    : 'bg-slate-100 text-slate-500 border border-slate-200 hover:text-slate-700 dark:bg-white/5 dark:text-white dark:border-white/5 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </SettingSection>

        {/* 端口配置 */}
        <SettingSection title="端口配置">
          <div className="grid grid-cols-3 gap-3">
            <PortInput
              label="HTTP"
              value={config.httpPort}
              onChange={(v) => updateSetting({ httpPort: v })}
            />
            <PortInput
              label="SOCKS5"
              value={config.socksPort}
              onChange={(v) => updateSetting({ socksPort: v })}
            />
            <PortInput
              label="混合端口"
              value={config.mixedPort}
              onChange={(v) => updateSetting({ mixedPort: v })}
            />
          </div>
        </SettingSection>

        {/* 通用设置 */}
        <SettingSection title="通用">
          <div className="space-y-3">
            <ToggleSetting
              label="允许局域网连接"
              description="允许其他设备通过本机代理上网"
              checked={config.allowLan}
              onChange={(v) => updateSetting({ allowLan: v })}
            />
            <ToggleSetting
              label="开机自启"
              description="登录系统后自动启动 FastV"
              checked={config.autoStart}
              onChange={(v) => updateSetting({ autoStart: v })}
            />
            <ToggleSetting
              label="自动连接"
              description="启动后自动连接上次使用的节点"
              checked={config.autoConnect}
              onChange={(v) => updateSetting({ autoConnect: v })}
            />
          </div>
        </SettingSection>

        {/* 关于 */}
        <SettingSection title="关于">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-white">FastV 版本</span>
            <span className="text-slate-600 dark:text-white">v{appVersion || '1.0.0'}</span>
          </div>
          <div className="flex items-center justify-between text-sm mt-2">
            <span className="text-slate-500 dark:text-white">sing-box</span>
            <button
              onClick={() => window.api.openExternal('https://github.com/SagerNet/sing-box')}
              className="text-accent-light hover:underline flex items-center gap-1"
            >
              GitHub <ExternalLink size={12} />
            </button>
          </div>
        </SettingSection>

        {/* 连接诊断 */}
        <SettingSection title="连接诊断">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-600 dark:text-white">诊断当前连接前置条件</p>
              <p className="text-xs text-slate-600 dark:text-white mt-0.5">
                端口占用、配置校验、系统代理状态
              </p>
            </div>
            <button
              onClick={handleRunDiagnostics}
              disabled={diagnosing}
              className="btn-secondary flex items-center gap-1.5 text-sm"
            >
              <Stethoscope size={14} />
              {diagnosing ? '诊断中...' : '开始诊断'}
            </button>
          </div>

          {diagnosticReport && (
            <div className="mt-4 space-y-2">
              <p className="text-[11px] text-slate-700 dark:text-white">
                最近诊断：{new Date(diagnosticReport.timestamp).toLocaleString('zh-CN')}
              </p>
              {diagnosticReport.items.map((item) => (
                <DiagnosticRow key={item.key} item={item} />
              ))}
            </div>
          )}
        </SettingSection>
      </div>
    </div>
  )
}

/** 单条诊断结果 */
function DiagnosticRow({ item }: { item: DiagnosticItem }): JSX.Element {
  const isOk = item.status === 'ok'
  const isWarn = item.status === 'warn'
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="mt-0.5">
          {isOk && <CheckCircle2 size={14} className="text-green-400" />}
          {isWarn && <AlertTriangle size={14} className="text-yellow-400" />}
          {!isOk && !isWarn && <XCircle size={14} className="text-red-400" />}
        </div>
        <div className="min-w-0">
          <p className="text-sm text-slate-700 dark:text-white">{item.label}</p>
          <p className="text-xs text-slate-700 dark:text-white mt-0.5 break-all">{item.detail}</p>
        </div>
      </div>
    </div>
  )
}

/** 设置区块 */
function SettingSection({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className="card p-5">
      <h3 className="text-sm font-medium text-slate-500 dark:text-white mb-3">{title}</h3>
      {children}
    </div>
  )
}

/** 端口输入 */
function PortInput({
  label,
  value,
  onChange
}: {
  label: string
  value: number
  onChange: (v: number) => void
}): JSX.Element {
  const [localValue, setLocalValue] = useState(String(value))

  useEffect(() => {
    setLocalValue(String(value))
  }, [value])

  const handleBlur = (): void => {
    const num = parseInt(localValue)
    if (num > 0 && num < 65536 && num !== value) {
      onChange(num)
    } else {
      setLocalValue(String(value))
    }
  }

  return (
    <div>
      <label className="block text-xs text-slate-700 dark:text-white mb-1">{label}</label>
      <input
        type="text"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        className="input-field w-full text-center font-mono text-sm"
      />
    </div>
  )
}

/** 开关设置项 */
function ToggleSetting({
  label,
  description,
  checked,
  onChange
}: {
  label: string
  description: string
  checked: boolean
  onChange: (v: boolean) => void
}): JSX.Element {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-slate-600 dark:text-white">{label}</p>
        <p className="text-xs text-slate-700 dark:text-white">{description}</p>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors duration-200 ${
          checked ? 'bg-accent' : 'bg-slate-200 dark:bg-white/10'
        }`}
      >
        <div
          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}

export default Settings
