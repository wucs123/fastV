# FastV 开发文档

本文说明仓库目录职责、Electron 三层如何协作，以及日常开发与调试方式。

---

## 1. 仓库顶层目录

| 路径 | 说明 |
|------|------|
| `src/` | 全部业务与界面源码（主进程 / 预加载 / 渲染 / 共享类型） |
| `out/` | **构建输出**（`npm run build` / `dev` 时生成），勿手改；可加入 `.gitignore` 若需忽略 |
| `dist/` | **electron-builder 打包产物**（`.app`、`.dmg` 等） |
| `resources/` | 随应用打包的静态资源（如图标 `iconTemplate.png` 等） |
| `electron.vite.config.ts` | electron-vite 配置：主进程 / preload / 渲染三套入口与别名 |
| `electron-builder.yml` | macOS 打包与应用元数据 |
| `tailwind.config.js` | Tailwind：`darkMode: 'class'`，暗色由 `html.dark` 控制 |
| `tsconfig.json` | 工程引用根；实际编译见 `tsconfig.node.json`、`tsconfig.web.json` |

---

## 2. `src/` 源码结构（核心）

```
src/
├── main/                 # Electron 主进程（Node.js，可访问系统、起子进程）
├── preload/              # 预加载脚本（隔离上下文与渲染进程之间的桥梁）
├── renderer/             # 渲染进程（React + Vite，即用户看到的界面）
└── shared/               # 主进程与渲染进程共用的类型与常量（仅类型/纯数据，避免循环依赖）
```

### 2.1 `src/main/` — 主进程

| 文件/目录 | 职责 |
|-----------|------|
| `index.ts` | 应用入口：`BrowserWindow`、生命周期、`registerIpcHandlers`、托盘、窗口背景与主题同步等 |
| `ipc.ts` | **IPC 路由**：`ipcMain.handle` / `ipcMain.on`，连接 UI 与业务（配置、连接、节点、诊断等） |
| `store.ts` | 基于 `electron-store` 的本地配置与节点/订阅持久化 |
| `tray.ts` | 菜单栏托盘图标与菜单 |
| `diagnostics.ts` | 连接前诊断（端口、配置、系统代理等） |
| `singbox/manager.ts` | **sing-box 子进程**启停、日志、流量、版本检测与下载 |
| `singbox/config.ts` | 根据应用配置生成 sing-box JSON 配置 |
| `singbox/latency.ts` | 节点 TCP 延迟测试 |
| `singbox/rule-sets.ts` | 规则集（rule-set）状态与预下载 |
| `subscription/parser.ts` | 订阅链接/内容解析为节点列表 |
| `proxy/system-proxy.ts` | macOS 系统代理开关与清理 |

**开发注意**：主进程改代码后，开发模式通常会自动重启；涉及原生/子进程逻辑时建议用日志或诊断面板验证。

### 2.2 `src/preload/` — 预加载

| 文件 | 职责 |
|------|------|
| `index.ts` | 使用 `contextBridge.exposeInMainWorld('api', …)` 把**白名单 IPC** 暴露给页面 |
| `index.d.ts` | 与 `window.api` 相关的类型声明（若与渲染侧重复，以项目实际为准） |

渲染进程**不能**直接 `require('electron')` 调主进程，只能通过 `window.api`（preload 暴露）通信。

### 2.3 `src/renderer/` — 渲染进程（UI）

| 路径 | 职责 |
|------|------|
| `index.html` | 入口 HTML，`#root` 挂载 React |
| `src/main.tsx` | React 挂载入口 |
| `src/App.tsx` | 根组件：拉配置、订阅 IPC 事件、主题（`html.dark` / `theme-light`） |
| `src/components/` | 可复用 UI：`Layout`、`Sidebar` 等 |
| `src/pages/` | 页面：`Home`、`Servers`、`Logs`、`Settings` |
| `src/stores/app-store.ts` | Zustand 全局状态（连接状态、节点、配置、日志等） |
| `src/styles/index.css` | Tailwind 入口 + 全局组件类（`.card`、`.btn-*`、`.input-field`、浅色主题覆盖） |
| `src/global.d.ts` | `window.api` 类型补充 |
| `src/env.d.ts` | Vite 环境类型 |

