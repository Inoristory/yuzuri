# 开发日志：修复米哈游 CDN 下载 403

## 问题

下载《原神》《星穹铁道》等米哈游游戏时，从 `game_pkgs` 返回的压缩包 URL 下载始终 HTTP 403。

## 尝试过的方案（均失败）

### 1. Node.js `fetch`（undici）
- 结果：HTTP 403
- 原因：undici 使用 OpenSSL，CDN 屏蔽 OpenSSL TLS 指纹

### 2. Electron `net.request`（Chromium）
- 结果：`ERR_CONNECTION_RESET`
- 原因：Chromium 使用 BoringSSL，CDN 直接重置连接

### 3. Node.js `https.request`
- 结果：HTTP 403
- 原因：同 OpenSSL 问题

### 4. PowerShell/.NET Framework 4.8 `HttpClientHandler`
- 结果：连接成功（无 403），但流读取时超时线程中止
- 原因：WinHTTP（SChannel）通过 CDN，但只支持 HTTP/1.1，下载大文件时 CDN 行为异常

### 5. curl.exe（Windows 自带）
- 结果：`--http2` 不支持，HTTP/1.1 连接不可靠
- 原因：Windows curl 使用 WinHTTP 后端，不支持 HTTP/2

### 6. 编译 .NET 8 helper
- 结果：未尝试（需要 .NET 8 SDK，未安装）

## 最终解决方案：Sophon Chunk 模式

研究 Starward 源码后发现：**Starward 不使用 `game_pkgs` 压缩包路径**，而是走 **Sophon Chunk 分块下载模式**。

### 关键发现

`game_pkgs` 的 CDN 屏蔽 OpenSSL/BoringSSL，但 **Sophon Chunk CDN（`autopatch*.yuanshen.com`）不屏蔽 OpenSSL**——这是游戏客户端自己使用的 CDN，必须兼容所有 TLS 实现。

### API 链路

```
getGameBranches → sopChunkBuild → protobuf 清单 → 逐个下载分块 → zstd解压 → 按偏移组装
```

### 具体流程

1. `GET /hyp/hyp-connect/api/getGameBranches?launcher_id=...&game_ids[]=...`
   - 返回分支信息：`package_id`, `branch`, `password`, `tag`（版本号）

2. `GET /downloader/sophon_chunk/api/getBuild?branch=...&package_id=...&password=...`
   - 返回 `GameSophonChunkBuild`，包含 manifest 列表
   - 每个 manifest 有：`matching_field`（game/zh-cn/en-us 等）、`chunk_download.url_prefix`、`manifest_download.url_prefix`

3. `GET {manifest_download.url_prefix}/{manifest.id}`
   - 下载 protobuf 二进制文件（zstd 压缩）
   - zstd 解压 → protobuf 解析 → 得到文件列表 + 分块信息
   - 每个文件有：路径、大小、MD5、分块列表
   - 每个分块有：id、偏移量、压缩/解压后大小、压缩/解压后 MD5

4. `GET {chunk_download.url_prefix}/{chunk.id}`
   - 下载分块（zstd 压缩）
   - zstd 解压 → 写入文件对应偏移位置
   - 所有分块下载完毕后 MD5 校验

### 实现的文件

- **`src/main/sophon-download.ts`** — `SophonDownloader` 类
  - `fetchBranches()` / `fetchChunkBuild()` — API 调用
  - `downloadAndParseManifest()` — protobuf 清单解析
  - `assembleFile()` — 分块下载 + zstd 解压 + 按偏移写入 + MD5 校验
  - `downloadAll()` — 并发下载（默认 4 并发），支持 game + 语音包

- **`src/main/game-maintenance.ts`** — 完全重写
  - 移除旧代码：PowerShell 脚本、curl、worker、压缩包下载、7z 解压
  - 入口函数 `installGamePackage()` 直接用 `SophonDownloader` 下载到目标目录
  - 文件直接组装，无需解压步骤

### 新增依赖

- `protobufjs` — protobuf 解析
- `fzstd` — 纯 JS zstd 解压（避免 native 编译）

### 已验证（Genshin CN 6.7.0）

| 步骤 | 结果 |
|------|------|
| getGameBranches | 200 ✅ |
| sopChunkBuild | 200 ✅ (2579 文件, 102918 分块) |
| 下载 manifest (8.1MB) → zstd解压 (15.2MB) | ✅ |
| 解析 protobuf 清单 | ✅ |
| 下载分块 (1.18MB) → zstd解压 (1.34MB) | ✅ |
