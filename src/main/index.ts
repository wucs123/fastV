/**
 * Electron 主进程入口
 * 负责应用生命周期管理、窗口创建和核心服务初始化
 * @AIGenerated
 */
import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { createTray, destroyTray } from './tray'
import { registerIpcHandlers } from './ipc'
import { SingBoxManager } from './singbox/manager'
import { ConfigStore } from './store'

let mainWindow: BrowserWindow | null = null

/** sing-box 进程管理器 - 全局单例 */
export const singBoxManager = new SingBoxManager()

/** 配置存储 - 全局单例 */
export const configStore = new ConfigStore()

/**
 * 创建主窗口
 */
function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 670,
    minWidth: 860,
    minHeight: 580,
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: '#0f0f1a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    const cfg = configStore.getConfig()
    const isLight = cfg.theme === 'light'
    mainWindow?.setBackgroundColor(isLight ? '#f1f5f9' : '#0f0f1a')
    mainWindow?.show()
  })

  // 点击关闭按钮时隐藏到托盘而非退出
  mainWindow.on('close', (event) => {
    if (!(app as any).isQuitting) {
      event.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/**
 * 获取主窗口实例
 */
export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

/**
 * 显示主窗口
 */
export function showMainWindow(): void {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
}

// 单实例锁，防止多开
const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })
}

app.whenReady().then(() => {
  // 注册 IPC 处理器
  registerIpcHandlers()

  // 创建主窗口
  createWindow()

  // 创建系统托盘
  createTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    } else {
      showMainWindow()
    }
  })
})

app.on('before-quit', (event) => {
  // 必须提前标记，避免 mainWindow 'close' 事件被拦截成「隐藏到托盘」而导致退出无效
  ;(app as any).isQuitting = true
  const shouldCleanup = singBoxManager.isRunning() || singBoxManager.hasCoreProcess()

  // 如果没有核心进程在跑，就不要阻止 Electron 的正常退出流程。
  if (!shouldCleanup) {
    console.log('[FastV] before-quit: no sing-box process, allow normal quit')
    try {
      destroyTray()
    } catch {
      // ignore
    }
    // 防止主窗口的 'close' 事件被拦截成「隐藏到托盘」，导致 quit 之后仍不退出
    try {
      for (const win of BrowserWindow.getAllWindows()) {
        win.destroy()
      }
    } catch {
      // ignore
    }
    // 某些退出入口在 macOS 下可能只触发 before-quit 而不会真正退出；
    // 这里直接强制退出，避免用户点击无效。
    console.log('[FastV] before-quit: forced app.exit(0) (no core process)')
    app.exit(0)
    return
  }

  // Electron 不会等待 async before-quit 里 promise 结束，导致系统代理可能未及时清理
  console.log('[FastV] before-quit: cleanup needed', {
    isRunning: singBoxManager.isRunning(),
    hasCoreProcess: singBoxManager.hasCoreProcess()
  })
  event.preventDefault()

  let didQuit = false

  // 退出兜底：避免 stop() / 清代理异常导致整 app 卡死
  const hardQuitMs = 6000
  const hardQuitTimer = setTimeout(() => {
    if (didQuit) return
    didQuit = true
    console.error(`[FastV] before-quit hard timeout (${hardQuitMs}ms), forcing exit...`)
    try {
      destroyTray()
    } catch {
      // ignore
    }
    // app.quit() 有时在 before-quit 阶段会被拦截；使用 exit 强制结束
    app.exit(0)
  }, hardQuitMs)

  void Promise.resolve()
    .then(() => singBoxManager.stop())
    .catch((e) => {
      console.error('Failed to stop sing-box on quit:', e)
    })
    .finally(() => {
      if (didQuit) return
      didQuit = true
      clearTimeout(hardQuitTimer)
      try {
        destroyTray()
      } catch {
        // ignore
      }
      app.quit()
    })
})

app.on('window-all-closed', () => {
  // macOS 上不退出应用
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

;(app as any).isQuitting = false
