import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NativeCapture } from './capture.js'

/** 单个 PowerShell 进程持续采样；不启动额外命令逐帧截屏或转换。 */
export class WindowsCapture extends NativeCapture {
  readonly script = fileURLToPath(new URL('../native/capture-windows.ps1', import.meta.url))
  async binary(): Promise<string> {
    const systemRoot = process.env.SystemRoot
    if (!systemRoot) throw new Error('Windows SystemRoot is missing')
    const binary = path.win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    await fs.access(binary); await fs.access(this.script)
    return binary
  }
  protected arguments(single: boolean): string[] {
    // ExecutionPolicy 仅作用于子进程，不修改用户或机器的 PowerShell 配置。
    return ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', this.script,
      '-Dimension', String(this.maxDimension), '-SampleIntervalSec', String(this.sampleIntervalSec),
      '-ExcludedAppsBase64', Buffer.from(JSON.stringify(this.excludedApps)).toString('base64'), ...(single ? ['-Once'] : [])]
  }
  applicationArguments(): string[] {
    return ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', this.script, '-ListApps']
  }
}
