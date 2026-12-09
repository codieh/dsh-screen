import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const source = await readFile(new URL('../dist/client.js', import.meta.url), 'utf8')

function renderPanel(state, environment = {}) {
  let plugin
  let Panel
  let stateIndex = 0
  let refIndex = 0
  let labels = {}
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) }),
    useState: (initial) => {
      const index = stateIndex++
      let value = initial
      if (index === 0) value = state
      if (index === 6 && environment.day) value = environment.day
      if (index === 8 && !environment.dynamic) value = { date: environment.day || new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10),
        records: state.records || [], total: state.records?.length || 0, nextCursor: environment.nextCursor || null, enteringIds: environment.enteringIds || [] }
      if ((index === 12 || index === 13) && environment.settings) value = true
      if (environment.values?.has(index)) value = environment.values.get(index)
      return [value, (next) => environment.values?.set(index, typeof next === 'function' ? next(environment.values.has(index) ? environment.values.get(index) : value) : next)]
    },
    useEffect: (effect) => { environment.effects?.push(effect) },
    useLayoutEffect: (effect) => { environment.layoutEffects?.push(effect) },
    useCallback: (fn) => fn,
    useRef: (value) => {
      const index = refIndex++
      if (!environment.refs) return { current: value === null && environment.page ? environment.page : value }
      if (!environment.refs.has(index)) environment.refs.set(index, { current: value })
      return environment.refs.get(index)
    },
    Fragment: Symbol('fragment'),
  }
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load: (entry) => { plugin = entry.factory(() => React) } },
      matchMedia: environment.matchMedia || (() => ({ matches: false })) },
    document: environment.document || { baseURI: 'http://localhost/', documentElement: { lang: 'zh-CN' } },
    MutationObserver: environment.MutationObserver,
    IntersectionObserver: environment.IntersectionObserver,
    ResizeObserver: environment.ResizeObserver,
    URL, URLSearchParams, Intl, Date, AbortController, fetch: environment.fetch,
    Image: environment.Image, console: environment.console || console,
    setTimeout: environment.setTimeout || setTimeout, clearTimeout: environment.clearTimeout || clearTimeout,
  })
  plugin.apply({
    locale: {
      bind: () => (key) => labels[key] || key,
      register: (_ns, language, values) => { if (language === 'zh') labels = values },
    },
    effect: (fn) => fn(),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => { if (options.name === 'main') Panel = component },
    },
  })
  const tree = Panel({ t: (key) => labels[key] || key })
  // 子组件使用独立的 Hook 区间，允许在交互后重渲染同一份状态。
  environment.renderComponent = (component, props = {}) => {
    stateIndex = 100; refIndex = 100
    return component.type({ ...component.props, children: component.children, ...props })
  }
  return tree
}

function allNodes(tree) {
  if (!tree || typeof tree !== 'object') return []
  return [tree, ...tree.children.flatMap(allNodes)]
}

function text(tree) {
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree)
  if (!tree || typeof tree !== 'object') return ''
  return tree.children.map(text).join(' ')
}

test('native window drag stays in top clearance and title without covering settings or preview', () => {
  const nodes = allNodes(renderPanel({ ready: true, records: [], observations: [], excludedApps: ['test.private'] }))
  const regions = nodes.filter((node) => node.props['data-window-drag'])
  assert.equal(regions.length, 2)
  const band = regions.find((node) => node.props.className === 'st-window-drag')
  const title = regions.find((node) => node.props.className === 'st-titleblock')
  assert.equal(band.props['aria-hidden'], true)
  assert.equal(band.children.length, 0)
  assert.ok(text(title).includes('屏幕记录'))
  for (const region of regions) {
    assert.ok(!allNodes(region).some((node) => ['button', 'input', 'select', 'textarea', 'details', 'label'].includes(node.type)))
    assert.ok(!allNodes(region).some((node) => ['ModelSettings', 'ExclusionSettings'].includes(node.type?.name)))
  }
  for (const name of ['st-page', 'st-head', 'st-body', 'st-dates']) {
    assert.equal(nodes.find((node) => node.props.className === name).props['data-window-drag'], undefined)
  }
  assert.match(source, /\.st-window-drag\s*\{[^}]*height:\s*var\(--st-head-top\)/)
  assert.match(source, /padding:\s*var\(--st-head-top\)/)
  // 恢复拖动不能回退后来修复的设置滚动与稳定布局。
  assert.match(source, /\.st-head\s*\{[^}]*max-height:70%;\s*overflow:auto;\s*scrollbar-gutter:stable/)
  const environment = { values: new Map([[4, 'preview-image']]) }
  const tree = renderPanel({ ready: true, records: [], observations: [] }, environment)
  const preview = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  assert.equal(preview.props['data-window-drag-exclude'], true)
})

test('native helper preparation is visible while recording and disappears when paused', () => {
  const state = { ready: true, running: true, captureSource: 'starting', capturePreparation: 'downloading', records: [], observations: [] }
  assert.ok(text(renderPanel(state)).includes('正在下载采集程序'))
  assert.ok(text(renderPanel({ ...state, capturePreparation: 'verifying' })).includes('正在准备采集程序'))
  assert.ok(!text(renderPanel({ ...state, running: false })).includes('正在下载采集程序'))
})

test('visual styling inherits host typography and theme without a separate journal brand', () => {
  const tree = renderPanel({ ready: true, observations: [], records: [] })
  const styles = text(allNodes(tree).find((node) => node.type === 'style'))
  for (const token of ['--dsw-font-family', '--dsw-alias-bg-base', '--dsw-alias-brand-primary',
    '--dsw-alias-button-primary-fill', '--dsw-radius-md', '--dsw-radius-panel']) assert.ok(styles.includes(token), token)
  assert.doesNotMatch(styles, /Georgia|Songti|Avenir Next|radial-gradient|\.st-card::(?:before|after)/)
  assert.ok(!allNodes(tree).some((node) => node.props.className === 'st-date-number'))
})

test('model settings form provides model, reasoning and explicit save controls', () => {
  const tree = renderPanel({ ready: true, records: [], observations: [],
    modelSettings: { provider: 'mock', model: 'vision', reasoningEffort: 'low' } }, { settings: true })
  const component = allNodes(tree).find((node) => node.type?.name === 'ModelSettings')
  const form = component.type(component.props)
  const nodes = allNodes(form)
  const model = nodes.find((node) => node.type === 'select' && node.props['aria-label'] === '分析模型')
  const effort = nodes.find((node) => node.type === 'select' && node.props['aria-label'] === '思考强度')
  assert.equal(model.props.value, '["mock","vision"]')
  assert.equal(effort.props.value, 'low')
  assert.ok(text(form).includes('跟随宿主模型'))
  assert.ok(text(form).includes('模型默认'))
  assert.ok(nodes.some((node) => node.type === 'button' && text(node) === '保存模型设置'))
})

test('settings motion is preference-gated and preserves native dialog lifecycle without timers', () => {
  const start = source.indexOf('@media (prefers-reduced-motion: no-preference)')
  const end = source.indexOf('@media (max-width:600px)', start)
  assert.ok(start >= 0 && end > start)
  const motion = source.slice(start, end)
  for (const expected of ['@starting-style', 'display 160ms allow-discrete', 'overlay 160ms allow-discrete',
    'transition-duration:180ms', 'grid-template-rows 180ms', 'st-section-reveal 120ms']) assert.ok(motion.includes(expected), expected)
  assert.doesNotMatch(motion, /scale\(\.985\)|\.st-thumb:hover img|st-exclusion-reveal/)
  assert.ok(!motion.includes('.st-settings[open] .st-settings-section'), 'settings fields must not move into place one by one')
  assert.ok(source.includes('dialog.showModal()'))
  assert.ok(source.includes('dialog.close()'))
})

