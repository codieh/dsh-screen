export interface AnalysisWindow { start: number; end: number }
interface Segment { start: number; until?: number; period: number }
export interface BatchClockState { segments: Segment[] }

/** 时间边界独立于模型执行；仅手动封口、暂停和周期变更才建立新的计时段。 */
export class BatchClock {
  readonly state: BatchClockState
  constructor(state: BatchClockState = { segments: [] }) {
    if (!state || !Array.isArray(state.segments)) throw new Error('invalid analysis clock')
    this.state = structuredClone(state)
    let previous = -Infinity
    for (const segment of this.state.segments) {
      if (!Number.isSafeInteger(segment.start) || !Number.isSafeInteger(segment.period) || segment.period <= 0
        || (segment.until !== undefined && (!Number.isSafeInteger(segment.until) || segment.until < segment.start))
        || segment.start < previous) throw new Error('invalid analysis clock segment')
      previous = segment.until ?? Infinity
    }
  }
  get open() { const last = this.state.segments.at(-1); return last?.until === undefined ? last : undefined }
  begin(at: number, period: number) {
    this.close(at)
    const start = Math.max(at, this.state.segments.at(-1)?.until ?? at)
    this.state.segments.push({ start, period })
  }
  close(at: number) { if (this.open) this.open.until = Math.max(this.open.start, at) }
  window(at: number): AnalysisWindow | null {
    const segment = this.state.segments.findLast((item) => item.start <= at && (item.until === undefined || at < item.until))
    if (!segment) return null
    const start = segment.start + Math.floor((at - segment.start) / segment.period) * segment.period
    return { start, end: Math.min(start + segment.period, segment.until ?? Infinity) }
  }
  closed(window: AnalysisWindow): boolean {
    return this.state.segments.some((item) => item.until !== undefined && window.start >= item.start && window.end <= item.until)
  }
}
