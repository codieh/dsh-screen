import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { createPlatformCapture } from '../dist/platform.js'
import { WindowsCapture } from '../dist/windows-capture.js'
import { MacCapture } from '../dist/capture.js'

const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(setImmediate) }
function frame() {
  const jpeg = Buffer.from([255, 216, 1, 2, 255, 217])
  return { type: 'frame', at: Date.now(), context: { app: 'Editor', title: 'Code', pid: 123, windowId: 5 }, width: 1, height: 1,
    jpeg: jpeg.toString('base64'), rgba: Buffer.from([10, 20, 30, 255]).toString('base64'), imageId: createHash('sha256').update(jpeg).digest('hex') }
}
function helper(mode = 'frame') {
  const children = []; const frames = []; const errors = []; const presence = []
  const options = { root: '/unused', sampleIntervalSec: 15, maxDimension: 1200, log() {},
    onFrame: (value) => frames.push(value), onError: (value) => errors.push(value), onPresence: (value) => presence.push(value),
    spawnProcess: (command, args, spawnOptions) => {
      const child = new EventEmitter(); child.stdout = new EventEmitter(); child.stderr = new EventEmitter()
      child.stdin = new EventEmitter(); child.commands = []
      child.stdin.write = (line, callback) => { child.commands.push(JSON.parse(line)); callback() }
      let closed = false
      child.kill = () => { if (!closed) { closed = true; queueMicrotask(() => child.emit('close', 0)) } }
      child.send = (value) => child.stdout.emit('data', `${JSON.stringify(value)}\n`)
      child.command = command; child.args = args; child.spawnOptions = spawnOptions; children.push(child)
      setImmediate(() => {
        if (closed) return
        child.send({ type: 'ready', platform: 'win32', displayId: 'primary', sampleIntervalSec: 15 })
        if (mode === 'frame') child.send(frame())
        if (mode === 'excluded') child.send({ type: 'excluded', at: Date.now(), context: { title: 'Harness [dsh-screen-trail]' } })
      })
      return child
    } }
  const capture = new WindowsCapture(options)
  capture.binary = async () => 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
  return { options, capture, children, frames, errors, presence }
}

test('platform selection uses Windows capture on win32, Swift on macOS and rejects unsupported systems', () => {
  const { options } = helper()
  assert.ok(createPlatformCapture(options, 'win32') instanceof WindowsCapture)
  assert.ok(createPlatformCapture(options, 'darwin') instanceof MacCapture)
  assert.throws(() => createPlatformCapture(options, 'linux'), { code: 'UNSUPPORTED_PLATFORM' })
})

test('Windows uses one hidden PowerShell process and safely passes script paths and interval arguments', async () => {
  const h = helper(); await h.capture.start(); await settle()
  await h.capture.start()
  assert.equal(h.children.length, 1); assert.equal(h.frames.length, 1)
  const child = h.children[0]
  assert.ok(child.args.includes('-NoProfile')); assert.ok(child.args.includes('-NonInteractive')); assert.ok(child.args.includes('-STA'))
  assert.equal(child.args[child.args.indexOf('-SampleIntervalSec') + 1], '15')
  assert.equal(child.args[child.args.indexOf('-Dimension') + 1], '1200')
  assert.equal(child.args[child.args.indexOf('-File') + 1], h.capture.script)
  assert.equal(child.spawnOptions.windowsHide, true); assert.equal(child.args.includes('--dimension=1200'), false)
  h.capture.stop(); await settle(); assert.equal(h.errors.length, 0)
})

test('Windows single capture shares frame validation and releases its process', async () => {
  const h = helper(); const result = await h.capture.once(); await settle()
  assert.equal(result.context.app, 'Editor'); assert.ok(h.children[0].args.includes('-Once'))
  assert.equal(h.capture.jobs.size, 0)
})

test('Windows own panel is excluded without saving a screenshot', async () => {
  const h = helper('excluded'); await h.capture.start(); await settle()
  assert.equal(h.frames.length, 0); assert.equal(h.presence.at(-1).type, 'excluded')
  h.capture.stop(); await settle()
  const once = helper('excluded'); await assert.rejects(once.capture.once(), { code: 'SELF_SURFACE' }); await settle()
})