test('native modal layout remains vertical after open is removed during the exit transition', () => {
  for (const name of ['st-settings', 'st-preview']) {
    const base = source.match(new RegExp(`\\.${name}\\s*\\{([^}]+)\\}`))[1]
    const opened = source.match(new RegExp(`\\.${name}\\[open\\]\\s*\\{([^}]+)\\}`))[1]
    assert.match(base, /flex-direction:column/, `${name} must keep its layout throughout exit`)
    assert.match(opened, /display:flex/)
    assert.doesNotMatch(opened, /flex-direction:/, 'open should control visibility, not layout')
  }
})

test('whole-day loads do not stagger; only new cards receive bounded entry delays and stable identity', () => {
  const records = Array.from({ length: 8 }, (_, index) => ({ id: `event-${index}`, at: Date.now(),
    analysis: { activity: `activity ${index}`, summary: 'A summary', details: ['Details'] } }))
  const render = (items, day, enteringIds = []) => allNodes(renderPanel({ ready: true, records: items }, { day, enteringIds })).filter((node) => node.type === 'article')
  assert.ok(render(records, '2026-12-06').every((node) => !node.props['data-card-enter']))
  const cards = render(records, '2026-12-06', records.slice(0, 5).map((record) => record.id))
  assert.deepEqual(cards.filter((node) => node.props['data-card-enter']).map((node) => node.props.style['--st-enter-delay']),
    ['0ms', '25ms', '50ms', '75ms', '100ms'])
  assert.equal(cards[5].props['data-card-enter'], undefined)
  assert.equal(cards[0].props.key, '2026-12-06:event-0')
  assert.equal(render(records, '2026-12-05')[0].props.key, '2026-12-05:event-0')
  const updated = render([{ id: 'new', at: Date.now() }, ...records], '2026-12-06')
  assert.equal(updated[1].props.key, cards[0].props.key)
  const actions = allNodes(cards[0]).find((node) => node.props.className === 'st-actions')
  assert.ok(actions.children.some((node) => node.props?.className === 'st-link'))
  assert.ok(actions.children.some((node) => node.props?.className === 'st-link muted'))
})

