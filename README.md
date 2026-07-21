# 柚梓 — 二次元游戏启动器

一个基于 Electron 的多游戏统一启动与管理工具，支持米哈游、库洛、鹰角旗下游戏的自动检测、启动、安装与更新。

## 技术栈

| 层面 | 技术 | 用途 |
|---|---|---|
| 运行时 | Electron 31 | 跨平台桌面应用框架 |
| 语言 | TypeScript 5.4 | 主进程、预加载、渲染进程 |
| UI 框架 | Vue 3.4 (Composition API + `<script setup>`) | 渲染进程界面 |
| 状态管理 | Pinia 2.1 | 响应式游戏数据存储 |
| 构建工具 | electron-vite 2.1 | Vite 驱动的 Electron 打包流程 |
| 类型检查 | vue-tsc 2.0 | TypeScript + Vue SFC 类型校验 |
| 安装包 | electron-builder 24.13 | NSIS 安装程序 |
| 协议解析 | protobufjs 8.7 | 解析米哈游 Sophon Chunk 清单 |
| 解压缩 | fzstd 0.1 | 纯 JS zstd 解压（无需原生模块） |

## 功能

- **游戏自动检测** — 支持注册表检测、全盘文件扫描、自定义路径三种方式
- **游戏启动** — 通过 PowerShell ShellExecute 启动，支持提权、命令行参数、隐藏窗口
- **Sophon Chunk 下载** — 原生实现米哈游 Sophon Chunk 下载协议，支持安装/更新/修复/重装
- **下载管理** — 暂停/恢复/取消下载，实时显示进度、速度、剩余时间
- **托盘快捷启动** — 最小化到托盘，右键菜单快速启动任意游戏
- **游戏时长统计** — 自动记录每次游戏时长，按今日/本周/总计汇总
- **驱动器迁移** — 游戏路径自动迁移（如盘符变更后自动搜索新位置）
- **启动预设** — 每个游戏可保存多套启动配置（参数、窗口模式等）
- **自定义背景** — 支持静态/动态背景切换，可自定义背景图片

## 支持的平台

- **Windows** 10 / 11（x64）

## 支持的游戏

| 厂商 | 游戏 | 检测方式 |
|---|---|---|
| 米哈游 | 崩坏 3、原神、星穹铁道、绝区零 | 注册表 + 文件扫描 |
| 库洛 | 战双帕弥什、鸣潮 | 文件扫描 |
| 鹰角 | 明日方舟、明日方舟：终末地 | 文件扫描 |

## 开发

```bash
# 安装依赖
pnpm install

# 启动开发模式（热重载）
pnpm run dev

# 类型检查
pnpm run typecheck

# 构建生产版本
pnpm run build:win
```

构建产物位于 `release/` 目录（NSIS 安装程序）。

## 项目结构

```
src/
├── main/                    # Electron 主进程
│   ├── index.ts             # 窗口管理、进程通信、游戏检测与启动
│   ├── sophon-download.ts   # Sophon Chunk 下载器
│   ├── game-maintenance.ts  # 安装/更新/修复/卸载编排
│   ├── platform.ts          # 操作系统抽象层（驱动器、进程、启动）
│   ├── logger.ts            # 结构化日志
│   └── settings-store.ts    # 设置持久化（原子写入 + 备份）
├── preload/
│   └── index.ts             # contextBridge IPC 桥接
└── renderer/                # Vue 3 渲染进程
    └── src/
        ├── main.ts          # Vue 应用入口
        ├── App.vue          # 根组件
        ├── stores/game.ts   # Pinia 状态管理
        └── components/      # UI 组件
            ├── TitleBar.vue             # 自定义标题栏
            ├── CompanySelector.vue      # 厂商选择
            ├── GameSelector.vue         # 游戏选择
            ├── GamePage.vue             # 游戏详情/启动页
            ├── GameSettingsPanel.vue    # 游戏设置
            ├── SettingsPanel.vue        # 应用设置
            ├── InstallPathDialog.vue    # 安装路径选择
            ├── DownloadFloating.vue     # 下载进度浮窗
            └── LogConsole.vue           # 日志控制台
```

## 架构概述

遵循 Electron 三进程模型，使用 `contextIsolation` 保障安全：

```
主进程 (Node.js) —— IPC —— 预加载脚本 —— contextBridge —— 渲染进程 (Vue 3 + Pinia)
```

- **全双工通信** — `ipcMain.handle/invoke` 请求响应，`webContents.send/on` 推送事件
- **严格隔离** — 渲染进程无法直接访问 Node.js API，仅通过 `window.api` 与主进程交互
- **70+ IPC 通道** — 覆盖窗口控制、游戏检测、启动、安装、设置、日志、游戏时长等

## 许可

本项目仅供学习和个人使用。
