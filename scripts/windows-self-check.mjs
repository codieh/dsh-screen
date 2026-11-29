import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { decodeFrame } from '../dist/capture.js'

if (process.platform !== 'win32') throw new Error('Windows native self-test requires Windows')
if (!process.env.SystemRoot) throw new Error('SystemRoot is missing')
const executable = path.win32.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
const script = fileURLToPath(new URL('../native/capture-windows.ps1', import.meta.url))
const { stdout } = await promisify(execFile)(executable, ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', script, '-SelfTest'], {
  timeout: 60000, windowsHide: true,
})
const result = JSON.parse(stdout.trim())
assert.equal(result.ok, true)
const frame = decodeFrame(result.frame)
assert.equal(frame.context.app, 'SelfTest')
console.log(JSON.stringify({ ok: true, platform: 'win32', width: frame.thumbnail.width, height: frame.thumbnail.height, capturedDesktop: false }))
