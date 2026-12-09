interface Window { __ModuleLoader__: { load(entry: { id: string; factory(require: (id: string) => any): unknown }): void } }
type PanelState = ReturnType<import('./trail.js').ScreenTrail['state']>
type EventPage = import('./types.js').DayPage & { pages: number; enteringIds?: string[] }
type ModelDetails = Awaited<ReturnType<import('./trail.js').ScreenTrail['modelDetails']>>
type ModelCatalog = Awaited<ReturnType<import('./trail.js').ScreenTrail['modelCatalog']>>['models']
type SettingsSection = 'capture' | 'model' | 'privacy' | 'advanced'
type PreviewFrame = { id: string; at: number; title: string; aliases: string[] }
type PreviewImage = { id: string; src: string; frame?: PreviewFrame }
type DateTabSnapshot = { date: string; left: number; width: number; content: import('react').ReactNode }
type DateTabExit = DateTabSnapshot & { delta: number; easing: string }
window.__ModuleLoader__.load({
  id: '@local/dsh-screen-trail',
  factory(require) {
    const React: typeof import('react') = require('react')
    // 宿主 Slot 接收动态属性；状态和组件输入在本文件内仍使用明确的类型。
    const h = React.createElement as (type: unknown, props?: object | null, ...children: unknown[]) => import('react').ReactElement

    const NS = 'screen-trail'
    const PANEL_ID = 'screen-trail'
    const API = '/screen-trail/api'
    const MAX_ERROR_CHARS = 180
    const SURFACE_MARKER = '[dsh-screen-trail]'

    const EN = {
      panel: 'DSH Screen',
      title: 'DSH Screen',
      advanced: 'Advanced',
      previousImage: 'Previous screenshot', nextImage: 'Next screenshot', previewHint: 'Use arrow keys to browse · Esc to close',
      imageUnavailable: 'Screenshot could not be loaded.',
      loadingImage: 'Loading screenshot…',
      settings: 'Settings', closeSettings: 'Close settings', captureSettings: 'Capture', privacySettings: 'Privacy and exclusions',
      runtimeDetails: 'Runtime details', dangerZone: 'Delete records',
      unsavedChanges: 'Unsaved changes',
      savedSetting: 'Saved', savingSetting: 'Saving…', saveSettingFailed: 'Not saved. Check the error and retry.',
      modelSaved: 'Model settings saved · applies to the next batch',
      modelDraft: 'Unsaved model changes',
      manageApps: 'Manage', collapseApps: 'Collapse', allApps: 'All apps', filterApps: 'Filter applications', notRunning: 'Not running',
      intro: 'Samples the primary display at your chosen interval (5 seconds by default). Every 5 minutes, up to 20 representative images become activities. Low-value images are discarded. This recorder page is excluded.',
      start: 'Start',
      stop: 'Pause',
      capture: 'Analyse now',
      clear: 'Clear all',
      confirmClear: 'Pause and clear every record?',
      yes: 'Clear',
      no: 'Cancel',
      interval: 'Analysis window',
      seconds: 'seconds',
      minutes: 'minutes',
      oneMinute: 'minute',
      recording: 'Observing',
      paused: 'Paused',
      idle: 'Not recording',
      working: 'Analysing',
      sampling: 'Sampling interval',
      analysisModel: 'Analysis model',
      effort: 'Reasoning effort',
      hostModel: 'Follow host model',
      defaultEffort: 'Model default',
      saveModel: 'Save model settings',
      refreshModels: 'Refresh models',
      loadingModels: 'Loading model information…',
      unsupportedEffort: 'Unsupported by this model',
      saveModelFailed: 'Model settings were not saved. Check the error and retry.',
      activities: 'Activities',
      today: 'Today', yesterday: 'Yesterday', journalDates: 'Journal dates', chooseDate: 'Choose date',
      previousDay: 'Previous day', nextDay: 'Next day', dayEmpty: 'No activities on this day',
      dayEmptyBody: 'Choose another date to view your journal.', loadingEvents: 'Loading activities…', loadMore: 'Load more',
      eventsChanged: 'Activities changed while loading. Please retry.',
      evidence: 'Screenshots',
      observations: 'Capture evidence',
      selfExcluded: 'This recorder page is excluded. Switch to another app or a normal chat to collect work; observing continues in the background.',
      excludedApps: 'App capture exclusions', removeApp: 'Remove',
      excludedList: 'Excluded', availableApps: 'Running apps', searchApps: 'Search app name or ID',
      noExcludedApps: 'No apps excluded', noExcludedHint: 'Select apps from the list to skip their screenshots.',
      noMatchingApps: 'No matching apps', noRunningApps: 'No apps available. Open an app, then refresh.',
      loadingApps: 'Loading running apps…', appsLoadFailed: 'Could not load running apps',
      appsUnsaved: 'Unsaved changes · not yet applied', appsSaved: 'Saved · applies to future captures',
      appsUnchanged: 'Applies to future captures', discardApps: 'Discard changes',
      savingApps: 'Saving…', appsCount: 'apps excluded', appExcluded: 'Exclude from capture',
      refreshApps: 'Refresh apps', saveApps: 'Save changes', exclusionHint: 'Skip screenshots when an excluded app is in front. Background windows are not hidden; existing records and analysis are unchanged.',
      excludedNow: 'Skipping front app', saveAppsFailed: 'The exclusion list was not saved.',
      waitingTitle: 'Organising your activity',
      waitingBody: 'Images are collected. The next batch will create or update an activity only when there is meaningful new work.',
      evidenceAnalysed: 'Analysed; a new activity is not always needed.',
      evidenceSampledOut: 'Not selected as a representative image for this batch.',
      samples: 'Samples',
      keyframes: 'Observations',
      queued: 'Queued',
      analysed: 'Analysed',
      pendingAnalysis: 'Waiting for analysis',
      firstFrame: 'First capture',
      changedFrame: 'Screen changed',
      motionFrame: 'Continuous changes',
      heartbeatFrame: 'Timed capture',
      manualFrame: 'Manual capture',
      change: 'Progress',
      contextFrame: 'Context changed',
      clickFrame: 'Click',
      submitFrame: 'Submitted',
      typingFrame: 'Typing paused',
      scrollFrame: 'Scrolling stopped',
      resultFrame: 'Result',
      returnFrame: 'Returned to an earlier screen',
      reuse: 'Shared image',
      modelCalls: 'Model requests',
      eventSource: 'Native capture',
      eventReady: 'Listening',
      eventStopped: 'Stopped',
      eventStarting: 'Starting',
      helperDownloading: 'Downloading capture helper…', helperPreparing: 'Preparing capture helper…',
      eventFailed: 'Failed',
      screenWaiting: 'Waiting for the screen to wake',
      eventDisabled: 'Polling only',
      accessibility: 'Accessibility',
      inputMonitoring: 'Input Monitoring',
      observedUntil: 'Observed until',
      draining: 'Capture paused; processing backlog',
      backlogTitle: 'Processing the observation backlog',
      backlogBody: 'Capture resumes automatically after the queue drops to',
      analysisRequest: 'Request',
      analysisFinish: 'Finish',
      analysisUsage: 'Output tokens / budget',
      emptyTitle: 'Nothing captured yet',
      emptyBody: 'Start observing, then switch to another window. This page will not record itself. Representative images are analysed together into activities.',
      windowsPermissionBody: 'Windows capture requires an unlocked interactive desktop. Security and sign-in screens are not captured.',
      windowsPermissionTitle: 'Waiting for the Windows desktop',
      permissionTitle: 'Screen Recording permission is required',
      permissionBody: 'macOS blocks screen capture until this application is allowed. Open System Settings, enable Screen & System Audio Recording for DeepSeek Harness, then restart the application.',
      openSettings: 'Open System Settings',
      retry: 'Try again',
      failed: 'An operation failed',
      analysisFailed: 'Analysis failed',
      noAnalysis: 'No analysis for this capture.',
      details: 'Details',
      hideDetails: 'Hide details',
      entities: 'Extracted',
      todos: 'Next steps',
      tags: 'Topics',
      delete: 'Delete entry',
      deleteOne: 'Delete',
      model: 'Model',
      untitled: 'Untitled screen',
      openImage: 'Open screenshot',
      closeImage: 'Close screenshot',
    }

    const ZH = {
      panel: '屏幕记录',
      title: '屏幕记录',
      advanced: '高级',
      previousImage: '上一张截图', nextImage: '下一张截图', previewHint: '方向键切换 · Esc 关闭',
      imageUnavailable: '截图加载失败。',
      loadingImage: '正在读取截图…',
      settings: '设置', closeSettings: '关闭设置', captureSettings: '采集', privacySettings: '隐私与排除',
      runtimeDetails: '运行详情', dangerZone: '删除记录',
      unsavedChanges: '有未保存的更改',
      savedSetting: '已保存', savingSetting: '保存中…', saveSettingFailed: '未保存，请查看错误后重试。',
      modelSaved: '模型设置已保存 · 下一批生效',
      modelDraft: '模型有未保存的更改',
      manageApps: '管理', collapseApps: '收起', allApps: '全部', filterApps: '筛选应用', notRunning: '未运行',
      intro: '按自定义间隔采样主屏，默认每 5 秒一次；每 5 分钟选最多 20 张图整理为事件，无价值画面直接舍弃。记录面板自身不采集。',
      start: '开始记录',
      stop: '暂停',
      capture: '立即分析',
      clear: '清空',
      confirmClear: '暂停并清空全部记录？',
      yes: '清空',
      no: '取消',
      interval: '分析周期',
      seconds: '秒',
      minutes: '分钟',
      oneMinute: '分钟',
      recording: '观察中',
      paused: '已暂停',
      idle: '未记录',
      working: '分析中',
      sampling: '采样间隔',
      analysisModel: '分析模型',
      effort: '思考强度',
      hostModel: '跟随宿主模型',
      defaultEffort: '模型默认',
      saveModel: '保存模型设置',
      refreshModels: '刷新模型',
      loadingModels: '正在读取模型信息…',
      unsupportedEffort: '此模型不支持该档位',
      saveModelFailed: '模型设置未保存，请检查错误后重试。',
      activities: '活动',
      today: '今天', yesterday: '昨天', journalDates: '记录日期', chooseDate: '选择日期',
      previousDay: '前一天', nextDay: '后一天', dayEmpty: '当天暂无记录',
      dayEmptyBody: '可以切换日期查看其他记录。', loadingEvents: '正在读取记录…', loadMore: '加载更多',
      eventsChanged: '分页读取期间记录发生变化，请重试。',
      evidence: '截图依据',
      observations: '采集证据',
      selfExcluded: '记录面板自身已排除。请切换到其他应用或正常聊天页面，后台会继续采集。',
      excludedApps: '应用采集排除', removeApp: '移除',
      excludedList: '已排除', availableApps: '正在运行的应用', searchApps: '搜索应用名称或标识',
      noExcludedApps: '尚未排除任何应用', noExcludedHint: '从应用列表勾选，将不再采集其前台画面。',
      noMatchingApps: '没有匹配的应用', noRunningApps: '暂无可选应用，请先打开应用再刷新。',
      loadingApps: '正在读取运行中的应用…', appsLoadFailed: '读取应用列表失败',
      appsUnsaved: '有未保存的更改 · 尚未生效', appsSaved: '已保存 · 对后续采集生效',
      appsUnchanged: '对后续采集生效', discardApps: '撤销更改',
      savingApps: '正在保存…', appsCount: '个应用不采集', appExcluded: '不采集此应用',
      refreshApps: '刷新列表', saveApps: '保存更改', exclusionHint: '这些应用在前台时跳过截图。不会遮挡后台窗口，也不影响已有记录与分析。',
      excludedNow: '已跳过前台应用', saveAppsFailed: '排除名单未保存。',
      waitingTitle: '正在整理活动',
      waitingBody: '已采集画面，等待批量分析。只有出现有意义的新内容才会新增或更新活动。',
      evidenceAnalysed: '已分析，不一定新增活动。',
      evidenceSampledOut: '本批次未选为代表图，未送入模型。',
      samples: '已采样',
      keyframes: '观察记录',
      queued: '待分析',
      analysed: '已分析',
      pendingAnalysis: '等待分析',
      firstFrame: '首次采集',
      changedFrame: '画面变化',
      motionFrame: '连续变化',
      heartbeatFrame: '定时保底',
      manualFrame: '手动采集',
      change: '进展',
      contextFrame: '上下文切换',
      clickFrame: '点击',
      submitFrame: '提交',
      typingFrame: '输入停顿',
      scrollFrame: '滚动停止',
      resultFrame: '操作结果',
      returnFrame: '返回先前画面',
      reuse: '图片复用',
      modelCalls: '模型请求',
      eventSource: '原生采集',
      eventReady: '监听中',
      eventStopped: '已停止',
      eventStarting: '启动中',
      helperDownloading: '正在下载采集程序…', helperPreparing: '正在准备采集程序…',
      eventFailed: '失败',
      screenWaiting: '等待屏幕恢复',
      eventDisabled: '仅轮询',
      accessibility: '辅助功能',
      inputMonitoring: '输入监控',
      observedUntil: '观察至',
      draining: '暂停采集，正在处理积压',
      backlogTitle: '正在分析积压记录',
      backlogBody: '队列降至以下条数后自动恢复采集',
      analysisRequest: '请求',
      analysisFinish: '结束原因',
      analysisUsage: '输出 token / 预算',
      emptyTitle: '还没有记录',
      emptyBody: '开始后请切换到其他窗口，本页面不会采集自己。模型会将多张代表图合并理解为一段活动。',
      windowsPermissionBody: 'Windows 采集需要已解锁的交互式桌面，不采集登录界面或安全桌面。',
      windowsPermissionTitle: '等待 Windows 桌面可用',
      permissionTitle: '需要“屏幕录制”权限',
      permissionBody: 'macOS 未允许本应用截屏。请打开系统设置，在“隐私与安全性 › 屏幕与系统音频录制”中勾选 DeepSeek Harness，然后重启应用。',
      openSettings: '打开系统设置',
      retry: '重试',
      failed: '操作出现错误',
      analysisFailed: '分析失败',
      noAnalysis: '这次截屏没有分析结果。',
      details: '详情',
      hideDetails: '收起',
      entities: '提取信息',
      todos: '待办',
      tags: '主题',
      delete: '删除这条',
      deleteOne: '删除',
      model: '模型',
      untitled: '未命名画面',
      openImage: '查看截图',
      closeImage: '关闭截图',
    }

    // 视觉令牌直接继承 DSH，跟随宿主主题及用户字体，不维护插件自己的品牌配色。
    const CSS = `
.st-page {
  --st-base:var(--dsw-alias-bg-base);
  --st-ink:var(--dsw-alias-label-primary); --st-muted:var(--dsw-alias-label-secondary);
  --st-accent:var(--dsw-alias-brand-primary);
  --st-tint:var(--dsw-alias-interactive-bg-hover);
  --st-line:var(--dsw-alias-border-l2);
  --st-card:var(--dsw-alias-bg-layer-1);
  --st-sans:var(--dsw-font-family);
  --st-ease:var(--ds-ease-in-out);
  display:flex; flex-direction:column; width:100%; height:100%; min-height:0; overflow:hidden;
  background:var(--st-base); color:var(--st-ink); font:14px/1.65 var(--st-sans);
}
.st-page *, .st-page *::before, .st-page *::after { box-sizing:border-box; }
.st-page :focus-visible { outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary)); outline-offset:2px; }
.st-page button, .st-page input, .st-page select { font-family:inherit; }
.st-page button { -webkit-tap-highlight-color:transparent; }
.st-head { --st-head-top:calc(28px + var(--dsh-frame-top-clearance,0px)); position:relative;
  flex:none; max-height:70%; overflow:auto; scrollbar-gutter:stable;
  padding:var(--st-head-top) clamp(20px,4vw,48px) 0; }
.st-window-drag { position:absolute; inset:0 0 auto; height:var(--st-head-top); user-select:none; }
.st-headrow { display:flex; align-items:center; flex-wrap:wrap; gap:12px; max-width:1040px; margin:auto; padding-bottom:16px; }
.st-titleblock { display:flex; flex-direction:column; margin-right:auto; min-width:0; user-select:none; }
.st-title { margin:0; font-size:18px; line-height:26px; font-weight:500; }
.st-status { display:inline-flex; align-items:center; gap:8px; font-size:12px; color:var(--st-muted); white-space:nowrap; }
.st-dot { width:6px; height:6px; border-radius:50%; background:var(--st-muted); flex:none; }
.st-dot.live { background:var(--dsw-alias-state-success-primary); }
.st-dot.busy { background:var(--st-accent); }
.st-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; min-height:36px; padding:7px 14px;
  border-radius:var(--dsw-radius-md); border:.5px solid var(--st-line); background:var(--st-card); color:var(--st-ink);
  font-size:13px; line-height:20px; cursor:pointer; white-space:nowrap; }
.st-btn:hover { background:var(--st-tint); }
.st-btn:disabled { opacity:.42; cursor:not-allowed; }
.st-btn.primary { color:var(--dsw-alias-label-primary-foreground); background:var(--dsw-alias-button-primary-fill); border-color:transparent; }
.st-btn.primary:hover { background:var(--dsw-alias-button-primary-hover); }
.st-btn.ghost { background:transparent; }
.st-btn.icon { width:36px; padding:8px; flex:none; }
.st-select { height:36px; padding:0 12px; border:0; border-radius:var(--dsw-radius-md);
  background:var(--dsw-alias-bg-module-platform); color:var(--st-ink); font-size:14px; max-width:100%; }
.st-select:disabled { opacity:.5; }
.st-overview { display:flex; align-items:center; flex-wrap:wrap; gap:8px 20px; max-width:1040px; margin:auto;
  padding:0 0 14px; font-size:12px; color:var(--st-muted); }
.st-overview > span { white-space:nowrap; }
.st-dates { flex:none; padding:0 clamp(20px,4vw,48px); border-block:.5px solid var(--st-line); background:var(--st-base); }
.st-datebar { display:flex; align-items:center; gap:12px; max-width:1040px; margin:auto; min-height:68px; }
.st-tabs { position:relative; isolation:isolate; display:flex; flex:1; min-width:0; gap:4px; overflow:auto; scrollbar-width:none; }
.st-tabs::-webkit-scrollbar { display:none; }
.st-tab { position:relative; z-index:1; display:flex; flex:1; min-width:56px; flex-direction:column; gap:0; padding:4px 10px; border:0; background:transparent; }
/* 日期以灰色选中块反馈，保留焦点和键盘切换，不再额外绘制焦点框。 */
.st-page .st-tab:focus, .st-page .st-tab:focus-visible { outline:none; }
.st-tab-exit { position:absolute; top:0; bottom:0; min-width:0; pointer-events:none; }
.st-tab-indicator { position:absolute; inset:0 auto 0 0; border-radius:var(--dsw-radius-md);
  background:var(--dsw-specific-sidebar-nav-item-active); pointer-events:none; }
.st-tab small { font-size:11px; color:var(--st-muted); font-weight:400; }
.st-tab strong { font-size:14px; font-weight:500; font-variant-numeric:tabular-nums; line-height:20px; }
.st-tab[aria-selected="true"], .st-tab[aria-selected="true"]:hover { background:transparent; color:var(--st-ink); }
.st-tab[aria-selected="true"] small { color:inherit; }
.st-dateinput { width:140px; min-width:0; font-size:12px; color:var(--st-muted); background:transparent; }
.st-datepicker { position:relative; display:inline-flex; flex:none; }
.st-datepicker > svg { position:absolute; right:11px; top:11px; color:var(--st-muted); pointer-events:none; }
.st-dateinput::-webkit-calendar-picker-indicator { opacity:0; cursor:pointer; }
.st-body { flex:1; min-height:0; overflow:auto; scrollbar-gutter:stable; overscroll-behavior:contain; }
.st-inner { max-width:1136px; margin:auto; padding:24px clamp(20px,4vw,48px) 48px; display:flex; flex-direction:column; gap:16px; }
.st-dayheading { display:flex; justify-content:space-between; align-items:center; gap:16px; min-height:56px; margin:0 0 4px; font-weight:400; }
.st-date-title { display:flex; align-items:center; min-width:0; }
.st-date-caption { display:flex; flex-direction:column; gap:3px; }
.st-date-caption strong { font-size:16px; line-height:24px; font-weight:500; }
.st-date-caption time { font-size:12px; color:var(--st-muted); }
.st-day-total { display:grid; grid-template-rows:18px 18px; justify-items:end; align-content:center; gap:4px;
  width:min(40%,240px); font-size:12px; color:var(--st-muted); text-align:right; }
.st-day-count { display:inline-flex; align-items:center; gap:6px; white-space:nowrap; font-variant-numeric:tabular-nums; }
.st-day-total strong { font-size:12px; font-weight:400; }
.st-day-refresh { height:18px; max-width:100%; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-size:11px; }
.st-day-content { display:flex; flex-direction:column; gap:16px; min-width:0; }
.st-card { display:grid; grid-template-columns:60px minmax(0,1fr) 176px; align-items:start; gap:16px;
  padding:20px; border:.5px solid var(--st-line); border-radius:var(--dsw-radius-lg); background:var(--st-card); }
.st-record-time { grid-column:1; display:flex; flex-direction:column; align-items:flex-start; gap:4px; padding-top:1px;
  font-size:12px; color:var(--st-ink); font-variant-numeric:tabular-nums; }
.st-record-time small { font-size:11px; color:var(--st-muted); }
.st-card-body { grid-column:2; grid-row:1; display:flex; flex-direction:column; gap:8px; min-width:0; }
.st-thumb { grid-column:3; grid-row:1; width:176px; height:112px; padding:0; border:.5px solid var(--st-line); border-radius:var(--dsw-radius-md);
  background:var(--st-card); overflow:hidden; cursor:zoom-in; }
.st-thumb img { display:block; width:100%; height:100%; object-fit:cover; }
.st-thumb:hover { border-color:var(--dsw-alias-border-l4); }
.st-meta { display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; color:var(--st-muted); min-height:18px; }
.st-app { display:inline-flex; align-items:center; font-size:12px; color:var(--st-muted); }
.st-activity { margin:0; font-size:16px; line-height:24px; font-weight:500; overflow-wrap:anywhere; }
.st-doc { margin:0; font-size:11px; color:var(--st-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.st-summary { margin:0; font-size:14px; line-height:22px; color:var(--st-muted); overflow-wrap:anywhere; }
.st-progress { margin:0; padding-left:10px; border-left:2px solid var(--st-line); font-size:12px; color:var(--st-muted); }
.st-tags { display:flex; flex-wrap:wrap; gap:7px; }
.st-tag { font-size:12px; color:var(--st-muted); padding:1px 8px; background:var(--dsw-alias-bg-module-platform); border-radius:var(--dsw-radius-sm); }
.st-actions { display:flex; align-items:center; gap:16px; }
.st-link { padding:3px 0; font:inherit; font-size:12px; border:0; background:none; color:var(--st-accent); cursor:pointer; }
.st-link:hover { text-decoration:underline; text-underline-offset:4px; }
.st-link.muted { color:var(--st-muted); }
.st-details { display:flex; flex-direction:column; gap:16px; margin-top:4px; padding:18px; border:1px solid var(--st-line); border-radius:10px; background:var(--st-card); }
.st-reveal { display:grid; grid-template-rows:0fr; }
.st-reveal[data-open] { grid-template-rows:1fr; }
.st-reveal-clip { min-height:0; overflow:hidden; }
.st-section { display:flex; flex-direction:column; gap:6px; }
.st-section h4 { margin:0; font-size:10px; font-weight:500; color:var(--st-muted); letter-spacing:.05em; }
.st-section ul { margin:0; padding-left:18px; font-size:12px; }
.st-entity { display:flex; gap:12px; font-size:12px; overflow-wrap:anywhere; }
.st-entity b { color:var(--st-muted); font-weight:400; flex:none; max-width:38%; }
.st-note { font-size:12px; color:var(--st-muted); margin:0; overflow-wrap:anywhere; }
.st-evidence { display:flex; gap:8px; flex-wrap:wrap; }
.st-evidence .st-thumb { width:112px; height:72px; }
.st-observations { margin-top:12px; border-top:1px solid var(--st-line); padding-top:16px; }
.st-observations summary { cursor:pointer; color:var(--st-muted); font-size:12px; }
.st-banner, .st-error { padding:16px 20px; border:1px solid var(--st-line); border-radius:10px; background:var(--st-card); }
.st-banner h2 { font-size:14px; margin:0 0 6px; }
.st-banner p { font-size:12px; color:var(--st-muted); margin:0; overflow-wrap:anywhere; }
.st-banner-row { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.st-error { display:flex; flex-wrap:wrap; align-items:center; gap:12px; font-size:12px;
  border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#b42318) 35%,transparent);
  color:var(--dsw-alias-state-error-primary,#b42318); }
.st-error code { overflow-wrap:anywhere; white-space:normal; }
.st-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px; min-height:320px;
  padding:40px 24px; border:1px solid var(--st-line); border-radius:14px; text-align:center; background:var(--st-base); }
.st-empty h2 { font-size:18px; line-height:26px; font-weight:500; margin:0; }
.st-empty p { max-width:44ch; margin:0; font-size:12px; color:var(--st-muted); }
.st-mark { width:42px; height:42px; color:var(--st-accent); }
.st-more { align-self:center; margin:16px 0; }
/* 使用原生 dialog 管理焦点和背景隔离；各分区始终挂载，切换不会丢失表单草稿。 */
/* open 移除后仍有退场帧，布局属性必须常驻，不能随 open 一起退回默认横排。 */
.st-settings { --st-control-width:240px; position:fixed; inset:0; margin:auto; padding:0; width:min(760px,calc(100vw - 48px));
  flex-direction:column;
  height:min(560px,calc(100dvh - 2 * max(24px,var(--dsh-frame-overlay-top,24px))));
  max-width:100vw; max-height:100dvh; border:0; border-radius:var(--dsw-radius-panel);
  background:var(--dsw-alias-bg-layer-2); color:var(--st-ink); font:14px/1.6 var(--st-sans);
  box-shadow:var(--dsw-elevation-prominent); overflow:hidden; }
.st-settings[open] { display:flex; }
.st-settings::backdrop { background:var(--dsw-alias-bg-mask-1); backdrop-filter:var(--dsw-mask-blur); }
.st-settings-head { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:18px 24px; flex:none; border-bottom:.5px solid var(--st-line); }
.st-settings-head h2 { margin:0; font-size:16px; line-height:24px; font-weight:500; }
.st-settings-head .st-btn { min-height:28px; width:28px; padding:4px; border-color:transparent; border-radius:var(--dsw-radius-sm); }
.st-settings-layout { display:flex; flex:1; min-height:0; }
.st-settings-nav { display:flex; flex-direction:column; gap:4px; width:164px; flex:none; padding:16px 12px; border-right:.5px solid var(--st-line); }
.st-settings-nav .st-btn { justify-content:flex-start; min-height:40px; padding:9px 12px; border:0; font-size:14px; background:transparent; }
.st-settings-nav .st-btn:hover { background:var(--st-tint); }
.st-settings-nav .st-btn[aria-selected="true"] { color:var(--st-ink); background:var(--dsw-specific-sidebar-nav-item-active); }
.st-settings-nav .st-unsaved { margin-left:auto; }
.st-settings-body { flex:1; min-width:0; min-height:0; overflow:auto; padding:24px 28px; scrollbar-gutter:stable; }
.st-settings-section { padding:0; }
.st-settings-section[hidden] { display:none; }
.st-settings-section h3 { margin:0 0 16px; font-size:16px; line-height:24px; font-weight:500; }
.st-setting-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,var(--st-control-width)); align-items:center;
  column-gap:20px; row-gap:4px; padding:12px 0; border-bottom:.5px solid var(--st-line); }
.st-setting-label { grid-column:1; grid-row:1; font-size:14px; line-height:22px; font-weight:400; }
.st-setting-control { grid-column:2; grid-row:1; display:flex; align-items:center; gap:8px; min-width:0; font-size:14px; }
.st-setting-control > select { width:100%; }
.st-setting-status { grid-column:2; grid-row:2; min-height:18px; }
.st-setting-feedback { margin:0; min-height:18px; font-size:12px; line-height:18px; color:var(--st-muted); }
.st-setting-feedback[data-failed] { color:var(--dsw-alias-state-error-primary,#b42318); }
.st-number-field { display:flex; align-items:center; width:100%; height:36px; padding-right:12px; border-radius:var(--dsw-radius-md); background:var(--dsw-alias-bg-module-platform); }
.st-number-input { min-width:0; width:100%; height:36px; padding:0 12px; border:0; border-radius:inherit; background:transparent; color:var(--st-ink); font:inherit; }
.st-number-unit { flex:none; color:var(--st-muted); font-size:13px; }
.st-number-field:focus-within { outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary)); outline-offset:2px; }
.st-number-field:has(:disabled) { opacity:.5; }
.st-number-field .st-number-input:focus-visible { outline:none; }
.st-model-select { display:flex; gap:8px; width:100%; min-width:0; }
.st-model-select select { flex:1; min-width:0; }
.st-refresh { flex:none; width:32px; padding:0; }
.st-save-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:14px; margin-top:24px; }
.st-save-row [role="status"] { flex:1; min-width:140px; font-size:12px; color:var(--st-muted); }
.st-runtime { margin:16px 0; font-size:13px; }
.st-runtime summary { cursor:pointer; }
.st-stats { display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:16px 0; font-size:12px; color:var(--st-muted); }
.st-danger { padding-top:20px; border-top:1px solid var(--st-line); }
.st-danger h3 { font-size:14px; }
.st-danger .st-btn { margin-top:12px; color:var(--dsw-alias-state-error-primary,#b42318); }
.st-confirm { display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-top:12px; font-size:12px; }
.st-unsaved { width:5px; height:5px; display:inline-block; border-radius:50%; background:var(--dsw-alias-state-warning-primary,var(--dsw-alias-state-warn-primary)); flex:none; }
.st-exclusions { min-width:0; }
.st-exclusion-toggle { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; width:100%; padding:14px 0;
  cursor:pointer; border:0; border-bottom:1px solid var(--st-line); background:none; color:inherit; font:inherit; text-align:left; }
.st-exclusion-toggle strong { font-size:14px; font-weight:500; }
.st-exclusion-count { font-size:12px; color:var(--st-muted); }
.st-exclusion-manage { margin-left:auto; font-size:12px; color:var(--st-accent); }
.st-exclusion-content { padding:16px 0 0; }
.st-exclusion-content > .st-note { margin-bottom:16px; font-size:11px; }
.st-exclusion-tools { display:flex; gap:8px; margin-bottom:12px; }
.st-exclusion-search { width:100%; min-width:0; height:36px; padding:0 11px; border:1px solid var(--st-line); border-radius:8px; background:var(--st-card); color:var(--st-ink); font-size:12px; }
.st-exclusion-filters { display:flex; gap:6px; margin-bottom:12px; }
.st-exclusion-filters .st-btn { font-size:10px; min-height:28px; padding:3px 10px; }
.st-exclusion-filters [aria-pressed="true"] { color:var(--st-accent); background:var(--st-tint); }
.st-exclusion-list { height:clamp(128px,24vh,180px); overflow:auto; overscroll-behavior:contain; }
.st-exclusion-row { display:flex; align-items:center; gap:12px; padding:12px 4px; border-bottom:1px solid var(--st-line); cursor:pointer; }
.st-exclusion-row input { width:16px; height:16px; accent-color:var(--st-accent); flex:none; }
.st-exclusion-identity { display:flex; flex:1; flex-direction:column; min-width:0; font-size:14px; overflow-wrap:anywhere; }
.st-exclusion-identity small { color:var(--st-muted); font-size:12px; }
.st-exclusion-empty { padding:24px 8px; color:var(--st-muted); font-size:12px; }
.st-exclusion-footer { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:16px; padding-top:14px; border-top:1px solid var(--st-line); }
.st-exclusion-footer [role="status"] { flex:1; min-width:150px; font-size:10px; color:var(--st-muted); }
.st-exclusion-content .st-error { margin-top:12px; }
/* 预览也交由原生模态层处理，不让 Tab 穿透到背后的时间线。 */
.st-preview { position:fixed; inset:0; margin:auto; padding:0; width:calc(100vw - 48px); height:calc(100dvh - 48px);
  flex-direction:column;
  max-width:1440px; max-height:100dvh; border:1px solid var(--st-line); border-radius:14px;
  background:var(--st-base); color:var(--st-ink); font-family:var(--st-sans); overflow:hidden; }
.st-preview[open] { display:flex; }
.st-preview::backdrop { background:var(--dsw-alias-bg-mask-3); backdrop-filter:var(--dsw-mask-blur); }
.st-preview-toolbar { display:flex; align-items:center; gap:12px; padding:14px 20px; flex:none; border-bottom:1px solid var(--st-line); }
.st-preview-caption { flex:1; min-width:0; min-height:40px; display:flex; flex-direction:column; justify-content:center; }
.st-preview-caption strong { display:block; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.st-preview-caption small { font-size:10px; color:var(--st-muted); }
.st-preview-stage { position:relative; display:flex; align-items:center; justify-content:center; flex:1; min-height:0; padding:24px; overflow:auto; background:var(--dsw-alias-bg-module-platform); }
.st-preview-images { position:relative; width:100%; height:100%; }
.st-preview-images img { position:absolute; inset:0; margin:auto; max-width:100%; max-height:100%; object-fit:contain; border-radius:3px; }
.st-preview-loading { position:absolute; top:12px; left:50%; transform:translateX(-50%); padding:5px 12px; border-radius:8px;
  color:var(--st-muted); background:var(--st-base); font-size:12px; }
.st-preview-error { position:absolute; inset:auto 16px 16px; background:var(--st-base); }
.st-preview-footer { display:flex; justify-content:center; gap:12px; align-items:center; padding:10px 20px; color:var(--st-muted); font-size:10px; }
@media (prefers-reduced-motion: no-preference) {
  .st-btn { transition:background 120ms ease,border-color 120ms ease,opacity 120ms ease,transform 120ms ease-out; }
  .st-btn[role="tab"], .st-tab-exit { transition:background 120ms ease,opacity 120ms ease; }
  .st-btn:not(:disabled):not([role="tab"]):active { transform:scale(.98); }
  .st-tab-indicator { transition:transform 160ms var(--st-ease),width 160ms var(--st-ease); }
  .st-thumb { transition:border-color 120ms ease; }
  .st-dot.busy { animation:st-pulse 1.4s ease-in-out infinite; }
  @keyframes st-pulse { 50% { opacity:.3; } }
  .st-card[data-card-enter] { opacity:1; transform:none;
    transition:opacity 180ms ease-out var(--st-enter-delay),transform 180ms ease-out var(--st-enter-delay); }
  .st-settings, .st-preview { opacity:0; transform:translateY(4px);
    transition:transform 160ms ease,opacity 160ms ease,display 160ms allow-discrete,overlay 160ms allow-discrete; }
  .st-settings[open], .st-preview[open] { opacity:1; transform:none; transition-duration:180ms; transition-timing-function:var(--st-ease); }
  .st-settings::backdrop, .st-preview::backdrop { opacity:0; transition:opacity 160ms ease,display 160ms allow-discrete,overlay 160ms allow-discrete; }
  .st-settings[open]::backdrop, .st-preview[open]::backdrop { opacity:1; transition-duration:180ms; }
  @starting-style {
    .st-settings[open], .st-preview[open] { opacity:0; transform:translateY(4px); }
    .st-settings[open]::backdrop, .st-preview[open]::backdrop { opacity:0; }
    .st-card[data-card-enter] { opacity:0; transform:translateY(6px); }
  }
  .st-reveal { transition:grid-template-rows 180ms ease-out; }
  .st-settings-body > .st-settings-section:not([hidden]) { animation:st-section-reveal 120ms ease-out; }
  @keyframes st-section-reveal { from { opacity:0; } to { opacity:1; } }
  .st-preview-images img:not([aria-hidden]) { animation:st-image-reveal 120ms ease-out; }
  @keyframes st-image-reveal { from { opacity:0; } to { opacity:1; } }
}
@media (max-width:900px) {
  .st-card { grid-template-columns:52px minmax(0,1fr) 144px; gap:16px; padding:16px; }
  .st-thumb { width:144px; height:96px; }
}
@media (max-width:600px) {
  .st-headrow { gap:10px; padding-bottom:14px; }
  .st-titleblock { flex-basis:calc(100% - 120px); }
  .st-status { order:1; margin-left:auto; font-size:10px; }
  .st-headrow > .st-btn { order:2; flex:1; }
  .st-overview { gap:5px 14px; font-size:12px; padding:0 0 12px; }
  .st-datebar { gap:6px; flex-wrap:wrap; padding:10px 0; }
  .st-tabs { flex-basis:100%; order:3; }
  .st-tab { min-width:42px; padding:6px; }
  .st-tab strong { font-size:14px; }
  .st-datepicker { margin-left:auto; }
  .st-inner { padding-top:26px; }
  .st-date-caption strong { font-size:16px; }
  .st-card { grid-template-columns:44px minmax(0,1fr); gap:12px; padding:16px; }
  .st-record-time { font-size:11px; } .st-record-time small { font-size:10px; }
  .st-card-body { grid-column:2; grid-row:1; }
  .st-thumb { grid-column:2; grid-row:2; width:100%; height:160px; }
  .st-activity { font-size:16px; }
  .st-summary { font-size:14px; }
  .st-settings { width:100vw; height:100dvh; border-radius:0; }
  .st-settings-head { padding:20px; }
  .st-settings-head .st-btn { min-height:40px; width:40px; padding:8px; }
  .st-settings-layout { flex-direction:column; }
  .st-settings-nav { width:100%; flex-direction:row; padding:10px; gap:4px; border-right:0; border-bottom:1px solid var(--st-line); }
  .st-settings-nav .st-btn { flex:1; padding:6px; font-size:11px; justify-content:center; }
  .st-settings-nav .st-btn svg { display:none; }
  .st-settings-body { padding:20px; }
  .st-setting-row { grid-template-columns:1fr; gap:8px; }
  .st-setting-control { grid-column:1; grid-row:2; width:100%; }
  .st-setting-status { grid-column:1; grid-row:3; }
  .st-exclusion-tools { flex-wrap:wrap; }
  .st-exclusion-tools > .st-btn { margin-left:auto; }
  .st-exclusion-footer [role="status"] { flex-basis:100%; }
  .st-preview { width:calc(100vw - 16px); height:calc(100dvh - 16px); }
  .st-preview-toolbar { padding:12px; gap:8px; }
  .st-preview-stage { padding:8px; }
}
`

    /**
     * Resolve one plugin HTTP path against the page's mount point.
     * @param relative - path below the plugin prefix, query allowed.
     * @returns a same-origin request path with its query string intact.
     */
    function api(relative) {
      const path = `${API}/${String(relative).replace(/^\/+/, '')}`
      if (typeof document === 'undefined') return path
      const resolved = new URL(path.replace(/^\/+/, ''), document.baseURI)
      return resolved.pathname + resolved.search
    }

    /**
     * Clip a raw error for display, keeping the full text in a tooltip.
     * @param value - raw error text.
     * @returns the display text.
     */
    function shortError(value) {
      const text = String(value ?? '').replace(/\s+/g, ' ').trim()
      return text.length > MAX_ERROR_CHARS ? `${text.slice(0, MAX_ERROR_CHARS)}…` : text
    }

    /**
     * Draw the sidebar glyph: a display with a recording dot.
     * @param props - owner-provided size and selection state.
     * @returns the decorative icon.
     */
    function PanelIcon(props) {
      const size = Number(props && props.size) || 20
      const active = Boolean(props && props.active)
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none',
        stroke: 'currentColor', strokeWidth: active ? 1.9 : 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
        style: { display: 'block' },
      },
        h('rect', { x: 2.6, y: 4.2, width: 18.8, height: 12.6, rx: 2.4 }),
        h('path', { d: 'M8.4 20.3h7.2M12 16.8v3.5' }),
        h('circle', { cx: 12, cy: 10.5, r: 2.35, fill: 'currentColor', stroke: 'none', opacity: active ? 1 : 0.78 }),
      )
    }

    // 统一使用小尺寸线性图标，避免为装饰引入图标库或网络字体。
    function icon(name: 'play' | 'pause' | 'spark' | 'settings' | 'left' | 'right' | 'close' | 'capture' | 'shield' | 'advanced' | 'calendar', size = 16) {
      const paths = {
        play: 'm9 5 10 7-10 7Z', pause: 'M8 5v14M16 5v14',
        spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z',
        settings: 'M4 7h16M4 17h16M8 4v6M16 14v6',
        left: 'm14 6-6 6 6 6', right: 'm10 6 6 6-6 6', close: 'm6 6 12 12M18 6 6 18',
        capture: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h8v8H8Z',
        shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6ZM8 12l3 3 5-6',
        advanced: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4',
        calendar: 'M5 5h14v15H5ZM8 3v4M16 3v4M5 10h14',
      }
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: paths[name] }))
    }

    // 日期切换、显示与后端查询统一使用台北时区，不依赖机器的系统时区。
    function journalDate(at) { return new Date(at + 8 * 3600000).toISOString().slice(0, 10) }
    function shiftDate(day, offset) { return journalDate(Date.parse(`${day}T00:00:00+08:00`) + offset * 86400000) }

    /** @returns the clock label for one capture. */
    function clockTime(at, locale) {
      return new Date(at).toLocaleTimeString(locale, { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    }

    function settingRow(id, label, control, feedback = null) {
      return h('div', { className: 'st-setting-row' },
        h('label', { className: 'st-setting-label', htmlFor: id }, label),
        h('div', { className: 'st-setting-control' }, control),
        feedback && h('div', { className: 'st-setting-status' }, feedback))
    }

    /** 即时保存仍沿用原控制接口；每个字段独立反馈，不引入全局批量保存。 */
    function CaptureSettings({ state, pending, act, t }) {
      const [feedback, setFeedback] = React.useState<Record<string, 'saving' | 'saved' | 'failed'>>({})
      const sample = state.sampleIntervalSec ?? 5; const interval = state.analysisWindowSec || 300
      const save = async (action, intervalSec, field) => {
        setFeedback((previous) => ({ ...previous, [field]: 'saving' }))
        const next = await act(action, { intervalSec })
        setFeedback((previous) => ({ ...previous, [field]: next ? 'saved' : 'failed' }))
      }
      const status = (field) => h('p', { className: 'st-setting-feedback', role: feedback[field] === 'failed' ? 'alert' : 'status',
        'aria-live': 'polite', 'data-failed': feedback[field] === 'failed' ? true : undefined },
      feedback[field] ? t(({ saving: 'savingSetting', saved: 'savedSetting', failed: 'saveSettingFailed' })[feedback[field]]) : null)
      const label = (value) => value < 60 ? `${value} ${t('seconds')}` : `${Math.round(value / 60)} ${t('minutes')}`
      return h('div', null,
        settingRow('st-sample-interval', t('sampling'),
          h('div', { className: 'st-number-field' }, h('input', { id: 'st-sample-interval', key: sample, className: 'st-number-input', type: 'number', min: 1, step: 1,
            defaultValue: String(sample), disabled: pending, 'aria-label': t('sampling'), 'aria-describedby': 'st-sample-unit',
            onBlur: (event) => {
              const value = Number(event.target.value); event.target.value = String(sample)
              if (value !== sample) void save('setSampleInterval', value, 'sample')
            }, onKeyDown: (event) => { if (event.key === 'Enter') event.currentTarget.blur() } }), h('span', { className: 'st-number-unit', id: 'st-sample-unit' }, t('seconds'))), status('sample')),
        settingRow('st-analysis-window', t('interval'),
          h('select', { id: 'st-analysis-window', className: 'st-select', value: String(interval), disabled: pending,
            'aria-label': t('interval'), onChange: (event) => { void save('setInterval', Number(event.target.value), 'window') } },
          Array.from(new Set([30, 60, 120, 300, interval])).sort((a, b) => a - b).map((value) => h('option', { key: value, value: String(value) }, label(value)))), status('window')))
    }

    /** 模型配置独立于采集轮询，未保存的选择不被定时刷新覆盖。 */
    function ModelSettings({ state, pending, act, t, active = true, onDirty = undefined }) {
      const prefs = state.modelSettings || { provider: '', model: '', reasoningEffort: null }
      const savedKey = JSON.stringify(prefs)
      const [catalog, setCatalog] = React.useState<ModelCatalog>([])
      const [modelKey, setModelKey] = React.useState(prefs.provider && prefs.model ? JSON.stringify([prefs.provider, prefs.model]) : '')
      const [effort, setEffort] = React.useState(prefs.reasoningEffort || '')
      const [info, setInfo] = React.useState<ModelDetails | null>(null)
      const [catalogError, setCatalogError] = React.useState<string | null>(null)
      const [error, setError] = React.useState<string | null>(null)
      const [refresh, setRefresh] = React.useState(0)
      const [loading, setLoading] = React.useState(true)
      const [saving, setSaving] = React.useState(false)
      const [didSave, setDidSave] = React.useState(false)
      const hostKey = modelKey ? '' : JSON.stringify([state.hostModel?.provider, state.hostModel?.model])
      React.useEffect(() => {
        setModelKey(prefs.provider && prefs.model ? JSON.stringify([prefs.provider, prefs.model]) : '')
        setEffort(prefs.reasoningEffort || '')
      }, [savedKey])
      React.useEffect(() => {
        if (!active) return undefined
        const controller = new AbortController()
        setCatalogError(null)
        void (async () => {
          try {
            const response = await fetch(api('models'), { signal: controller.signal, cache: 'no-store' })
            const value = await response.json()
            if (!response.ok || !value.ok) throw new Error(value.error || `HTTP ${response.status}`)
            if (!controller.signal.aborted) setCatalog(value.models)
          } catch (cause) { if (!controller.signal.aborted) setCatalogError(String(cause.message || cause)) }
        })()
        return () => controller.abort()
      }, [active, refresh])
      React.useEffect(() => {
        if (!active) return undefined
        const controller = new AbortController()
        setLoading(true); setInfo(null); setError(null)
        void (async () => {
          try {
            const [provider, model] = modelKey ? JSON.parse(modelKey) : ['', '']
            const query = new URLSearchParams({ provider, model })
            const response = await fetch(`${api('model-info')}?${query}`, { signal: controller.signal, cache: 'no-store' })
            const value = await response.json()
            if (!response.ok || !value.ok) throw new Error(value.error || `HTTP ${response.status}`)
            if (!controller.signal.aborted) setInfo(value)
          } catch (cause) { if (!controller.signal.aborted) setError(String(cause.message || cause)) }
          finally { if (!controller.signal.aborted) setLoading(false) }
        })()
        return () => controller.abort()
      }, [active, modelKey, hostKey, refresh])
      const dirty = modelKey !== (prefs.provider && prefs.model ? JSON.stringify([prefs.provider, prefs.model]) : '') || effort !== (prefs.reasoningEffort || '')
      React.useEffect(() => { onDirty?.('model', dirty) }, [dirty, onDirty])
      const efforts = info?.efforts || []
      const supported = !effort || !info || efforts.some((item) => item.id === effort)
      const models = [...catalog]
      if (modelKey && !models.some((item) => JSON.stringify([item.provider, item.model]) === modelKey)) {
        const [provider, model] = JSON.parse(modelKey)
        models.push({ provider, model, name: model, providerName: provider })
      }
      return h('div', null,
        settingRow('st-model-choice', t('analysisModel'),
          h('div', { className: 'st-model-select' }, h('select', { id: 'st-model-choice', className: 'st-select', value: modelKey, disabled: pending || saving,
            'aria-label': t('analysisModel'), onChange: (event) => { setModelKey(event.target.value); setDidSave(false) } },
          h('option', { value: '' }, `${t('hostModel')}${!modelKey && info ? ` (${info.name})` : ''}`),
          models.map((item) => h('option', { key: JSON.stringify([item.provider, item.model]), value: JSON.stringify([item.provider, item.model]) }, `${item.providerName} / ${item.name}`))),
          h('button', { className: 'st-btn ghost st-refresh', type: 'button', disabled: pending || saving,
            title: t('refreshModels'), 'aria-label': t('refreshModels'), onClick: () => { setError(null); setRefresh((value) => value + 1) } },
          h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true },
            h('path', { d: 'M20 7v5h-5M4 17v-5h5M6.1 6.1A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 5.9' }))))),
        settingRow('st-effort-choice', t('effort'),
          h('select', { id: 'st-effort-choice', className: 'st-select', value: effort, disabled: pending || loading || saving, 'aria-label': t('effort'),
            onChange: (event) => { setEffort(event.target.value); setDidSave(false) } },
          h('option', { value: '' }, `${t('defaultEffort')}${info?.defaultEffort ? ` (${info.defaultEffort})` : ''}`),
          effort && !efforts.some((item) => item.id === effort) && h('option', { value: effort, disabled: true }, info ? `${effort} (${t('unsupportedEffort')})` : effort),
          efforts.map((item) => h('option', { key: item.id, value: item.id }, item.name || item.id)))),
        h('div', { className: 'st-save-row' },
          h('span', { role: 'status', 'aria-live': 'polite' }, saving ? t('savingSetting') : loading ? t('loadingModels') : dirty ? t('modelDraft') : didSave ? t('modelSaved') : null),
          h('button', { className: 'st-btn', type: 'button', disabled: pending || saving || loading || !info || !supported || !dirty,
            onClick: async () => {
              setSaving(true); setError(null)
              try {
                const [provider, model] = modelKey ? JSON.parse(modelKey) : ['', '']
                const next = await act('setModelSettings', { settings: { provider, model, reasoningEffort: effort || null } })
                setError(next ? null : t('saveModelFailed')); setDidSave(Boolean(next))
              } finally { setSaving(false) }
            } }, t(saving ? 'savingSetting' : 'saveModel'))),
        catalogError && h('div', { className: 'st-error', role: 'alert' }, catalogError),
        error && h('div', { className: 'st-error', role: 'alert' }, error),
      )
    }

    // 首次展开后保留内容以支持双向高度过渡；关闭时立即退出焦点与辅助技术导航。
    function Reveal({ open, id, children }) {
      const [visited, setVisited] = React.useState(Boolean(open))
      React.useEffect(() => { if (open) setVisited(true) }, [open])
      return h('div', { className: 'st-reveal', id, 'data-open': open ? true : undefined, inert: !open, 'aria-hidden': !open },
        h('div', { className: 'st-reveal-clip' }, (open || visited) && children))
    }

    function ExclusionSettings({ state, pending, act, t, active = true, onDirty = undefined }) {
      const saved = JSON.stringify(state.excludedApps || [])
      const [ids, setIds] = React.useState<string[]>(state.excludedApps || [])
      const [apps, setApps] = React.useState<Array<{ bundleId: string; name: string }>>([])
      const [query, setQuery] = React.useState('')
      const [loadError, setLoadError] = React.useState<string | null>(null)
      const [refresh, setRefresh] = React.useState(0)
      const [loading, setLoading] = React.useState(false)
      const [saving, setSaving] = React.useState(false)
      const [saveError, setSaveError] = React.useState<string | null>(null)
      const [didSave, setDidSave] = React.useState(false)
      // 名单持久化的是应用 ID；当前页面保留已读名称，应用退出后仍可辨认。
      const [opened, setOpened] = React.useState(false)
      const [onlyExcluded, setOnlyExcluded] = React.useState(false)
      const names = React.useRef(new Map<string, string>())
      React.useEffect(() => { setIds(JSON.parse(saved)) }, [saved])
      React.useEffect(() => {
        if (!active || !opened) return undefined
        const controller = new AbortController()
        setLoading(true); setLoadError(null)
        void (async () => {
          try {
            const response = await fetch(api('applications'), { signal: controller.signal, cache: 'no-store' })
            const value = await response.json()
            if (!response.ok || !value.ok) throw new Error(value.error || `HTTP ${response.status}`)
            if (!controller.signal.aborted) {
              value.applications.forEach((app) => names.current.set(app.bundleId, app.name))
              setApps(value.applications)
            }
          } catch (cause) { if (!controller.signal.aborted) setLoadError(String(cause.message || cause)) }
          finally { if (!controller.signal.aborted) setLoading(false) }
        })()
        return () => controller.abort()
      }, [active, opened, refresh])
      // 比较集合而非顺序：移除后重新勾选同一应用不算未保存更改。
      const savedIds: string[] = JSON.parse(saved)
      const dirty = ids.length !== savedIds.length || ids.some((id) => !savedIds.includes(id))
      React.useEffect(() => { onDirty?.('exclusions', dirty) }, [dirty, onDirty])
      const locked = pending || saving
      const change = (next: string[]) => { setIds(next); setSaveError(null); setDidSave(false) }
      const search = query.trim().toLocaleLowerCase()
      const available = new Map(apps.map((app) => [app.bundleId, app]))
      // 合并已保存与草稿中的身份：应用退出、取消勾选或刷新失败时仍可查看和重新选择。
      const choices = new Map(available)
      for (const id of new Set([...savedIds, ...ids])) if (!choices.has(id)) choices.set(id, { bundleId: id, name: names.current.get(id) || id })
      const matches = [...choices.values()].filter((app) => (!onlyExcluded || ids.includes(app.bundleId))
        && `${app.name} ${app.bundleId}`.toLocaleLowerCase().includes(search))
        .sort((a, b) => a.name.localeCompare(b.name) || a.bundleId.localeCompare(b.bundleId))
      return h('div', { className: 'st-exclusions' },
        h('button', { className: 'st-exclusion-toggle', type: 'button', 'aria-expanded': opened,
          'aria-controls': 'st-exclusion-region', onClick: () => setOpened((value) => !value) }, h('strong', null, t('excludedApps')),
          h('span', { className: 'st-exclusion-count' }, `${savedIds.length} ${t('appsCount')}`),
          h('span', { className: 'st-exclusion-manage' }, t(opened ? 'collapseApps' : 'manageApps'))),
        h(Reveal, { open: opened, id: 'st-exclusion-region' }, h('div', { className: 'st-exclusion-content' },
          h('p', { className: 'st-note' }, t('exclusionHint')),
          h('div', { className: 'st-exclusion-tools' },
            h('input', { type: 'search', className: 'st-exclusion-search', value: query, placeholder: t('searchApps'),
              'aria-label': t('searchApps'), onChange: (event) => setQuery(event.target.value) }),
            h('button', { className: 'st-btn ghost', type: 'button', disabled: loading,
              onClick: () => setRefresh((value) => value + 1) }, t('refreshApps'))),
          h('div', { className: 'st-exclusion-filters', role: 'group', 'aria-label': t('filterApps') },
            h('button', { className: 'st-btn', type: 'button', 'aria-pressed': !onlyExcluded, onClick: () => setOnlyExcluded(false) }, `${t('allApps')} (${choices.size})`),
            h('button', { className: 'st-btn', type: 'button', 'aria-pressed': onlyExcluded, onClick: () => setOnlyExcluded(true) }, `${t('excludedList')} (${ids.length})`)),
          loading && h('p', { className: 'st-note', role: 'status' }, t('loadingApps')),
          loadError && h('div', { className: 'st-error', role: 'alert' }, `${t('appsLoadFailed')}: ${loadError}`),
          h('div', { className: 'st-exclusion-list' }, matches.length ? matches.map((app) =>
            h('label', { className: 'st-exclusion-row', key: app.bundleId },
              h('input', { type: 'checkbox', checked: ids.includes(app.bundleId), disabled: locked,
                'aria-label': `${t('appExcluded')}: ${app.name} (${app.bundleId})`,
                onChange: (event) => change(event.target.checked ? [...new Set([...ids, app.bundleId])] : ids.filter((id) => id !== app.bundleId)) }),
              h('span', { className: 'st-exclusion-identity', title: app.bundleId }, h('span', null, app.name),
                !available.has(app.bundleId) && h('small', null, t('notRunning'))))) :
            h('div', { className: 'st-exclusion-empty' }, t(search ? 'noMatchingApps' : onlyExcluded ? 'noExcludedApps' : 'noRunningApps'))),
          h('div', { className: 'st-exclusion-footer' },
            h('span', { role: 'status', 'aria-live': 'polite' }, t(dirty ? 'appsUnsaved' : didSave ? 'appsSaved' : 'appsUnchanged')),
            h('button', { className: 'st-btn ghost', type: 'button', disabled: locked || !dirty,
              onClick: () => change(savedIds) }, t('discardApps')),
            h('button', { className: 'st-btn primary', type: 'button', disabled: locked || !dirty,
              onClick: async () => {
                setSaving(true); setSaveError(null)
                try {
                  const next = await act('setExcludedApps', { excludedApps: ids })
                  if (next) { setIds(next.excludedApps); setDidSave(true) }
                  else setSaveError(t('saveAppsFailed'))
                } finally { setSaving(false) }
              } }, t(saving ? 'savingApps' : 'saveApps'))),
          saveError && h('div', { className: 'st-error', role: 'alert' }, saveError))))
    }

    function DateTabGhost({ entry, done }) {
      const nodeRef = React.useRef<HTMLDivElement | null>(null)
      React.useLayoutEffect(() => {
        let active = true
        const animation = nodeRef.current.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${entry.delta}px)` }],
          { duration: 160, easing: entry.easing })
        void animation.finished.then(() => { if (active) done() }, (cause) => {
          if (active && cause?.name !== 'AbortError') { console.error('[screen-trail] date-strip.exit', cause); done() }
        })
        return () => { active = false; animation.cancel() }
      }, [entry])
      return h('div', { ref: nodeRef, className: 'st-btn st-tab st-tab-exit', 'aria-hidden': true, inert: true, 'data-exit-date': entry.date,
        style: { left: `${entry.left}px`, width: `${entry.width}px` } }, entry.content)
    }

    function DateStrip({ selectedDate, range, label, children }) {
      const rootRef = React.useRef<HTMLDivElement | null>(null)
      const previousRange = React.useRef(range)
      const snapshots = React.useRef(new Map<string, DateTabSnapshot>())
      const moves = React.useRef(new Map<HTMLElement, Animation>())
      const [position, setPosition] = React.useState<{ left: number; width: number } | null>(null)
      const [exits, setExits] = React.useState<DateTabExit[]>([])
      const items = React.Children.toArray(children) as Array<import('react').ReactElement<{ title: string; children: import('react').ReactNode }>>
      React.useLayoutEffect(() => {
        const root = rootRef.current
        const selected = root.querySelector<HTMLButtonElement>('[aria-selected="true"]')
        if (!selected) throw new Error(`Date strip has no selected tab: ${selectedDate}`)
        selected.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
        const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        const oneStep = shiftDate(previousRange.current, 1) === range || shiftDate(previousRange.current, -1) === range
        const animate = oneStep && snapshots.current.size > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const direction = range > previousRange.current ? -1 : 1
        const step = selected.offsetWidth + parseFloat(getComputedStyle(root).columnGap)
        const easing = getComputedStyle(root).getPropertyValue('--st-ease').trim()
        if (previousRange.current !== range) {
          // 相邻窗口只平移一格；出界日期保留为无交互副本，避免边缘先空掉再补字。
          setExits(animate ? [...snapshots.current.values()].filter((item) => !tabs.some((tab) => tab.title === item.date))
            .map((item) => ({ ...item, left: item.left + root.scrollLeft, delta: direction * step, easing })) : [])
          for (const tab of tabs) {
            const old = snapshots.current.get(tab.title)
            const matrix = getComputedStyle(tab).transform
            const offset = matrix === 'none' ? 0 : new DOMMatrixReadOnly(matrix).m41
            const nextLeft = tab.offsetLeft - root.scrollLeft
            const returning = root.querySelector<HTMLElement>(`[data-exit-date="${tab.title}"]`)
            // 快速反向时从正在退场的实际位置接回，不能把同一天重新送回屏幕外。
            const from = old ? old.left + offset : returning
              ? returning.getBoundingClientRect().left - root.getBoundingClientRect().left : nextLeft - direction * step
            moves.current.get(tab)?.cancel()
            if (animate && Math.abs(from - nextLeft) > .5) {
              const animation = tab.animate([{ transform: `translateX(${from - nextLeft}px)` }, { transform: 'translateX(0)' }], { duration: 160, easing })
              moves.current.set(tab, animation)
              void animation.finished.then(() => { if (moves.current.get(tab) === animation) moves.current.delete(tab) }, (cause) => {
                if (moves.current.get(tab) === animation) moves.current.delete(tab)
                if (cause?.name !== 'AbortError') console.error('[screen-trail] date-strip.move', { date: tab.title, error: String(cause) })
              })
            }
          }
        }
        previousRange.current = range
        const measure = () => {
          const next = { left: selected.offsetLeft, width: selected.offsetWidth }
          setPosition((previous) => previous?.left === next.left && previous?.width === next.width ? previous : next)
          snapshots.current = new Map(tabs.map((tab) => [tab.title, { date: tab.title, left: tab.offsetLeft - root.scrollLeft,
            width: tab.offsetWidth, content: items.find((item) => item.props.title === tab.title).props.children }]))
        }
        // 首次定位在绘制前完成；后续只移动一个选中块，不让各按钮分别闪入闪出。
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(root); observer.observe(selected)
        return () => observer.disconnect()
      }, [selectedDate, range])
      React.useEffect(() => () => { for (const animation of moves.current.values()) animation.cancel() }, [])
      return h('div', { className: 'st-tabs', role: 'tablist', 'aria-label': label, ref: rootRef },
        position && h('span', { className: 'st-tab-indicator', 'aria-hidden': true,
          style: { width: `${position.width}px`, transform: `translateX(${position.left}px)` } }), children,
        exits.map((entry) => h(DateTabGhost, { key: entry.date, entry, done: () => setExits((current) => current.filter((item) => item !== entry)) })))
    }

    function DelayedLoadingText({ busy, requestKey, text }) {
      const [shownKey, setShownKey] = React.useState<string | null>(null)
      React.useEffect(() => {
        setShownKey(null)
        if (!busy) return undefined
        // 只推迟提示，不推迟数据；请求身份变化或完成时取消计时，旧日期提示不能晚到。
        const timer = setTimeout(() => setShownKey(requestKey), 300)
        return () => clearTimeout(timer)
      }, [busy, requestKey])
      return busy && shownKey === requestKey ? text : null
    }

    function ScreenshotPreview({ id, frame, index, total, onMove, onClose, t, locale }) {
      const dialogRef = React.useRef<HTMLDialogElement | null>(null)
      const imageRef = React.useRef<PreviewImage | null>(null)
      const [displayed, setDisplayed] = React.useState<PreviewImage | null>(null)
      const [previous, setPrevious] = React.useState<PreviewImage | null>(null)
      const [loading, setLoading] = React.useState(false)
      const [error, setError] = React.useState<string | null>(null)
      const [retry, setRetry] = React.useState(0)
      const clearImages = () => { imageRef.current = null; setDisplayed(null); setPrevious(null) }
      React.useEffect(() => {
        let active = true
        const dialog = dialogRef.current
        if (id && !dialog.open) dialog.showModal()
        else if (!id) {
          if (dialog.open) dialog.close()
          // 原生 display/overlay 退场可能取消 transitionend；等待真实动画完成，不猜测关闭时长。
          const animations = dialog.getAnimations()
          if (!animations.length) clearImages()
          else void Promise.allSettled(animations.map((animation) => animation.finished)).then((results) => {
            if (!active) return
            for (const result of results) if (result.status === 'rejected' && result.reason?.name !== 'AbortError') {
              console.error('[screen-trail] screenshot.exit', { error: String(result.reason) })
            }
            if (!dialog.open) clearImages()
          })
        }
        return () => { active = false }
      }, [Boolean(id)])
      React.useEffect(() => {
        if (!id) { setLoading(false); setError(null); return undefined }
        let active = true
        setLoading(true); setError(null)
        const image = new Image()
        const src = api(`image?id=${encodeURIComponent(id)}`)
        image.src = src
        // 解码成功才交接图片和标题；快速连续切换时，过期请求不能覆盖当前选择。
        void image.decode().then(() => {
          if (!active) return
          const next = { id, src, frame }
          setPrevious(imageRef.current?.id !== id && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? imageRef.current : null)
          imageRef.current = next; setDisplayed(next); setLoading(false)
        }).catch((cause) => {
          if (!active) return
          const message = String(cause?.message || cause)
          console.error('[screen-trail] screenshot.decode', { id, src, error: message })
          setError(message); setLoading(false)
        })
        return () => { active = false }
      }, [id, retry])
      return h('dialog', { className: 'st-preview', ref: dialogRef, 'aria-label': t('openImage'), 'data-window-drag-exclude': true,
        onCancel: (event) => { event.preventDefault(); onClose() },
        onClose: () => { if (!dialogRef.current.open) onClose() },
        onKeyDown: (event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); onMove(event.key === 'ArrowLeft' ? -1 : 1) }
        } },
        h('div', { className: 'st-preview-toolbar' },
          h('div', { className: 'st-preview-caption' }, h('strong', null, displayed?.frame?.title || t('evidence')),
            h('small', null, displayed?.frame ? `${journalDate(displayed.frame.at)} · ${clockTime(displayed.frame.at, locale)}` : '')),
          h('button', { className: 'st-btn ghost icon', type: 'button', 'aria-label': t('previousImage'), disabled: index <= 0, onClick: () => onMove(-1) }, icon('left')),
          h('button', { className: 'st-btn ghost icon', type: 'button', 'aria-label': t('nextImage'), disabled: index < 0 || index === total - 1, onClick: () => onMove(1) }, icon('right')),
          h('button', { className: 'st-btn ghost icon', type: 'button', 'aria-label': t('closeImage'), onClick: onClose }, icon('close'))),
        h('div', { className: 'st-preview-stage', 'aria-busy': loading },
          h('div', { className: 'st-preview-images' },
            previous && h('img', { key: `previous:${previous.id}`, src: previous.src, alt: '', 'aria-hidden': true }),
            displayed && h('img', { key: displayed.id, src: displayed.src, alt: displayed.frame?.title || t('openImage'),
              onError: () => {
                console.error('[screen-trail] screenshot.render', { id: displayed.id, src: displayed.src })
                setError(`${displayed.id}: ${t('imageUnavailable')}`)
              },
              onAnimationEnd: () => { if (imageRef.current?.id === displayed.id) setPrevious(null) } })),
          loading && h('span', { className: 'st-preview-loading', role: 'status' }, t('loadingImage')),
          error && h('div', { className: 'st-error st-preview-error', role: 'alert' },
            `${t('imageUnavailable')} ${id} · ${error}`,
            h('button', { className: 'st-btn', type: 'button', onClick: () => setRetry((value) => value + 1) }, t('retry')))),
        h('div', { className: 'st-preview-footer' }, index >= 0 && h('span', null, `${index + 1} / ${total}`), t('previewHint')))
    }

    function Panel(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => EN[key] ?? key
      const locale = (typeof document !== 'undefined' && document.documentElement.lang)
        || (typeof navigator !== 'undefined' && navigator.language)
        || 'en'
      const [state, setState] = React.useState<PanelState | null>(null)
      const [error, setError] = React.useState<string | null>(null)
      const [pending, setPending] = React.useState(false)
      const [open, setOpen] = React.useState<string | null>(null)
      const [preview, setPreview] = React.useState<string | null>(null)
      const [confirming, setConfirming] = React.useState(false)
      const seq = React.useRef(0)
      const pageRef = React.useRef<HTMLDivElement | null>(null)
      const today = journalDate(Date.now())
      const [selectedDate, setSelectedDate] = React.useState(today)
      const [pageCount, setPageCount] = React.useState(1)
      const [eventPage, setEventPage] = React.useState<EventPage | null>(null)
      const [eventError, setEventError] = React.useState<string | null>(null)
      const [eventsLoading, setEventsLoading] = React.useState(false)
      const [eventRetry, setEventRetry] = React.useState(0)
      const eventCache = React.useRef<EventPage | null>(null)
      const [settingsOpen, setSettingsOpen] = React.useState(false)
      const [settingsVisited, setSettingsVisited] = React.useState(false)
      const [settingsDrafts, setSettingsDrafts] = React.useState<Record<string, boolean>>({})
      const settingsRef = React.useRef<HTMLDialogElement | null>(null)
      const bodyRef = React.useRef<HTMLDivElement | null>(null)
      const [settingsSection, setSettingsSection] = React.useState<SettingsSection>('capture')
      const [tabEnd, setTabEnd] = React.useState(selectedDate > shiftDate(today, -3) ? today : shiftDate(selectedDate, 3))
      const reportDirty = React.useCallback((section: string, dirty: boolean) => {
        setSettingsDrafts((previous) => previous[section] === dirty ? previous : { ...previous, [section]: dirty })
      }, [])

      React.useEffect(() => {
        const page = pageRef.current
        let visible = false
        const mark = (active) => {
          visible = active
          const title = document.title.replace(/\s*\[dsh-screen-trail\]/g, '').trim()
          const next = active ? `${title} ${SURFACE_MARKER}` : title
          if (document.title !== next) document.title = next
        }
        // 标记只属于可见的记录面板；宿主切换到聊天后移除，不能屏蔽整个应用。
        const titles = new MutationObserver(() => { if (visible && !document.title.includes(SURFACE_MARKER)) mark(true) })
        titles.observe(document.head, { childList: true, subtree: true, characterData: true })
        const visibility = new IntersectionObserver(([entry]) => mark(entry.isIntersecting))
        if (page) { visibility.observe(page); mark(page.getClientRects().length > 0) }
        return () => { titles.disconnect(); visibility.disconnect(); mark(false) }
      }, [])

      React.useEffect(() => {
        if (!state?.ready) return undefined
        const controller = new AbortController()
        const previous = eventCache.current
        const append = previous?.date === selectedDate && previous.revision === state.eventsRevision && previous.pages < pageCount
        const reusable = append ? previous : null
        setEventsLoading(true); setEventError(null)
        void (async () => {
          try {
            let records = reusable?.records || []; let cursor = reusable?.nextCursor
            let loaded = reusable?.pages || 0; let result; let revision = reusable?.revision
            // 自动更新时重查已经展开的页数，不能用新首页拼接旧的分页快照。
            while (loaded < pageCount && (!loaded || cursor)) {
              const query = new URLSearchParams({ date: selectedDate, ...(cursor ? { cursor } : {}) })
              const response = await fetch(`${api('events')}?${query}`, { signal: controller.signal, cache: 'no-store' })
              result = await response.json()
              if (!response.ok || result.ok !== true) throw new Error(result.error || `HTTP ${response.status}`)
              if (controller.signal.aborted) return
              if (revision !== undefined && result.revision !== revision) throw new Error(t('eventsChanged'))
              revision = result.revision
              records = [...records, ...result.records]; cursor = result.nextCursor; loaded++
            }
            if (controller.signal.aborted || !result) return
            const knownIds = new Set(previous?.date === selectedDate ? previous.records.map((record) => record.id) : records.map((record) => record.id))
            // 日期交接不重播整页入场；同日新增的卡片才单独入场，已有节点保持不变。
            const enteringIds = records.filter((record) => !knownIds.has(record.id)).slice(0, 5).map((record) => record.id)
            const next = { ...result, records, nextCursor: cursor, pages: loaded, enteringIds }
            eventCache.current = next; setEventPage(next)
            if (previous?.date !== selectedDate) setOpen(null)
          } catch (cause) {
            if (!controller.signal.aborted) setEventError(String(cause.message || cause))
          } finally { if (!controller.signal.aborted) setEventsLoading(false) }
        })()
        return () => controller.abort()
      }, [selectedDate, state?.ready, state?.eventsRevision, pageCount, eventRetry])

      React.useEffect(() => {
        let alive = true
        let timer
        const poll = async () => {
          const issued = seq.current
          try {
            const response = await fetch(api('state'), {
              headers: { accept: 'application/json' },
              cache: 'no-store',
            })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const next = await response.json()
            if (!alive || issued !== seq.current) return
            setState(next)
            setError(null)
          } catch (cause) {
            if (alive && issued === seq.current) setError(String((cause && cause.message) || cause))
          } finally {
            if (alive) timer = setTimeout(poll, 3500)
          }
        }
        void poll()
        return () => {
          alive = false
          if (timer) clearTimeout(timer)
        }
      }, [])

      React.useEffect(() => {
        const dialog = settingsRef.current
        if (!dialog) return
        // 原生模态框管理焦点圈定、背景隔离与关闭后的焦点归还；关闭不卸载表单草稿。
        if (settingsOpen && !dialog.open) dialog.showModal()
        else if (!settingsOpen && dialog.open) dialog.close()
      }, [settingsOpen, settingsVisited])

      const act = React.useCallback(async (action: string, extra?: Record<string, unknown>) => {
        seq.current += 1
        setPending(true)
        try {
          const response = await fetch(api('control'), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action, ...(extra || {}) }),
          })
          const next = await response.json()
          if (!response.ok || !next || next.ok !== true) throw new Error((next && next.error) || `HTTP ${response.status}`)
          setState(next)
          setError(null)
          return next
        } catch (cause) {
          setError(String((cause && cause.message) || cause))
          return null
        } finally {
          setPending(false)
        }
      }, [])

      const hasEventPage = eventPage?.date === selectedDate
      const displayDate = eventPage?.date || selectedDate
      const records = eventPage?.records || []
      // 选择与展示日期分开：新结果确认前保留旧页面，并明确标记正在读取的目标日期。
      const dayLoading = !hasEventPage && !eventError && state?.ready !== false
      const observations = (state && Array.isArray(state.observations)) ? state.observations : []
      const galleryByImage = new Map<string, PreviewFrame>()
      // 事件封面和证据可能指向同一张图片；按图片身份归并，保留所有可打开的记录 ID。
      for (const record of [...records, ...observations]) {
        const analysis = 'analysis' in record ? record.analysis : null
        const evidence = 'evidence' in record ? record.evidence : []
        const cover = 'coverObservationId' in record ? evidence?.find((frame) => frame.id === record.coverObservationId) : null
        const frames = [{ id: record.id, imageId: record.imageId, at: cover?.at ?? record.at,
          title: analysis?.activity || record.context?.title || t('untitled') },
        ...(evidence || []).map((frame) => ({ ...frame, title: analysis?.activity || t('evidence') }))]
        for (const frame of frames) {
          const key = frame.imageId || frame.id
          const shared = galleryByImage.get(key)
          if (shared) shared.aliases.push(frame.id)
          else galleryByImage.set(key, { id: frame.id, at: frame.at, title: frame.title, aliases: [frame.id] })
        }
      }
      const gallery = [...galleryByImage.values()]
      const previewIndex = gallery.findIndex((frame) => frame.aliases.includes(preview))
      const previewFrame = gallery[previewIndex]
      const movePreview = (offset) => {
        const next = gallery[previewIndex + offset]
        if (previewIndex >= 0 && next) setPreview(next.id)
      }
      const hasData = Number(state?.activityCount) > 0 || observations.length > 0
      const running = Boolean(state && state.running)
      const screenWaiting = Boolean(state && state.captureSource === 'waiting')
      const busy = Boolean(state && state.busy)
      const sampling = Boolean(state && state.sampling)
      const analyzing = Boolean(state && state.analyzing)
      const denied = Boolean(state && state.permission === 'denied')
      const started = Boolean(state && (Number(state.captures) > 0 || state.activityCount > 0))
      const sampleIntervalSec = state?.sampleIntervalSec ?? 5

      React.useEffect(() => {
        if (!hasData && confirming) setConfirming(false)
      }, [hasData, confirming])

      const statusText = `${running && state?.capturePreparation ? t(state.capturePreparation === 'downloading' ? 'helperDownloading' : 'helperPreparing') : state && state.capturePaused ? t('draining') : screenWaiting ? t('screenWaiting') : state && state.captureSource === 'starting' ? t('eventStarting') : running ? t('recording') : started ? t('paused') : t('idle')}${analyzing ? ` · ${t('working')}` : ''}`
      const chooseDay = (day) => {
        if (!day || day === selectedDate || day > today) return
        setSelectedDate(day); setPageCount(1); setEventError(null)
        // 越界只补到刚好可见：相邻日期每次仅平移一格，不突然跳回中间。
        setTabEnd((end) => day < shiftDate(end, -6) ? shiftDate(day, 6) : day > end ? day : end)
      }
      const dateLabel = (day) => day === today ? t('today') : day === shiftDate(today, -1) ? t('yesterday') : day.slice(5).replace('-', '/')
      const dayAt = new Date(`${displayDate}T12:00:00+08:00`)
      // 新页面提交后再复位滚动，不能在等待响应时把仍可见的旧内容突然拉回顶部。
      React.useLayoutEffect(() => {
        if (eventPage) bodyRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      }, [eventPage?.date])
      const sections = [
        { id: 'capture', label: 'captureSettings', icon: 'capture' },
        { id: 'model', label: 'model', icon: 'spark' },
        { id: 'privacy', label: 'privacySettings', icon: 'shield' },
        { id: 'advanced', label: 'advanced', icon: 'advanced' },
      ] as const
      const chooseSection = (id: SettingsSection) => {
        setSettingsSection(id)
        settingsRef.current?.querySelector('.st-settings-body')?.scrollTo({ top: 0, behavior: 'instant' })
      }

      return h('div', { className: 'st-page', ref: pageRef, 'data-screen-trail-surface': true },
        h('style', { key: 'style' }, CSS),
        h('header', { className: 'st-head' },
          h('div', { className: 'st-window-drag', 'data-window-drag': true, 'aria-hidden': true }),
          h('div', { className: 'st-headrow' },
            h('div', { className: 'st-titleblock', 'data-window-drag': true },
              h('h1', { className: 'st-title' }, t('title')),
            ),
            h('span', { className: 'st-status', role: 'status', 'aria-live': 'polite' },
              h('span', { className: `st-dot${busy ? ' busy' : running && !screenWaiting ? ' live' : ''}` }),
              statusText,
            ),
            h('button', {
              className: `st-btn${running ? '' : ' primary'}`,
              type: 'button',
              disabled: pending || Boolean(state && state.ready === false),
              onClick: () => { void act(running ? 'stop' : 'start') },
            }, icon(running ? 'pause' : 'play', 14), running ? t('stop') : t('start')),
            h('button', {
              className: 'st-btn',
              type: 'button',
              disabled: pending || !observations.some((item) => item.analysisStatus === 'pending') || Boolean(state && state.ready === false),
              onClick: () => { void act('analyzeNow') },
            }, icon('spark', 14), t('capture')),
            h('button', { className: 'st-btn ghost', type: 'button', disabled: !state?.ready,
              'aria-haspopup': 'dialog', 'aria-controls': 'st-settings', 'aria-expanded': settingsOpen,
              onClick: () => { setSettingsVisited(true); setSettingsOpen(true) } },
              icon('settings', 14), t('settings'), Object.values(settingsDrafts).some(Boolean) && h('span', { className: 'st-unsaved', title: t('unsavedChanges'), 'aria-label': t('unsavedChanges') })),
          ),
          h('div', { className: 'st-overview' },
            h('span', null, `${t('activities')}: ${state?.activityCount ?? 0}`),
            h('span', null, `${t('queued')}: ${state?.queueLength || 0}`),
            h('span', null, `${t('model')}: ${state?.modelSettings?.model || state?.hostModel?.model || t('hostModel')}`),
            h('span', null, `${state?.excludedApps?.length || 0} ${t('appsCount')}`),
          ),
        ),
        h('nav', { className: 'st-dates', 'aria-label': t('journalDates') },
          h('div', { className: 'st-datebar' },
            h('button', { type: 'button', className: 'st-btn', 'aria-label': t('previousDay'),
              onClick: () => chooseDay(shiftDate(selectedDate, -1)) }, icon('left', 14)),
            h(DateStrip, { selectedDate, range: tabEnd, label: t('journalDates') },
              Array.from({ length: 7 }, (_, index) => {
                const day = shiftDate(tabEnd, index - 6)
                return h('button', { type: 'button', className: 'st-btn st-tab', role: 'tab', key: day, id: `st-date-${day}`,
                  'aria-controls': 'st-day-events', 'aria-selected': day === selectedDate, tabIndex: day === selectedDate ? 0 : -1,
                  title: day, 'aria-label': `${day} ${dateLabel(day)}`, onClick: () => chooseDay(day),
                  onKeyDown: (event) => {
                    let next
                    if (event.key === 'ArrowLeft') next = shiftDate(day, -1)
                    else if (event.key === 'ArrowRight' && day < today) next = shiftDate(day, 1)
                    else if (event.key === 'Home') next = shiftDate(tabEnd, -6)
                    else if (event.key === 'End') next = tabEnd
                    if (next) { event.preventDefault(); chooseDay(next); requestAnimationFrame(() => document.getElementById(`st-date-${next}`)?.focus()) }
                  } }, h('small', null, day === today || day === shiftDate(today, -1) ? dateLabel(day) :
                    new Date(`${day}T12:00:00+08:00`).toLocaleDateString(locale, { timeZone: 'Asia/Taipei', weekday: 'short' })),
                  h('strong', null, day.slice(8)))
              })),
            h('button', { type: 'button', className: 'st-btn', 'aria-label': t('nextDay'), disabled: selectedDate >= today,
              onClick: () => chooseDay(shiftDate(selectedDate, 1)) }, icon('right', 14)),
            h('span', { className: 'st-datepicker' },
              h('input', { type: 'date', className: 'st-select st-dateinput', value: selectedDate, max: today,
                'aria-label': t('chooseDate'), onChange: (event) => { if (event.target.validity.valid) chooseDay(event.target.value) } }), icon('calendar', 14)),
          )),
        h('div', { className: 'st-body', ref: bodyRef },
          h('div', { className: 'st-inner', role: 'tabpanel', id: 'st-day-events',
            'aria-labelledby': hasEventPage ? `st-date-${selectedDate}` : undefined, 'aria-label': `${t('activities')} ${displayDate}`,
            'data-displayed-date': displayDate, 'aria-busy': dayLoading || eventsLoading },
            h('h2', { className: 'st-dayheading' },
              h('span', { className: 'st-date-title' },
                h('span', { className: 'st-date-caption' },
                  h('strong', null, dayAt.toLocaleDateString(locale, { timeZone: 'Asia/Taipei', month: 'long', day: 'numeric', weekday: 'long' })),
                  h('time', { dateTime: displayDate }, displayDate))),
              h('span', { className: 'st-day-total' },
                h('span', { className: 'st-day-count' }, h('strong', null, eventPage ? eventPage.total : '—'), t('activities')),
                h('span', { className: 'st-day-refresh', role: 'status', 'aria-atomic': true },
                  h(DelayedLoadingText, { busy: dayLoading || eventsLoading,
                    requestKey: `${selectedDate}:${state?.eventsRevision ?? ''}:${pageCount}:${eventRetry}`,
                    text: `${selectedDate} · ${t('loadingEvents')}` })))),
            state && running && state.selfExcluded && h('section', { className: 'st-banner', role: 'status' }, h('p', null, t('selfExcluded'))),
            state && running && state.excludedApp && h('section', { className: 'st-banner', role: 'status' }, h('p', null, `${t('excludedNow')}: ${state.excludedApp}`)),
            state && state.capturePaused && h('section', { className: 'st-banner', role: 'status' },
              h('h2', null, t('backlogTitle')),
              h('p', null, `${t('queued')}: ${state.unfinishedCount} / ${state.pendingCapacity}. ${t('backlogBody')}: ${state.captureResumeAt}`),
            ),
            (denied || (state && state.lastError)) && h('section', {
              className: 'st-banner',
              key: 'banner',
              role: 'alert',
            },
              denied
                ? h(React.Fragment, null,
                  h('h2', null, t(state?.platform === 'win32' ? 'windowsPermissionTitle' : 'permissionTitle')),
                  h('p', null, t(state?.platform === 'win32' ? 'windowsPermissionBody' : 'permissionBody')),
                  h('div', { className: 'st-banner-row' },
                    state?.platform !== 'win32' && h('button', {
                      className: 'st-btn primary',
                      type: 'button',
                      onClick: () => { void act('openPermission') },
                    }, t('openSettings')),
                    h('button', {
                      className: 'st-btn',
                      type: 'button',
                      disabled: pending || sampling,
                      onClick: () => { void act('start') },
                    }, t('retry')),
                  ),
                )
                : h(React.Fragment, null,
                  h('h2', null, t('failed')),
                  h('p', { title: String(state.lastError) }, h('code', null, shortError(state.lastError))),
                  state.lastAnalysis && state.lastAnalysis.outcome === 'failed' && h('p', { className: 'st-note' },
                    `${t('analysisRequest')}: ${state.lastAnalysis.requestId} · ${t('analysisFinish')}: ${state.lastAnalysis.finish?.kind || 'missing'} · ${t('analysisUsage')}: ${state.lastAnalysis.usage?.outputTokens ?? '?'} / ${state.lastAnalysis.maxTokens}`,
                  ),
                  h('div', { className: 'st-banner-row' },
                    h('button', {
                      className: 'st-btn',
                      type: 'button',
                      disabled: pending || analyzing,
                      onClick: () => { void act(observations.some((item) => item.analysisStatus === 'failed') ? 'retryAnalysis' : 'start') },
                    }, t('retry')),
                  ),
                ),
            ),
            error && !denied && h('div', { className: 'st-error', key: 'error', role: 'alert' },
              h('code', null, shortError(error))),
            eventError && h('div', { className: 'st-error', role: 'alert' }, h('span', null, `${selectedDate}: ${eventError}`),
              h('button', { type: 'button', className: 'st-btn', onClick: () => { eventCache.current = null; setEventRetry((value) => value + 1) } }, t('retry'))),
            eventPage && h('div', { className: 'st-day-content' },
            records.length === 0
              ? h('section', { className: 'st-empty', key: 'empty' },
                h('svg', {
                  className: 'st-mark', viewBox: '0 0 24 24', fill: 'none',
                  stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
                  'aria-hidden': true,
                },
                  h('rect', { x: 2.6, y: 4.2, width: 18.8, height: 12.6, rx: 2.4 }),
                  h('path', { d: 'M8.4 20.3h7.2M12 16.8v3.5' }),
                  h('circle', { cx: 12, cy: 10.5, r: 2.2, fill: 'currentColor', stroke: 'none' }),
                ),
                h('h2', null, t('dayEmpty')),
                h('p', null, t('dayEmptyBody')),
              )
              : records.map((record) => renderRecord(record, {
                key: `${displayDate}:${record.id}`,
                enterIndex: eventPage.enteringIds?.indexOf(record.id),
                t,
                locale,
                expanded: open === record.id,
                onToggle: () => setOpen(open === record.id ? null : record.id),
                onPreview: () => setPreview(record.id),
                onEvidence: (id) => setPreview(id),
                onDelete: () => { void act('delete', { id: record.id }) },
              }))),
            eventPage?.nextCursor && h('button', {
              type: 'button', className: 'st-btn st-more', disabled: eventsLoading || !hasEventPage, 'aria-busy': eventsLoading || dayLoading,
              onClick: () => setPageCount((value) => value + 1),
            }, t('loadMore')),
            observations.length > 0 && h('details', { className: 'st-observations' },
              h('summary', null, `${t('observations')} (${observations.length})`),
              observations.map((record) => renderRecord(record, { key: record.id, t, locale, expanded: false,
                onPreview: () => setPreview(record.id), onDelete: () => { void act('delete', { id: record.id }) } }))),
          ),
        ),
        settingsVisited && state && h('dialog', { className: 'st-settings', id: 'st-settings', ref: settingsRef,
          'aria-labelledby': 'st-settings-title', 'data-window-drag-exclude': true,
          onCancel: (event) => { event.preventDefault(); setSettingsOpen(false) },
          onClose: () => { setSettingsOpen(false); setConfirming(false) } },
          h('div', { className: 'st-settings-head' },
            h('h2', { id: 'st-settings-title' }, t('settings')),
            h('button', { className: 'st-btn ghost icon', type: 'button', 'aria-label': t('closeSettings'),
              onClick: () => setSettingsOpen(false) }, icon('close'))),
          h('div', { className: 'st-settings-layout' },
          h('nav', { className: 'st-settings-nav', role: 'tablist', 'aria-label': t('settings') },
            sections.map((section, index) => h('button', { key: section.id, id: `st-settings-tab-${section.id}`, type: 'button',
              className: 'st-btn', role: 'tab', 'aria-selected': settingsSection === section.id,
              'aria-controls': `st-settings-panel-${section.id}`, tabIndex: settingsSection === section.id ? 0 : -1,
              onClick: () => chooseSection(section.id),
              onKeyDown: (event) => {
                let next
                if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % sections.length
                else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + sections.length - 1) % sections.length
                else if (event.key === 'Home') next = 0
                else if (event.key === 'End') next = sections.length - 1
                if (next !== undefined) { event.preventDefault(); chooseSection(sections[next].id)
                  document.getElementById(`st-settings-tab-${sections[next].id}`)?.focus() }
              } }, icon(section.icon), t(section.label),
              settingsDrafts[section.id === 'privacy' ? 'exclusions' : section.id] &&
                h('span', { className: 'st-unsaved', title: t('unsavedChanges'), 'aria-label': t('unsavedChanges') })))),
          h('div', { className: 'st-settings-body' },
            (error || state.lastError) && h('p', { className: 'st-error', role: 'alert' }, error || state.lastError),
            h('section', { className: 'st-settings-section', role: 'tabpanel', id: 'st-settings-panel-capture',
              'aria-labelledby': 'st-settings-tab-capture', hidden: settingsSection !== 'capture' },
              h('h3', { id: 'st-capture-settings' }, t('captureSettings')),
              h(CaptureSettings, { state, pending, act, t })),
            h('section', { className: 'st-settings-section', role: 'tabpanel', id: 'st-settings-panel-model',
              'aria-labelledby': 'st-settings-tab-model', hidden: settingsSection !== 'model' },
              h('h3', { id: 'st-model-settings' }, t('model')),
              h(ModelSettings, { state, pending, act, t, active: settingsOpen && settingsSection === 'model', onDirty: reportDirty })),
            h('section', { className: 'st-settings-section', role: 'tabpanel', id: 'st-settings-panel-privacy',
              'aria-labelledby': 'st-settings-tab-privacy', hidden: settingsSection !== 'privacy' },
              h('h3', { id: 'st-privacy-settings' }, t('privacySettings')),
              h(ExclusionSettings, { state, pending, act, t, active: settingsOpen && settingsSection === 'privacy', onDirty: reportDirty })),
            h('section', { className: 'st-settings-section', role: 'tabpanel', id: 'st-settings-panel-advanced',
              'aria-labelledby': 'st-settings-tab-advanced', hidden: settingsSection !== 'advanced' },
              h('h3', null, t('advanced')),
            h('details', { className: 'st-runtime' }, h('summary', null, t('runtimeDetails')),
              h('div', { className: 'st-stats' },
                h('span', null, `${t('sampling')}: ${sampleIntervalSec} ${t('seconds')}`),
                h('span', null, `${t('samples')}: ${state.captures || 0}`),
                h('span', null, `${t('keyframes')}: ${state.keyframes || 0}`),
                h('span', null, `${t('analysed')}: ${state.analyses || 0}`),
                h('span', null, `${t('modelCalls')}: ${state.modelCalls || 0}`),
                h('span', null, `${t('reuse')}: ${state.reusedImages || 0}`),
                h('span', null, `${t('eventSource')}: ${t(({ ready: 'eventReady', waiting: 'screenWaiting', starting: 'eventStarting', failed: 'eventFailed' })[state.captureSource] || 'eventStopped')}`))),
            h('section', { className: 'st-settings-section st-danger', 'aria-labelledby': 'st-delete-settings' },
              h('h3', { id: 'st-delete-settings' }, t('dangerZone')),
              hasData && (confirming ? h('div', { className: 'st-confirm', role: 'group', 'aria-label': t('confirmClear') },
                h('span', null, t('confirmClear')),
                h('button', { className: 'st-btn', type: 'button', disabled: pending,
                  onClick: async () => { if (await act('clear')) setConfirming(false) } }, t('yes')),
                h('button', { className: 'st-btn ghost', type: 'button', disabled: pending,
                  onClick: () => setConfirming(false) }, t('no'))) :
                h('button', { className: 'st-btn', type: 'button', disabled: pending,
                  onClick: () => setConfirming(true) }, t('clear')))))))),
        h(ScreenshotPreview, { id: preview, frame: previewFrame, index: previewIndex, total: gallery.length,
          onMove: movePreview, onClose: () => setPreview(null), t, locale }),
      )
    }

    /**
     * Render one digest entry.
     * @param record - stored digest record.
     * @param options - locale, expansion, and callbacks.
     * @returns the card element.
     */
    function renderRecord(record, options) {
      const { t, locale, expanded, onToggle, onPreview } = options
      const analysis = record.analysis || null
      const reasons = { first: 'firstFrame', change: 'changedFrame', change_start: 'changedFrame', change_end: 'resultFrame',
        change_return: 'returnFrame', context: 'contextFrame', click: 'clickFrame', submit: 'submitFrame', typing_pause: 'typingFrame',
        scroll_stop: 'scrollFrame', result: 'resultFrame', motion: 'motionFrame', heartbeat: 'heartbeatFrame', manual: 'manualFrame' }
      const context = record.context || {}
      const heading = (analysis && (analysis.activity || analysis.title)) || context.title || t('untitled')
      const documentTitle = context.title || (analysis && analysis.title)
      const title = documentTitle && documentTitle !== heading ? documentTitle : ''
      const appName = context.app || (analysis && analysis.app)
      const hasDetails = Boolean(analysis
        && ((analysis.details && analysis.details.length)
          || (analysis.entities && analysis.entities.length)
          || (analysis.todos && analysis.todos.length)
          || analysis.model || (record.evidence && record.evidence.length)))
      // starting-style 只在节点首次显示时触发；稳定的日期/事件键使轮询与排序不重播旧卡片。
      const enter = Number.isInteger(options.enterIndex) && options.enterIndex >= 0 && options.enterIndex < 5
      const until = record.lastSeenAt > record.at
        ? `${journalDate(record.lastSeenAt) !== journalDate(record.at) ? `${journalDate(record.lastSeenAt)} ` : ''}${clockTime(record.lastSeenAt, locale)}` : ''
      const thumbnail = h('button', { className: 'st-thumb', type: 'button', title: t('openImage'),
        'aria-label': `${t('openImage')} ${heading}`, onClick: onPreview },
        h('img', { src: api(`image?id=${encodeURIComponent(record.id)}`), alt: heading, loading: 'lazy' }))
      return h('article', { className: 'st-card', key: options.key,
        'data-card-enter': enter ? true : undefined,
        style: enter ? { '--st-enter-delay': `${options.enterIndex * 25}ms` } : undefined },
        h('div', { className: 'st-record-time' },
          h('time', { dateTime: new Date(record.at).toISOString() }, clockTime(record.at, locale)),
          until && h('small', null, `– ${until}`)),
        h('div', { className: 'st-card-body' },
          h('div', { className: 'st-meta' },
            record.imageReused ? h('span', null, t('reuse')) : null,
            record.reason && reasons[record.reason] ? h('span', null, t(reasons[record.reason])) : null,
            appName ? h('span', { className: 'st-app' }, appName) : null,
          ),
          h('h3', { className: 'st-activity' }, heading),
          title ? h('p', { className: 'st-doc', title }, title) : null,
          context.url ? h('p', { className: 'st-doc', title: context.url }, context.url) : null,
          analysis && analysis.summary ? h('p', { className: 'st-summary' }, analysis.summary) : null,
          analysis && analysis.change ? h('p', { className: 'st-progress' }, `${t('change')}: ${analysis.change}`) : null,
          analysis && analysis.tags && analysis.tags.length
            ? h('div', { className: 'st-tags' }, analysis.tags.map((tag) => h('span', { className: 'st-tag', key: tag }, tag)))
            : null,
          record.analysisError
            ? h('p', { className: 'st-note', title: String(record.analysisError) },
              `${t('analysisFailed')} · ${shortError(record.analysisError)}`)
            : !analysis ? h('p', { className: 'st-note' },
              record.analysisStatus === 'complete' ? t(record.selectedForAnalysis ? 'evidenceAnalysed' : 'evidenceSampledOut')
                : record.analysisStatus === 'analyzing' ? t('working')
                : record.analysisStatus === 'pending' ? t('pendingAnalysis') : t('noAnalysis')) : null,
          h('div', { className: 'st-actions' },
            hasDetails
              ? h('button', {
                className: 'st-link',
                type: 'button',
                'aria-expanded': expanded,
                'aria-controls': `st-record-${record.id}-details`,
                onClick: onToggle,
              }, expanded ? t('hideDetails') : t('details'))
              : null,
            h('button', {
              className: 'st-link muted',
              type: 'button',
              'aria-label': `${t('delete')} · ${heading}`,
              onClick: options.onDelete,
            }, t('deleteOne')),
          ),
          hasDetails && h(Reveal, { open: expanded, id: `st-record-${record.id}-details` }, h('div', { className: 'st-details' },
            record.evidence && record.evidence.length ? h('div', { className: 'st-section' },
              h('h4', null, `${t('evidence')} (${record.evidence.length})`),
              h('div', { className: 'st-evidence' }, record.evidence.map((frame) => h('button', { key: frame.id, className: 'st-thumb', type: 'button',
                title: clockTime(frame.at, locale), 'aria-label': `${t('openImage')} ${clockTime(frame.at, locale)}`,
                onClick: () => options.onEvidence(frame.id) }, h('img', { src: api(`image?id=${encodeURIComponent(frame.id)}`), alt: clockTime(frame.at, locale), loading: 'lazy' }))))) : null,
            analysis.details && analysis.details.length
              ? h('div', { className: 'st-section' },
                h('ul', null, analysis.details.map((line, index) => h('li', { key: index }, line))))
              : null,
            analysis.entities && analysis.entities.length
              ? h('div', { className: 'st-section' },
                h('h4', null, t('entities')),
                analysis.entities.map((entity, index) => h('div', { className: 'st-entity', key: index },
                  entity.label ? h('b', null, entity.label) : null,
                  h('span', null, entity.value),
                )))
              : null,
            analysis.todos && analysis.todos.length
              ? h('div', { className: 'st-section' },
                h('h4', null, t('todos')),
                h('ul', null, analysis.todos.map((line, index) => h('li', { key: index }, line))))
              : null,
            analysis.model
              ? h('p', { className: 'st-note' }, `${t('model')} ${analysis.model}`)
              : null,
          )),
        ),
        thumbnail,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, 'en', EN))
        ctx.effect(() => ctx.locale.register(NS, 'zh', ZH))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => t('panel'),
        }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, Panel))
      },
    }
  },
})
