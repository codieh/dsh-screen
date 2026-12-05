import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { JournalStore } from '../dist/storage.js'

// 仅构造内存数据库；不读取用户记录、不截屏、不调用模型。
const size = Number(process.env.BENCH_ROWS || 100000)
const iterations = Number(process.env.BENCH_ITERATIONS || 200)
if (![size, iterations].every((value) => Number.isSafeInteger(value) && value > 0)) throw new Error('Benchmark inputs must be positive integers')
const store = new JournalStore(':memory:')
try {
  store.db.prepare(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n < ?)
    INSERT INTO observations SELECT 'o-'||n, 'image-'||n, n, n, '{}', 'change', 'complete', NULL, 0, 0, '{}' FROM seq`).run(size)
  // 基线保留原先每次 prepare + COUNT 的操作，便于后续在同一环境复现比较。
  const baseline = () => [store.db.prepare('SELECT COUNT(DISTINCT image_id) AS n FROM observations').get().n,
    store.db.prepare('SELECT COUNT(*) AS n FROM events').get().n]
  const optimized = () => [store.imageCount(), store.eventCount()]
  function measure(read) {
    assert.deepEqual(read(), [size, 0])
    for (let i = 0; i < 20; i++) read()
    const start = performance.now()
    for (let i = 0; i < iterations; i++) read()
    return (performance.now() - start) / iterations
  }
  const before = []; const after = []
  for (let round = 0; round < 3; round++) {
    // 交替顺序，减少单次预热或执行顺序对结果的影响。
    if (round % 2) { after.push(measure(optimized)); before.push(measure(baseline)) }
    else { before.push(measure(baseline)); after.push(measure(optimized)) }
  }
  const median = (values) => values.sort((a, b) => a - b)[1]
  const beforeMs = median(before); const afterMs = median(after)
  console.log(JSON.stringify({ node: process.version, observations: size, iterations, rounds: 3,
    baselineMsPerPoll: beforeMs, optimizedMsPerPoll: afterMs, speedup: beforeMs / afterMs }))
} finally { store.close() }