test('Windows lock waits and unlock schedules only one process rebuild; pause cancels it', async () => {
  const h = helper(); const timers = new Map(); let next = 0
  h.capture.setTimer = (fn) => { const key = ++next; timers.set(key, fn); return key }
  h.capture.clearTimer = (key) => timers.delete(key)
  await h.capture.start(); await settle()
  const child = h.children[0]
  child.send({ type: 'waiting', at: Date.now(), reason: 'desktop-unavailable' })
  assert.equal(h.capture.state, 'waiting')
  child.send({ type: 'wake', at: Date.now(), reason: 'desktop-available' })
  child.send({ type: 'wake', at: Date.now(), reason: 'desktop-available' })
  assert.equal(timers.size, 1)
  const callback = [...timers.values()][0]; timers.clear(); callback(); await settle()
  assert.equal(h.children.length, 2); assert.equal(h.capture.state, 'ready')
  h.children[1].send({ type: 'waiting', at: Date.now(), reason: 'desktop-unavailable' })
  h.children[1].send({ type: 'wake', at: Date.now(), reason: 'desktop-available' })
  const stale = [...timers.values()][0]; h.capture.stop(); stale(); await settle()
  assert.equal(h.children.length, 2); assert.equal(h.capture.state, 'stopped')
})

test('Windows native errors preserve their code and are reported to the recovery owner', async () => {
  const h = helper(); await h.capture.start(); await settle()
  h.children[0].send({ type: 'error', message: 'CopyFromScreen failed', domain: 'WindowsCapture', code: 5 })
  await settle()
  assert.equal(h.capture.state, 'failed'); assert.equal(h.errors.length, 1)
  assert.equal(h.errors[0].domain, 'WindowsCapture'); assert.equal(h.errors[0].code, 5)
})

test('Windows passes initial exclusions safely and updates the same process through stdin', async () => {
  const h = helper()
  const apps = ['win32:c:\\用户 文档\\private.exe']
  await h.capture.setExcludedApps(apps)
  await h.capture.start(); await settle()
  const child = h.children[0]
  const encoded = child.args[child.args.indexOf('-ExcludedAppsBase64') + 1]
  assert.deepEqual(JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')), apps)
  await h.capture.setExcludedApps([])
  assert.deepEqual(child.commands, [{ type: 'set-excluded-apps', apps: [] }])
  assert.equal(h.children.length, 1)
  assert.ok(h.capture.applicationArguments().includes('-ListApps'))
  assert.ok(!h.capture.applicationArguments().includes('--list-apps'))
  h.capture.stop(); await settle()
})

test('Windows single capture reports application exclusions distinctly from own panel', async () => {
  const h = helper('none'); const capture = h.capture.once(); await settle()
  h.children[0].send({ type: 'excluded', reason: 'app-list', at: Date.now(), context: { app: 'Mail' } })
  await assert.rejects(capture, { code: 'APP_EXCLUDED' }); await settle()
  assert.equal(h.frames.length, 0)
})

test('native UTF-8 frame protocol preserves titles split across stdout chunks', async () => {
  const h = helper('none'); await h.capture.start(); await settle()
  const message = frame(); message.context.title = '中文标题'
  const bytes = Buffer.from(JSON.stringify(message) + '\n')
  const boundary = bytes.indexOf(Buffer.from('中文')) + 1
  h.children[0].stdout.emit('data', bytes.subarray(0, boundary))
  h.children[0].stdout.emit('data', bytes.subarray(boundary))
  assert.equal(h.frames[0].context.title, '中文标题')
  h.capture.stop(); await settle()
})

test('Windows exclusion channel errors fail visibly and reach the recovery owner', async () => {
  const h = helper(); await h.capture.start(); await settle()
  h.children[0].stdin.emit('error', new Error('broken exclusion input'))
  await settle()
  assert.equal(h.capture.state, 'failed')
  assert.equal(h.errors[0].message, 'broken exclusion input')
})
