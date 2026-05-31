import { writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { getClaudeExePath } from './path-manager'

/** 生成一键启动 Claude Code 的 bat 文件 */
export function generateLaunchBat(): string {
  const homeDir = homedir()
  const claudePath = getClaudeExePath()
  const batPath = join(homeDir, '启动ClaudeCode.bat')

  const content = `@echo off
cd /d "${homeDir}"
echo 正在启动 Claude Code...
echo.
"${claudePath}"
echo.
echo Claude Code 已退出。
pause
`

  writeFileSync(batPath, content, 'utf-8')
  return batPath
}

/** 生成在 C:\Users\用户名 下自动输入 claude 的 bat（用于首次启动创建 .claude） */
export function generateAutoLaunchBat(): string {
  const homeDir = homedir()
  const claudePath = getClaudeExePath()
  const batPath = join(homeDir, '首次启动ClaudeCode.bat')

  const content = `@echo off
cd /d "${homeDir}"
echo 首次启动 Claude Code，正在初始化...
echo 请输入: claude
echo.
start "" "${claudePath}"
`

  writeFileSync(batPath, content, 'utf-8')
  return batPath
}