test('press feedback excludes disabled buttons and event deletion stays always available', () => {
  assert.match(source, /\.st-btn:not\(:disabled\):not\(\[role="tab"\]\):active\s*\{\s*transform:scale\(\.98\)/)
  assert.ok(source.includes('transform 120ms ease-out'))
  assert.doesNotMatch(source, /\.st-delete\b/, 'deletion must not depend on hover or keyboard focus')
  const cards = allNodes(renderPanel({ ready: true, records: [{ id: 'event', at: Date.now(), analysis: { activity: 'Work', summary: 'Summary' } }] }))
  const remove = cards.find((node) => node.props.className === 'st-link muted')
  assert.equal(remove.props.tabIndex, undefined)
  assert.equal(remove.props['aria-hidden'], undefined)
  assert.ok(remove.props['aria-label'].includes('Work'))
})

test('the initial page exposes core controls and counters without explanatory paragraphs', () => {
  const tree = renderPanel({ ready: true, running: true, activityCount: 8, queueLength: 2, excludedApps: ['private'],
    hostModel: { model: 'vision' }, observations: [] })
  const nodes = allNodes(tree)
  const head = nodes.find((node) => node.type === 'header')
  assert.deepEqual(allNodes(head).filter((node) => node.type === 'button').map((node) => text(node).trim()), ['暂停', '立即分析', '设置'])
  assert.ok(!nodes.some((node) => ['input', 'select'].includes(node.type) && node.props.type !== 'date'))
  assert.ok(!nodes.some((node) => ['ModelSettings', 'ExclusionSettings'].includes(node.type?.name)))
  for (const expected of ['待分析: 2', '1 个应用不采集', '模型: vision']) assert.ok(text(head).includes(expected))
  assert.ok(!allNodes(head).some((node) => node.type === 'p'))
  assert.ok(!nodes.some((node) => node.type === 'dialog'))
  assert.doesNotMatch(source, /\.st-summary\s*\{[^}]*display:flex/, 'status layout must not override activity summary styles')
})

test('settings close through Escape without unmounting drafts and remain excluded from native drag', () => {
  const values = new Map(); const environment = { values }
  const state = { ready: true, observations: [], activityCount: 1 }
  let tree = renderPanel(state, environment)
  allNodes(tree).find((node) => node.props['aria-haspopup'] === 'dialog').props.onClick()
  tree = renderPanel(state, environment)
  const dialog = allNodes(tree).find((node) => node.type === 'dialog')
  assert.equal(dialog.props['data-window-drag-exclude'], true)
  for (const expected of ['采集', '模型', '隐私与排除', '运行详情', '删除记录']) assert.ok(text(dialog).includes(expected))
  assert.ok(!allNodes(dialog).some((node) => node.props.className === 'st-settings-footer'))
  assert.equal(allNodes(dialog).find((node) => node.props.className === 'st-runtime').props.open, undefined)
  let prevented = false
  dialog.props.onCancel({ preventDefault() { prevented = true } })
  tree = renderPanel(state, environment)
  assert.equal(prevented, true); assert.equal(values.get(12), false); assert.equal(values.get(13), true)
  assert.ok(allNodes(tree).some((node) => node.type?.name === 'ModelSettings'))
  assert.ok(allNodes(tree).some((node) => node.type?.name === 'ExclusionSettings'))
})

test('model drafts report dirty state without submitting, and closed settings do not fetch metadata', () => {
  const effects = []; const environment = { settings: true, effects, values: new Map([[107, false]]) }
  const state = { ready: true, observations: [], modelSettings: { provider: 'mock', model: 'vision', reasoningEffort: 'low' } }
  const tree = renderPanel(state, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'ModelSettings')
  const dirty = []; const calls = []
  const render = () => { effects.length = 0; return environment.renderComponent(component, { active: false,
    onDirty: (section, changed) => dirty.push([section, changed]), act: (...args) => calls.push(args) }) }
  let form = render()
  assert.equal(effects[1](), undefined); assert.equal(effects[2](), undefined)
  allNodes(form).find((node) => node.props['aria-label'] === '思考强度').props.onChange({ target: { value: 'high' } })
  form = render(); effects[3]()
  assert.deepEqual(dirty, [['model', true]])
  assert.ok(text(form).includes('有未保存的更改')); assert.equal(calls.length, 0)
})

test('clear is confirmed inside settings and failures remain visible without dismissing confirmation', async () => {
  const environment = { settings: true, values: new Map(), fetch: async () => ({ ok: false, status: 500,
    json: async () => ({ ok: false, error: 'delete denied' }) }) }
  const state = { ready: true, activityCount: 1, observations: [] }
  let tree = renderPanel(state, environment)
  const findClear = (value) => allNodes(value).find((node) => node.type === 'button' && text(node) === '清空')
  findClear(tree).props.onClick()
  tree = renderPanel(state, environment)
  assert.ok(text(tree).includes('暂停并清空全部记录？'))
  await findClear(tree).props.onClick()
  tree = renderPanel(state, environment)
  const dialog = allNodes(tree).find((node) => node.type === 'dialog')
  assert.ok(text(dialog).includes('delete denied'))
  assert.equal(environment.values.get(5), true)
})

test('exclusions expose searchable selection, explicit save and foreground-only semantics', () => {
  const environment = { settings: true }
  const tree = renderPanel({ ready: true, running: true, excludedApp: 'Private', excludedApps: ['test.private'], records: [], observations: [] }, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'ExclusionSettings')
  const form = environment.renderComponent(component)
  for (const expected of ['应用采集排除', '1 个应用不采集', '已排除', '未运行', '管理', '保存更改', 'test.private', '不会遮挡后台窗口']) assert.ok(text(form).includes(expected), expected)
  assert.equal(allNodes(form).filter((node) => node.props.className === 'st-exclusion-list').length, 1)
  assert.ok(allNodes(form).some((node) => node.type === 'input' && node.props.type === 'search'))
  assert.ok(!allNodes(form).some((node) => node.type === 'select'))
  assert.equal(allNodes(form).find((node) => node.type === 'button' && text(node) === '保存更改').props.disabled, true)
  assert.ok(text(tree).includes('已跳过前台应用: Private'))
  assert.ok(!text(tree).includes('记录面板自身已排除。请切换'))
})

function exclusionHarness({ ids = ['test.private'], apps = [], act = async () => null } = {}) {
  const environment = { settings: true, values: new Map([[101, apps]]), refs: new Map() }
  const state = { ready: true, excludedApps: ids, records: [], observations: [] }
  const tree = renderPanel(state, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'ExclusionSettings')
  const render = () => environment.renderComponent(component, { state, act })
  const button = (form, label) => allNodes(form).find((node) => node.type === 'button' && text(node) === label)
  return { environment, state, render, button }
}

test('exclusions can search by ID, select multiple apps and discard the whole draft', () => {
  const h = exclusionHarness({ apps: [{ name: 'Editor', bundleId: 'test.editor' }, { name: 'Private', bundleId: 'test.private' }] })
  let form = h.render()
  allNodes(form).find((node) => node.props.type === 'search').props.onChange({ target: { value: 'TEST.EDITOR' } })
  form = h.render()
  let checkboxes = allNodes(form).filter((node) => node.props.type === 'checkbox')
  assert.equal(checkboxes.length, 1)
  checkboxes[0].props.onChange({ target: { checked: true } })
  form = h.render()
  assert.deepEqual(Array.from(h.environment.values.get(100)), ['test.private', 'test.editor'])
  assert.ok(text(form).includes('尚未生效'))
  assert.equal(h.button(form, '保存更改').props.disabled, false)
  h.button(form, '撤销更改').props.onClick()
  form = h.render()
  assert.deepEqual(Array.from(h.environment.values.get(100)), ['test.private'])
  assert.equal(h.button(form, '保存更改').props.disabled, true)
})

test('exclusion save failure preserves the draft and success confirms the applied list', async () => {
  let succeed = false; const calls = []
  const h = exclusionHarness({ act: async (action, payload) => {
    calls.push({ action, payload })
    if (!succeed) return null
    h.state.excludedApps = payload.excludedApps
    return h.state
  } })
  let form = h.render()
  allNodes(form).find((node) => node.props.type === 'checkbox').props.onChange({ target: { checked: false } })
  await h.button(h.render(), '保存更改').props.onClick()
  form = h.render()
  assert.ok(text(form).includes('排除名单未保存'))
  assert.equal(h.button(form, '保存更改').props.disabled, false)
  assert.deepEqual(Array.from(h.environment.values.get(100)), [])
  succeed = true
  await h.button(form, '保存更改').props.onClick()
  form = h.render()
  assert.ok(text(form).includes('已保存 · 对后续采集生效'))
  assert.equal(h.button(form, '保存更改').props.disabled, true)
  assert.equal(calls[1].action, 'setExcludedApps')
  assert.deepEqual(Array.from(calls[1].payload.excludedApps), [])
})

test('a changed order alone is not an unsaved exclusion change', () => {
  const h = exclusionHarness({ ids: ['a', 'b'] })
  h.environment.values.set(100, ['b', 'a'])
  assert.equal(h.button(h.render(), '保存更改').props.disabled, true)
})

test('application loading failures remain visible without losing saved exclusions', async () => {
  const effects = []
  const environment = { settings: true, values: new Map([[109, true]]), refs: new Map(), effects,
    fetch: async () => { throw new Error('native list unavailable') } }
  const tree = renderPanel({ ready: true, excludedApps: ['test.private'], records: [] }, environment)
  effects.length = 0
  const component = allNodes(tree).find((node) => node.type?.name === 'ExclusionSettings')
  environment.renderComponent(component, { active: true })
  const cleanup = effects[1]()
  await new Promise((resolve) => setImmediate(resolve))
  const form = environment.renderComponent(component, { active: true })
  assert.ok(text(form).includes('读取应用列表失败: native list unavailable'))
  assert.ok(text(form).includes('test.private'))
  assert.ok(allNodes(form).some((node) => node.props.role === 'alert'))
  cleanup()
})

test('application management loads only on expansion and keeps stopped apps in the single list', async () => {
  const calls = []; const effects = []
  const environment = { settings: true, values: new Map(), refs: new Map(), effects,
    fetch: async (url) => { calls.push(url); return { ok: true, json: async () => ({ ok: true, applications: [{ bundleId: 'test.editor', name: 'Editor' }] }) } } }
  const tree = renderPanel({ ready: true, excludedApps: ['test.stopped'], records: [] }, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'ExclusionSettings')
  const render = () => { effects.length = 0; return environment.renderComponent(component, { active: true }) }
  let form = render()
  assert.equal(effects[1](), undefined); assert.equal(calls.length, 0)
  allNodes(form).find((node) => node.props.className === 'st-exclusion-toggle').props.onClick()
  form = render(); const cleanup = effects[1](); await nextTick(); form = render()
  assert.equal(calls.length, 1)
  assert.equal(allNodes(form).filter((node) => node.props.type === 'checkbox').length, 2)
  assert.ok(text(form).includes('未运行'))
  allNodes(form).find((node) => node.type === 'button' && text(node).startsWith('已排除')).props.onClick()
  form = render()
  const selected = allNodes(form).filter((node) => node.props.type === 'checkbox')
  assert.equal(selected.length, 1); assert.ok(selected[0].props['aria-label'].includes('test.stopped'))
  selected[0].props.onChange({ target: { checked: false } })
  allNodes(render()).find((node) => node.type === 'button' && text(node).startsWith('全部')).props.onClick()
  form = render()
  assert.equal(allNodes(form).find((node) => node.props.type === 'checkbox' && node.props['aria-label'].includes('test.stopped')).props.checked, false)
  assert.equal(allNodes(form).filter((node) => node.props.className === 'st-exclusion-list').length, 1)
  cleanup()
})

test('capture fields preserve immediate-save semantics and show independent success and failure', async () => {
  const environment = { settings: true, values: new Map() }
  const tree = renderPanel({ ready: true, sampleIntervalSec: 5, analysisWindowSec: 300, observations: [] }, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'CaptureSettings')
  let resolve; const calls = []
  const render = () => environment.renderComponent(component, { act: (action, payload) => { calls.push({ action, payload }); return new Promise((done) => { resolve = done }) } })
  let form = render()
  const input = allNodes(form).find((node) => node.props.type === 'number')
  input.props.onBlur({ target: { value: '15' } })
  form = render(); assert.ok(text(form).includes('保存中'))
  resolve({ ok: true }); await nextTick(); form = render()
  assert.ok(text(form).includes('已保存'))
  allNodes(form).find((node) => node.type === 'select').props.onChange({ target: { value: '60' } })
  resolve(null); await nextTick(); form = render()
  assert.deepEqual(calls.map((call) => [call.action, call.payload.intervalSec]), [['setSampleInterval', 15], ['setInterval', 60]])
  assert.ok(text(form).includes('已保存')); assert.ok(text(form).includes('未保存'))
  assert.ok(allNodes(form).some((node) => node.props.role === 'alert'))
})

test('model save reports in-progress and errors locally, retains drafts and confirms a successful retry', async () => {
  const environment = { settings: true, values: new Map([[107, false], [103, { efforts: [{ id: 'low' }, { id: 'high' }] }]]) }
  const state = { ready: true, observations: [], modelSettings: { provider: 'mock', model: 'vision', reasoningEffort: 'low' } }
  const tree = renderPanel(state, environment); const component = allNodes(tree).find((node) => node.type?.name === 'ModelSettings')
  let resolve; let submitted
  const render = () => environment.renderComponent(component, { state, act: (_action, payload) => { submitted = payload; return new Promise((done) => { resolve = done }) } })
  let form = render()
  const saveButton = (node) => allNodes(node).find((item) => item.type === 'button' && text(item) === '保存模型设置')
  assert.equal(saveButton(form).props.disabled, true)
  allNodes(form).find((node) => node.props['aria-label'] === '思考强度').props.onChange({ target: { value: 'high' } })
  form = render(); const task = saveButton(form).props.onClick()
  assert.ok(text(render()).includes('保存中'))
  resolve(null); await task; form = render()
  assert.ok(text(form).includes('模型设置未保存'))
  assert.equal(allNodes(form).find((node) => node.props['aria-label'] === '思考强度').props.value, 'high')
  const retry = saveButton(form).props.onClick(); state.modelSettings = submitted.settings; resolve(state); await retry
  form = render(); assert.ok(text(form).includes('模型设置已保存'))
  assert.equal(saveButton(form).props.disabled, true)
})

test('panel shows observation, analysis, queue counts and keyframe reasons', () => {
  const environment = { settings: true }
  const tree = renderPanel({
    ready: true, running: true, busy: true, sampling: false, analyzing: true,
    captures: 8, keyframes: 2, queueLength: 1, analyses: 0, sampleIntervalSec: 2,
    records: [], observations: [{ id: 'frame-one', at: Date.now(), reason: 'change', analysisStatus: 'pending' }],
  }, environment)
  const content = text(tree)
  const form = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'CaptureSettings'))
  const samplingInput = allNodes(form).find((node) => node.type === 'input' && node.props.type === 'number')
  assert.equal(samplingInput.props.defaultValue, '2')
  assert.equal(samplingInput.props.min, 1)
  assert.ok(content.includes('采样间隔: 2 秒'))
  for (const expected of ['观察中 · 分析中', '已采样: 8', '观察记录: 2', '待分析: 1', '画面变化', '等待分析']) {
    assert.ok(content.includes(expected), expected)
  }
  const capture = allNodes(tree).find((node) => node.type === 'button' && text(node).trim() === '立即分析')
  assert.equal(capture.props.disabled, false)
})

