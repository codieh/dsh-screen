import assert from 'node:assert/strict'
import test from 'node:test'
import { createHost, makeFrame } from './harness.js'

const privateApp = { app: 'Private', bundleId: 'test.private', pid: 5, windowId: 10, title: 'Private work' }
const editor = { app: 'Editor', bundleId: 'test.editor', pid: 1, windowId: 1, title: 'Code' }

test('excluded foreground apps emit no screenshots, observations or model input and switching back resumes capture', async (t) => {
  const h = await createHost({ config: { excludedApps: ['test.private'] } }); t.after(h.dispose)
  h.setScreen(0, privateApp); await h.trail.start(); await h.advance(300000)
  assert.equal(h.state().captures, 0); assert.equal(h.state().observations.length, 0)
  assert.equal(h.requests.length, 0); assert.equal([...h.files.keys()].some((file) => file.endsWith('.jpg')), false)
  assert.equal(h.state().running, true); assert.equal(h.state().excludedApp, 'Private'); assert.equal(h.state().selfExcluded, false)
  await h.frame(255, { context: editor }); await h.advance(300000)
  assert.equal(h.state().excludedApp, null); assert.equal(h.state().records.length, 1)
  assert.equal(h.requests.length, 1); assert.equal(h.requests[0].observations[0].context.bundleId, undefined)
})

test('saving the list changes only future capture and preserves the old queue, current analysis and session', async (t) => {
  const h = await createHost({ hold: true }); t.after(h.dispose)
  h.setScreen(0, privateApp); await h.trail.start(); await h.advance(300000)
  const controller = h.trail.controller; const session = h.trail.analysisSessionId; const observation = h.state().observations[0]
  await h.trail.setExcludedApps(['test.private'])
  assert.equal(h.trail.controller, controller); assert.equal(controller.signal.aborted, false)
  assert.equal(h.trail.analysisSessionId, session); assert.equal(h.state().observations[0].id, observation.id)
  await h.frame(255); assert.equal(h.state().observations.length, 1)
  h.release(); await h.settle(); assert.equal(h.state().records.length, 1)
  await h.trail.setExcludedApps([]); await h.frame(255)
  assert.equal(h.state().observations.length, 2)
})

test('no backend list filter is applied to an already captured frame', async (t) => {
  const h = await createHost({ config: { excludedApps: ['test.private'] } }); t.after(h.dispose)
  h.setScreen(0, editor); await h.trail.start(); await h.settle()
  const frame = makeFrame(255, privateApp, 1700000001000)
  await h.trail.enqueue(frame)
  assert.ok(h.state().observations.some((item) => item.context.bundleId === 'test.private'))
})

test('exclusion settings persist, validate and do not publish changes when saving fails', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.setExcludedApps([' test.private ', 'test.private'])
  assert.deepEqual(h.state().excludedApps, ['test.private'])
  const restored = await createHost({ history: h.snapshot() }); t.after(restored.dispose)
  assert.deepEqual(restored.source.excludedApps, ['test.private'])
  for (const value of [null, 'test.private', [''], [1]]) await assert.rejects(h.trail.setExcludedApps(value), /non-empty application IDs/)
  const save = h.trail.store.save.bind(h.trail.store)
  h.trail.store.save = (args) => { if (args.settings?.excludedApps) throw new Error('disk failed'); return save(args) }
  await assert.rejects(h.trail.setExcludedApps(['test.editor']), /disk failed/)
  assert.deepEqual(h.state().excludedApps, ['test.private']); assert.deepEqual(h.source.excludedApps, ['test.private'])
  h.trail.store.save = save
})

test('excluded idle samples cannot extend the previous observation and manual capture is refused', async (t) => {
  const h = await createHost({ config: { excludedApps: ['test.private'] } }); t.after(h.dispose)
  h.setScreen(0, editor); await h.trail.start(); await h.settle()
  const at = h.state().observations[0].lastSeenAt
  h.setScreen(0, privateApp); await h.presence('idle', 20000)
  assert.equal(h.state().observations[0].lastSeenAt, at)
  await assert.rejects(h.trail.manualCapture(), { code: 'APP_EXCLUDED' })
  assert.equal(h.state().observations.length, 1)
  await h.frame(0, { context: editor })
  assert.equal(h.state().observations.length, 2)
})
