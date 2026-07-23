# YUZURI (柚梓) — 二次元游戏启动器

[![CI](https://github.com/Inoristory/yuzuri/actions/workflows/ci.yml/badge.svg)](https://github.com/Inoristory/yuzuri/actions/workflows/ci.yml)
[![Electron](https://img.shields.io/badge/Electron-31-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Vue](https://img.shields.io/badge/Vue-3.4-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

一款基于 Electron 的多游戏统一启动与管理工具，支持米哈游、库洛、鹰角旗下游戏的自动检测、启动、安装与更新。

---

## Screenshots

> TODO: Add screenshots here

---

## Features

- **自动游戏检测** — 注册表检测、全盘文件扫描、自定义路径三种方式自动发现已安装游戏
- **Sophon 下载引擎** — 原生实现米哈游 Sophon Chunk 下载协议，支持断点续传、并发分块下载
- **游戏维护** — 安装、更新、修复、重装、卸载全生命周期管理
- **下载管理** — 暂停/恢复/取消，实时显示进度、速度、剩余时间
- **启动预设** — 每个游戏可保存多套启动配置（命令行参数、无边框窗口、强制 DX12 等）
- **托盘集成** — 最小化到托盘，右键菜单一键启动任意游戏
- **游戏时长统计** — 自动记录每次游戏时长，按今日/本周/总计汇总
- **驱动器迁移** — 游戏路径自动迁移（盘符变更后自动搜索新位置）
- **自定义背景** — 支持每游戏独立背景配置（自动/动态/静态/自定义），视频背景音量调节，文件管理
- **图形设置** — 内嵌注册表级图形配置面板（分辨率、HDR、帧率、画质等），支持原神/星穹铁道
- **日志系统** — 结构化日志，支持实时浏览和过滤

## Supported Games

| 厂商 | 游戏 | ID | 检测方式 |
|------|------|----|---------|
| **米哈游** | 崩坏 3 | `honkai3` | 注册表 + 文件扫描 |
| | 原神 | `genshin` | 注册表 + 文件扫描 |
| | 星穹铁道 | `starrail` | 注册表 + 文件扫描 |
| | 绝区零 | `zzz` | 注册表 + 文件扫描 |
| **库洛** | 战双帕弥什 | `punishing` | 文件扫描 |
| | 鸣潮 | `wutheringwaves` | 文件扫描 |
| **鹰角** | 明日方舟 | `arknights` | 文件扫描 |
| | 明日方舟：终末地 | `endfield` | 文件扫描 |

## Prerequisites

- **OS:** Windows 10 / 11 (x64)
- **Runtime:** [Node.js](https://nodejs.org/) >= 18
- **Package manager:** [pnpm](https://pnpm.io/) >= 8

## Quick Start

```bash
# 安装依赖
pnpm install

# 启动开发模式（支持热重载）
pnpm dev

# 类型检查
pnpm typecheck

# 运行测试
pnpm test

# 构建生产版本
pnpm build:win
```

构建产物位于 `release/` 目录（NSIS 安装程序）。

## Development

### Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | 启动开发模式，支持 Vite HMR |
| `pnpm build` | 构建主进程 + 预加载 + 渲染进程 |
| `pnpm build:win` | 完整构建 + NSIS 打包 |
| `pnpm preview` | 预览生产构建结果 |
| `pnpm typecheck` | Vue SFC + TypeScript 类型检查 |
| `pnpm test` | 运行所有单元测试 |
| `pnpm test:watch` | 监听模式运行测试 |

### Project Structure

```
yuzuri/
├── resources/                    # 静态资源（打包时复制到 out/）
│   ├── games.json                # 游戏注册信息
│   ├── icons/                    # 应用图标
│   ├── backgrounds/              # 游戏背景图片
│   └── companies/                # 厂商图标
├── scripts/
│   └── prepare-dev.cjs           # 开发环境准备脚本
├── src/
│   ├── shared/                   # 主进程 & 渲染进程共享
│   │   ├── constants.ts          # 集中化常量配置
│   │   └── __tests__/            # 共享模块单元测试
│   ├── main/                     # Electron 主进程
│   │   ├── index.ts              # 入口：窗口管理、菜单、进程通信
│   │   ├── ipc-handlers.ts       # 所有 IPC handler 注册
│   │   ├── game-registry.ts      # 游戏注册表（自 games.json 加载）
│   │   ├── game-launch.ts        # 游戏启动逻辑
│   │   ├── game-maintenance.ts   # 安装/更新/修复/卸载编排
│   │   ├── sophon-download.ts    # Sophon Chunk 下载引擎
│   │   ├── platform.ts           # OS 抽象层（进程枚举、文件系统）
│   │   ├── runtime.ts            # 运行计时 & 游戏时长持久化
│   │   ├── settings-store.ts     # 设置持久化（原子写入 + 备份）
│   │   ├── background-service.ts # 自定义背景文件管理（导入/删除/列举）
│   │   ├── logger.ts             # 结构化日志系统
│   │   ├── log.ts                # 启动日志
│   │   ├── state.ts              # 全局状态（窗口引用等）
│   │   ├── tray.ts               # 系统托盘
│   │   ├── assets.ts             # 游戏素材（背景图、图标）加载
│   │   ├── settings.ts           # SettingsStore 单例
│   │   └── __tests__/            # 主进程单元测试
│   ├── preload/
│   │   └── index.ts              # contextBridge 安全 IPC 桥接
│   └── renderer/                 # Vue 3 渲染进程
│       └── src/
│           ├── main.ts           # Vue 应用入口
│           ├── App.vue           # 根组件
│           ├── env.d.ts          # 环境类型声明
│           ├── types/            # TypeScript 类型定义
│           │   └── background.ts # 背景系统类型（BackgroundType, GameBackgroundConfig）
│           ├── utils/            # 工具函数 + 单元测试
│           ├── stores/           # Pinia 状态管理
│           │   └── game.ts       # 游戏状态 & 设置 Store
│           └── components/
│               ├── TitleBar.vue           # 自定义标题栏
│               ├── CompanySelector.vue    # 厂商选择器
│               ├── CompanyBanner.vue      # 厂商横幅
│               ├── GameSelector.vue       # 游戏选择器
│               ├── GameBanner.vue         # 游戏横幅
│               ├── GamePage.vue           # 游戏详情/启动页面
│               ├── GameBackground.vue     # 游戏背景渲染（视频/图片，支持音量调节）
│               ├── GameBackgroundCard.vue # 背景设置内容（类型选择、音量、自定义文件）
│               ├── GameSidebar.vue        # 左侧工具栏 + 共享子面板（图形设置/背景设置）
│               ├── GraphicsSettingsPanel.vue # 图形设置内容（分辨率、HDR、帧率、画质）
│               ├── BackgroundSettingsPanel.vue # 自定义背景文件管理面板
│               ├── GameSettingsPanel.vue  # 单游戏设置面板
│               ├── SettingsPanel.vue      # 应用全局设置面板
│               ├── SettingsGameSection.vue    # 设置 - 游戏管理
│               ├── SettingsHistorySection.vue # 设置 - 游玩记录
│               ├── DownloadFloating.vue   # 下载进度浮窗
│               ├── InstallPathDialog.vue  # 安装路径选择弹窗
│               ├── LogConsole.vue         # 日志控制台
│               └── ErrorBoundary.vue      # Vue 错误边界
├── .github/
│   └── workflows/
│       └── ci.yml               # CI: typecheck + test + build
├── electron-builder.yml
├── electron.vite.config.ts      # electron-vite 配置
├── vitest.config.ts             # Vitest 配置
└── package.json
```

## Architecture

遵循 Electron 三进程模型，使用 `contextIsolation` 保障安全：

```
Main Process (Node.js)
  │
  ├── IPC handle/invoke ── Request/Response
  ├── IPC send/on ──── Event Push
  │
  ▼
Preload (contextBridge)
  │
  └── window.api ──── 安全的类型化 API 桥接
      │
      ▼
Renderer (Vue 3 + Pinia)
```

### Key Design Decisions

- **全双工通信** — `ipcMain.handle` + `invoke` 用于请求-响应模式，`webContents.send` + `on` 用于主进程推送事件
- **严格安全隔离** — 渲染进程无法直接访问 Node.js API，仅通过 `window.api`（`contextBridge`）与主进程交互，共计 30+ API 方法、40+ IPC 通道、6 个推送事件
- **集中化配置** — 所有魔数、超时、并发数集中在 `src/shared/constants.ts`，主进程和渲染进程统一引用
- **原子写入** — 设置文件通过 `write -> rename` 原子操作 + `.bak` 备份保障数据安全
- **Sophon Chunk 协议** — 原生实现米哈游的资源下载协议，纯 JS 实现（zstd 解压使用 `fzstd`），无需原生模块

## Testing

测试使用 [Vitest](https://vitest.dev/) (v1.6)，涵盖：

| Test Suite | Location | Tests |
|-----------|----------|-------|
| Constants | `src/shared/__tests__/` | 5 |
| Game utils | `src/renderer/src/utils/__tests__/` | 11 |
| Settings store | `src/main/__tests__/` | 5 |
| Version compare | `src/main/__tests__/` | 10 |
| **Total** | | **31** |

```bash
# 运行所有测试
pnpm test

# 监听模式
pnpm test:watch
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `F11` | 切换全屏 |
| `Ctrl+Shift+I` | 打开 DevTools |
| `Escape` | 关闭设置面板 / 返回上级 |
| `Ctrl+W` | 关闭窗口（根据设置最小化到托盘或退出） |

## Configuration

应用设置持久化在 `%APPDATA%/yuzuri/settings.json`，包含：

- 游戏自定义路径
- 启动参数与预设
- 窗口行为（关闭到托盘、启动后隐藏、开机自启）
- 下载路径与限速
- 截图路径与格式
- 每游戏背景配置（类型、自定义文件、音量）
- 最近游戏记录

## Troubleshooting

### 游戏未自动检测到

1. 进入 **设置 → 常规 → 重新检测游戏**
2. 如果仍未检测到，使用 **设置 → 游戏管理 → 定位** 手动选择游戏 exe
3. 游戏路径变更后会自动触发迁移检测

### 下载/更新失败

- 检查网络连接和磁盘空间
- 尝试 **修复** 或 **重装** 操作
- 日志文件位于 `%APPDATA%/yuzuri/app.log`

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Runtime | Electron 31 | Desktop application framework |
| Language | TypeScript 5.4 | Main, preload, and renderer processes |
| UI Framework | Vue 3.4 (Composition API + `<script setup>`) | Renderer UI |
| State Management | Pinia 2.1 | Reactive game data store |
| Build Tool | electron-vite 2.1 | Vite-powered Electron build |
| Type Checker | vue-tsc 2.0 | TypeScript + Vue SFC type validation |
| Packager | electron-builder 24.13 | NSIS installer |
| Protocol | protobufjs 8.7 | Sophon Chunk manifest parsing |
| Compression | fzstd 0.1 | Pure JS zstd decompression |

## License

本项目仅供学习和个人使用。