**主题**：暗色为默认；高亮模式通过 `config.theme === 'light'` 去掉 `dark` 类并加 `theme-light`，与 `index.css` 中浅色覆盖配合。

### 2.4 `src/shared/` — 共享层

| 文件 | 职责 |
|------|------|
| `types.ts` | `AppConfig`、`ProxyNode`、`IPC_CHANNELS` 等**双方约定**的类型与通道名 |

主进程与 preload 使用 `@shared` 别名（见 `electron.vite.config.ts`），渲染侧也可用 `@shared`，避免魔法字符串分散。

---

## 3. 路径别名（开发时）

| 别名 | 指向 |
|------|------|
| `@shared` | `src/shared` |
| `@renderer` | `src/renderer/src`（渲染侧便捷引用） |

---

## 4. 怎么开发

### 4.1 环境要求

- **Node.js**：建议 LTS（与团队一致即可）
- **系统**：当前产品定位为 **macOS 11+**（见 README）

### 4.2 安装与启动

```bash
npm install
npm run dev
```

- 会启动 **electron-vite**：主进程、preload、渲染进程热更新（具体以 electron-vite 行为为准）。
- 首次使用应用仍需在设置里**下载 sing-box 内核**，并配置订阅（与 README 使用说明一致）。

### 4.3 常用脚本

| 命令 | 说明 |
|------|------|
| `npm run dev` | 开发模式 |
| `npm run build` | 编译到 `out/` |
| `npm run preview` | 预览构建结果（见 electron-vite 文档） |
| `npm run pack` | 构建并 `electron-builder --dir`（生成未封装目录） |
| `npm run dist` | 构建并打 macOS 包（产物在 `dist/`） |
| `npm run lint` | ESLint（`.ts` / `.tsx`） |

### 4.4 类型检查（无单独脚本时可本地执行）

```bash
npx tsc -p tsconfig.json --noEmit
```

（若根 `tsconfig.json` 为 references 聚合，可按需对 `tsconfig.node.json` / `tsconfig.web.json` 分别检查。）

---

## 5. 扩展功能时的推荐路径

| 需求 | 建议改动位置 |
|------|----------------|
| 新业务接口（连接/配置/节点…） | `shared/types.ts`（类型 + `IPC_CHANNELS`）→ `main/ipc.ts` → `preload/index.ts` → `renderer` 调用 `window.api` |
| 改 sing-box 行为/路由/规则集 | `main/singbox/*.ts`、`main/proxy/system-proxy.ts` |
| 新订阅格式/解析 | `main/subscription/parser.ts` |
| 新页面或导航 | `renderer/src/pages/`、`Sidebar` 导航项、`App.tsx` 路由分支 |
| 全局样式/主题 | `renderer/src/styles/index.css`、`App.tsx` 主题 effect |

**安全约定**：所有主进程能力必须经过 preload 显式暴露，勿在渲染进程开启 `nodeIntegration`。

---

## 6. 调试提示

- **主进程**：可用 `console.log`（终端看 electron-vite 输出），或断点调试 Electron 主进程。
- **渲染进程**：Chrome DevTools（Electron 窗口内 usual 快捷键）。
- **IPC 问题**：先对 `IPC_CHANNELS` 与 `ipc.ts`、`preload` 三处名称是否一致。

---

## 7. 与 README 的关系

- **用户向说明**（安装、下载内核、订阅、托盘）：见仓库根目录 `README.md`。
- **开发者向目录与流程**：以本文 `docs/DEVELOPMENT.md` 为准；若结构有变，请同步更新本节树形说明。

---

## 8. 文档维护

- 新增顶层目录或大规模移动代码时，请更新 **第 1～2 节** 表格与树形结构。
- 变更 IPC 或配置字段时，请同步 **第 5 节** 与 `src/shared/types.ts`。
