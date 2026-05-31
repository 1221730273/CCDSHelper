[README.md](https://github.com/user-attachments/files/28440300/README.md)
# CCDS Helper

**Claude Code + DeepSeek 一键部署与可视化管理工具**

面向 Windows 桌面用户的 Claude Code 图形化管理助手，支持 **Windows 10** 和 **Windows 11**（64 位）。无需敲一行命令，三分钟完成 Claude Code 的部署、配置和接入 DeepSeek，并通过可视化界面管理项目、会话、Token、Memory、Hooks、Skills、Plugins 等所有 Claude Code 功能。

---

## 目录

- [功能概览](#功能概览)
- [系统要求](#系统要求)
- [快速开始](#快速开始)
- [功能详解](#功能详解)
  - [1. 部署向导](#1-部署向导)
  - [2. 仪表盘](#2-仪表盘)
  - [3. 项目会话管理](#3-项目会话管理)
  - [4. 会话详情](#4-会话详情)
  - [5. 高级设置](#5-高级设置)
  - [6. 模型/接口设置](#6-模型接口设置)
  - [7. 运行环境检测](#7-运行环境检测)
  - [8. 备份与还原](#8-备份与还原)
  - [9. 软件设置](#9-软件设置)
  - [10. 更新与卸载](#10-更新与卸载)
  - [11. 内置终端](#11-内置终端)
  - [12. 命令讲解](#12-命令讲解)
- [技术架构](#技术架构)
- [项目结构](#项目结构)
- [开发指南](#开发指南)
  - [环境准备](#环境准备)
  - [启动开发环境](#启动开发环境)
  - [构建与打包](#构建与打包)
  - [资源文件说明](#资源文件说明)
- [IPC 通信架构](#ipc-通信架构)
- [数据与缓存策略](#数据与缓存策略)
- [打包部署](#打包部署)
- [常见问题](#常见问题)
- [更新日志](#更新日志)
- [许可证](#许可证)

---

## 功能概览

| 模块 | 说明 |
|------|------|
| **部署向导** | 首次安装引导：配置 API Key、选择模型、自动设置环境变量和桌面快捷方式 |
| **仪表盘** | 项目/会话数量统计、Token 使用趋势图、DeepSeek 余额查询、最近会话 |
| **会话管理** | 按项目浏览会话、归档/恢复/删除/导出/导入、继续对话 |
| **会话详情** | 聊天气泡风格对话查看器，还原完整对话历史 |
| **高级设置** | CLAUDE.md / Memory / Hooks / Skills / Plugins / MCP / Output Styles / Keybindings 可视化管理 |
| **模型设置** | 切换 DeepSeek 模型、修改 API Key、选择上下文大小（200K/1M） |
| **环境检测** | 一键扫描 7 项 Claude Code 运行环境指标，每项输出通过/警告/失败 |
| **备份还原** | 创建 .claude 数据 ZIP 备份、导出/删除、手动还原指南 |
| **软件设置** | 关闭托盘行为、终端偏好、桌面快捷方式创建、弹窗 Hooks 一键配置 |
| **更新卸载** | 检查版本、浏览器下载更新、分步卸载（环境变量 / .claude / claude.exe / PATH） |
| **内置终端** | 集成 xterm.js 终端模拟器，基于 node-pty 的 cmd.exe 会话 |
| **命令讲解** | 内嵌 Claude Code 命令参考文档 |

---

## 系统要求

| 要求 | 说明 |
|------|------|
| 操作系统 | Windows 10 / Windows 11（64 位） |
| 内存 | 至少 4 GB |
| 磁盘空间 | 至少 500 MB |
| 网络 | 需要访问 DeepSeek API（`api.deepseek.com`）和 GitHub（检查更新） |
| 额外依赖 | Python（可选，仅权限弹窗 Hooks 需要，无 Python 则自动放行） |

---

## 快速开始

### 下载与安装

> ⚠️ **重要提示**：GitHub 仓库的 `resources/` 目录中**未包含 `claude.exe`**（合规原因）。你需要自行下载 `claude.exe` 并放入 `resources/` 目录，或放置到系统 PATH 中的任意目录。详情见 [资源文件说明](#资源文件说明)。

1. 下载 `CCDSHelper.zip` 并解压到任意目录
2. 确保 `resources/claude.exe` 存在（或 `claude` 命令可在终端中执行）
3. 双击 `CCDSHelper.exe` 启动软件
3. 首次运行自动弹出**部署向导**，按步骤完成：
   - 输入 DeepSeek API Key（从 [platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) 获取）
   - 选择模型（推荐 `deepseek-v4-pro`）
   - 点击「开始部署」，自动完成环境变量、PATH 和桌面快捷方式配置
4. 部署完成后即可使用 Claude Code

### 启动 Claude Code

部署成功后，可通过以下方式使用 Claude Code：

- **方式一**：CCDS Helper 内置终端 — 切换到「会话终端」页，选择项目目录，输入 `claude`
- **方式二**：系统 CMD / PowerShell — 打开命令行，直接输入 `claude`
- **方式三**：IDE 内置终端 — VS Code、IntelliJ IDEA 等终端中输入 `claude`

---

## 功能详解

### 1. 部署向导

首次使用或点击「重新安装」时触发。分为四步：

- **欢迎页** — 说明部署过程（环境变量 + PATH + 快捷方式）
- **API Key** — 输入 DeepSeek API Key（`sk-` 开头），支持显示/隐藏切换，点击链接直达 DeepSeek 控制台
- **模型选择** — 自动从 DeepSeek API 拉取可用模型列表，也支持手动输入模型名（如 `deepseek-ai/DeepSeek-V4`）。选择上下文大小：200K（默认）或 1M
- **部署中** — 异步批量执行：
  - `setx` 设置 4 个环境变量（`ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_BASE_URL` / `ANTHROPIC_MODEL` / `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`）
  - 将 `claude.exe` 所在目录写入用户 PATH
  - 创建 Claude Code 和 CCDS Helper 桌面快捷方式
  - 自动创建 `.claude` 和 `.claude\projects` 目录

> **提示**：如已有有效配置，可点击右上角「跳过」直接进入主界面。

### 2. 仪表盘

启动后默认页面，提供数据总览：

- **统计卡片**（4 张）：总项目数、总会话数、总输入 Token、总输出 Token
- **Token 趋势图**：Recharts 折线图，支持 7 天 / 15 天 / 30 天切换，分别展示输入、输出、缓存读取趋势
- **DeepSeek 余额**：显示 CNY 余额，一键跳转 DeepSeek 充值页面
- **最近会话**：最近 4 条会话，显示标题、项目名、修改时间，点击跳转会话详情

### 3. 项目会话管理

左侧项目标签栏切换项目，右侧显示该项目下所有活跃会话：

- **项目维度统计**：总会话数、输入/输出/缓存 Token、缓存命中率
- **会话操作**：
  - 多选后**归档**（移入 `archived/` 子目录）
  - 多选后**删除**（永久删除 `.jsonl` 及关联目录）
  - 多选后**导出 ZIP**
  - 从 ZIP **导入**会话
- **归档管理**：查看/恢复/删除已归档会话
- **继续对话**：支持内置终端或系统终端（可在软件设置中记忆偏好），自动执行 `claude --resume <sessionId>`
- **重命名**：修改会话自定义标题
- **删除项目**：删除项目目录及所有会话数据

### 4. 会话详情

解析 `.jsonl` 文件，以聊天气泡风格展示完整对话：

- 用户消息：右侧蓝色气泡
- AI 回复：左侧灰色气泡
- 系统消息（custom-title、ai-title、token 统计等）：居中灰色小字
- 每条消息显示时间戳和 Token 消耗（如有）

### 5. 高级设置

支持**全局**（`C:\Users\<用户名>\.claude\`）与**项目级**（项目目录下 `.claude\`）范围切换。包含 8 个标签页：

#### 5.1 Prompt（CLAUDE.md）
- 查看/编辑/删除全局或项目级 `CLAUDE.md`
- 纯文本编辑器，控制 Claude 行为指令

#### 5.2 Memory
- 记忆文件 CRUD（创建/查看/编辑/删除）
- 类型筛选：user / feedback / project / reference
- 支持全局（`.claude\memory\`）和项目级（项目 `.claude\memory\`）
- 新建记忆时自动按模板生成 frontmatter

#### 5.3 Hooks
- 可视化编辑 `settings.json` 中的 `hooks` 配置
- 事件选择器：PreToolUse / PostToolUse / Notification / Stop / Resume 等
- Matcher 匹配器（工具名或正则）
- Hook 处理器配置：command / webhook 等
- 追加/编辑/删除单个 Hook
- **Hook 脚本管理**：导入/创建/编辑/删除 `.py` `.sh` `.ps1` 脚本
- **一键配置弹窗 Hooks**：自动追加 PreToolUse 权限确认弹窗 + 空闲通知，复制 `permission_dialog.py` 和 `idle_notify.py` 到 hooks 目录

#### 5.4 Skills
- 浏览全局/项目级 Skills 目录
- 创建新 Skill：填写 name / description / version / author → 生成 `.claude-plugin/skills/<name>/SKILL.md`
- 编辑/删除已有 Skill
- 打开 Skills 文件夹

#### 5.5 Plugins
- 列出已安装插件（调用 `claude plugin list`）
- 安装插件（支持指定 scope）
- 卸载 / 启用 / 禁用 / 更新
- **插件市场**：添加仓库 / 列出 / 删除 / 更新
- **创建新插件**：选择目标目录 → 自动生成 `plugin.json` + `skills/` + `hooks/` 脚手架

#### 5.6 MCP
- 添加 MCP 服务器（HTTP URL 或 Stdio command + args）
- 配置环境变量
- 列出 / 删除已有 MCP 服务器

#### 5.7 Output Styles
- 管理输出样式文件（全局或项目级）
- frontmatter 配置 + Markdown 正文编辑
- `keep-coding-instructions` 选项控制

#### 5.8 Keybindings
- JSON 编辑器，直接编辑 `keybindings.json`
- 格式校验（写入前检查 JSON.parse）

### 6. 模型/接口设置

- **当前接口地址**：`https://api.deepseek.com/anthropic`
- **当前模型**：显示当前使用的模型名，支持从 DeepSeek API 获取列表或手动输入
- **上下文大小**：200K / 1M 切换
- **API Key**：查看（部分脱敏显示）和修改

### 7. 运行环境检测

一键扫描 Claude Code 完整运行环境，检测 7 项指标：

| 检测项 | 说明 |
|--------|------|
| Claude CLI | `where claude` 检查 claude.exe 是否可执行 |
| `.claude` 目录 | 检查 `C:\Users\<用户名>\.claude` 是否存在 |
| 环境变量 | 检查 `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL` / `ANTHROPIC_BASE_URL` / `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` 4 项 |
| API 连通性 | 调用 DeepSeek API 验证 Key 是否有效 |
| 模型配置 | 检查当前模型是否可用 |
| 目录大小 | `.claude` 目录占用空间 |
| PATH 路径 | 检查 `where claude` 结果所在目录是否在 PATH 中 |

每项标注 **通过 ✓** / **警告 !** / **失败 ✗**，附带详细信息。

### 8. 备份与还原

- **当前数据**：扫描 `.claude` 目录内容列表及总大小
- **创建备份**：输入自定义名称（可选）→ 将 `.claude` 打包为 ZIP 保存到 `backups/` 目录
- **备份列表**：显示所有备份（名称/时间/大小），支持**导出**到其他目录和**删除**
- **手动还原指南**：5 步从 ZIP 文件还原数据，含快捷按钮"打开备份文件夹"和"打开用户目录"

### 9. 软件设置

- **打开对话方式**：每次询问 / 内置终端 / 系统终端（记忆选择）
- **关闭时最小化到托盘**：点击 X 隐藏到系统托盘而非退出
- **创建桌面快捷方式**：一键创建 Claude Code 和 CCDS Helper 快捷方式（搜索 `claude.exe`：先查项目目录，再 `where claude` 全局搜索）
- **一键配置弹窗 Hooks**：追加 PreToolUse 权限弹窗 + 空闲通知
- **重新安装 Claude Code**：重新打开部署向导

### 10. 更新与卸载

- **版本检查**：显示当前 Claude Code 版本与 GitHub 最新版本
- **更新向导**：手动更新指南 — 浏览器打开 [GitHub Releases](https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip) 下载最新版 → 打开 claude.exe 所在目录 → 替换
- **分步卸载**：
  1. 清理环境变量（删除 Claude Code 相关的 4 个环境变量）
  2. 删除 `.claude` 配置目录
  3. 删除 `claude.exe`（全磁盘搜索并删除）
  4. 清理 PATH 中 claude.exe 相关条目

### 11. 内置终端

基于 xterm.js + node-pty 的终端模拟器：

- **终端会话**：node-pty 启动 `cmd.exe`，运行 `claude` 命令
- **暗色主题**：深蓝黑底 + 紫蓝光标，Consolas 等宽字体
- **复制粘贴**：Ctrl+C 复制选区，Ctrl+V 粘贴剪贴板
- **IME 修复**：拼音输入法兼容（固定 textarea 位置避免位移）
- **切换目录**：选择不同项目目录，自动重启 PTY 并进入新目录
- **会话恢复**：从会话列表「继续对话」→ 自动启动终端并执行 `claude --resume`

### 12. 命令讲解

内嵌 `CommandList.html`，通过 `app-resource://` 协议加载，展示 Claude Code 所有命令和快捷键参考。

---

## 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                    渲染进程 (React 18)                    │
│  Setup / Dashboard / Sessions / AdvancedSettings / ...    │
│  xterm.js / Recharts / React Router                     │
├─────────────────────────────────────────────────────────┤
│                 preload.ts (contextBridge)               │
│          window.electronAPI.xxx() — 50+ 方法              │
├─────────────────────────────────────────────────────────┤
│                   主进程 (Electron 31)                    │
│  main.ts — 窗口 / 托盘 / IPC 路由 / 生命周期               │
│  services/ — 22 个服务模块                                │
│    ├── claude-detector.ts    .claude 目录检测              │
│    ├── env-manager.ts        环境变量读写                  │
│    ├── path-manager.ts       PATH 管理 + 资源路径          │
│    ├── shortcut-manager.ts   桌面快捷方式 (.lnk)           │
│    ├── deepseek-api.ts       DeepSeek API 客户端           │
│    ├── project-scanner.ts    项目/会话扫描                 │
│    ├── token-stats.ts        Token 统计 (增量缓存)         │
│    ├── conversation-parser.ts .jsonl 对话解析              │
│    ├── memory-manager.ts     记忆 CRUD + MEMORY.md 索引    │
│    ├── hooks-manager.ts      Hooks 配置 CRUD               │
│    ├── skills-manager.ts     Skills 目录管理               │
│    ├── plugins-manager.ts    Plugins 管理 (调用 CLI)       │
│    ├── mcp-manager.ts        MCP 服务器管理                │
│    ├── settings-manager.ts   settings.json 读写            │
│    ├── config-manager.ts     CCDS Helper 配置持久化        │
│    ├── backup.ts             .claude 备份/还原 ZIP         │
│    ├── diagnostics.ts        环境检测 (7 项)               │
│    ├── updater.ts            版本检查/下载/卸载             │
│    ├── terminal.ts           node-pty 终端会话管理         │
│    └── app-settings.ts       开机自启/终端偏好             │
├─────────────────────────────────────────────────────────┤
│                    Windows 系统层                         │
│  注册表 (HKCU\Environment) / PATH / .lnk / 文件系统        │
└─────────────────────────────────────────────────────────┘
```

### 技术栈

| 层 | 技术 |
|---|------|
| 桌面框架 | Electron 31 |
| 前端 | React 18 + TypeScript 5.5 |
| 路由 | React Router DOM 6 |
| 图表 | Recharts 2 |
| 终端 | xterm.js 6 + node-pty 1.1 |
| 构建 | electron-vite 2 + Vite 5 |
| 打包 | electron-builder 24 |
| 状态管理 | React Context + useReducer |
| 样式 | 内联样式 + CSS 变量全局主题 |
| 包管理 | npm |

---

## 项目结构

```
ccds-helper/
├── package.json                     # 项目配置 + electron-builder 打包配置
├── tsconfig.json                    # TypeScript 配置
├── electron-vite.config.ts          # electron-vite 构建配置
├── README.md                        # 本文件
├── resources/                       # 静态资源（打包时复制到 resources/）
│   ├── CCDS helper.ico              # 应用图标
│   ├── CCDS helper.png              # 任务栏/托盘图标
│   ├── claude.ico                   # Claude Code 快捷方式图标
│   ├── claude.exe                   # Claude Code 可执行文件（⚠️ 未包含在 GitHub 仓库中，见下方说明）
│   ├── CommandList.html             # 命令讲解页面
│   ├── permission_dialog.py         # 权限弹窗 Hook 脚本
│   └── idle_notify.py              # 空闲通知 Hook 脚本
├── electron/                        # Electron 主进程 (TypeScript)
│   ├── main.ts                      # 入口：窗口/托盘/IPC/生命周期 (~1500 行)
│   ├── preload.ts                   # 预加载脚本：contextBridge 暴露 IPC API
│   └── services/                    # 22 个服务模块
│       ├── app-settings.ts          # 系统设置 (注册表/配置)
│       ├── backup.ts                # 备份还原 (ZIP 打包)
│       ├── claude-detector.ts       # .claude 目录检测
│       ├── config-manager.ts        # JSON 配置持久化
│       ├── conversation-parser.ts   # .jsonl 对话解析
│       ├── deepseek-api.ts          # DeepSeek API (模型列表/余额)
│       ├── diagnostics.ts           # 环境检测 (7 项)
│       ├── env-manager.ts           # Windows 环境变量读写
│       ├── hooks-manager.ts         # Hooks 配置 CRUD
│       ├── mcp-manager.ts           # MCP 服务器管理
│       ├── memory-manager.ts        # 记忆 CRUD + MEMORY.md
│       ├── path-manager.ts          # PATH 管理 + 资源路径
│       ├── plugins-manager.ts       # 插件管理 (CLI 调用)
│       ├── project-scanner.ts       # 项目/会话扫描
│       ├── settings-manager.ts      # settings.json 读写
│       ├── shortcut-manager.ts      # 桌面快捷方式 (.lnk)
│       ├── skills-manager.ts        # Skills 目录管理
│       ├── terminal.ts              # node-pty 终端会话
│       ├── token-stats.ts           # Token 统计 (增量缓存)
│       └── updater.ts               # 更新/卸载
├── src/                             # React 渲染进程 (TypeScript + React)
│   ├── main.tsx                     # React 入口
│   ├── App.tsx                      # 路由 + 布局
│   ├── electron.d.ts                # ElectronAPI 类型定义 (~120 行)
│   ├── context/
│   │   └── AppContext.tsx           # 全局状态 (用户路径/模型/API Key)
│   ├── pages/                       # 12 个页面组件
│   │   ├── Setup.tsx                # 部署向导
│   │   ├── Dashboard.tsx            # 仪表盘
│   │   ├── Sessions.tsx             # 项目会话管理
│   │   ├── SessionDetail.tsx        # 会话详情 (聊天气泡)
│   │   ├── AdvancedSettings.tsx     # 高级设置 (8 个标签页)
│   │   ├── ModelSettings.tsx        # 模型/接口设置
│   │   ├── Diagnostics.tsx          # 环境检测
│   │   ├── Backup.tsx               # 备份/还原
│   │   ├── AppSettings.tsx          # 软件设置
│   │   ├── Update.tsx               # 更新/卸载
│   │   ├── Terminal.tsx             # 内置终端
│   │   └── CommandList.tsx          # 命令讲解
│   ├── components/                  # 共用组件
│   │   ├── Layout.tsx               # 侧边栏 + 内容区布局
│   │   ├── Sidebar.tsx              # 导航侧边栏
│   │   ├── Toast.tsx                # Toast 通知组件
│   │   ├── ChatBubble.tsx           # 聊天气泡
│   │   ├── ProjectSelector.tsx      # 项目选择器
│   │   ├── ScopeToggle.tsx          # 全局/项目级切换
│   │   ├── MemoryEditor.tsx         # 记忆编辑器
│   │   ├── HooksEditor.tsx          # Hooks 编辑器
│   │   ├── SkillsManager.tsx        # Skills 管理
│   │   └── PluginsManager.tsx       # Plugins 管理
│   └── utils/
│       ├── format.ts                # 数字/日期格式化
│       └── constants.ts             # 常量定义
├── dist-electron/                   # electron-vite 主进程构建输出
│   ├── main/
│   │   └── main.js                  # 编译后的主进程
│   └── preload/
│       └── preload.js               # 编译后的预加载脚本
├── dist/                            # Vite 渲染进程构建输出
│   └── renderer/
│       ├── index.html
│       └── assets/
├── release/                         # electron-builder 打包输出
│   ├── win-unpacked/                # 未打包的应用目录
│   └── CCDSHelperPortable.zip       # 便携版 ZIP
└── backups/                         # 用户创建的 .claude 备份
```

---

## 开发指南

### 环境准备

```bash
# 1. 安装 Node.js (推荐 18.x 或 20.x LTS)
# https://nodejs.org/

# 2. 克隆项目后安装依赖
cd ccds-helper
npm install

# 3. 确保 resources/ 目录下有必需的资源文件
#    - CCDS helper.ico        （包含在仓库中）
#    - CCDS helper.png        （包含在仓库中）
#    - claude.ico             （包含在仓库中）
#    - claude.exe             ⚠️ 未包含在仓库中，需自行下载
#    - CommandList.html       （包含在仓库中）
#    - permission_dialog.py   （包含在仓库中）
#    - idle_notify.py         （包含在仓库中）
#
# 4. 获取 claude.exe：
#    从 GitHub Releases 下载：
#    https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip
#    解压后将 claude.exe 放入 resources/ 目录
```

### 启动开发环境

```bash
npm run dev
```

启动后：
- 主进程和渲染进程并行构建（electron-vite）
- Electron 窗口自动打开，渲染进程加载 `http://localhost:5173`（Vite HMR）
- 开发工具（DevTools）自动打开
- 修改 `src/` 下文件 → 热更新
- 修改 `electron/` 下文件 → 自动重启主进程

### 构建与打包

```bash
# 仅构建（不打包）
npx electron-vite build

# 构建 + 打包为便携版 ZIP
npm run build

# 打包输出在 release/ 目录
#   - win-unpacked/   未打包的应用文件夹
#   - CCDSHelperPortable.zip  便携版 ZIP
```

### 资源文件说明

> ⚠️ **关于 claude.exe**：由于合规原因，GitHub 仓库的 `resources/` 目录中**未包含 `claude.exe`**。你需要在开发/打包前自行下载并放入 `resources/` 目录。

| 文件 | 用途 | 必须 | 仓库中包含 |
|------|------|------|-----------|
| `CCDS helper.ico` | 应用图标（窗口/任务栏） | ✅ | 是 |
| `CCDS helper.png` | 托盘图标（PNG 格式备用） | ✅ | 是 |
| `claude.ico` | Claude Code 桌面快捷方式图标 | ✅ | 是 |
| `claude.exe` | Claude Code 可执行文件 | ✅ | **否** |
| `CommandList.html` | 命令讲解页面内容 | 可选 | 是 |
| `permission_dialog.py` | 权限弹窗 Hook 脚本 | 可选 | 是 |
| `idle_notify.py` | 空闲通知 Hook 脚本 | 可选 | 是 |

**下载 claude.exe**：

```
https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip
```

解压后放入 `resources/` 目录即可。如果系统 PATH 中已有 `claude` 命令，CCDS Helper 在创建快捷方式时会自动通过 `where claude` 搜索定位。

---

## IPC 通信架构

渲染进程与主进程通过 `contextBridge` + `ipcMain.handle` / `ipcRenderer.invoke` 通信，全部异步（Promise-based）。

### IPC 通道一览

#### 部署相关

| 通道 | 方向 | 说明 |
|------|------|------|
| `detect-claude` | Renderer → Main | 检测 .claude 目录是否存在 |
| `deploy-claude` | Renderer → Main | 执行完整部署流程（异步 batch） |
| `get-deepseek-models` | Renderer → Main | 获取 DeepSeek 模型列表 |
| `get-deepseek-balance` | Renderer → Main | 查询 DeepSeek 账户余额 |

#### 仪表盘

| 通道 | 说明 |
|------|------|
| `get-overview` | 项目数 / 会话数 / Token 总览 |
| `get-token-trends` | Token 使用趋势（N 天） |
| `get-recent-sessions` | 最近 N 条会话 |

#### 会话管理

| 通道 | 说明 |
|------|------|
| `get-project-list` | 项目列表 |
| `get-session-list` | 指定项目会话列表 |
| `get-session-detail` | 会话完整对话 |
| `rename-session` | 重命名会话 |
| `get-project-token-stats` | 项目维度 Token 统计 |
| `archive-sessions` | 归档会话 |
| `restore-sessions` | 恢复归档会话 |
| `delete-sessions` | 删除会话 |
| `export-sessions` | 导出会话 ZIP |
| `import-sessions` | 导入会话 ZIP |
| `get-archived-sessions` | 获取归档列表 |
| `delete-project` | 删除项目 |

#### 高级设置

| 通道 | 说明 |
|------|------|
| `read-claude-md` / `write-claude-md` / `delete-claude-md` | CLAUDE.md CRUD |
| `list-memories` / `create-memory` / `update-memory` / `delete-memory` | Memory CRUD |
| `list-hooks` / `create-hook` / `update-hook` / `delete-hook` | Hooks CRUD |
| `setup-permission-hooks` | 一键配置弹窗 Hooks |
| `list-hook-scripts` / `read-hook-script` / `write-hook-script` / `import-hook-script` / `delete-hook-script` | Hook 脚本管理 |
| `list-skills` / `create-skill` / `read-skill` / `update-skill` / `delete-skill` / `open-skills-dir` | Skills CRUD |
| `list-plugins` / `install-plugin` / `uninstall-plugin` / `toggle-plugin` / `update-plugin` | Plugins 管理 |
| `create-plugin` | 创建新插件脚手架 |
| `list-marketplaces` / `add-marketplace` / `remove-marketplace` / `update-marketplace` | 市场管理 |
| `list-mcp` / `add-mcp` / `remove-mcp` | MCP 管理 |
| `list-styles` / `read-style` / `write-style` / `delete-style` | Output Styles CRUD |
| `read-keybindings` / `write-keybindings` | Keybindings 管理 |

#### 模型/设置

| 通道 | 说明 |
|------|------|
| `get-current-model` | 获取当前模型 |
| `set-model` | 切换模型 |
| `get-api-key` | 获取 API Key |
| `set-api-key` | 修改 API Key |

#### 实用工具

| 通道 | 说明 |
|------|------|
| `run-diagnostics` | 执行环境检测 |
| `get-claude-info` | 获取 .claude 目录信息 + 备份列表 |
| `create-backup` | 创建备份 |
| `export-backup` | 导出备份到其他目录 |
| `delete-backup` | 删除备份 |
| `get-app-settings` | 获取软件设置 |
| `set-close-to-tray` | 设置关闭托盘行为 |
| `create-claude-shortcut` | 创建 Claude Code 快捷方式 |
| `create-ccds-shortcut` | 创建 CCDS Helper 快捷方式 |
| `get-claude-versions` | 获取版本信息 |
| `cleanup-env-vars` / `cleanup-claude-dir` / `cleanup-claude-exe` / `cleanup-path` | 分步卸载 |
| `download-claude-exe` | 下载 claude.exe |
| `setup-env-vars` | 快速设置环境变量 |
| `open-in-claude` | 在 Claude Code 中打开会话 |
| `open-backup-folder` / `open-homedir` / `open-claude-exe-dir` | 打开系统文件夹 |
| `open-external` | 外部链接 |
| `read-command-list` | 读取命令讲解 HTML |
| `select-dir` | 打开目录选择对话框 |
| `get-app-icon` | 获取应用图标 base64 |

#### 终端

| 通道 | 说明 |
|------|------|
| `start-terminal` | 启动终端 |
| `terminal-input` | 终端输入 |
| `terminal-resize` | 终端尺寸变化 |
| `terminal-restart` | 重启终端（切换目录） |
| `terminal-state` | 获取终端状态 |
| `terminal-set-resume` | 设置待恢复会话 ID |

#### 事件推送 (Main → Renderer)

| 通道 | 说明 |
|------|------|
| `update-progress` | 更新下载进度 |
| `terminal-data` | 终端数据输出 |
| `navigate` | 页面导航 |

---

## 数据与缓存策略

### Token 统计缓存

为避免每次全量扫描 `.jsonl` 文件，在项目目录下维护 `.ccds-cache.json`：

```json
{
  "lastScanTime": "2026-05-25T10:00:00Z",
  "files": {
    "uuid-xxx.jsonl": {
      "mtime": 1234567890,
      "tokens": {
        "input": 1000,
        "output": 500,
        "cache_read": 200
      }
    }
  }
}
```

**增量扫描策略**：比对文件 `mtime`，只重新计算变更过的文件，其余从缓存读取。

### 会话命名规则

1. 优先取 `.jsonl` 中的 `customTitle`（用户自定义标题）
2. 其次取 `aiTitle`（AI 自动生成标题）
3. 最后取 `lastPrompt`（截断到 30 字符）

### 项目路径命名

`.claude\projects\` 下的目录名规则：路径中的 `\` `/` 替换为 `--`，去掉冒号。

例如：`C:\Users\ljc\Work` → `C--Users-ljc--Work`

---

## 打包部署

### 便携版 ZIP

```bash
npm run build
```

输出：
- `release/win-unpacked/` — 未打包的应用目录（可直接运行）
- `release/CCDSHelperPortable.zip` — 便携版 ZIP，解压即用

### 打包配置 (package.json → build)

```json
{
  "appId": "com.ccds.helper",
  "productName": "CCDSHelper",
  "asarUnpack": ["**/*.node"],
  "extraResources": [{ "from": "resources/", "to": "." }],
  "win": {
    "icon": "resources/CCDS helper.ico",
    "target": [{ "target": "zip", "arch": ["x64"] }]
  }
}
```

- `asarUnpack: ["**/*.node"]` — node-pty 原生模块必须解包
- `extraResources` — 将 `resources/` 目录内容复制到 ASAR 外部 `resources/` 路径，运行时通过 `process.resourcesPath` 访问

---

## 常见问题

### Q: 部署后桌面没有 Claude Code 快捷方式？

部署流程使用与"软件设置 → 创建 Claude Code 快捷方式"完全相同的逻辑：
1. 先查 `claude.exe` 是否在应用目录中
2. 再执行 `where claude` 全局搜索
3. 从注册表读取真实桌面路径（兼容中文系统）
4. 使用 PowerShell + WScript.Shell 创建 `.lnk`

如果仍然失败，请在软件设置中手动点击「创建」按钮。

### Q: 为什么 GitHub 仓库里没有 claude.exe？

出于合规原因，`resources/claude.exe` 未包含在 GitHub 仓库中。你需要自行下载：

```
https://github.com/anthropics/claude-code/releases/latest/download/claude-win32-x64.zip
```

解压后将 `claude.exe` 放入 `resources/` 目录，或放置到任意系统 PATH 目录中（CCDS Helper 会自动通过 `where claude` 搜索定位）。

### Q: 支持哪些操作系统？

**Windows 10** 和 **Windows 11**（64 位）。不支持 Windows 7 / 8 / 8.1，不支持 32 位系统，不支持 macOS / Linux。

### Q: 内置终端无响应？

node-pty 需要 Visual C++ 运行时。如果终端启动失败，请安装 [VC++ Redistributable](https://aka.ms/vs/17/release/vc_redist.x64.exe)。

### Q: 权限弹窗 Hooks 不工作？

需要系统安装 Python 且 `python` 命令可用。如果未安装 Python，Hook 执行失败时自动放行（不阻塞操作）。

### Q: 如何迁移到新电脑？

1. 在旧电脑上使用备份功能将 `.claude` 打包为 ZIP
2. 导出备份到 U 盘
3. 在新电脑上解压 CCDSHelper.zip
4. 按「备份还原 → 手动还原指南」将 `.claude` 复制到用户目录

### Q: API Key 存在哪里？

通过 `setx` 写入 Windows 用户级环境变量 `ANTHROPIC_AUTH_TOKEN`（`HKCU\Environment` 注册表）。CCDS Helper 本身不存储 API Key。

---

## 更新日志

### v1.1.6 (2026-05-31)

- **新增**：部署向导模型选择验证（红色错误提示）
- **新增**：环境检测增加 `claude.exe` PATH 项
- **修复**：部署完成后 `claude.exe` 快捷方式未创建（提取共用搜索逻辑）
- **修复**：部署流程阻塞主进程（批量改为 3 次异步 exec）
- **修复**：关闭窗口后进程残留（退出时 kill PTY）
- **修复**：开机自启注册表路径格式错误
- **修复**：`cleanupClaudeExe` 全磁盘搜索 `claude.exe`
- **修复**：备份还原 ZIP 路径大小写问题
- **改动**：更新页面改为浏览器下载 + 手动替换指南
- **改动**：备份页面改为手动还原指南
- **改动**：移除开机自启功能
- **改动**：移除一键修复功能
- **改动**：移除部署流程中的 BAT 文件生成

---

## 许可证

本项目仅供个人学习与研究使用。

---

**CCDS Helper** — 让 Claude Code + DeepSeek 触手可及。
