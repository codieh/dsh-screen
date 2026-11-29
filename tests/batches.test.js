import assert from 'node:assert/strict'
import test from 'node:test'
import { BatchClock } from '../dist/batches.js'
import { createHost, makeFrame } from './harness.js'

const START = 1700000000000
const minute = 60000
const windowOf = (h) => h.state().lastAnalysis.batchWindow

test('clock uses half-open windows, skips empty periods and round-trips explicit cutoffs', () => {
  const clock = new BatchClock(); clock.begin(0, 5 * minute)
  assert.deepEqual(clock.window(5 * minute), { start: 5 * minute, end: 10 * minute })
  clock.begin(9 * minute, 5 * minute)
  assert.deepEqual(clock.window(6 * minute), { start: 5 * minute, end: 9 * minute })
  assert.deepEqual(clock.window(9 * minute), { start: 9 * minute, end: 14 * minute })
  const restored = new BatchClock(clock.state)
  assert.deepEqual(restored.window(9 * minute), clock.window(9 * minute))
  assert.throws(() => new BatchClock({ segments: [{ start: 0, period: 0 }] }), /invalid/)
})

test('manual analysis closes the current window and resets the next five minutes', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); await h.advance(3 * minute)
  h.trail.pumpAnalysis(true); await h.settle()
  assert.deepEqual(windowOf(h), { start: START, end: START + 3 * minute })
  await h.frame(255); await h.advance(5 * minute - 501)
  assert.equal(h.requests.length, 1)
  await h.advance(1)
  assert.equal(h.requests.length, 2)
  assert.deepEqual(windowOf(h), { start: START + 3 * minute, end: START + 8 * minute })
})

test('nine minutes of backlog remain two ordered requests, even when analysed manually', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); h.trail.analysisEnabled = false
  await h.advance(2 * minute); await h.frame(255)
  await h.advance(4 * minute); await h.frame(0)
  await h.advance(3 * minute - 1000)
  h.trail.analysisEnabled = true; h.trail.pumpAnalysis(true); await h.settle()
  assert.equal(h.requests.length, 2)
  const starts = h.requests.map((request) => request.observations.map((item) => item.at))
  assert.equal(starts[0].length, 2); assert.equal(starts[1].length, 1)
  assert.deepEqual(windowOf(h), { start: START + 5 * minute, end: START + 9 * minute })
  assert.equal(new Set(h.requests.map((request) => request.sessionId)).size, 1)
})

test('manual analysis during an active model request seals and resets the next window immediately', async (t) => {
  const h = await createHost({ hold: true, config: { analysisWindowSec: 30 } }); t.after(h.dispose)
  await h.trail.start(); await h.advance(30000)
  const controller = h.trail.controller
  await h.frame(255); await h.advance(9500)
  h.trail.pumpAnalysis(true)
  assert.equal(h.trail.controller, controller); assert.equal(controller.signal.aborted, false)
  h.release(); await h.settle()
  assert.equal(h.requests.length, 2)
  assert.deepEqual(windowOf(h), { start: START + 30000, end: START + 40000 })
  await h.frame(0); await h.advance(29500)
  assert.equal(h.requests.length, 3)
  assert.deepEqual(windowOf(h), { start: START + 40000, end: START + 70000 })
})

test('excluded time does not extend the first window or postpone the next request', async (t) => {
  const h = await createHost({ config: { excludedApps: ['test.private'] } }); t.after(h.dispose)
  h.setScreen(0, { bundleId: 'test.private', app: 'Private', title: 'Private' })
  await h.trail.start(); await h.advance(4 * minute)
  await h.frame(255, { context: { bundleId: 'test.editor', app: 'Editor', title: 'Editor' } })
  await h.advance(minute - 500)
  assert.equal(h.requests.length, 1)
  assert.deepEqual(windowOf(h), { start: START, end: START + 5 * minute })
})

test('a delayed metadata lookup cannot leak later static visibility into a sealed batch', async (t) => {
  const h = await createHost({ config: { analysisWindowSec: 30 } }); t.after(h.dispose)
  let release
  h.ctx.llm.resolveModelInfo = () => new Promise((resolve) => { release = resolve })
  await h.trail.start(); await h.presence('idle', 29000); await h.advance(1000)
  await h.presence('idle', 10000)
  release({ inputModalities: ['image'] }); await h.settle()
  assert.equal(h.requests.length, 1)
  assert.equal(h.requests[0].observations[0].lastSeenAt, '2023-11-15 06:13:49')
  assert.ok(h.state().observations[0].lastSeenAt > START + 30000)
})

