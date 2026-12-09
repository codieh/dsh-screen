import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { access, chmod, mkdtemp, readFile, readdir, rm, stat, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import test from 'node:test'
import { prepareMacHelper, helperFilename } from '../dist/mac-helper.js'
import { MacCapture } from '../dist/capture.js'

const execute = promisify(execFile)
const root = fileURLToPath(new URL('../', import.meta.url))
const release = JSON.parse(await readFile(new URL('../native/release.json', import.meta.url), 'utf8'))
const hash = (data) => createHash('sha256').update(data).digest('hex')
const sourceSha256 = hash(await readFile(new URL('../native/capture.swift', import.meta.url)))
const tick = () => new Promise((resolve) => setImmediate(resolve))
function image(arch) {
  // 只构造验证协议所需的 Mach-O 头；测试绝不执行这个合成文件。
  const bytes = Buffer.alloc(96, 7)
  bytes.writeUInt32LE(0xfeedfacf, 0); bytes.writeUInt32LE(arch === 'arm64' ? 0x100000c : 0x1000007, 4); bytes.writeUInt32LE(2, 12)
  return bytes
}
async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'dsh-screen-helper-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const binaries = { arm64: image('arm64'), x64: image('x64') }
  const manifest = { ...release, sourceSha256, assets: Object.fromEntries(Object.entries(binaries).map(([arch, data]) => [arch,
    { file: helperFilename(arch), size: data.length, sha256: hash(data) }])) }
  const requests = []; const logs = []; const stages = []
  const fetcher = async (url) => {
    requests.push(url)
    if (url.endsWith('/manifest.json')) return new Response(JSON.stringify(manifest))
    const arch = url.endsWith('-arm64') ? 'arm64' : 'x64'
    return new Response(binaries[arch])
  }
  const options = { root: directory, arch: 'arm64', fetcher, log: (event, data) => logs.push({ event, ...data }), onStage: (stage) => stages.push(stage) }
  const cache = (arch = 'arm64') => path.join(directory, 'native/prebuilt', release.version, arch)
  return { directory, binaries, manifest, requests, logs, stages, options, cache }
}

test('fixed release downloads each architecture once, verifies it and reuses offline cache', async (t) => {
  const h = await fixture(t)
  for (const arch of ['arm64', 'x64']) {
    const binary = await prepareMacHelper({ ...h.options, arch })
    assert.equal(binary, path.join(h.cache(arch), 'capture'))
    assert.deepEqual(await readFile(binary), h.binaries[arch])
    if (process.platform !== 'win32') assert.equal((await stat(binary)).mode & 0o777, 0o700)
    const offline = await prepareMacHelper({ ...h.options, arch, fetcher: () => { throw new Error('must not fetch') } })
    assert.equal(offline, binary)
  }
  assert.equal(h.requests.length, 4)
  assert.ok(h.requests.every((url) => url.startsWith(`https://github.com/codieh/dsh-screen/releases/download/capture-v${release.version}/`)))
  assert.deepEqual(h.stages.slice(0, 4), ['checking', 'downloading', 'verifying', null])
  assert.equal(h.logs.filter((entry) => entry.event === 'capture.helper_cache_hit').length, 2)
  assert.deepEqual(await readdir(path.dirname(h.cache())), ['arm64', 'x64'])
})

test('concurrent consumers of the same helper share one network preparation', async (t) => {
  const h = await fixture(t); let releaseDownload
  const gate = new Promise((resolve) => { releaseDownload = resolve })
  let began
  const started = new Promise((resolve) => { began = resolve })
  const fetcher = async (...args) => { began(); await gate; return h.options.fetcher(...args) }
  const first = prepareMacHelper({ ...h.options, fetcher }); await started
  const second = prepareMacHelper({ ...h.options, fetcher }); await tick(); await tick()
  releaseDownload()
  assert.equal(await first, await second)
  assert.equal(h.requests.length, 2)
  assert.ok(h.logs.some((entry) => entry.event === 'capture.helper_prepare_shared'))
})

