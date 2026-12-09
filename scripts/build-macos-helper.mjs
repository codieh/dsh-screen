import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const release = JSON.parse(await readFile(path.join(root, 'native/release.json'), 'utf8'))
const arch = process.arch
if (process.platform !== 'darwin' || !['arm64', 'x64'].includes(arch)) throw new Error('Build the helper on an arm64 or x64 macOS runner')
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `capture-v${release.version}`) throw new Error('Release tag does not match native/release.json')
const output = path.resolve(process.argv[2] || path.join(root, 'helper-artifacts'))
await mkdir(output, { recursive: true })
const binary = path.join(output, `dsh-screen-capture-darwin-${arch}`)
const run = (command, args) => {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 240000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} failed (${result.status || result.signal}): ${result.stderr}\n${result.stdout}`)
  if (result.stderr.trim()) console.error(result.stderr.trim())
  return result.stdout
}
const sdk = run('/usr/bin/xcrun', ['--sdk', 'macosx', '--show-sdk-path']).trim()
const source = path.join(root, 'native/capture.swift')
run('/usr/bin/xcrun', ['swiftc', '-swift-version', '5', '-O', '-sdk', sdk,
  '-target', `${arch === 'x64' ? 'x86_64' : arch}-apple-macosx${release.minimumMacOS}`,
  '-module-cache-path', path.join(output, 'module-cache'), source, '-o', binary])
// 临时签名不需要 Apple 账号，不声称 Developer ID 或公证；编译后不再修改程序字节。
run('/usr/bin/codesign', ['--force', '--sign', '-', '--identifier', 'io.github.codieh.dsh-screen.capture', binary])
run('/usr/bin/codesign', ['--verify', '--strict', '--verbose=2', binary])
const dependencies = run('/usr/bin/otool', ['-L', binary])
for (const line of dependencies.split('\n').slice(1).filter((line) => line.trim())) {
  const dependency = line.trim().split(' (')[0]
  if (!dependency.startsWith('/System/Library/') && !dependency.startsWith('/usr/lib/')) {
    throw new Error(`Non-system runtime dependency would require developer tools: ${dependency}`)
  }
}
const buildInfo = run('/usr/bin/xcrun', ['vtool', '-show-build', binary])
if (!buildInfo.includes(`minos ${release.minimumMacOS}`)) throw new Error(`Unexpected deployment target: ${buildInfo}`)
for (const test of ['--self-test', '--self-test-screen-events', '--self-test-screen-check', '--self-test-exclusions']) {
  console.log(run(binary, [test]).trim())
}
const data = await readFile(binary)
const record = { ...release, arch, sourceSha256: createHash('sha256').update(await readFile(source)).digest('hex'),
  file: path.basename(binary), size: data.length, sha256: createHash('sha256').update(data).digest('hex'), signing: 'ad-hoc' }
await writeFile(path.join(output, `build-${arch}.json`), `${JSON.stringify(record, null, 2)}\n`)
console.log(JSON.stringify({ event: 'helper.built', ...record, dependencies, buildInfo }))