test('pending observations show context without requesting retired input permissions', () => {
  const tree = renderPanel({ captureSource: 'failed', lastError: 'Enable Screen Recording',
    records: [{ id: 'pending-frame', at: Date.now(), reason: 'context', imageReused: true, analysisStatus: 'pending',
      context: { app: 'Editor', title: 'Returning to A', url: 'https://test/A' } }] }, { settings: true })
  for (const expected of ['原生采集: 失败', 'Returning to A', 'https://test/A', '图片复用']) {
    assert.ok(text(tree).includes(expected), expected)
  }
  assert.ok(!text(tree).includes('输入监控'))
})

test('panel renders progress from contextual model analysis', () => {
  const tree = renderPanel({ records: [{
    id: 'frame-two', at: Date.now(), reason: 'manual', analysisStatus: 'complete',
    analysis: { activity: '编写代码', summary: '在开发插件。', change: '增加了关键帧选择。' },
  }] })
  assert.ok(text(tree).includes('进展: 增加了关键帧选择。'))
  assert.ok(text(tree).includes('手动采集'))
})

test('capacity shows backlog draining instead of falsely claiming capture is active', () => {
  const tree = renderPanel({ ready: true, running: true, capturePaused: true, unfinishedCount: 782, retention: 80, pendingCapacity: 780,
    captureResumeAt: 774, queueLength: 776, analyzing: true, records: [] })
  for (const expected of ['暂停采集，正在处理积压', '正在分析积压记录', '782 / 780', '774']) assert.ok(text(tree).includes(expected), expected)
})

test('screen sleep is displayed as waiting, not recording failure or manual pause', () => {
  const tree = renderPanel({ ready: true, running: true, captureSource: 'waiting', analyzing: true, records: [] })
  assert.ok(text(tree).includes('等待屏幕恢复'))
  assert.ok(text(tree).includes('分析中'))
  assert.ok(!text(tree).includes('操作出现错误'))
  assert.ok(!text(tree).includes('观察中'))
})

test('analysis error banner exposes the request, finish reason and output budget', () => {
  const tree = renderPanel({ lastError: 'model output was truncated', records: [],
    lastAnalysis: { outcome: 'failed', requestId: 'request-1234', finish: { kind: 'max-tokens' }, usage: { outputTokens: 2400 }, maxTokens: 16384 } })
  for (const expected of ['request-1234', 'max-tokens', '2400 / 16384']) assert.ok(text(tree).includes(expected), expected)
})

test('only a visible recorder surface marks the native window title and restores current chat title', () => {
  const effects = []; let title = 'Harness'; let changed; let visible
  const document = { baseURI: 'http://localhost/', documentElement: { lang: 'zh-CN' }, head: {},
    get title() { return title }, set title(value) { title = value; changed?.() } }
  renderPanel({ records: [] }, { document, effects, page: { getClientRects: () => [{}] },
    MutationObserver: class { constructor(fn) { changed = fn } observe() {} disconnect() { changed = null } },
    IntersectionObserver: class { constructor(fn) { visible = (value) => fn([{ isIntersecting: value }]) } observe() {} disconnect() {} } })
  const cleanup = effects[0]()
  assert.equal(title, 'Harness [dsh-screen-trail]')
  document.title = 'Updated title'; assert.equal(title, 'Updated title [dsh-screen-trail]')
  visible(false); document.title = 'Normal chat'; assert.equal(title, 'Normal chat')
  visible(true); assert.equal(title, 'Normal chat [dsh-screen-trail]')
  cleanup(); assert.equal(title, 'Normal chat')
})

test('empty activity list exposes pending evidence and analysis while clear stays in settings', () => {
  const tree = renderPanel({ ready: true, records: [], selfExcluded: true, running: true, observations: [{ id: 'pending-one', at: Date.now(), analysisStatus: 'pending' }] })
  for (const expected of ['当天暂无记录', '采集证据 (1)', '记录面板自身已排除']) assert.ok(text(tree).includes(expected), expected)
  assert.ok(!allNodes(tree).some((node) => node.type === 'button' && text(node) === '清空'))
  const analyse = allNodes(tree).find((node) => node.type === 'button' && text(node).trim() === '立即分析')
  assert.equal(analyse.props.disabled, false)
})

test('Windows instructions do not ask for macOS permission settings', () => {
  const environment = { settings: true }
  const tree = renderPanel({ platform: 'win32', ready: true, records: [], observations: [], permission: 'denied' }, environment)
  const form = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'CaptureSettings'))
  assert.ok(text(tree).includes('Windows 采集需要已解锁的交互式桌面'))
  assert.ok(!text(form).includes('Windows 采集当前登录桌面的主屏'))
  assert.ok(!text(tree).includes('打开系统设置'))
  assert.ok(!text(form).includes('首次截屏时 macOS'))
})