test('unpublished releases and HTTP failures remain explicit and can be retried without compiling', async (t) => {
  const h = await fixture(t)
  await mkdir(path.join(h.directory, 'native'), { recursive: true })
  await writeFile(path.join(h.directory, 'native/capture-old-source-hash'), 'legacy compiled cache')
  for (const status of [404, 403, 500]) {
    await assert.rejects(prepareMacHelper({ ...h.options, fetcher: async () => new Response('failure', { status }) }),
      (error) => error.message.includes(`HTTP ${status}`) && error.code === (status === 404 ? 'HELPER_NOT_PUBLISHED' : 'HELPER_DOWNLOAD_HTTP'))
  }
  assert.ok((await prepareMacHelper(h.options)).endsWith('/capture'))
  assert.equal(h.logs.filter((entry) => entry.event === 'capture.helper_prepare_failed').length, 3)
  assert.ok(h.logs.every((entry) => !entry.event.includes('compil')))
})

test('wrong version, source fingerprint, protocol, file paths and malformed JSON cannot select a binary', async (t) => {
  const h = await fixture(t)
  const invalid = [
    { ...h.manifest, version: '9.9.9' }, { ...h.manifest, sourceSha256: 'f'.repeat(64) }, { ...h.manifest, protocol: 20 },
    { ...h.manifest, assets: { ...h.manifest.assets, arm64: { ...h.manifest.assets.arm64, file: '../../anything' } } },
    { ...h.manifest, assets: { ...h.manifest.assets, x64: { ...h.manifest.assets.x64, size: -1 } } },
  ]
  for (const manifest of invalid) {
    await assert.rejects(prepareMacHelper({ ...h.options, fetcher: async () => new Response(JSON.stringify(manifest)) }), /清单/)
  }
  await assert.rejects(prepareMacHelper({ ...h.options, fetcher: async () => new Response('{broken') }), { code: 'HELPER_MANIFEST_INVALID' })
  assert.equal(h.requests.length, 0)
  await assert.rejects(access(h.cache()), { code: 'ENOENT' })
})

test('corrupt downloads and wrong-architecture executables are never installed', async (t) => {
  const h = await fixture(t)
  h.binaries.arm64[70] ^= 1
  await assert.rejects(prepareMacHelper(h.options), { code: 'HELPER_CHECKSUM_MISMATCH' })
  h.binaries.arm64 = image('x64')
  h.manifest.assets.arm64.sha256 = hash(h.binaries.arm64)
  await assert.rejects(prepareMacHelper(h.options), { code: 'HELPER_ARCH_MISMATCH' })
  h.binaries.arm64 = Buffer.alloc(96)
  h.manifest.assets.arm64.sha256 = hash(h.binaries.arm64)
  await assert.rejects(prepareMacHelper(h.options), { code: 'HELPER_ARCH_MISMATCH' })
  await assert.rejects(access(h.cache()), { code: 'ENOENT' })
})

test('oversized, empty and interrupted response bodies do not leave a runnable cache', async (t) => {
  const h = await fixture(t)
  await assert.rejects(prepareMacHelper({ ...h.options, fetcher: async () => new Response('a'.repeat(65537)) }), { code: 'HELPER_DOWNLOAD_TOO_LARGE' })
  await assert.rejects(prepareMacHelper({ ...h.options, fetcher: async () => new Response(null) }), { code: 'HELPER_DOWNLOAD_EMPTY' })
  const fetcher = async (url) => url.endsWith('manifest.json') ? h.options.fetcher(url) : new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(10)); controller.error(new Error('connection lost')) },
  }))
  await assert.rejects(prepareMacHelper({ ...h.options, fetcher }), /connection lost/)
  await assert.rejects(access(h.cache()), { code: 'ENOENT' })
  assert.ok((await prepareMacHelper(h.options)).endsWith('/capture'))
})

test('network timeouts preserve the download URL and clear the in-flight task for retry', async (t) => {
  const h = await fixture(t)
  const fetcher = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
  await assert.rejects(prepareMacHelper({ ...h.options, fetcher, timeoutMs: 10 }),
    (error) => error.code === 'HELPER_DOWNLOAD_TIMEOUT' && error.message.includes(`/capture-v${release.version}/manifest.json`))
  await prepareMacHelper(h.options)
  assert.equal(h.stages.at(-1), null)
})

