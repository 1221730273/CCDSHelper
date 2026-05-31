import { useState } from 'react'

const HELP: Record<string, { title: string; intro: string; example: string }> = {
  prompt: {
    title: 'Prompt 设置',
    intro: 'CLAUDE.md 是 Claude Code 的静态指令文件，每次会话必定加载。在这里编辑全局或项目级的 CLAUDE.md，Claude 在启动对话时会自动读取其中的指令作为行为准则。',
    example: '在 CLAUDE.md 中写入："所有代码使用 TypeScript，不要用 JavaScript。" 然后开一个对话让 Claude 写函数，它会自动用 TS。'
  },
  memory: {
    title: 'Memory 记忆系统',
    intro: '记忆是 Claude Code 的持久化知识库，跨会话保存你的偏好、项目信息和外部资源指针。\
\
四种类型：\
· 用户(user) — 你是谁、什么技能水平\
· 反馈(feedback) — 你纠正过的做法规矩\
· 项目(project) — 决策、里程碑、背景\
· 参考(reference) — 外部系统链接',
    example: '新建一条 user 类型记忆，正文写："用户叫张三，是后端开发，React 新手。解释前端概念时用后端类比。" \
下次对话 Claude 会自动用后端术语解释前端概念。'
  },
  hooks: {
    title: 'Hooks 事件钩子',
    intro: 'Hooks 在 Claude Code 生命周期的关键节点触发自动操作。比如：\
· 执行 Bash 命令前弹自定义确认框\
· 文件编辑后自动格式化\
· Claude 空闲时发桌面通知\
\
配置格式：事件名 → matcher（匹配哪些工具）→ 处理器（脚本/HTTP/Prompt）',
    example: '新建 PreToolUse hook，matcher 填 Bash，type 选 command，命令填一个 Python 脚本路径。之后每次 Claude 要执行 Bash 命令时，你的脚本会自动运行来决定放行还是阻止。'
  },
  skills: {
    title: 'Skills 自定义技能',
    intro: 'Skill 是一个包含 SKILL.md 的目录，扩展 Claude 的能力。创建后 Claude 根据描述自动调用，或你手动输入 /skill名 触发。\
\
目录结构：{skill名}/SKILL.md + 可选的 脚本/模板/参考文档',
    example: '新建 Skill 叫 my-commit，disable-model-invocation 勾上（只能手动调用）。正文写："1. 查看 git diff 2. 生成 commit message 3. git commit"。保存后在 Claude Code 中输入 /my-commit 即可一键提交。'
  },
  plugins: {
    title: 'Plugins 插件管理',
    intro: '插件是包含 skills/hooks/agents/MCP 服务器的组件包，可以从市场安装或自己创建。安装后自动加载所有组件。\
\
三种范围：\
· 全局(user) — 所有项目可用\
· 项目(project) — 团队共享\
· 本地(local) — 仅自己',
    example: '点"安装插件"，输入 github@claude-plugins-official 安装 GitHub 插件。然后输入 /github:list_prs 查看 PR 列表。'
  },
  mcp: {
    title: 'MCP 服务器',
    intro: 'MCP (Model Context Protocol) 让 Claude Code 连接外部工具和数据源。添加 HTTP 或本地 stdio 服务器，Claude 就能直接操作数据库、问题追踪器、API 等。\
\
两种类型：\
· HTTP — 远程服务器，如 GitHub、Sentry\
· Stdio — 本地进程，如 npx 启动的数据库工具',
    example: '添加 HTTP 服务器：名称填 sentry，URL 填 https://mcp.sentry.dev/mcp。然后在 Claude Code 中运行 /mcp 完成 OAuth 认证。之后可以问"最近 24 小时有什么错误？"'
  },
  styles: {
    title: 'Output Styles',
    intro: '输出样式定义了 Claude 回复时使用的"语气和风格"。\
每个样式是一个 markdown 文件，存放在 .claude/output-styles/ 目录下。\
\
在 Claude Code 中使用 /style {样式名} 切换，Claude 会按照样式文件中写的指令来调整回复方式。',
    example: '新建样式名为 explanatory，正文写："Always explain the reasoning behind your code decisions. Break down complex concepts step by step."\
保存后在 Claude Code 中输入 /style explanatory，之后 Claude 的所有回复都会变成详细解释模式。'
  },
  keys: {
    title: 'Keybindings',
    intro: '键盘快捷键配置文件，位于 ~/.claude/keybindings.json。\
\
格式是 JSON 对象，内含 bindings 数组。每个元素指定 context（上下文）和按键映射。\
支持多键序列如 "esc esc"（空格分隔），也支持 Ctrl/Alt/Shift 修饰键。\
\
常用 contexts: Global, Chat, Autocomplete, Confirmation, Settings, Scroll 等。',
    example: '在编辑器中写入：{\n  "bindings": [\n    {\n      "context": "Chat",\n      "bindings": {\n        "ctrl+s": "chat:search",\n        "ctrl+e": "chat:externalEditor"\n      }\n    }\n  ]\n}\n保存后自动生效，无需重启。设置 null 可取消绑定已有快捷键。'
  }
}

export default function HelpModal({ tab, onClose }: { tab: string; onClose: () => void }) {
  const h = HELP[tab]
  if (!h) return null

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)', animation: 'fadeIn 0.15s ease-out' }}
      onClick={onClose}>
      <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.18)', width: 460, maxHeight: '80vh', overflowY: 'auto', padding: '28px 32px', animation: 'scaleIn 0.15s ease-out' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ fontWeight: 600, fontSize: 17, marginBottom: 12 }}>{h.title}</div>
        <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 16 }}>{h.intro}</div>
        <div style={{ background: '#f8fafc', borderRadius: 8, padding: '14px 16px', borderLeft: '3px solid #3b82f6' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#3b82f6', marginBottom: 6 }}>使用示例</div>
          <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{h.example}</div>
        </div>
        <button className="btn-secondary" onClick={onClose} style={{ marginTop: 16, width: '100%' }}>关闭</button>
      </div>
      <style>{`@keyframes fadeIn{from{opacity:0}to{opacity:1}} @keyframes scaleIn{from{transform:scale(0.92);opacity:0}to{transform:scale(1);opacity:1}}`}</style>
    </div>
  )
}
