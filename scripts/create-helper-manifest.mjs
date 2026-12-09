import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = path.resolve(process.argv[2] || path.join(root, 'helper-artifacts'))
const release = JSON.parse(await readFile(path.join(root, 'native/release.json'), 'utf8'))
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `capture-v${release.version}`) throw new Error('Release tag does not match native/release.json')
const sourceSha256 = createHash('sha256').update(await readFile(path.join(root, 'native/capture.swift'))).digest('hex')
const assets = {}
for (const arch of ['arm64', 'x64']) {
  const record = JSON.parse(await readFile(path.join(directory, `build-${arch}.json`), 'utf8'))
  const file = `dsh-screen-capture-darwin-${arch}`
  if (record.version !== release.version || record.protocol !== release.protocol || record.minimumMacOS !== release.minimumMacOS
    || record.sourceSha256 !== sourceSha256 || record.arch !== arch || record.file !== file || record.signing !== 'ad-hoc') {
    throw new Error(`Build metadata does not match this release: ${arch}`)
  }
  const data = await readFile(path.join(directory, file))
  const sha256 = createHash('sha256').update(data).digest('hex')
  if (data.length !== record.size || sha256 !== record.sha256 || data.length < 32 || data.length > 32 * 1024 * 1024
    || data.readUInt32LE(0) !== 0xfeedfacf || data.readUInt32LE(4) !== (arch === 'arm64' ? 0x100000c : 0x1000007)
    || data.readUInt32LE(12) !== 2) throw new Error(`Build artifact failed integrity or architecture validation: ${file}`)
  assets[arch] = { file, size: data.length, sha256 }
}
// 只有两种架构与当前源码全部核对成功后，才生成对用户可见的发布清单。
const manifest = `${JSON.stringify({ ...release, sourceSha256, assets }, null, 2)}\n`
await writeFile(path.join(directory, 'manifest.json'), manifest)
const checksums = [...Object.values(assets).map((asset) => `${asset.sha256}  ${asset.file}`),
  `${createHash('sha256').update(manifest).digest('hex')}  manifest.json`]
await writeFile(path.join(directory, 'SHA256SUMS'), `${checksums.join('\n')}\n`)
console.log(JSON.stringify({ event: 'helper.manifest_created', version: release.version, directory, assets }))