test('date tabs expose the selected day, date picker and pagination without relative-time labels', () => {
  const tree = renderPanel({ ready: true, activityCount: 2, records: [{ id: 'overnight', at: Date.parse('2026-11-23T23:55:00+08:00'),
    lastSeenAt: Date.parse('2026-11-24T00:10:00+08:00'), analysis: { activity: '持续工作', summary: '跨午夜。' } }] },
  { day: '2026-11-23', nextCursor: 'next-page' })
  const nodes = allNodes(tree); const tabs = nodes.filter((node) => node.props.role === 'tab')
  assert.equal(tabs.length, 7); assert.equal(tabs.filter((node) => node.props['aria-selected']).length, 1)
  assert.equal(tabs.find((node) => node.props['aria-selected']).props.title, '2026-11-23')
  assert.ok(nodes.some((node) => node.type === 'input' && node.props.type === 'date'))
  assert.ok(text(tree).includes('23:55 – 2026-11-24 00:10'))
  assert.ok(text(tree).includes('加载更多')); assert.ok(!text(tree).includes('小时前'))
  const empty = renderPanel({ ready: true, records: [], observations: [] }, { day: '2026-11-01' })
  assert.ok(text(empty).includes('当天暂无记录'))
})

const nextTick = () => new Promise(setImmediate)
const pageRecord = (id) => ({ id, at: Date.now(), analysis: { activity: id, summary: id } })
function dynamicPanel(fetch, day = '2026-11-23') {
  const environment = { fetch, day, dynamic: true, values: new Map(), refs: new Map(), effects: [] }
  let state = { ready: true, eventsRevision: 1, activityCount: 5, observations: [] }
  return {
    environment,
    render: (revision = state.eventsRevision) => { state = { ...state, eventsRevision: revision }; environment.effects = []; environment.layoutEffects = []; return renderPanel(state, environment) },
    load: () => environment.effects[1](),
  }
}

test('initial loading is busy immediately without flashing text, skeletons or a false empty state', () => {
  const app = dynamicPanel(() => new Promise(() => {}))
  let tree = app.render()
  const loading = () => allNodes(tree).find((node) => node.props.className === 'st-day-refresh')
  assert.equal(loading().props.role, 'status')
  const delayed = () => allNodes(loading()).find((node) => node.type?.name === 'DelayedLoadingText')
  assert.equal(text(loading()), '')
  assert.equal(delayed().props.busy, true)
  assert.ok(delayed().props.text.includes('2026-11-23'))
  assert.doesNotMatch(source, /st-skeleton|daySkeleton|DayLoading|st-day-placeholder/)
  assert.ok(!allNodes(tree).some((node) => node.type === 'article'))
  assert.ok(!text(tree).includes('当天暂无记录'))
  const panel = allNodes(tree).find((node) => node.props.role === 'tabpanel')
  assert.equal(panel.props['aria-busy'], true)
  allNodes(tree).find((node) => node.props['aria-label'] === '前一天').props.onClick()
  tree = app.render()
  assert.ok(delayed().props.text.includes('2026-11-22'))
  assert.equal(text(loading()), '')
  assert.ok(!text(tree).includes('当天暂无记录'))
})

test('refresh keeps old content in place and only new same-day IDs get card entry motion', async () => {
  let resolve
  const app = dynamicPanel(() => new Promise((done) => { resolve = done }))
  app.render(); let cleanup = app.load()
  resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision: 1, total: 1, records: [pageRecord('first')], nextCursor: null }) })
  await nextTick()
  let tree = app.render()
  assert.deepEqual(Array.from(app.environment.values.get(8).enteringIds), [])
  assert.equal(allNodes(tree).find((node) => node.props.className === 'st-day-content').props.key, undefined)
  cleanup(); app.render(2); cleanup = app.load(); tree = app.render(2)
  assert.ok(text(tree).includes('first'))
  assert.ok(!allNodes(tree).some((node) => node.props.className === 'st-skeletons'))
  assert.equal(allNodes(tree).find((node) => node.type?.name === 'DelayedLoadingText').props.busy, true)
  resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision: 2, total: 2, records: [pageRecord('new'), pageRecord('first')], nextCursor: null }) })
  await nextTick(); tree = app.render(2)
  assert.deepEqual(Array.from(app.environment.values.get(8).enteringIds), ['new'])
  const cards = allNodes(tree).filter((node) => node.type === 'article')
  assert.equal(cards[0].props['data-card-enter'], true); assert.equal(cards[1].props['data-card-enter'], undefined)
  cleanup()
})

test('date changes clear request errors but reset scroll only after the new page commits', async () => {
  const app = dynamicPanel(async (url) => url.includes('2026-11-23')
    ? { ok: false, status: 500, json: async () => ({ ok: false, error: 'old day failed' }) }
    : { ok: true, json: async () => ({ ok: true, date: '2026-11-22', revision: 1, records: [], total: 0, nextCursor: null }) })
  app.render(); let cleanup = app.load(); await nextTick()
  let tree = app.render(); const positions = []
  allNodes(tree).find((node) => node.props.className === 'st-body').props.ref.current = { scrollTo: (position) => positions.push(position) }
  allNodes(tree).find((node) => node.props['aria-label'] === '前一天').props.onClick()
  tree = app.render()
  assert.ok(!text(tree).includes('old day failed'))
  assert.equal(allNodes(tree).find((node) => node.type?.name === 'DelayedLoadingText').props.busy, true)
  assert.equal(positions.length, 0)
  cleanup(); cleanup = app.load(); await nextTick(); app.render(); app.environment.layoutEffects[0]()
  assert.equal(positions[0].top, 0); assert.equal(positions[0].behavior, 'instant')
  cleanup()
})

test('switching dates aborts stale results instead of replacing the newly selected day', async () => {
  const calls = []
  const app = dynamicPanel((url) => new Promise((resolve) => calls.push({ url, resolve })))
  let tree = app.render(); const cancel = app.load(); await nextTick()
  const previous = allNodes(tree).find((node) => node.props['aria-label'] === '前一天')
  previous.props.onClick(); cancel(); app.render(); const cleanup = app.load(); await nextTick()
  calls[1].resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-22', revision: 1, records: [pageRecord('new day')], total: 1, nextCursor: null }) })
  await nextTick()
  calls[0].resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision: 1, records: [pageRecord('stale')], total: 1, nextCursor: null }) })
  await nextTick(); tree = app.render(); cleanup()
  assert.ok(text(tree).includes('new day')); assert.ok(!text(tree).includes('stale'))
  assert.equal(app.environment.values.get(6), '2026-11-22')
})

test('load more appends only the next page and revision refresh preserves the selected date and expanded card', async () => {
  const calls = []; let revision = 1
  const app = dynamicPanel(async (url) => {
    calls.push(url); const cursor = new URL(url, 'http://localhost').searchParams.get('cursor')
    return { ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision, total: 2,
      records: [pageRecord(cursor ? 'second' : 'first')], nextCursor: cursor ? null : 'cursor-two' }) }
  })
  app.render(); let cleanup = app.load(); await nextTick()
  let tree = app.render()
  allNodes(tree).find((node) => node.type === 'button' && text(node) === '加载更多').props.onClick()
  cleanup(); app.render(); cleanup = app.load(); await nextTick()
  tree = app.render()
  assert.equal(calls.length, 2); assert.ok(calls[1].includes('cursor=cursor-two'))
  assert.ok(text(tree).includes('first')); assert.ok(text(tree).includes('second'))
  app.environment.values.set(3, 'first')
  revision = 2; cleanup(); app.render(2); cleanup = app.load(); await nextTick(); tree = app.render(2)
  assert.equal(calls.length, 4); assert.equal(app.environment.values.get(3), 'first')
  assert.ok(allNodes(tree).some((node) => node.props.role === 'tab' && node.props.title === '2026-11-23' && node.props['aria-selected']))
  cleanup()
})

