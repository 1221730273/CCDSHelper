import { execSync } from 'child_process'
import { homedir } from 'os'
import { join } from 'path'

/** 创建桌面快捷方式 */
export function createShortcut(
  targetPath: string,
  shortcutName: string,
  iconPath: string,
  workingDir?: string
): { success: boolean; desktopPath: string } {
  const desktopDir = join(homedir(), 'Desktop')
  const shortcutPath = join(desktopDir, `${shortcutName}.lnk`)

  const wd = workingDir || homedir()
  const ps = `
$ws = New-Object -ComObject WScript.Shell
$s = $ws.CreateShortcut("${shortcutPath.replace(/\\/g, '\\\\')}")
$s.TargetPath = "${targetPath.replace(/\\/g, '\\\\')}"
$s.WorkingDirectory = "${wd.replace(/\\/g, '\\\\')}"
$s.IconLocation = "${iconPath.replace(/\\/g, '\\\\')}"
$s.Save()
Write-Output "OK"
`

  try {
    execSync(`powershell -Command "${ps.replace(/"/g, '\\"')}"`, { encoding: 'utf-8' })
    return { success: true, desktopPath: shortcutPath }
  } catch (e: any) {
    return { success: false, desktopPath: '' }
  }
}

/** 创建 CCDS Helper 自身的桌面快捷方式 */
export function createSelfShortcut(exePath: string, iconPath: string): boolean {
  const result = createShortcut(exePath, 'CCDS Helper', iconPath)
  return result.success
}
