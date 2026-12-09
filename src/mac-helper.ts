import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

export type HelperStage = 'checking' | 'downloading' | 'verifying'
export interface HelperRelease { version: string; protocol: number; minimumMacOS: string }
interface Asset { file: string; sha256: string; size: number }
interface Manifest extends HelperRelease { sourceSha256: string; assets: Record<'arm64' | 'x64', Asset> }
interface HelperOptions {
  root: string
  log: (event: string, detail: Record<string, unknown>) => void
  onStage?: (stage: HelperStage | null) => void
  arch?: string
  fetcher?: typeof fetch
  timeoutMs?: number
}

const native = new URL('../native/', import.meta.url)
const repository = 'https://github.com/codieh/dsh-screen/releases/download/'
const limit = 32 * 1024 * 1024
const jobs = new Map<string, Promise<string>>()
const digest = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
const failure = (code: string, message: string, cause?: unknown) => Object.assign(new Error(message, { cause }), { code })
export const helperFilename = (arch: string) => `dsh-screen-capture-darwin-${arch}`

/** 发布清单只允许固定文件名，不接受远程清单提供的任意下载地址或本地路径。 */
function validateManifest(value: unknown, release: HelperRelease, sourceSha256: string): Manifest {
  const manifest = value as Manifest
  if (!manifest || manifest.version !== release.version || manifest.protocol !== release.protocol
    || manifest.minimumMacOS !== release.minimumMacOS || manifest.sourceSha256 !== sourceSha256) {
    throw failure('HELPER_RELEASE_MISMATCH', '采集程序发布清单与当前插件源码或协议不匹配，请更新插件或发布对应版本')
  }
  for (const arch of ['arm64', 'x64'] as const) {
    const asset = manifest.assets?.[arch]
    if (!asset || asset.file !== helperFilename(arch) || !/^[a-f0-9]{64}$/.test(asset.sha256)
      || !Number.isSafeInteger(asset.size) || asset.size < 32 || asset.size > limit) {
      throw failure('HELPER_MANIFEST_INVALID', `采集程序清单中的 ${arch} 文件无效`)
    }
  }
  return manifest
}

function validateBinary(data: Buffer, asset: Asset, arch: string): void {
  if (data.length !== asset.size || digest(data) !== asset.sha256) throw failure('HELPER_CHECKSUM_MISMATCH', '采集程序大小或 SHA-256 校验失败，不会执行该文件')
  // 必须是目标架构的 64 位 Mach-O 可执行文件，不能把错误页或脚本设为可执行。
  if (data.readUInt32LE(0) !== 0xfeedfacf || data.readUInt32LE(4) !== (arch === 'arm64' ? 0x100000c : 0x1000007)
    || data.readUInt32LE(12) !== 2) throw failure('HELPER_ARCH_MISMATCH', `采集程序不是 ${arch} 架构的 macOS 可执行文件`)
}

async function download(url: string, maximum: number, fetcher: typeof fetch, timeoutMs: number): Promise<Buffer> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(failure('HELPER_DOWNLOAD_TIMEOUT', `采集程序下载超时（${timeoutMs}ms）：${url}`)), timeoutMs)
  try {
    const response = await fetcher(url, { signal: controller.signal, redirect: 'follow' })
    if (!response.ok) {
      await response.body?.cancel()
      throw failure(response.status === 404 ? 'HELPER_NOT_PUBLISHED' : 'HELPER_DOWNLOAD_HTTP',
        `采集程序下载失败：HTTP ${response.status}，${url}${response.status === 404 ? '；对应版本尚未发布或文件不存在' : ''}`)
    }
    if (!response.body) throw failure('HELPER_DOWNLOAD_EMPTY', `采集程序下载响应没有内容：${url}`)
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    try {
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        bytes += chunk.value.byteLength
        if (bytes > maximum) {
          await reader.cancel()
          throw failure('HELPER_DOWNLOAD_TOO_LARGE', `采集程序下载超过大小上限：${url}`)
        }
        chunks.push(chunk.value)
      }
    } finally { reader.releaseLock() }
    return Buffer.concat(chunks)
  } catch (cause) {
    if (controller.signal.aborted) throw controller.signal.reason
    if (cause instanceof Error && 'code' in cause && String(cause.code).startsWith('HELPER_')) throw cause
    throw failure('HELPER_DOWNLOAD_FAILED', `采集程序下载失败：${url}；${cause instanceof Error ? cause.message : String(cause)}`, cause)
  } finally { clearTimeout(timer) }
}