test('nine minutes of one static image are clipped to the first five-minute input without extra screenshots', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); h.trail.analysisEnabled = false
  await h.presence('idle', 9 * minute)
  h.trail.analysisEnabled = true; h.trail.pumpAnalysis(true); await h.settle()
  assert.equal(h.state().captures, 1); assert.equal(h.requests.length, 1)
  assert.equal(h.requests[0].observations[0].lastSeenAt, '2023-11-15 06:18:20')
  assert.deepEqual(windowOf(h), { start: START, end: START + 5 * minute })
})

test('a sample exactly on the boundary belongs to the following batch', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); await h.frame(255, { elapsed: 5 * minute })
  assert.equal(h.requests.length, 1); assert.equal(h.requests[0].observations.length, 1)
  await h.advance(5 * minute)
  assert.equal(h.requests.length, 2); assert.equal(h.requests[1].observations.length, 1)
  assert.deepEqual(windowOf(h), { start: START + 5 * minute, end: START + 10 * minute })
})

test('automatic capture recovery preserves the original clock', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); await h.advance(2 * minute)
  h.source.fail(); await h.advance(3 * minute)
  assert.equal(h.requests.length, 1)
  assert.deepEqual(windowOf(h), { start: START, end: START + 5 * minute })
})

test('a failed batch retries the same bounded inputs while later work waits separately', async (t) => {
  const h = await createHost({ config: { analysisWindowSec: 30 }, reply: ({ requests, observations }) => requests.length === 1 ? '{' : {
    activities: [{ images: observations.map((item) => item.number), activity: '工作', summary: '继续工作' }] } }); t.after(h.dispose)
  await h.trail.start(); await h.advance(30000)
  await h.frame(255); await h.advance(500)
  assert.equal(h.requests.length, 2)
  assert.deepEqual(h.requests[0].observations, h.requests[1].observations)
  assert.deepEqual(windowOf(h), { start: START, end: START + 30000 })
  await h.advance(29000)
  assert.equal(h.requests.length, 3)
  assert.deepEqual(windowOf(h), { start: START + 30000, end: START + 60000 })
})

test('pause seals old work and resume starts a separate new clock', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); await h.advance(2 * minute)
  h.trail.pause(); await h.advance(7 * minute)
  await h.trail.start(); await h.settle()
  assert.equal(h.requests.length, 1)
  assert.deepEqual(windowOf(h), { start: START, end: START + 2 * minute })
  await h.advance(5 * minute)
  assert.equal(h.requests.length, 2)
  assert.deepEqual(windowOf(h), { start: START + 9 * minute, end: START + 14 * minute })
})

test('restart preserves the old manually sealed batch independently of new work', async (t) => {
  const first = await createHost({ hold: true })
  await first.trail.start(); await first.advance(3 * minute); first.trail.pumpAnalysis(true); await first.settle()
  await first.dispose()
  const h = await createHost({ history: first.snapshot(), conversations: first.conversations, startAt: START + 9 * minute }); t.after(h.dispose)
  await h.trail.start(); await h.settle()
  assert.deepEqual(windowOf(h), { start: START, end: START + 3 * minute })
  assert.equal(h.requests.length, 1)
})

test('legacy pending data is split into capped batches instead of a single forced request', async (t) => {
  const records = [0, 4, 8].map((offset, index) => ({ id: `legacy-${index}`, imageId: `image-${index}`, at: START + offset * minute,
    lastSeenAt: START + offset * minute, context: {}, analysisStatus: 'pending' }))
  const h = await createHost({ history: { version: 1, records, activities: [] }, startAt: START + 9 * minute }); t.after(h.dispose)
  h.trail.analysisEnabled = true; h.trail.pumpAnalysis(true); await h.settle()
  assert.equal(h.requests.length, 2)
  assert.equal(h.requests[0].observations.length, 2)
  assert.deepEqual(windowOf(h), { start: START + 5 * minute, end: START + 9 * minute })
})

test('late processing retains the sampling window assigned before a manual cutoff', async (t) => {
  const h = await createHost(); t.after(h.dispose)
  await h.trail.start(); await h.advance(3 * minute)
  h.trail.pumpAnalysis(true); await h.settle()
  const frame = makeFrame(255, { app: 'Editor', title: 'Late' }, START + 2 * minute)
  await h.trail.enqueue(frame); await h.settle()
  assert.equal(h.requests.length, 2)
  assert.deepEqual(windowOf(h), { start: START, end: START + 3 * minute })
})
