# FastV

基于 [sing-box](https://github.com/SagerNet/sing-box) 的高性能 VPN 客户端，使用 Electron 构建。

## 功能特性

- **多协议支持**：VMess、VLESS、Trojan、Shadowsocks、Hysteria/Hysteria2、TUIC、WireGuard
- **订阅管理**：支持导入和自动更新订阅链接
- **灵活路由**：规则分流、全局代理、直连三种模式
- **双代理模式**：系统代理和 TUN 模式
- **节点测速**：TCP 延迟测试
- **实时监控**：上传/下载速度、流量统计、连接数
- **系统托盘**：最小化到托盘，快捷操作
- **macOS 原生体验**：隐藏标题栏、深色主题

## 系统要求

- macOS 11.0 (Big Sur) 或更高版本
- Apple Silicon (arm64) 或 Intel (x86_64)

## 技术栈

| 技术 | 用途 |
|------|------|
| Electron 28 | 桌面应用框架 |
| React 18 | UI 框架 |
| TypeScript | 类型安全 |
| Vite (electron-vite) | 构建工具 |
| Tailwind CSS | 样式 |
| Zustand | 状态管理 |
| electron-store | 配置持久化 |
| sing-box | VPN 核心 |

## 开发

开发者说明（各目录职责、IPC 与扩展指引）见 **[docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md)**。

```bash
# 安装依赖
npm install

# 启动开发模式
npm run dev

# 构建生产版本
npm run build

# 打包 macOS DMG
npm run dist
```

## 打包后如何使用

执行 `npm run dist` 后，会在项目根目录生成 `dist` 目录，常见产物如下：

- `dist/FastV-<version>-mac.dmg`
- `dist/FastV-<version>-mac.zip`

推荐使用 `dmg` 安装：

1. 在 Finder 中双击 `dist/FastV-<version>-mac.dmg`
2. 将 `FastV.app` 拖入 `Applications`
3. 在 `Applications` 目录中启动 `FastV.app`

首次启动注意事项（未签名/未公证时）：

- 若提示“无法验证开发者”或“已损坏”，请右键应用选择“打开”
- 或在“系统设置 -> 隐私与安全性”中选择“仍要打开”

启动后使用流程：

1. 在“设置”页面点击“下载内核”安装 sing-box
2. 在“节点”页面添加订阅并选择节点
3. 回到“首页”点击连接
4. 若窗口被隐藏，可通过菜单栏/托盘图标打开主窗口

## 项目结构

```
src/
├── main/                  # Electron 主进程
│   ├── index.ts           # 应用入口
│   ├── store.ts           # 配置存储
│   ├── tray.ts            # 系统托盘
│   ├── ipc.ts             # IPC 处理器
│   ├── singbox/           # sing-box 集成
│   │   ├── manager.ts     # 进程管理
│   │   ├── config.ts      # 配置生成
│   │   └── latency.ts     # 延迟测试
│   ├── subscription/      # 订阅解析
│   │   └── parser.ts
│   └── proxy/             # 系统代理
│       └── system-proxy.ts
├── preload/               # 预加载脚本
│   ├── index.ts
│   └── index.d.ts
├── renderer/              # 渲染进程 (React)
│   ├── index.html
│   └── src/
│       ├── App.tsx
│       ├── components/    # UI 组件
│       ├── pages/         # 页面
│       ├── stores/        # 状态管理
│       └── styles/        # 样式
└── shared/                # 共享类型
    └── types.ts
```

## 使用说明

1. 启动应用后，在**设置**页面点击「下载内核」安装 sing-box
2. 在**节点**页面点击「添加订阅」输入订阅链接
3. 选择一个节点，回到**首页**点击连接按钮
4. 通过系统托盘可快速切换连接和路由模式

## 常见问题

### 规则模式下国内站仍走代理

请使用最新构建。当前规则模式会匹配 **私有 IP、内网域名后缀、`geosite-private`、`geosite-cn`、`geoip-cn`** 后直连，并在规则模式下关闭 `sniff_override_destination`，避免错误覆盖目标地址。

### 菜单栏托盘只有文字没有图标

macOS 菜单栏「模板图标」必须是**单色**（黑/透明）。若使用彩色图标，**不要**启用模板模式。内置兜底为彩色闪电图标；你也可以在 `resources/iconTemplate.png` 放置 **22×22 左右、黑形透明底** 的 PNG，并启用模板模式以获得与系统风格一致的外观。

### TUN 模式提示需要管理员

在 macOS 上，TUN 通常需要 **root** 或 **Network Extension / 特权 Helper**。当前版本未内置提权，**建议日常使用「系统代理」**；必须用 TUN 时需自行以管理员方式运行 sing-box 或扩展应用能力。

## License

MIT