async function cached(directory: string, release: HelperRelease, source: string, arch: 'arm64' | 'x64', log: HelperOptions['log']): Promise<string | null> {
  try { await fs.access(directory) }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
  const binary = path.join(directory, 'capture')
  try {
    const manifest = validateManifest(JSON.parse(await fs.readFile(path.join(directory, 'manifest.json'), 'utf8')), release, source)
    validateBinary(await fs.readFile(binary), manifest.assets[arch], arch)
    await fs.chmod(binary, 0o700)
    log('capture.helper_cache_hit', { version: release.version, arch, binary })
    return binary
  } catch (cause) {
    // 损坏缓存先明确报错并移除，下次重试重新下载；不能悄悄执行或回退到本机编译。
    log('capture.helper_cache_invalid', { directory, message: cause instanceof Error ? cause.message : String(cause) })
    await fs.rm(directory, { recursive: true, force: true })
    throw failure('HELPER_CACHE_INVALID', `采集程序缓存校验失败，已移除；请重试下载：${directory}`, cause)
  }
}

/** 首次使用下载固定版本；相同缓存路径的并发调用共享准备任务。 */
export async function prepareMacHelper({ root, log, onStage, arch = process.arch, fetcher = fetch, timeoutMs = 60000 }: HelperOptions): Promise<string> {
  if (arch !== 'arm64' && arch !== 'x64') throw failure('HELPER_ARCH_UNSUPPORTED', `不支持的 macOS 采集架构：${arch}`)
  const release = JSON.parse(await fs.readFile(new URL('release.json', native), 'utf8')) as HelperRelease
  if (!/^\d+\.\d+\.\d+$/.test(release.version) || release.protocol !== 1 || !/^\d+\.\d+(?:\.\d+)?$/.test(release.minimumMacOS)) {
    throw failure('HELPER_CONFIG_INVALID', '插件内的采集程序发布配置无效')
  }
  const source = digest(await fs.readFile(new URL('capture.swift', native)))
  const directory = path.join(root, 'native', 'prebuilt', release.version, arch)
  const jobKey = `${directory}:${source}`
  onStage?.('checking')
  const existing = jobs.get(jobKey)
  if (existing) {
    log('capture.helper_prepare_shared', { version: release.version, arch })
    try { return await existing } finally { onStage?.(null) }
  }
  const task = (async () => {
    const binary = await cached(directory, release, source, arch, log)
    if (binary) return binary
    const base = `${repository}capture-v${release.version}/`
    onStage?.('downloading')
    log('capture.helper_download_started', { version: release.version, arch, url: base })
    const manifestBytes = await download(`${base}manifest.json`, 65536, fetcher, timeoutMs)
    let parsed: unknown
    try { parsed = JSON.parse(manifestBytes.toString('utf8')) }
    catch (cause) { throw failure('HELPER_MANIFEST_INVALID', '采集程序发布清单不是有效 JSON', cause) }
    const manifest = validateManifest(parsed, release, source)
    const asset = manifest.assets[arch]
    const data = await download(`${base}${asset.file}`, asset.size, fetcher, timeoutMs)
    onStage?.('verifying')
    validateBinary(data, asset, arch)
    await fs.mkdir(path.dirname(directory), { recursive: true, mode: 0o700 })
    const temporary = await fs.mkdtemp(path.join(path.dirname(directory), `.${arch}-`))
    try {
      await fs.writeFile(path.join(temporary, 'capture'), data, { flag: 'wx', mode: 0o700 })
      await fs.writeFile(path.join(temporary, 'manifest.json'), manifestBytes, { flag: 'wx', mode: 0o600 })
      // 整个目录一次交接，断电或取消不会留下“已安装”的半份程序。
      try { await fs.rename(temporary, directory) }
      catch (cause) {
        if (!['EEXIST', 'ENOTEMPTY'].includes((cause as NodeJS.ErrnoException).code || '')) throw cause
        log('capture.helper_cache_race', { version: release.version, arch })
        const winner = await cached(directory, release, source, arch, log)
        if (!winner) throw failure('HELPER_CACHE_RACE', '另一个进程准备的采集程序已消失，请重试')
        return winner
      }
    } finally { await fs.rm(temporary, { recursive: true, force: true }) }
    const target = path.join(directory, 'capture')
    log('capture.helper_download_completed', { version: release.version, arch, binary: target, bytes: data.length, sha256: asset.sha256 })
    return target
  })()
  jobs.set(jobKey, task)
  try { return await task }
  catch (cause) {
    log('capture.helper_prepare_failed', { version: release.version, arch, directory, code: (cause as NodeJS.ErrnoException).code,
      message: cause instanceof Error ? cause.message : String(cause) })
    throw cause
  } finally {
    if (jobs.get(jobKey) === task) jobs.delete(jobKey)
    onStage?.(null)
  }
}
