/**
 * 系统托盘管理
 * 提供快捷连接/断开、路由模式切换等功能
 * @AIGenerated
 */
import { Tray, Menu, nativeImage, app } from 'electron'
import { join } from 'path'
import { existsSync } from 'fs'
import { showMainWindow } from './index'
import { singBoxManager, configStore } from './index'
import type { RouteMode } from '@shared/types'

let tray: Tray | null = null

/**
 * 创建 16x16 的简易托盘图标
 * 实际项目中应使用 @2x 的 Template 图标
 */
function createTrayIcon(): Electron.NativeImage {
  // 使用 macOS 模板图标（黑白自适应）
  const iconPath = join(__dirname, '../../resources/iconTemplate.png')
  if (existsSync(iconPath)) {
    const image = nativeImage.createFromPath(iconPath)
    image.setTemplateImage(true)
    return image
  }

  // 内置彩色图标：菜单栏「模板图」只能单色，多色 SVG 若误设 setTemplateImage 会看不见
  // 模板图标（template image）对黑白/透明度更敏感：这里不放背景矩形，只有主形状透明背景
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
  <path fill="#000000" d="M9.2 1.8L4.8 9h3l-0.7 5.2L11.2 7H8.2l1-5.2z"/>
</svg>
`.trim()
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  const image = nativeImage.createFromDataURL(dataUrl)
  // macOS 菜单栏通常需要 template image 才会显示出来
  image.setTemplateImage(true)
  return image
}

/**
 * 构建托盘右键菜单
 */
function buildContextMenu(): Menu {
  const config = configStore.getConfig()
  const isRunning = singBoxManager.isRunning()

  return Menu.buildFromTemplate([
    {
      label: 'FastV',
      enabled: false
    },
    { type: 'separator' },
    {
      label: isRunning ? '断开连接' : '连接',
      click: async () => {
        if (isRunning) {
          await singBoxManager.stop()
        } else {
          await singBoxManager.start()
        }
        updateTrayMenu()
      }
    },
    { type: 'separator' },
    {
      label: '路由模式',
      submenu: [
        {
          label: '规则模式',
          type: 'radio',
          checked: config.routeMode === 'rule',
          click: () => setRouteMode('rule')
        },
        {
          label: '全局模式',
          type: 'radio',
          checked: config.routeMode === 'global',
          click: () => setRouteMode('global')
        },
        {
          label: '直连模式',
          type: 'radio',
          checked: config.routeMode === 'direct',
          click: () => setRouteMode('direct')
        }
      ]
    },
    { type: 'separator' },
    {
      label: '显示主窗口',
      click: () => showMainWindow()
    },
    { type: 'separator' },
    {
      label: '退出 FastV',
      click: () => {
        ;(app as Electron.App & { isQuitting: boolean }).isQuitting = true
        app.quit()
      }
    }
  ])
}

/**
 * 切换路由模式
 */
async function setRouteMode(mode: RouteMode): Promise<void> {
  configStore.setConfig({ routeMode: mode })
  if (singBoxManager.isRunning()) {
    await singBoxManager.restart()
  }
  updateTrayMenu()
}

/**
 * 刷新托盘菜单
 */
export function updateTrayMenu(): void {
  if (tray) {
    tray.setContextMenu(buildContextMenu())
  }
}

/**
 * 创建系统托盘
 */
export function createTray(): void {
  const icon = createTrayIcon()
  tray = new Tray(icon)
  if (process.platform === 'darwin') {
    tray.setTitle('FV')
  }
  tray.setToolTip('FastV - 未连接')
  tray.setContextMenu(buildContextMenu())

  tray.on('click', () => {
    showMainWindow()
  })
}

/**
 * 更新托盘提示文字
 */
export function updateTrayTooltip(text: string): void {
  tray?.setToolTip(text)
}

/**
 * 销毁托盘
 */
export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