test('corrupted caches fail visibly, are invalidated and are downloaded again only on retry', async (t) => {
  const h = await fixture(t)
  const binary = await prepareMacHelper(h.options)
  await chmod(binary, 0o600); await writeFile(binary, 'broken cache')
  await assert.rejects(prepareMacHelper(h.options), { code: 'HELPER_CACHE_INVALID' })
  assert.equal(h.requests.length, 2)
  await assert.rejects(access(h.cache()), { code: 'ENOENT' })
  assert.ok(h.logs.some((entry) => entry.event === 'capture.helper_cache_invalid'))
  await prepareMacHelper(h.options)
  assert.equal(h.requests.length, 4)
})

test('unsupported architectures fail before networking or creating a cache', async (t) => {
  const h = await fixture(t)
  await assert.rejects(prepareMacHelper({ ...h.options, arch: 'ia32' }), { code: 'HELPER_ARCH_UNSUPPORTED' })
  assert.equal(h.requests.length, 0)
  assert.deepEqual(await readdir(h.directory), [])
})

test('MacCapture prepares its downloaded program without invoking any compiler process', async (t) => {
  const h = await fixture(t); const original = globalThis.fetch
  globalThis.fetch = h.options.fetcher; t.after(() => { globalThis.fetch = original })
  const capture = new MacCapture({ root: h.directory, log: h.options.log, onError() {}, onPresence() {}, onFrame() {},
    spawnProcess() { throw new Error('binary preparation must not spawn a compiler') } })
  const binary = await capture.binary()
  assert.equal(binary, path.join(h.cache(process.arch), 'capture'))
  assert.equal(capture.preparation, null)
  assert.equal(await capture.binary(), binary)
  assert.equal(h.requests.length, 2)
  await writeFile(binary, 'corrupted after the first successful preparation')
  await assert.rejects(capture.binary(), { code: 'HELPER_CACHE_INVALID' })
  assert.equal(await capture.binary(), binary)
  assert.equal(h.requests.length, 4)
  capture.stop()
  const source = await readFile(new URL('../dist/capture.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /swiftc|xcrun|capture\.compiled|capture\.compiling/)
})

test('release manifests require both verified builds and reject tag or artifact mismatches', async (t) => {
  const h = await fixture(t)
  const directory = path.join(h.directory, 'artifacts'); await mkdir(directory)
  for (const arch of ['arm64', 'x64']) {
    const asset = h.manifest.assets[arch]
    await writeFile(path.join(directory, asset.file), h.binaries[arch])
    await writeFile(path.join(directory, `build-${arch}.json`), JSON.stringify({ ...release, sourceSha256, arch, signing: 'ad-hoc', ...asset }))
  }
  const script = path.join(root, 'scripts/create-helper-manifest.mjs')
  const env = { ...process.env, GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: `capture-v${release.version}` }
  await execute(process.execPath, [script, directory], { env })
  assert.deepEqual(JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8')), h.manifest)
  const sums = await readFile(path.join(directory, 'SHA256SUMS'), 'utf8')
  assert.ok(sums.includes(`${h.manifest.assets.arm64.sha256}  ${helperFilename('arm64')}`))
  await assert.rejects(execute(process.execPath, [script, directory], { env: { ...env, GITHUB_REF_NAME: 'capture-v9.0.0' } }), /tag does not match/)
  await writeFile(path.join(directory, helperFilename('x64')), 'corrupt artifact')
  await assert.rejects(execute(process.execPath, [script, directory], { env }), /integrity or architecture/)
})

test('release workflow only publishes tagged helpers after both architectures pass and keeps ordinary CI read-only', async () => {
  const workflow = await readFile(new URL('../.github/workflows/release-macos-helper.yml', import.meta.url), 'utf8')
  assert.match(workflow, /tags: \['capture-v\*'\]/)
  assert.doesNotMatch(workflow, /pull_request|pull_request_target|secrets\./)
  assert.match(workflow, /runner: macos-15\s+arch: arm64/)
  assert.match(workflow, /runner: macos-15-intel\s+arch: x64/)
  assert.match(workflow, /publish:\s+needs: build/)
  assert.match(workflow, /permissions:\s+contents: read/)
  assert.match(workflow, /permissions:\s+contents: write/)
  assert.match(workflow, /--verify-tag --draft --latest=false/)
  assert.match(workflow, /--draft=false --latest=false/)
  assert.doesNotMatch(workflow, /--clobber/)
  const checks = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
  assert.doesNotMatch(checks, /contents: write/)
  assert.ok(checks.includes('scripts/build-macos-helper.mjs'))
})