test('event request errors are visible with an explicit retry control', async () => {
  const app = dynamicPanel(async () => ({ ok: false, status: 500, json: async () => ({ ok: false, error: 'database read failed' }) }))
  app.render(); const cleanup = app.load(); await nextTick(); const tree = app.render(); cleanup()
  assert.ok(text(tree).includes('database read failed'))
  assert.ok(allNodes(tree).some((node) => node.type === 'button' && text(node) === '重试'))
  assert.ok(!text(tree).includes('当天暂无记录'))
})

test('settings navigation keeps all forms mounted but loads only the active section', () => {
  const environment = { settings: true, values: new Map() }
  const state = { ready: true, observations: [] }
  let tree = renderPanel(state, environment)
  const panel = (id) => allNodes(tree).find((node) => node.props.id === `st-settings-panel-${id}`)
  const component = (name) => allNodes(tree).find((node) => node.type?.name === name)
  assert.equal(panel('capture').props.hidden, false)
  assert.equal(panel('model').props.hidden, true)
  assert.equal(component('ModelSettings').props.active, false)
  assert.equal(component('ExclusionSettings').props.active, false)
  allNodes(tree).find((node) => node.props.id === 'st-settings-tab-model').props.onClick()
  tree = renderPanel(state, environment)
  assert.equal(panel('capture').props.hidden, true)
  assert.equal(panel('model').props.hidden, false)
  assert.equal(component('ModelSettings').props.active, true)
  assert.ok(component('CaptureSettings'))
  allNodes(tree).find((node) => node.props.id === 'st-settings-tab-privacy').props.onClick()
  tree = renderPanel(state, environment)
  assert.equal(component('ExclusionSettings').props.active, true)
  assert.equal(component('ModelSettings').props.active, false)
  assert.ok(allNodes(tree).some((node) => node.props.className === 'st-danger' || node.props.className === 'st-settings-section st-danger'))
})

test('settings tabs support keyboard navigation with focus and selection together', () => {
  const focus = []; const values = new Map()
  const environment = { settings: true, values, document: { baseURI: 'http://localhost/', documentElement: { lang: 'zh-CN' },
    getElementById: (id) => ({ focus: () => focus.push(id) }) } }
  const tree = renderPanel({ ready: true, observations: [] }, environment)
  const first = allNodes(tree).find((node) => node.props.id === 'st-settings-tab-capture')
  let prevented = false
  first.props.onKeyDown({ key: 'ArrowRight', preventDefault() { prevented = true } })
  assert.equal(prevented, true); assert.equal(values.get(15), 'model')
  assert.deepEqual(focus, ['st-settings-tab-model'])
  first.props.onKeyDown({ key: 'End', preventDefault() {} })
  assert.equal(values.get(15), 'advanced')
})

test('screenshot preview includes evidence, deduplicates IDs and supports bounded keyboard navigation', () => {
  const at = Date.now()
  const state = { ready: true, observations: [{ id: 'evidence', at }], records: [
    { id: 'activity', at, analysis: { activity: 'Build a journal' }, evidence: [{ id: 'evidence', at }] },
    { id: 'next', at, analysis: { activity: 'Read a document' } },
  ] }
  const environment = { values: new Map([[4, 'activity']]) }
  let tree = renderPanel(state, environment)
  const preview = () => environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  const button = (name) => allNodes(preview()).find((node) => node.props['aria-label'] === name)
  assert.equal(preview().type, 'dialog')
  assert.equal(button('上一张截图').props.disabled, true)
  assert.ok(text(preview()).includes('1 / 3'))
  preview().props.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
  tree = renderPanel(state, environment)
  assert.equal(environment.values.get(4), 'evidence')
  assert.ok(text(preview()).includes('2 / 3'))
  button('下一张截图').props.onClick(); tree = renderPanel(state, environment)
  assert.equal(button('下一张截图').props.disabled, true)
  preview().props.onCancel({ preventDefault() {} })
  assert.equal(environment.values.get(4), null)
})

test('preview stays mounted for native close motion and image failures expose a working retry', async () => {
  const requests = []; const logs = []
  const environment = { values: new Map([[4, 'image']]), refs: new Map(), effects: [],
    console: { error: (...args) => logs.push(args) },
    Image: class { decode() { return new Promise((resolve, reject) => requests.push({ resolve, reject })) } } }
  const state = { ready: true, records: [{ id: 'image', at: Date.now() }] }
  const render = () => {
    const tree = renderPanel(state, environment); environment.effects = []
    return environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  }
  let preview = render()
  const lifecycle = []
  let finishExit
  const exit = new Promise((resolve) => { finishExit = resolve })
  const dialog = { open: false, showModal() { this.open = true; lifecycle.push('open') }, close() { this.open = false; lifecycle.push('close') },
    getAnimations: () => [{ finished: exit }] }
  preview.props.ref.current = dialog; environment.effects[0](); const cleanup = environment.effects[1]()
  requests[0].reject(new Error('decode failed')); await nextTick(); preview = render()
  assert.ok(text(preview).includes('截图加载失败')); assert.ok(text(preview).includes('decode failed'))
  assert.equal(logs.length, 1)
  allNodes(preview).find((node) => node.type === 'button' && text(node) === '重试').props.onClick()
  cleanup(); render(); environment.effects[1](); requests[1].resolve(); await nextTick(); preview = render()
  assert.ok(allNodes(preview).some((node) => node.type === 'img'))
  preview.props.onCancel({ preventDefault() {} }); preview = render(); environment.effects[0]()
  assert.equal(preview.type, 'dialog'); assert.deepEqual(lifecycle, ['open', 'close'])
  assert.ok(allNodes(preview).some((node) => node.type === 'img'), 'the closing image must remain until the opacity transition ends')
  finishExit(); await nextTick()
  preview = render(); assert.ok(!allNodes(preview).some((node) => node.type === 'img'))
})

test('preview deduplicates shared cover images without losing evidence navigation', () => {
  const at = Date.now()
  const environment = { values: new Map([[4, 'cover-observation']]) }
  const tree = renderPanel({ ready: true, records: [{ id: 'activity', imageId: 'shared-image', at, coverObservationId: 'cover-observation',
    evidence: [{ id: 'cover-observation', imageId: 'shared-image', at }, { id: 'other', imageId: 'another-image', at }],
    analysis: { activity: 'Work' } }] }, environment)
  const preview = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  assert.ok(text(preview).includes('1 / 2'))
  allNodes(preview).find((node) => node.props['aria-label'] === '下一张截图').props.onClick()
  assert.equal(environment.values.get(4), 'other')
})

test('preview retains decoded content and its caption until the latest image is ready', async () => {
  const requests = []
  const environment = { values: new Map([[4, 'first']]), refs: new Map(), effects: [],
    Image: class { decode() { return new Promise((resolve) => requests.push({ resolve })) } } }
  const state = { ready: true, records: ['first', 'slow', 'latest'].map((id) => ({ id, at: Date.now(), analysis: { activity: id } })) }
  const render = () => {
    const tree = renderPanel(state, environment); environment.effects = []
    return environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  }
  render(); let cleanup = environment.effects[1](); requests[0].resolve(); await nextTick()
  environment.values.set(4, 'slow'); cleanup(); render(); cleanup = environment.effects[1]()
  let preview = render()
  assert.ok(allNodes(preview).find((node) => node.type === 'img').props.src.includes('first'))
  assert.ok(text(preview).includes('first')); assert.ok(text(preview).includes('正在读取截图'))
  environment.values.set(4, 'latest'); cleanup(); render(); cleanup = environment.effects[1]()
  requests[2].resolve(); await nextTick(); requests[1].resolve(); await nextTick(); preview = render()
  const image = allNodes(preview).find((node) => node.type === 'img' && !node.props['aria-hidden'])
  assert.ok(image.props.src.includes('latest'))
  assert.equal(image.props.alt, 'latest'); assert.ok(!text(preview).includes('正在读取截图'))
  cleanup()
})

