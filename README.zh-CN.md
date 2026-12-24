# Context Studio macOS 版

**简体中文** · [English](README.md)

Context Studio 是一款本地运行的 Electron 应用，用于查看和编辑已保存的 Codex 会话。你可以检查当前上下文、精简过长的工具输出，也可以在设置中恢复历史版本。

**保存或恢复真实会话前，请先等待当前轮次结束，再退出正在使用该会话的 ChatGPT、Codex、命令行客户端和 IDE 集成。** 应用会在使用 macOS 默认配置时检查已知客户端，但无法检测所有程序。请另行保留独立备份，尤其是在 Codex 更新之后。

## 从源码运行

安装 Node.js 24.2.0 或更高版本以及 npm。在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

首次启动时会下载 Electron 运行时，并打开支持热更新的开发窗口。要运行编译好的应用，请先执行 `npm run build`，再执行 `npm start`。构建文件位于 `out/`。

### 在浏览器中开发

运行 `npm run dev:browser`，打开 Vite 输出的本地地址，通常是 [127.0.0.1:5174](http://127.0.0.1:5174/)。浏览器使用同一个 React 编辑器，支持热更新。按 Ctrl+C 停止预览。验证预加载脚本、原生对话框和退出行为时，请使用 Electron。

**浏览器预览也能写入磁盘。** 两种启动方式共用 `CODEX_HOME`（默认为 `~/.codex`）和相同的历史记录校验逻辑。如需隔离开发环境，可使用临时目录。

```sh
export CODEX_HOME="$(mktemp -d)"
export CONTEXT_STUDIO_BACKUP_DIR="$CODEX_HOME/backups"
mkdir -p "$CODEX_HOME/sessions" "$CODEX_HOME/archived_sessions"
npm run dev:browser
```

临时目录最初没有会话。请仅在其中使用合成测试数据。预览服务只应绑定本机回环地址，请勿转发端口。

## 编辑会话

1. 按 ⌘K 搜索会话。选中会话后可展开子代理列表。将鼠标悬停在会话行上或用键盘聚焦该行，时间位置会显示信息按钮。点击即可查看并复制标识符和会话路径，无需切换会话。
2. 搜索上下文，或按 **Messages**（消息）和 **Tool outputs**（工具输出）筛选。展开条目可查看详情。修改已配对工具的文本输出会保留调用记录，删除输出则会连同对应的调用一起删除。
3. 按 ⌘S 保存。未保存的草稿仅保存在内存中。共享记录、系统和开发者指令以及结构性字段受保护。后台工作线程会检查是否存在未结束的轮次或文件冲突。
4. 按 ⌘, 打开 **Settings**（设置），手动备份或恢复历史版本。每次保存和恢复前都会保留上一版本。备份默认位于 `$CODEX_HOME/context-studio/backups`。恢复已建立索引的会话还需要相应的会话记录快照。旧版仅含文件的备份可能缺少该快照。在 **Version history**（版本历史）中点击某一版本旁的垃圾桶图标并确认，即可永久删除该备份及其会话记录快照。当前会话保持不变。

编辑器最多列出 250 个未压缩的本地 JSONL 会话。界面显示所选片段中仍在当前上下文内的条目，包括压缩整理后的内容和只读记录。更早的上下文可能保存在其他会话中。归档或压缩存储的会话仍可能依赖共享记录，因此相关条目也会受到保护。

Token 数量为估算值。**Full history** 包含已不在当前上下文中的条目。Codex 会单独构建每次模型请求，可能补充指令、工具或其他上下文。不同版本的 Codex 也可能更改存储格式。

## 项目结构

| 路径 | 职责 |
| --- | --- |
| [src/main](src/main/) | 管理 Electron 窗口，验证请求来源和参数 |
| [src/main/history](src/main/history/) | Node 工作线程、会话发现、JSONL 编辑、会话记录同步和备份 |
| [src/preload](src/preload/) | 通过 `window.studio` 向沙箱中的渲染进程公开指定方法 |
| [src/renderer](src/renderer/) | React 编辑器、组件和本地 Geist 样式 |
| [src/shared](src/shared/) | Studio 方法、请求和响应类型 |
| [scripts/dev-browser.ts](scripts/dev-browser.ts) | 仅在开发时使用的 Vite 桥接脚本 |
| [tests](tests/) | 单元、集成和桌面界面测试 |

Electron 通过 IPC 发送请求。浏览器开发模式通过 Vite 的 `POST /api/studio` 发送请求。两者使用同一个历史记录工作线程。桌面应用无需启动 HTTP 接口。

在 **Settings → Appearance**（设置 → 外观）中选择跟随系统、浅色或深色。浏览器预览和 Electron 应用分别记住各自的偏好。

开发模式下，点击设置旁的书本图标可打开 **Design system**，查看组件、通知和过渡动画示例。[Geist 指南](.agents/skills/geist/SKILL.md) 介绍了共享组件、主题和视觉检查方法。

## 验证

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | 单元测试和浏览器桥接测试 |
| `npm run test:desktop` | 类型检查、生产构建和隔离的 Electron 界面测试 |
| `npm run check` | Biome、`npm test` 和桌面测试 |
| `npm run test:codex` | 使用临时会话分别验证浏览器桥接和 Electron 预加载接口 |

[Codex 集成测试](wiki/pages/codex-tests.md) 需要 macOS 版 ChatGPT 附带的 CLI，使用本地模拟模型，无需凭据。可分别运行 `npm run test:codex:browser` 或 `npm run test:codex:electron`。

请阅读[贡献指南](CONTRIBUTING.md)和[安全策略](SECURITY.md)。请勿公开真实会话文件、备份或未经脱敏的日志。

本项目基于 [WenhaoHe02/context-studio](https://github.com/WenhaoHe02/context-studio)。[MIT](LICENSE) © 2026 [Wenhao He](https://github.com/WenhaoHe02)。
