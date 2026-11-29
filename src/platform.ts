import { MacCapture } from './capture.js'
import { WindowsCapture } from './windows-capture.js'
import type { CaptureOptions, CaptureController } from './types.js'

export function createPlatformCapture(options: CaptureOptions, platform: NodeJS.Platform = process.platform): CaptureController {
  if (platform === 'darwin') return new MacCapture(options)
  if (platform === 'win32') return new WindowsCapture(options)
  throw Object.assign(new Error(`Screen Trail does not support capture on ${platform}`), { code: 'UNSUPPORTED_PLATFORM' })
}