test('folded content remains mounted for height motion but is inert and hidden from assistive technology', () => {
  const environment = { values: new Map(), effects: [] }
  const tree = renderPanel({ ready: true, records: [{ id: 'work', at: Date.now(), analysis: { activity: 'Work', details: ['Details'] } }] }, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'Reveal')
  let closed = environment.renderComponent(component)
  assert.equal(closed.props.inert, true); assert.equal(closed.props['aria-hidden'], true)
  assert.equal(closed.props['data-open'], undefined); assert.ok(!text(closed).includes('Details'))
  environment.effects.length = 0
  const opened = environment.renderComponent(component, { open: true })
  assert.equal(opened.props.inert, false); assert.equal(opened.props['aria-hidden'], false)
  assert.equal(opened.props['data-open'], true)
  environment.effects[0]()
  closed = environment.renderComponent(component)
  assert.ok(text(closed).includes('Details'), 'after first expansion, retain content for the closing transition')
})

test('settings keep unsaved markers without an explanatory footer', () => {
  const environment = { settings: true, values: new Map() }
  const state = { ready: true, records: [] }
  let tree = renderPanel(state, environment)
  assert.ok(!allNodes(tree).some((node) => node.props.className === 'st-settings-footer'))
  environment.values.set(14, { model: true }); tree = renderPanel(state, environment)
  assert.ok(!allNodes(tree).some((node) => node.props.className === 'st-settings-footer'))
  assert.equal(allNodes(tree).filter((node) => node.props.className === 'st-unsaved').length, 2)
})

test('marked descriptions are removed while field labels, controls and idle feedback remain correct', () => {
  const environment = { settings: true }
  const tree = renderPanel({ ready: true, activityCount: 1, records: [], observations: [] }, environment)
  const capture = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'CaptureSettings'))
  const model = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ModelSettings'))
  const exclusions = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ExclusionSettings'))
  const content = [text(tree), text(capture), text(model), text(exclusions)].join(' ')
  for (const removed of ['将屏幕活动整理为可回看的时间线', '代表截图会发送给所选模型分析', '设置采样间隔与批量分析的周期',
    '多久采样一次主屏', '多久将代表画面一起交给模型分析', '修改后自动保存并生效', '首次截屏时 macOS',
    '为后续分析选择模型与思考强度', '选择支持图片的模型', '仅显示当前模型支持的选项',
    '点击本区域的保存按钮后生效', '指定不参与采集的前台应用', '查看运行状态，或管理本地记录',
    '暂停记录并删除本地全部纪事记录与截图', '采集设置自动保存']) assert.ok(!content.includes(removed), removed)
  for (const label of ['采样间隔', '分析周期', '分析模型', '思考强度', '保存模型设置', '应用采集排除']) assert.ok(content.includes(label), label)
  assert.ok(allNodes(capture).filter((node) => node.props.className === 'st-setting-feedback').every((node) => text(node) === ''))
  assert.ok(!allNodes(tree).some((node) => node.props.className === 'st-section-intro'))
  assert.ok(text(tree).includes('删除记录')); assert.ok(text(tree).includes('清空'))
})

test('capture rows separate aligned controls from feedback and keep the number unit inside its field', () => {
  const environment = { settings: true }
  const tree = renderPanel({ ready: true, records: [] }, environment)
  const form = environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'CaptureSettings'))
  const rows = allNodes(form).filter((node) => node.props.className === 'st-setting-row')
  assert.equal(rows.length, 2)
  for (const row of rows) {
    const control = allNodes(row).find((node) => node.props.className === 'st-setting-control')
    const status = allNodes(row).find((node) => node.props.className === 'st-setting-status')
    assert.ok(status); assert.ok(!allNodes(control).some((node) => node.props.className === 'st-setting-feedback'))
    const label = allNodes(row).find((node) => node.type === 'label')
    assert.ok(allNodes(control).some((node) => node.props.id === label.props.htmlFor))
  }
  const numberField = allNodes(form).find((node) => node.props.className === 'st-number-field')
  const input = allNodes(numberField).find((node) => node.props.type === 'number')
  const unit = allNodes(numberField).find((node) => node.props.className === 'st-number-unit')
  assert.equal(input.props['aria-describedby'], unit.props.id)
  assert.equal(text(unit), '秒'); assert.equal(input.props.style, undefined)
})

test('reopening a preview cancels an earlier exit cleanup instead of erasing the reopened image', async () => {
  const environment = { values: new Map([[4, 'image']]), refs: new Map(), effects: [], Image: class { decode() { return Promise.resolve() } } }
  const state = { ready: true, records: [{ id: 'image', at: Date.now() }] }
  const render = () => {
    const tree = renderPanel(state, environment); environment.effects = []
    return environment.renderComponent(allNodes(tree).find((node) => node.type?.name === 'ScreenshotPreview'))
  }
  let finishExit
  const exit = new Promise((resolve) => { finishExit = resolve })
  let preview = render()
  const dialog = { open: false, showModal() { this.open = true }, close() { this.open = false }, getAnimations: () => [{ finished: exit }] }
  preview.props.ref.current = dialog
  let cleanup = environment.effects[0](); environment.effects[1](); await nextTick()
  environment.values.set(4, null); cleanup(); render(); cleanup = environment.effects[0]()
  environment.values.set(4, 'image'); cleanup(); render(); environment.effects[0]()
  finishExit(); await nextTick(); preview = render()
  assert.equal(dialog.open, true)
  assert.ok(allNodes(preview).some((node) => node.type === 'img'))
  preview.props.onClose(); assert.equal(environment.values.get(4), 'image', 'a stale native close event must not close a reopened dialog')
})

test('selecting dates within the visible strip preserves its range instead of recentering every click', () => {
  const environment = { day: '2026-11-23', values: new Map() }
  const state = { ready: true, records: [] }
  let tree = renderPanel(state, environment)
  const tabs = () => allNodes(tree).filter((node) => node.props.role === 'tab')
  const dates = tabs().map((node) => node.props.title)
  tabs().find((node) => node.props.title === '2026-11-24').props.onClick()
  tree = renderPanel(state, environment)
  assert.deepEqual(tabs().map((node) => node.props.title), dates)
  assert.equal(tabs().find((node) => node.props['aria-selected']).props.title, '2026-11-24')
  allNodes(tree).find((node) => node.props.type === 'date').props.onChange({ target: { validity: { valid: true }, value: '2026-11-28' } })
  tree = renderPanel(state, environment)
  assert.equal(tabs().find((node) => node.props['aria-selected']).props.title, '2026-11-28')
})

test('pending date changes retain the displayed page, its date and expanded state until the response commits', async () => {
  const requests = []
  const app = dynamicPanel((url) => new Promise((resolve) => requests.push({ url, resolve })))
  app.render(); let cleanup = app.load()
  requests[0].resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision: 1, total: 1, records: [pageRecord('old record')], nextCursor: null }) })
  await nextTick(); let tree = app.render(); app.environment.values.set(3, 'old record')
  allNodes(tree).find((node) => node.props['aria-label'] === '前一天').props.onClick()
  cleanup(); tree = app.render(); cleanup = app.load(); tree = app.render()
  const panel = () => allNodes(tree).find((node) => node.props.id === 'st-day-events')
  assert.ok(text(tree).includes('old record')); assert.equal(panel().props['data-displayed-date'], '2026-11-23')
  assert.equal(panel().props['aria-busy'], true)
  assert.ok(!allNodes(tree).some((node) => node.type?.name === 'DayLoading'))
  assert.equal(app.environment.values.get(3), 'old record')
  requests[1].resolve({ ok: true, json: async () => ({ ok: true, date: '2026-11-22', revision: 1, total: 0, records: [], nextCursor: null }) })
  await nextTick(); tree = app.render()
  assert.equal(panel().props['data-displayed-date'], '2026-11-22')
  assert.ok(text(tree).includes('当天暂无记录')); assert.ok(!text(tree).includes('old record'))
  assert.equal(app.environment.values.get(3), null)
  assert.doesNotMatch(source, /\.st-day-content\s*\{\s*animation:/)
  cleanup()
})

test('a failed date request retains the last confirmed page and identifies the failed target date', async () => {
  const app = dynamicPanel(async (url) => url.includes('2026-11-23')
    ? { ok: true, json: async () => ({ ok: true, date: '2026-11-23', revision: 1, total: 1, records: [pageRecord('confirmed record')], nextCursor: null }) }
    : { ok: false, status: 500, json: async () => ({ ok: false, error: 'read failed' }) })
  app.render(); let cleanup = app.load(); await nextTick(); let tree = app.render()
  allNodes(tree).find((node) => node.props['aria-label'] === '前一天').props.onClick()
  cleanup(); app.render(); cleanup = app.load(); await nextTick(); tree = app.render()
  assert.ok(text(tree).includes('2026-11-22: read failed'))
  assert.ok(text(tree).includes('confirmed record'))
  assert.equal(allNodes(tree).find((node) => node.props.id === 'st-day-events').props['data-displayed-date'], '2026-11-23')
  cleanup()
})

test('adjacent range boundaries shift exactly one date and the today boundary rejects future navigation', () => {
  const environment = { day: '2026-11-23', values: new Map() }
  const state = { ready: true, records: [] }
  let tree = renderPanel(state, environment)
  const tabs = () => allNodes(tree).filter((node) => node.props.role === 'tab')
  const initial = tabs().map((node) => node.props.title)
  tabs().at(-1).props.onClick(); tree = renderPanel(state, environment)
  allNodes(tree).find((node) => node.props['aria-label'] === '后一天').props.onClick(); tree = renderPanel(state, environment)
  assert.deepEqual(tabs().slice(0, 6).map((node) => node.props.title), initial.slice(1))
  assert.equal(tabs().at(-1).props['aria-selected'], true)
  tabs()[0].props.onClick(); tree = renderPanel(state, environment)
  allNodes(tree).find((node) => node.props['aria-label'] === '前一天').props.onClick(); tree = renderPanel(state, environment)
  assert.deepEqual(tabs().map((node) => node.props.title), initial)
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  allNodes(tree).find((node) => node.props.type === 'date').props.onChange({ target: { validity: { valid: true }, value: today } })
  tree = renderPanel(state, environment)
  const next = allNodes(tree).find((node) => node.props['aria-label'] === '后一天')
  assert.equal(next.props.disabled, true); next.props.onClick()
  assert.equal(environment.values.get(6), today)
  assert.ok(tabs().every((node) => node.props.title <= today))
})

test('all empty days share the same content without duplicate capture actions or permission notes', () => {
  const state = { ready: true, records: [], observations: [] }
  const todayTree = renderPanel(state)
  const pastTree = renderPanel(state, { day: '2026-11-23' })
  const empty = (tree) => allNodes(tree).find((node) => node.props.className === 'st-empty')
  assert.equal(text(empty(todayTree)), text(empty(pastTree)))
  assert.ok(!allNodes(empty(todayTree)).some((node) => node.type === 'button'))
  assert.ok(!text(empty(todayTree)).includes('权限'))
  assert.equal(allNodes(todayTree).filter((node) => node.type === 'button' && text(node).trim() === '开始记录').length, 1)
})

test('the activity count and loading label always have separate stable slots', () => {
  const environment = { values: new Map() }
  const state = { ready: true, records: [] }
  let tree = renderPanel(state, environment)
  const find = (name) => allNodes(tree).find((node) => node.props.className === name)
  const count = text(find('st-day-count'))
  assert.equal(text(find('st-day-refresh')), '')
  environment.values.set(10, true); tree = renderPanel(state, environment)
  assert.equal(text(find('st-day-count')), count)
  assert.equal(allNodes(find('st-day-refresh')).find((node) => node.type?.name === 'DelayedLoadingText').props.busy, true)
  assert.match(source, /\.st-day-total\s*\{[^}]*grid-template-rows:18px 18px/)
  const tabTransition = source.match(/\.st-btn\[role="tab"\], \.st-tab-exit\s*\{([^}]+)\}/)[1]
  assert.doesNotMatch(tabTransition, /transform/, 'date movement has one owner instead of competing CSS and Web Animations transforms')
})

test('date focus uses the selection indicator without an extra ring while other controls keep host focus styles', () => {
  assert.match(source, /\.st-page :focus-visible\s*\{[^}]*--dsw-focus-ring-color[^}]*--dsw-alias-state-business-primary/)
  assert.match(source, /\.st-page \.st-tab:focus, \.st-page \.st-tab:focus-visible\s*\{\s*outline:none/)
  assert.ok(source.includes('.st-tab-indicator'))
  assert.doesNotMatch(source, /outline:2px solid var\(--st-accent\)/)
})

function delayedStatusHarness() {
  const timers = new Map(); const cancelled = []; let nextId = 0
  const environment = { values: new Map(), effects: [], setTimeout: (callback, delay) => {
    const id = ++nextId; timers.set(id, { callback, delay }); return id
  }, clearTimeout: (id) => { cancelled.push(id); timers.delete(id) } }
  const tree = renderPanel({ ready: true, records: [] }, environment)
  const component = allNodes(tree).find((node) => node.type?.name === 'DelayedLoadingText')
  const render = (props) => { environment.effects = []; return environment.renderComponent(component, props) }
  const effect = () => environment.effects[0]()
  const fire = (id) => { const timer = timers.get(id); timers.delete(id); timer.callback() }
  return { render, effect, timers, cancelled, fire }
}

test('fast requests never announce loading and cancel their pending status timer', () => {
  const h = delayedStatusHarness()
  const props = { busy: true, requestKey: 'day:a', text: '正在读取 A' }
  assert.equal(h.render(props), null)
  const cleanup = h.effect()
  assert.equal(h.timers.get(1).delay, 300)
  cleanup()
  assert.equal(h.render({ ...props, busy: false }), null); h.effect()
  assert.equal(h.timers.size, 0); assert.deepEqual(h.cancelled, [1])
})

test('slow loading appears after the threshold but a new request or completion hides it immediately', () => {
  const h = delayedStatusHarness()
  const first = { busy: true, requestKey: 'day:a:revision:1', text: '正在读取 A' }
  h.render(first); const cleanupFirst = h.effect(); h.fire(1)
  assert.equal(h.render(first), '正在读取 A')
  const next = { busy: true, requestKey: 'day:b:revision:1', text: '正在读取 B' }
  assert.equal(h.render(next), null, 'old text must disappear before the new effect runs')
  cleanupFirst(); const cleanupNext = h.effect(); h.fire(2)
  assert.equal(h.render(next), '正在读取 B')
  const retry = { ...next, requestKey: 'day:b:revision:1:retry:1' }
  assert.equal(h.render(retry), null)
  cleanupNext(); const cleanupRetry = h.effect(); cleanupRetry()
  assert.equal(h.render({ ...retry, busy: false }), null)
  assert.equal(h.timers.size, 0)
})
